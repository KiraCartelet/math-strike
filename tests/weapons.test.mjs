import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,step,fireVolley,combatColumns,volleyRows,firingRate,squadPower,weaponTypes,equipWeapon,rollWeaponDrop,advanceState,defenseMultiplier,weaponFor,weaponLevel,weaponPickupPreview} from '../src/simulation.js';
const quiet=(ids=['solo'])=>{const s=createState(ids,1,'endless');s.spawn=s.gate=s.itemTimer=s.weaponTimer=99999;s.players.forEach(p=>p.shot=99999);return s;};
const enemy=(id,x,y,hp=100,r=5)=>({id,x,y,hp,maxHp:hp,r,speed:0,boss:false,fire:999});
test('列数封顶后随人数增加行数，超高人数仍增加输出且发射预算有界',()=>{
 for(const [crew,rows] of [[1,1],[15,1],[16,2],[31,2],[32,3],[48,4],[64,5],[80,6],[1000000,6]]){
  const p=createState(['solo'],1,'endless').players[0];p.crew=crew;p.rate=120;
  assert.equal(volleyRows(crew),rows);const bullets=fireVolley(p);assert.equal(bullets.length,combatColumns(p)*rows);
  assert.equal(new Set(bullets.map(b=>b.y)).size,rows);assert.ok(bullets.length*firingRate(p)<=160+1e-8);
  assert.ok(bullets.length<=60);assert.ok(Math.abs(bullets.reduce((n,b)=>n+b.damage,0)*firingRate(p)/(p.damage*squadPower(p)*p.rate)-1)<1e-10);
 }
});
test('三种武器的主目标预算、散射与限时强化不会随弹幕行数重复放大',()=>{
 for(const w of weaponTypes)for(const crew of [1,15,16,80,10000]){
  const p=createState(['solo'],1,'endless').players[0];Object.assign(p,{crew,rate:50,shield:.5,spreadTime:8,powerTime:8});if(w.id!=='rifle')equipWeapon(p,w.id);
  const bullets=fireVolley(p),dps=bullets.reduce((n,b)=>n+b.damage,0)*firingRate(p);
  assert.ok(Math.abs(dps/(p.damage*squadPower(p)*defenseMultiplier(p)*p.rate*w.power*1.15*1.5)-1)<1e-10);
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
 assert.deepEqual(s.enemies.map(e=>e.hp),[50,65,75.5,100]);assert.equal(s.bullets.length,0);
});
test('同一穿透弹不能每帧重复伤害同一敌人，快速子弹用扫掠检测防止穿模',()=>{
 const s=quiet();s.enemies=[enemy(101,170,550,1000,20)];s.bullets=[{x:170,y:570,owner:'solo',weapon:'rail',speed:100,damage:50}];step(s,.05);assert.equal(s.enemies[0].hp,950);step(s,.05);assert.equal(s.enemies[0].hp,950);
 const fast=quiet();fast.enemies=[enemy(102,170,550,100)];fast.bullets=[{x:170,y:650,owner:'solo',weapon:'rifle',speed:2000,damage:20}];step(fast,.1);assert.equal(fast.enemies[0].hp,80);
});
test('首次12秒保证出现随机新武器箱，随后有概率及三次保底且场上至多一个',t=>{
 t.mock.method(Math,'random',()=>.99);const s=quiet();s.weaponTimer=.01;step(s,.01);assert.equal(s.items.length,1);assert.equal(s.items[0].kind,'weapon');assert.notEqual(s.items[0].weapon,'rifle');
 s.weaponTimer=0;step(s,.01);assert.equal(s.items.length,1);s.items=[];
 for(let i=0;i<2;i++){s.weaponTimer=0;step(s,.01);assert.equal(s.items.length,0);}s.weaponTimer=0;step(s,.01);assert.equal(s.items.length,1);
 const first=createState();first.time=11.9;first.weaponTimer=.1;step(first,.1);assert.ok(first.items.some(i=>i.kind==='weapon'));
});
test('武器随机池会提供导弹和轨道枪，同一箱只被一个玩家拾取',()=>{
 for(const r of [0,.99]){const s=quiet();const box=rollWeaponDrop(s,()=>r);assert.equal(box.weapon,r===0?'missile':'rail');}
 const s=quiet(['a','b']);s.players.forEach(p=>{p.x=240;p.y=450;});s.items=[{id:100,x:240,y:449,kind:'weapon',weapon:'missile'}];step(s,.01);assert.equal(s.players[0].weapon,'missile');assert.equal(s.players[1].weapon,'rifle');assert.equal(s.items.length,0);
});
test('通关保留当前武器，失败重开恢复步枪，非法武器不改变状态',()=>{
 const s=createState();equipWeapon(s.players[0],'rail');s.status='won';const next=advanceState(s);assert.equal(next.players[0].weapon,'rail');next.status='lost';assert.equal(advanceState(next).players[0].weapon,'rifle');assert.throws(()=>equipWeapon(s.players[0],'bad'));assert.equal(s.players[0].weapon,'rail');
});
test('双人高人数三类武器各持续5分钟，子弹和爆炸数量保持有界',()=>{
 for(const w of weaponTypes){const s=quiet(['a','b']);s.spawn=0;s.players.forEach(p=>{equipWeapon(p,w.id);equipWeapon(p,w.id);equipWeapon(p,w.id);p.crew=115;p.rate=60;p.damage=50;});let peak=0;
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
 for(const level of [1,2,3]){const s=quiet(),p=s.players[0];p.x=170;p.y=665;equipWeapon(p,'rail');for(let i=1;i<level;i++)equipWeapon(p,'rail');s.enemies=Array.from({length:6},(_,i)=>enemy(100+i,170,550-i*20,10000));const b=fireVolley(p)[0];b.y=575;s.bullets=[b];equipWeapon(p,'rifle');p.shot=99999;step(s,.2);assert.equal(s.enemies.filter(e=>e.hp<10000).length,level+2);assert.equal(s.enemies[level+2].hp,10000);assert.equal(s.bullets.length,0);}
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
  assert.equal(bullets.filter(b=>b.vx===0).length,Math.min(8,1+Math.floor((crew-1)/2))*volleyRows(crew));
 }
 const p=createState().players[0];const before=fireVolley(p);equipWeapon(p,'rifle');const straight=fireVolley(p).filter(b=>b.vx===0);assert.deepEqual(straight.map(b=>b.x),before.map(b=>b.x));assert.equal(fireVolley(p).filter(b=>b.vx!==0).length,2);equipWeapon(p,'rifle');assert.equal(fireVolley(p).filter(b=>b.vx!==0).length,4);
});
test('武器箱能掉落当前未满级武器，预览不改变角色，升级箱双人只生效一次',()=>{
 const s=quiet(['a','b']),p=s.players[0];s.weaponDrops=1;equipWeapon(p,'rail');assert.equal(rollWeaponDrop(s,()=>0).weapon,'rifle');
 p.weapon='rifle';const before=structuredClone(p),preview=weaponPickupPreview(p,'rifle');assert.equal(preview.level,2);assert.equal(preview.action,'拾取升级');assert.deepEqual(p,before);
 s.players.forEach(p=>{p.x=240;p.y=450;});s.items=[{id:100,x:240,y:449,kind:'weapon',weapon:'rifle'}];step(s,.01);assert.equal(weaponLevel(s.players[0]),2);assert.equal(weaponLevel(s.players[1]),1);
});
