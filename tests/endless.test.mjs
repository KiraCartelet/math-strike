import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,step,applyBuff,advanceState,difficulty,fireVolley,squadOffsets,squadPower,rollGate,rollBuff,buffPreview,defenseMultiplier,firingRate} from '../src/simulation.js';
import {presentation,position} from '../src/network.js';
test('无尽每分钟刷Boss，击杀不结算，失败重开仍为无尽',()=>{
 const s=createState(['a','b'],1,'endless');s.players.forEach(p=>p.shot=999);
 s.time=59.9;step(s,.05);assert.equal(s.enemies.some(e=>e.boss),false);step(s,.05);step(s,.001);
 const boss=s.enemies.find(e=>e.boss);assert.ok(boss);s.bullets=[{x:boss.x,y:boss.y+6.5,owner:'a',damage:1e9}];step(s,.01);
 assert.equal(s.status,'playing');assert.equal(s.bossKills,1);
 s.time=119.99;step(s,.02);assert.equal(s.enemies.filter(e=>e.boss).length,1);assert.equal(s.nextBoss,180);
 s.status='lost';const retry=advanceState(s);assert.equal(retry.mode,'endless');assert.equal(retry.time,0);assert.equal(retry.players[0].endless,true);
});
test('满额强化储存，突破释放储存收益并清除失败局的储存',()=>{
 const s=createState(['solo'],1,'endless'),p=s.players[0];
 for(let i=0;i<100;i++){applyBuff(p,{kind:'damage',value:1.5});applyBuff(p,{kind:'rate',value:30});}
 assert.equal(p.damage,40);assert.equal(p.rate,6);const a=p.damageGrowth,b=p.rateGrowth;assert.ok(a>0&&b>0);
 applyBuff(p,rollBuff('damageCap'));applyBuff(p,rollBuff('rateCap'));
 assert.equal(p.damage,60);assert.equal(p.rate,7.5);assert.ok(p.damageGrowth<a&&p.rateGrowth<b);assert.ok(p.damageGrowth>=0&&p.rateGrowth>=0);
 s.status='lost';const fresh=advanceState(s).players[0];assert.equal(fresh.damageCap,40);assert.equal(fresh.rateCap,6);assert.equal(fresh.damageGrowth,0);assert.equal(fresh.rateGrowth,0);
});

test('攻击和攻速按当前值占上限比例递减，突破后同一成长恢复更高收益',()=>{
 for(const [kind,cap] of [['damage',40],['rate',6]]){
  const buff={kind,value:kind==='damage'?1.65:50};let prev=Infinity;
  for(const ratio of [.4,.55,.7,.9]){const p=createState(['solo'],1,'endless').players[0];p[kind]=cap*ratio;const before=p[kind];applyBuff(p,buff);const gain=p[kind]-before;assert.ok(gain>0&&gain<prev);prev=gain;}
  const p=createState(['solo'],1,'endless').players[0];p[kind]=cap*.75;const q={...p};applyBuff(q,buff);const oldGain=q[kind]-p[kind];
  applyBuff(p,rollBuff(kind+'Cap'));const before=p[kind];applyBuff(p,buff);assert.ok(p[kind]-before>oldGain);
  const current=p[kind];applyBuff(p,{kind,value:10,negative:true});assert.equal(p[kind],current);
 }
});

test('突破门按固定节奏提供两种上限选择，主标题显示随机成长值',()=>{
 const s=createState(['solo'],1,'endless');let breaks=0;
 for(let i=0;i<30;i++){s.time=1+i*6;const g=rollGate(s,()=>.5);if(g.breakthrough){breaks++;assert.deepEqual([g.left.kind,g.right.kind].sort(),['critDamageCap','rateCap']);assert.equal(g.negative,false);}}
 assert.equal(breaks,5);
 const campaign=createState();campaign.time=55;campaign.gateCount=9;assert.equal(rollGate(campaign,()=>.5).breakthrough,false);
 assert.equal(rollBuff('damage',false,()=>.5,'endless').label,'攻击成长 +60');assert.ok(!rollBuff('rate',false,()=>.5,'endless').label.includes('%'));
 s.time=30;s.gateCount=4;assert.equal(rollGate(s,()=>0).negative,false);
});
test('15人以后人数输出递减，高攻速依旧折算且画面实体有界',()=>{
 const s=createState(['solo'],1,'endless'),p=s.players[0];p.crew=15;assert.equal(squadPower(p),15);p.crew=115;assert.equal(squadPower(p),25);
 applyBuff(p,{kind:'rateCap',value:24});for(let i=0;i<30;i++)applyBuff(p,{kind:'rate',value:50});assert.ok(Math.abs(p.rate-30)<1e-9);
 assert.equal(squadOffsets(p.crew).length,15);const bullets=fireVolley(p);assert.ok(bullets.length<=60);
 assert.ok(Math.abs(bullets.reduce((n,b)=>n+b.damage,0)/(p.damage*squadPower(p)*p.rate/firingRate(p))-1)<1e-10);
 step(s,.01,{solo:{x:0,y:999}});assert.ok(p.y>=450);
 const a=difficulty(1,60,1,'endless'),b=difficulty(1,600,1,'endless');assert.ok(b.normalHp>a.normalHp&&b.damageScale>a.damageScale);assert.equal(b.eliteShoots,true);
});
test('吸血按实际伤害计算，过量伤害不回血，不能复活或超过恢复预算',()=>{
 const s=createState(),p=s.players[0];s.spawn=s.gate=s.itemTimer=999;p.shot=999;p.hp=50;p.healBudget=8;
 for(let i=0;i<100;i++)applyBuff(p,{kind:'lifesteal',value:3});assert.equal(p.lifesteal,.15);
 const hit=(hp,damage)=>{s.enemies=[{id:999,x:p.x,y:600,hp,maxHp:hp,r:15,speed:0,boss:false}];s.bullets=[{x:p.x,y:606.5,owner:p.id,damage}];step(s,.01);};
 hit(10,10000);assert.equal(p.hp,51.5);p.healBudget=8;hit(1000,1000);assert.equal(p.hp,59.5);
 p.hp=0;hit(1000,1000);assert.equal(p.hp,0);
});
test('漏怪独立扣血，不受碰撞无敌时间保护，精英惩罚更大',()=>{
 for(const [r,damage] of [[15,14],[23,24]]){const s=createState(),p=s.players[0];p.hurtCooldown=1;p.shot=999;s.spawn=s.gate=999;
 s.enemies=[{id:99,x:400,y:826,hp:100,maxHp:100,r,speed:0,boss:false}];step(s,.01);assert.equal(p.hp,100-damage);}
});
test('本地即时显示、远端插值均不修改服务器状态，超大队伍坐标合法',()=>{
 const a=createState(['a','b']),b=structuredClone(a);b.players[1].x=410;
 const shown=presentation(a,b,.5,{x:350,y:700},'a');assert.equal(shown.players[0].x,350);assert.equal(b.players[0].x,170);assert.equal(shown.players[1].x,360);
 b.players[0].crew=1e10;const pos=position(b.players[0],{x:-100,y:999});assert.equal(pos.y,660);assert.ok(pos.x>=53);
});
test('30分钟双人高成长模拟，实体与数据有界且无NaN',t=>{
 let n=42;t.mock.method(Math,'random',()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296));
 const s=createState(['a','b'],1,'endless');let maxBullets=0,maxEnemies=0;
 for(let i=0;i<30*60*30;i++){
  s.players.forEach(p=>{p.hp=1e50;if(i%180===0){applyBuff(p,{kind:'crew',value:3});applyBuff(p,{kind:'damage',value:1.35});applyBuff(p,{kind:'rate',value:20});}});
  step(s,1/30);maxBullets=Math.max(maxBullets,s.bullets.length);maxEnemies=Math.max(maxEnemies,s.enemies.length);
 }
 assert.equal(s.status,'playing');assert.ok(s.nextBoss>=1800);assert.ok(maxBullets<1000);assert.ok(maxEnemies<200);
 assert.ok(!JSON.stringify(s).includes('null'));assert.ok(s.players.every(p=>Number.isFinite(p.hp)&&Number.isFinite(p.damage)&&p.y>=450));
});

test('100个固定种子首关挂机均无法通关',t=>{
 let n=1;t.mock.method(Math,'random',()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296));
 for(let seed=1;seed<=100;seed++){n=seed;const s=createState();s.players[0].x=240;
  while(s.status==='playing'&&s.time<150)step(s,1/30,{solo:{x:240,y:665}});
  assert.equal(s.status,'lost',`seed ${seed}`);
 }
});


test('200个固定种子选门回放，5分钟后的怪物压力增长快于构筑输出',()=>{
 const samples={3:[],5:[],10:[]};const power=p=>fireVolley(p).reduce((n,b)=>n+b.damage,0)*firingRate(p);
 for(let seed=1;seed<=200;seed++){
  let n=seed;const rng=()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
  const s=createState(['solo'],1,'endless'),p=s.players[0];
  for(let i=0;i<100;i++){
   s.time=1+i*6;const g=rollGate(s,rng);const choices=[g.left,g.right].map(buff=>{const next=structuredClone(p);applyBuff(next,buff);return {buff,score:power(next)};});
   const chosen=g.breakthrough&&choices[0].score===choices[1].score?
    choices.find(c=>c.buff.kind===(p.damage/p.damageCap>=p.rate/p.rateCap?'damageCap':'rateCap'))||choices[0]:choices.sort((a,b)=>b.score-a.score)[0];
   applyBuff(p,chosen.buff);const minute=(i+1)/10;if(samples[minute])samples[minute].push(power(p));
  }
 }
 const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
 const pressure=m=>{const d=difficulty(1,m*60,1,'endless');return d.normalHp/d.spawnInterval;};
 assert.ok(median(samples[5])/median(samples[3])<pressure(5)/pressure(3));
 assert.ok(median(samples[10])/median(samples[5])<pressure(10)/pressure(5));
});


test('强化预览与实际结算一致，按各自角色计算且不改变原属性',()=>{
 for(const buff of [{kind:'damage',value:1.65,label:'伤害强化'},{kind:'rate',value:30,label:'攻速强化'},{kind:'damage',value:10,negative:true},{kind:'rateCap',value:1,label:'攻速上限 +1'}]){
  const p=createState(['solo'],1,'endless').players[0];applyBuff(p,{kind:'damage',value:1.35});applyBuff(p,{kind:'rate',value:20});
  const original=structuredClone(p),preview=buffPreview(p,buff);assert.deepEqual(p,original);const applied=applyBuff(p,buff);
  const stat=buff.kind==='rateCap'?'rate':buff.kind;if(['damage','rate'].includes(buff.kind)&&p[stat]!==original[stat])assert.ok(preview.detail.includes(applied.split(' ').slice(1).join(' ')));
  if(p[stat]!==original[stat]){assert.ok(preview.detail.includes(original[stat].toFixed(1)));assert.ok(preview.detail.includes(p[stat].toFixed(1)));}
  if(!buff.negative&&['damage','rate'].includes(buff.kind))assert.match(preview.label,/成长/);assert.ok(!preview.detail.includes('成长'));
 }
 const a=createState(['a'],1,'endless').players[0],b=structuredClone(a);applyBuff(b,{kind:'damage',value:1.65});
 const buff={kind:'damage',value:1.65,label:'伤害强化'};assert.equal(buffPreview(a,buff).label,buffPreview(b,buff).label);assert.notEqual(buffPreview(a,buff).detail,buffPreview(b,buff).detail);
});
test('首个攻击增益保持温和，同一成长在相同上限下越接近满额收益越少',()=>{
 const buff={kind:'damage',value:1.65,label:'攻击成长 +100'};
 const p=createState(['solo'],1,'endless').players[0];applyBuff(p,buff);assert.ok(p.damage-10>=6.6&&p.damage-10<=6.7);
 let previous=Infinity;for(const attack of [10,20,30,35]){
  const q=createState(['solo'],1,'endless').players[0];q.damage=attack;
  const preview=buffPreview(q,buff);applyBuff(q,buff);const gain=q.damage-attack;assert.ok(gain>0&&gain<previous);previous=gain;
  assert.equal(preview.label,'攻击成长 +100');assert.match(preview.detail,/实际/);if(attack===30)assert.match(preview.detail,/实际 \+2.9/);
 }
 p.damage=p.damageCap;const full=buffPreview(p,buff);assert.equal(full.label,'攻击成长 +100');assert.match(full.detail,/已满.*突破/);
});

test('攻击与攻速的20到100每个整数等概率，52无重复权重且高值可出现',()=>{
 for(const kind of ['damage','rate']){
  const counts=new Map();for(let i=0;i<8100;i++){
   const buff=rollBuff(kind,false,()=>(i+.5)/8100,'endless');const grade=Number(buff.label.match(/\+(\d+)$/)[1]);
   assert.ok(Number.isInteger(grade)&&grade>=20&&grade<=100);counts.set(grade,(counts.get(grade)||0)+1);
  }
  assert.equal(counts.size,81);for(let grade=20;grade<=100;grade++)assert.equal(counts.get(grade),100);
  assert.equal([...counts].filter(([grade])=>grade>=80).reduce((n,[,count])=>n+count,0),2100);
 }
 const p=createState(['solo'],1,'endless').players[0];
 for(const kind of ['damage','rate']){const low={...p},high={...p};applyBuff(low,rollBuff(kind,false,()=>0,'endless'));applyBuff(high,rollBuff(kind,false,()=>.999999,'endless'));
  const a=(low[kind]-p[kind])/1.15,b=(high[kind]-p[kind])/1.15;if(kind==='damage'){assert.ok(a>=1.6&&a<1.7);assert.ok(b>=5.7&&b<5.9);}else{assert.ok(a>.2&&a<.3);assert.ok(b>.95&&b<1.05);}
 }
});

test('未满额时突破也立即增加攻击3或攻速0.3，后续强化不会覆盖增量',()=>{
 for(const [kind,stat,bonus] of [['damageCap','damage',3],['rateCap','rate',.3]]){
  const p=createState(['solo'],1,'endless').players[0],buff=rollBuff(kind),before=p[stat],oldCap=p[kind];
  assert.equal(buff.value,kind==='damageCap'?20:1.5);assert.equal(buff.label,`${stat==='damage'?'伤害':'攻速'}上限 +${buff.value}`);
  const preview=buffPreview(p,buff),message=applyBuff(p,buff);assert.ok(Math.abs(p[stat]-before-bonus)<1e-9);assert.equal(p[kind],oldCap+buff.value);assert.match(preview.detail,/实际/);assert.ok(message.includes(' +'+bonus.toFixed(1)));
  const actual=p[stat];applyBuff(p,{kind:stat,value:stat==='damage'?1.15:15});assert.ok(p[stat]>actual);
 }
});
test('接近满额和有储存成长时，突破释放成长且不超过新上限',()=>{
 for(const [kind,stat] of [['damageCap','damage'],['rateCap','rate']]){
  const p=createState(['solo'],1,'endless').players[0];for(let i=0;i<100;i++)applyBuff(p,{kind:stat,value:stat==='damage'?1.65:50});
  const before=p[stat];applyBuff(p,rollBuff(kind));assert.ok(p[stat]>before);assert.ok(p[stat]<=p[kind]+1e-9);
 }
});


test('同一当前攻击在更高上限下恢复成长速度，相同比例保留相对收益',()=>{
 const base=createState(['solo'],1,'endless').players[0];base.damage=30;const buff={kind:'damage',value:1.65};
 const a={...base},b={...base,damageCap:80};applyBuff(a,buff);applyBuff(b,buff);assert.ok(b.damage-30>(a.damage-30)*2);
 const c={...base,damage:20},d={...base,damage:40,damageCap:80};applyBuff(c,buff);applyBuff(d,buff);assert.ok(Math.abs((c.damage-20)/40-(d.damage-40)/80)<1e-10);
});
test('无尽减伤同时增加生命、回复与有限火力，满额不能反复刷生命或复活',()=>{
 const p=createState(['solo'],1,'endless').players[0];p.hp=50;const buff=rollBuff('shield',false,()=>.999,'endless');
 const preview=buffPreview(p,buff);assert.match(preview.detail,/生命.*火力/);applyBuff(p,buff);assert.equal(p.shield,.2);assert.equal(p.maxHp,116);assert.equal(p.hp,66);assert.ok(Math.abs(defenseMultiplier(p)-1.12)<1e-10);
 const total=fireVolley(p).reduce((n,b)=>n+b.damage,0);assert.ok(Math.abs(total-11.2)<1e-10);
 for(let i=0;i<10;i++)applyBuff(p,buff);assert.equal(p.shield,.75);assert.equal(p.maxHp,160);assert.ok(Math.abs(defenseMultiplier(p)-1.45)<1e-10);
 const hp=p.maxHp;applyBuff(p,buff);assert.equal(p.maxHp,hp);p.hp=0;const dead=createState(['solo'],1,'endless').players[0];dead.hp=0;applyBuff(dead,buff);assert.equal(dead.hp,0);
});
test('10分钟满减伤仍可承受两次Boss碰撞级伤害，第三次及连续漏精英会失败',()=>{
 const make=()=>{const s=createState(['solo'],1,'endless');s.time=600;s.spawn=s.gate=s.itemTimer=999;const p=s.players[0];p.shot=999;for(let i=0;i<4;i++)applyBuff(p,{kind:'shield',value:20});return s;};
 const s=make(),p=s.players[0],damage=32*difficulty(1,600,1,'endless').damageScale;assert.ok(damage*.25>50&&damage*.25<60);
 for(let i=0;i<2;i++){p.hurtCooldown=0;s.bullets=[{x:p.x,y:p.y,v:0,owner:'enemy',damage}];step(s,.01);}
 assert.ok(p.hp>0);assert.equal(s.status,'playing');p.hurtCooldown=0;s.bullets=[{x:p.x,y:p.y,v:0,owner:'enemy',damage}];step(s,.01);assert.equal(s.status,'lost');
 const leaking=make();leaking.enemies=Array.from({length:10},(_,i)=>({id:100+i,x:400,y:826,hp:100,maxHp:100,r:23,speed:0,boss:false,fire:999}));step(leaking,.01);assert.equal(leaking.status,'lost');
});


test('240秒前曲线保持，300秒后血量平滑增长并显著缓和，无突跳或停涨',()=>{
 const at=t=>difficulty(1,t,1,'endless');
 assert.equal(at(180).normalHp,972);assert.equal(at(240).normalHp,2243);assert.equal(at(240).bossHp,32602);
 const five=at(300),six=at(360),ten=at(600);
 assert.ok(five.normalHp>=3500&&five.normalHp<4000);assert.ok(five.bossHp<55000);
 assert.ok(six.normalHp/five.normalHp<1.65);assert.ok(six.bossHp/five.bossHp<1.65);
 assert.ok(ten.bossHp>900000&&ten.bossHp<1100000);assert.ok(ten.bossHp>six.bossHp);
 for(let t=241;t<=1200;t++){const a=at(t-1),b=at(t);assert.ok(b.normalHp>=a.normalHp&&b.bossHp>=a.bossHp);assert.ok(b.bossHp/a.bossHp<1.015);}
 for(const t of [299.99,300,300.01])assert.ok(Math.abs(at(t).bossHp-five.bossHp)/five.bossHp<.001);
 assert.ok(difficulty(1,600,2,'endless').bossHp>ten.bossHp);
});
