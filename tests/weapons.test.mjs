import test from 'node:test';
import assert from 'node:assert/strict';
import {presentation} from '../src/network.js';
import {createState,step,fireVolley,outputMultiplier,combatColumns,volleyRows,firingRate,squadPower,weaponTypes,equipWeapon,rollWeaponChoice,advanceState,defenseMultiplier,weaponFor,weaponLevel,weaponPickupPreview,firingRows,railDamageMultiplier,weaponDps} from '../src/simulation.js';
const quiet=(ids=['solo'])=>{const s=createState(ids,1,'endless');s.spawn=s.gate=s.itemTimer=s.weaponTimer=99999;s.players.forEach(p=>{p.shot=99999;p.masteryCooldown=99999;});return s;};
const enemy=(id,x,y,hp=100,r=5)=>({id,x,y,hp,maxHp:hp,r,speed:0,boss:false,fire:999});
test('列数封顶后随人数增加行数，超高人数仍增加输出且发射预算有界',()=>{
 for(const [crew,rows] of [[1,1],[15,1],[16,2],[31,2],[32,3],[48,4],[64,5],[80,6],[1000000,6]]){
  const p=createState(['solo'],1,'endless').players[0];p.crew=crew;p.rate=120;
  assert.equal(volleyRows(crew),rows);const bullets=fireVolley(p);assert.equal(bullets.length,combatColumns(p)*firingRows(p));
  assert.equal(new Set(bullets.map(b=>b.y)).size,firingRows(p));assert.ok(bullets.length*firingRate(p)<=160+1e-8);
  assert.ok(bullets.length<=60);assert.ok(Math.abs(bullets.reduce((n,b)=>n+b.damage,0)*firingRate(p)/(p.damage*squadPower(p)*p.rate)-1)<1e-10);
 }
});
test('三种武器的主目标预算、散射与限时强化不会随弹幕行数重复放大',()=>{
 for(const w of weaponTypes)for(const crew of [1,15,16,80,10000]){
  const p=createState(['solo'],1,'endless').players[0];Object.assign(p,{crew,rate:50,shield:.5,spreadTime:8,powerTime:8});if(w.id!=='rifle')equipWeapon(p,w.id);
  const bullets=fireVolley(p),dps=bullets.reduce((n,b)=>n+b.damage,0)*firingRate(p);
  assert.ok(Math.abs(dps/(p.damage*squadPower(p)*defenseMultiplier(p)*p.rate*w.power*outputMultiplier(p)*1.15*1.5)-1)<1e-10);
  assert.ok(bullets.every(b=>b.weapon===w.id&&b.speed===w.speed));
 }
});
test('导弹命中及75范围爆炸分别结算击杀，吸血只按实际伤害且不超预算',()=>{
 const s=quiet(),p=s.players[0];p.hp=50;p.lifesteal=.15;p.healBudget=8;
 s.enemies=[enemy(101,170,550,30,15),enemy(102,220,550,30,15),enemy(103,300,550,30,15)];
 s.bullets=[{x:170,y:570,owner:'solo',weapon:'missile',speed:400,damage:50}];step(s,.05);
 assert.equal(s.score,100);assert.equal(p.kills,2);assert.equal(p.hp,58);assert.equal(s.enemies.length,1);assert.equal(s.enemies[0].hp,30);assert.ok(s.effects.some(e=>e.kind==='explosion'));assert.equal(s.bullets.length,0);
});
test('轨道枪按距离贯穿3目标，后续伤害递减，不能穿第4目标',()=>{
 const s=quiet();s.enemies=[enemy(101,170,550),enemy(102,170,525),enemy(103,170,500),enemy(104,170,475)];
 s.bullets=[{x:170,y:575,owner:'solo',weapon:'rail',speed:950,damage:50}];step(s,.12);
 assert.deepEqual(s.enemies.map(e=>e.hp),[50,55,60,100]);assert.equal(s.bullets.length,0);
});
test('同一穿透弹不能每帧重复伤害同一敌人，快速子弹用扫掠检测防止穿模',()=>{
 const s=quiet();s.enemies=[enemy(101,170,550,1000,20)];s.bullets=[{x:170,y:570,owner:'solo',weapon:'rail',speed:100,damage:50}];step(s,.05);assert.equal(s.enemies[0].hp,950);step(s,.05);assert.equal(s.enemies[0].hp,950);
 const fast=quiet();fast.enemies=[enemy(102,170,550,100)];fast.bullets=[{x:170,y:650,owner:'solo',weapon:'rifle',speed:2000,damage:20}];step(fast,.1);assert.equal(fast.enemies[0].hp,80);
});
test('首次60秒生成武器二选一，之后每60秒出现；每人都有升级当前与切换选项',()=>{
 const s=quiet(['a','b']);s.players[1].weapon='rail';s.players[1].weaponLevels.rail=1;s.weaponTimer=.01;step(s,.01);assert.equal(s.weaponChoices.length,1);
 const c=s.weaponChoices[0];for(const p of s.players){const pair=Object.values(c.options[p.id]);assert.equal(new Set(pair).size,2);assert.ok(pair.includes(p.weapon));}
 assert.equal(s.items.some(i=>i.kind==='weapon'),false);assert.equal(s.weaponTimer,60);
 const first=createState();assert.equal(first.weaponTimer,60);first.time=59.9;first.weaponTimer=.1;step(first,.1);assert.equal(first.weaponChoices.length,1);
});
test('同一武器选择每个队友独立获得一次，切换不升级，选当前武器升一级',()=>{
 const s=quiet(['a','b']);s.players.forEach(p=>{p.x=100;p.y=450;});
 s.weaponChoices=[{id:100,y:449,options:{a:{left:'rifle',right:'rail'},b:{left:'rail',right:'rifle'}},picked:[]}];step(s,.01);
 assert.equal(weaponLevel(s.players[0]),2);assert.equal(s.players[1].weapon,'rail');assert.equal(weaponLevel(s.players[1]),1);assert.deepEqual(s.weaponChoices[0].picked,['a','b']);step(s,.01);assert.equal(weaponLevel(s.players[0]),2);
 equipWeapon(s.players[0],'rail');equipWeapon(s.players[0],'rifle');assert.equal(weaponLevel(s.players[0]),2);
});
test('通关保留当前武器，失败重开恢复步枪，非法武器不改变状态',()=>{
 const s=createState();equipWeapon(s.players[0],'rail');s.status='won';const next=advanceState(s);assert.equal(next.players[0].weapon,'rail');next.status='lost';assert.equal(advanceState(next).players[0].weapon,'rifle');assert.throws(()=>equipWeapon(s.players[0],'bad'));assert.equal(s.players[0].weapon,'rail');
});
test('双人高人数三类武器各持续5分钟，子弹和爆炸数量保持有界',()=>{
 for(const w of weaponTypes){const s=quiet(['a','b']);s.spawn=0;s.players.forEach(p=>{p.masteryCooldown=0;equipWeapon(p,w.id);equipWeapon(p,w.id);equipWeapon(p,w.id);p.crew=115;p.rate=60;p.damage=50;});let peak=0;
  for(let i=0;i<9000;i++){s.players.forEach(p=>p.hp=1e50);step(s,1/30);peak=Math.max(peak,s.bullets.length);assert.ok(s.effects.length<=80);}
  assert.ok(peak<1000);assert.equal(s.status,'playing');const check=value=>{if(typeof value==='number')assert.ok(Number.isFinite(value));else if(value&&typeof value==='object')Object.values(value).forEach(check);};check(s);
 }
});


test('每种武器重复拾取升至3级，切换保留等级，通关深拷贝、失败重置',()=>{
 const s=createState(),p=s.players[0];
 for(const id of ['rifle','missile','rail']){if(id!=='rifle')equipWeapon(p,id);assert.equal(weaponLevel(p,id),1);equipWeapon(p,id);assert.equal(weaponFor(p).level,2);equipWeapon(p,id);equipWeapon(p,id);assert.equal(weaponFor(p).level,3);}
 equipWeapon(p,'rifle');assert.equal(weaponFor(p).level,3);s.status='won';const next=advanceState(s);assert.deepEqual(next.players[0].weaponLevels,p.weaponLevels);assert.notEqual(next.players[0].weaponLevels,p.weaponLevels);next.players[0].weaponLevels.rail=1;assert.equal(p.weaponLevels.rail,3);next.status='lost';assert.deepEqual(advanceState(next).players[0].weaponLevels,{rifle:1,missile:0,rail:0});
});
test('三级轨道枪实际贯穿5个目标，第6个不受伤；子弹保留发射时等级',()=>{
 for(const level of [1,2,3]){const s=quiet(),p=s.players[0];p.x=170;p.y=665;equipWeapon(p,'rail');for(let i=1;i<level;i++)equipWeapon(p,'rail');s.enemies=Array.from({length:6},(_,i)=>enemy(100+i,170,550-i*20,10000));const b=fireVolley(p)[0];b.y=575;s.bullets=[b];equipWeapon(p,'rifle');{p.shot=99999;p.masteryCooldown=99999;};step(s,.2);assert.equal(s.enemies.filter(e=>e.hp<10000).length,level+2);assert.equal(s.enemies[level+2].hp,10000);assert.equal(s.bullets.length,0);}
});
test('导弹各级爆炸范围75/95/115，命中范围和特效一致，越界目标不受伤',()=>{
 for(const [level,radius] of [[1,75],[2,95],[3,115]]){const s=quiet(),p=s.players[0];p.x=170;p.y=665;equipWeapon(p,'missile');for(let i=1;i<level;i++)equipWeapon(p,'missile');s.enemies=[enemy(100,170,550,10000),enemy(101,170+radius,550,10000),enemy(102,171+radius,550,10000)];const b=fireVolley(p)[0];b.y=570;s.bullets=[b];step(s,.05);assert.ok(s.enemies[1].hp<10000);assert.equal(s.enemies[2].hp,10000);assert.equal(s.effects.find(e=>e.kind==='explosion').radius,radius);}
});
test('步枪升级保留直射弹道，增加2/4发低伤侧翼，攻速攻击加成与发射预算正确',()=>{
 for(const id of ['rifle','rail','missile'])for(const level of [1,2,3])for(const crew of [1,15,80,1000000])for(const spread of [0,8]){
  const p=createState(['solo'],1,'endless').players[0];Object.assign(p,{weapon:id,weaponLevels:{[id]:level},crew,rate:120,spreadTime:spread});
  const bullets=fireVolley(p),rate=firingRate(p),up=level-1,base=weaponTypes.find(w=>w.id===id),extra=id==='rifle'?.08*up:0;
  const expected=p.damage*squadPower(p)*p.rate*base.power*(1+.05*up)*(1+.04*up)*(1+extra+(spread?.15:0));
  assert.ok(Math.abs(bullets.reduce((sum,b)=>sum+b.damage,0)*rate/expected-1)<1e-10);assert.ok(bullets.length*rate<=160+1e-8);assert.ok(bullets.length<=84);
  assert.equal(bullets.filter(b=>b.vx===0).length,Math.min(8,1+Math.floor((crew-1)/2))*firingRows(p));
 }
 const p=createState().players[0];const before=fireVolley(p);equipWeapon(p,'rifle');const straight=fireVolley(p).filter(b=>b.vx===0);assert.deepEqual(straight.map(b=>b.x),before.map(b=>b.x));assert.equal(fireVolley(p).filter(b=>b.vx!==0).length,2);equipWeapon(p,'rifle');assert.equal(fireVolley(p).filter(b=>b.vx!==0).length,4);
});
test('二选一预览不改变角色，升级与切换标签准确',()=>{
 const s=quiet(),p=s.players[0],before=structuredClone(p),c=rollWeaponChoice(s,()=>0);assert.equal(c.options.solo.left,'rifle');assert.equal(c.options.solo.right,'missile');
 const preview=weaponPickupPreview(p,'rifle');assert.equal(preview.level,2);assert.equal(preview.action,'升一级');assert.deepEqual(p,before);
 equipWeapon(p,'rail');equipWeapon(p,'rail');const switchBack=weaponPickupPreview(p,'rifle');assert.equal(switchBack.level,1);assert.equal(switchBack.action,'切换武器');
});
test('轨道枪每次穿透少10个百分点，第五个起维持60%，跨帧命中保持计数',()=>{
 assert.deepEqual([0,1,2,3,4,10].map(railDamageMultiplier),[1,.9,.8,.7,.6,.6]);const s=quiet();s.enemies=Array.from({length:5},(_,i)=>enemy(100+i,170,550-i*25,100));s.bullets=[{x:170,y:575,owner:'solo',weapon:'rail',speed:950,damage:50,pierce:5}];for(let i=0;i<4;i++)step(s,.04);assert.deepEqual(s.enemies.map(e=>e.hp),[50,55,60,65,70]);
});
function master(s,id){const p=s.players[0];p.weapon=id;p.weaponLevels[id]=3;p.masteryCooldown=0;return p;}
test('满级步枪狙击当前生命最高的可见敌人，冷却内不重复，切枪不重置冷却',()=>{
 const s=quiet(),p=master(s,'rifle');s.enemies=[enemy(101,80,300,1000),enemy(102,350,500,3000),enemy(103,200,-30,10000)];const damage=weaponDps(p)*1.8;step(s,.01);assert.equal(s.enemies[1].hp,3000-damage);assert.equal(s.enemies[0].hp,1000);assert.equal(s.enemies[2].hp,10000);const hp=s.enemies[1].hp;step(s,.2);assert.equal(s.enemies[1].hp,hp);equipWeapon(p,'missile');equipWeapon(p,'rifle');assert.ok(p.masteryCooldown>3);
});
test('满级导弹锁定最接近底线的怪物并处决，其他怪仅受有限溅射',()=>{
 const s=quiet(),p=master(s,'missile');p.x=240;p.y=600;s.enemies=[enemy(101,240,700,1e8,15),enemy(102,260,680,1e8,15),enemy(103,240,300,1e8)];step(s,.01);assert.equal(s.bullets.find(b=>b.finisher).targetId,101);for(let i=0;i<30;i++)step(s,.01);assert.ok(!s.enemies.some(e=>e.id===101));assert.equal(p.kills,1);assert.ok(s.enemies.find(e=>e.id===102).hp>9e7);assert.equal(s.enemies.find(e=>e.id===103).hp,1e8);
});
test('满级处决导弹不能秒杀Boss，靶子提前死亡时导弹消失',()=>{
 const s=quiet(),p=master(s,'missile');p.x=240;p.y=665;s.enemies=[{...enemy(101,240,300,1e8,48),boss:true}];for(let i=0;i<100;i++)step(s,.01);assert.ok(s.enemies[0].hp>9e7);assert.ok(s.enemies[0].hp<1e8);
 const t=quiet();master(t,'missile');t.enemies=[enemy(101,80,300,10000)];step(t,.01);t.enemies[0].hp=0;step(t,.01);assert.equal(t.bullets.length,0);
});
test('满级轨道枪扫射最密集纵列，偏离列的敌人不受伤，冷却生效',()=>{
 const s=quiet(),p=master(s,'rail');s.enemies=[enemy(100,90,300,10000),...Array.from({length:4},(_,i)=>enemy(101+i,340,200+i*90,10000))];step(s,.01);assert.equal(s.enemies[0].hp,10000);assert.equal(s.enemies.filter(e=>e.hp<10000).length,4);assert.ok(s.effects.some(e=>e.kind==='beam'&&e.x===340));const hp=s.enemies.map(e=>e.hp);step(s,.2);assert.deepEqual(s.enemies.map(e=>e.hp),hp);
});

test('联机处决导弹采用服务器轨迹，不按普通向上弹道错误外推',()=>{
 const s=quiet(),b={x:240,y:700,owner:'solo',weapon:'missile',finisher:true,speed:1200};s.bullets=[b];const shown=presentation(null,s,1,{x:240,y:665},'solo',.1);assert.deepEqual(shown.bullets[0],b);assert.notEqual(shown.bullets[0],b);
});


test('高攻速优先连续射击，人数跨行阈值不再降低频率，生成预算保持160',()=>{
 for(const id of ['rifle','rail','missile'])for(const level of [1,3])for(const spread of [0,999]){
  let previous=0;for(const rate of [3,6,10,15,20,25,30,50,100]){
   const p=createState(['solo'],1,'endless').players[0];Object.assign(p,{weapon:id,weaponLevels:{[id]:level},rate,spreadTime:spread,crew:15});const frequency=firingRate(p);assert.ok(frequency>=previous);previous=frequency;
   for(const crew of [15,16,31,32,48,64,80,1000000]){p.crew=crew;assert.equal(firingRate(p),frequency);assert.ok(fireVolley(p).length*frequency<=160+1e-8);}
  }
 }
 const p=createState().players[0];p.crew=80;p.rate=25;assert.equal(firingRate(p),20);assert.equal(firingRows(p),1);
});
test('30Hz与60Hz实际执行发射，20以上继续提高输出，合并行数不丢伤害',()=>{
 for(const hz of [30,60])for(const id of ['rifle','rail','missile'])for(const crew of [15,32,80]){
  let previousDps=0;for(const rate of [20,25,30]){
   const s=quiet(),p=s.players[0];Object.assign(p,{weapon:id,weaponLevels:{[id]:1},crew,rate,shot:0});let total=0,volleys=0;
   for(let frame=0;frame<hz*10;frame++){step(s,1/hz);if(s.bullets.length)volleys++;total+=s.bullets.reduce((n,b)=>n+b.damage,0);s.bullets=[];}
   const expected=weaponDps(p);assert.ok(Math.abs(total/10/expected-1)<.015,`${hz}Hz ${id} crew=${crew} rate=${rate}: ${total/10} vs ${expected}`);assert.ok(total/10>previousDps);previousDps=total/10;assert.ok(Math.abs(volleys/10-firingRate(p))<=.11);
  }
 }
});
test('攻速提升立即按剩余周期比例调整等待，不遗留原来的长间隔',()=>{
 const s=quiet(),p=s.players[0];p.rate=3;p.shot=.25;p.fireInterval=1/3;p.rate=20;step(s,.04);assert.ok(s.bullets.length>0);assert.equal(p.fireInterval,.05);
});
