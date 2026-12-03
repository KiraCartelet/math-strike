import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,step,applyBuff,player,rollBuff,rollGate,volleyColumns,squadOffsets} from '../src/simulation.js';
test('四类增益正确计算并限制无限成长',()=>{const p=player('a');applyBuff(p,{kind:'crew',value:2});assert.equal(p.crew,3);applyBuff(p,{kind:'damage',value:1.5});assert.equal(p.damage,15);applyBuff(p,{kind:'rate',value:30});assert.ok(Math.abs(p.rate-3.9)<1e-10);applyBuff(p,{kind:'shield',value:20});assert.equal(p.shield,.2);for(let i=0;i<100;i++){for(const k of ['crew','damage','rate','shield'])applyBuff(p,{kind:k,value:({crew:2,damage:1.5,rate:30,shield:20})[k]});}assert.equal(p.crew,15);assert.equal(p.damage,200);assert.equal(p.rate,12);assert.equal(p.shield,.75);});
test('左右数学门按走位选择且每道门只拾取一次',()=>{const s=createState();s.players[0].x=100;s.gates=[{id:1,y:664,left:rollBuff('crew',false,()=>.4),right:rollBuff('damage',false,()=>.4)}];step(s,.01);assert.equal(s.players[0].crew,3);assert.equal(s.gates.length,0);step(s,.01);assert.equal(s.players[0].crew,3);});
test('自动射击造成命中，击杀计入共享得分',()=>{const s=createState();s.enemies=[{id:9,x:170,y:630,hp:5,maxHp:5,r:15,speed:0,boss:false,fire:1}];step(s,.01);assert.equal(s.score,50);assert.equal(s.players[0].kills,1);});
test('双人中一人阵亡仍可继续，两人阵亡结束',()=>{const s=createState(['a','b']);s.players[0].hp=0;step(s,.01);assert.equal(s.status,'playing');s.players[1].hp=0;step(s,.01);assert.equal(s.status,'lost');});
test('Boss 在40秒出现，击败后获胜',()=>{const s=createState();s.time=40;step(s,.01);assert.equal(s.enemies.filter(e=>e.boss).length,1);const boss=s.enemies.find(e=>e.boss);boss.hp=1;s.bullets.push({x:boss.x,y:boss.y+6.5,owner:'solo',damage:10,v:0});step(s,.01);assert.equal(s.status,'won');});
test('非法位置不会污染角色坐标，合法位置限制边界',()=>{const s=createState();step(s,.01,{solo:{x:NaN,y:Infinity}});assert.equal(s.players[0].x,170);step(s,.01,{solo:{x:-500,y:5000}});assert.equal(s.players[0].x,53);assert.equal(s.players[0].y,735);});

test('随机攻速的文案与实际增益一致',()=>{for(const r of [0,.2,.5,.8,.999]){const buff=rollBuff('rate',false,()=>r);assert.equal(buff.label,`攻速 +${buff.value}%`);const p=player('a'),before=p.rate;applyBuff(p,buff);assert.ok(Math.abs(p.rate/before-(1+buff.value/100))<1e-10);}});
test('敌人按时间平滑成长，开局无精英，后续关卡温和递增',async()=>{const {difficulty}=await import('../src/simulation.js');const early=difficulty(1,0),late=difficulty(1,40);assert.equal(early.normalHp,18);assert.equal(early.eliteChance,0);assert.equal(difficulty(1,11.9).eliteChance,0);assert.equal(late.normalHp,79);let prev=early;for(let t=1;t<=40;t++){const d=difficulty(1,t);assert.ok(d.normalHp>=prev.normalHp);assert.ok(d.eliteHp>=prev.eliteHp);assert.ok(d.normalSpeed>=prev.normalSpeed);assert.ok(d.eliteSpeed>=prev.eliteSpeed);assert.ok(d.spawnInterval<=prev.spawnInterval);assert.ok(d.eliteChance>=prev.eliteChance);prev=d;}assert.equal(difficulty(2,0).normalHp,21);assert.ok(difficulty(1,40,2).normalHp>late.normalHp);assert.ok(difficulty(1,40,2).spawnInterval<late.spawnInterval);});
test('新刷出的敌人使用当前阶段属性，玩家成长不会使敌人立即追涨',()=>{const s=createState();s.time=39;s.gate=100;step(s,.01);const late=s.enemies[0];assert.ok(late.hp>=69);const early=createState();early.gate=100;step(early,.01);assert.equal(early.enemies[0].hp,18);assert.equal(early.enemies[0].r,15);for(let i=0;i<10;i++)applyBuff(early.players[0],{kind:'damage',value:1.5});early.spawn=0;step(early,.01);assert.equal(early.enemies[1].hp,18);});
test('首道增益门提前且只给输出成长选项',()=>{const s=createState();s.time=.99;s.gate=.01;step(s,.02);assert.equal(s.gates.length,1);assert.ok(s.gates[0].y>=250);assert.deepEqual([s.gates[0].left.kind,s.gates[0].right.kind].sort(),['crew','damage']);assert.ok(!s.gates[0].negative);});
test('Boss接触有受击保护，避免每帧扣血，保护结束后再次受伤',()=>{const s=createState();s.bossSpawned=true;s.gate=100;s.players[0].x=240;s.enemies=[{id:9,x:240,y:665,hp:9999,maxHp:9999,r:48,speed:0,damage:24,boss:true,fire:100}];step(s,1/30);assert.equal(s.players[0].hp,76);for(let i=0;i<10;i++)step(s,1/30);assert.equal(s.players[0].hp,76);s.players[0].hurtCooldown=0;s.enemies[0].x=240;s.time=0;step(s,1/30);assert.equal(s.players[0].hp,52);});

test('随机正收益数值有变化且在规定范围内',()=>{
 const ranges={crew:[1,3],damage:[1.15,1.65],rate:[15,50],shield:[8,20]};
 for(const [kind,[min,max]] of Object.entries(ranges)){
  const values=new Set();for(let i=0;i<100;i++){const b=rollBuff(kind,false,()=>i/100);assert.ok(b.value>=min&&b.value<=max);assert.equal(b.negative,false);values.add(b.value);}
  assert.ok(values.size>=3);
 }
});
test('风险门只在中段出现，每关至多一次，前后必有正向成长',()=>{
 for(const time of [1,7,13,31,37]){const s=createState();s.gateCount=4;s.time=time;assert.equal(rollGate(s,()=>0).negative,false);}
 const s=createState();s.gateCount=3;s.time=19;const g=rollGate(s,()=>0);
 assert.equal(g.negative,true);assert.equal(g.left.negative,true);assert.equal(g.right.negative,true);assert.notEqual(g.left.kind,g.right.kind);
 assert.equal(s.penaltyCount,1);s.time=25;assert.equal(rollGate(s,()=>0).negative,false);
});
test('风险选项精确扣除标示比例且不扣生命或人数',()=>{
 const p=player('a');p.crew=7;p.damage=50;p.rate=6;const b=rollBuff('damage',true,()=>.9);
 const initial=p.damage;applyBuff(p,b);assert.ok(Math.abs(p.damage-initial*(1-b.value/100))<1e-10);
 const speed=rollBuff('rate',true,()=>.5);applyBuff(p,speed);assert.ok(Math.abs(p.rate-6*(1-speed.value/100))<1e-10);
 assert.equal(p.crew,7);assert.equal(p.hp,100);
 for(let i=0;i<100;i++){applyBuff(p,b);applyBuff(p,speed);}assert.equal(p.damage,6);assert.equal(p.rate,2);
});
test('人数成长增加真实弹道列数，保持每人输出贡献且在赛道内',()=>{
 let last=0;for(let crew=1;crew<=15;crew++){
  const s=createState();s.players[0].crew=crew;s.players[0].x=-100;s.spawn=999;s.gate=999;
  step(s,.01,{solo:{x:0,y:665}});const bullets=s.bullets;
  assert.equal(bullets.length,volleyColumns(crew));assert.ok(bullets.length>=last);last=bullets.length;
  assert.equal(new Set(bullets.map(b=>b.x)).size,bullets.length);
  assert.ok(bullets.every(b=>b.x>=53&&b.x<=427));
  assert.ok(Math.abs(bullets.reduce((sum,b)=>sum+b.damage,0)-crew*10)<1e-9);
  const offsets=squadOffsets(crew);assert.equal(offsets.length,crew);assert.equal(new Set(offsets.map(o=>`${o.x},${o.y}`)).size,crew);
 }
 assert.equal(volleyColumns(1),1);assert.equal(volleyColumns(3),2);assert.equal(volleyColumns(15),8);
});
test('随机门序列持续带来净成长且风险频率受控（固定种子）',()=>{
 let penalties=0,minimumPower=Infinity,total=0;
 for(let seed=1;seed<=500;seed++){
  let n=seed;const rng=()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;};
  const s=createState(),p=s.players[0];let negativeCount=0;
  for(const time of [1,7,13,19,25,31,37]){
   s.time=time;const g=rollGate(s,rng);if(g.negative)negativeCount++;
   // 比较较保守的随机选边，验证总体分布而非只选最优项。
   applyBuff(p,rng()<.5?g.left:g.right);
  }
  const power=p.damage*p.rate*p.crew;minimumPower=Math.min(minimumPower,power);total+=power;
  assert.ok(negativeCount<=1);penalties+=negativeCount;
 }
 assert.ok(minimumPower>30);assert.ok(total/500>120);assert.ok(penalties>100&&penalties<250);
});
