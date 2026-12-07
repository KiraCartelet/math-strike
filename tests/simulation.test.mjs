import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,step,applyBuff,player,carryStats,advanceState,difficulty,rollBuff,rollGate,volleyColumns,squadOffsets,applyItem,combatColumns,fireVolley} from '../src/simulation.js';
test('四类增益正确计算并限制无限成长',()=>{const p=player('a');applyBuff(p,{kind:'crew',value:2});assert.equal(p.crew,3);applyBuff(p,{kind:'damage',value:1.5});assert.equal(p.damage,15);applyBuff(p,{kind:'rate',value:30});assert.ok(Math.abs(p.rate-3.9)<1e-10);applyBuff(p,{kind:'shield',value:20});assert.equal(p.shield,.2);for(let i=0;i<100;i++){for(const k of ['crew','damage','rate','shield'])applyBuff(p,{kind:k,value:({crew:2,damage:1.5,rate:30,shield:20})[k]});}assert.equal(p.crew,15);assert.equal(p.damage,200);assert.equal(p.rate,12);assert.equal(p.shield,.75);});
test('左右数学门按走位选择且每道门只拾取一次',()=>{const s=createState();s.players[0].x=100;s.gates=[{id:1,y:664,left:rollBuff('crew',false,()=>.4),right:rollBuff('damage',false,()=>.4)}];step(s,.01);assert.equal(s.players[0].crew,3);assert.equal(s.gates.length,0);step(s,.01);assert.equal(s.players[0].crew,3);});
test('自动射击造成命中，击杀计入共享得分',()=>{const s=createState();s.enemies=[{id:9,x:170,y:630,hp:5,maxHp:5,r:15,speed:0,boss:false,fire:1}];step(s,.01);assert.equal(s.score,50);assert.equal(s.players[0].kills,1);});
test('双人中一人阵亡仍可继续，两人阵亡结束',()=>{const s=createState(['a','b']);s.players[0].hp=0;step(s,.01);assert.equal(s.status,'playing');s.players[1].hp=0;step(s,.01);assert.equal(s.status,'lost');});
test('Boss 在40秒出现，击败后获胜',()=>{const s=createState();s.time=40;step(s,.01);assert.equal(s.enemies.filter(e=>e.boss).length,1);const boss=s.enemies.find(e=>e.boss);boss.hp=1;s.bullets.push({x:boss.x,y:boss.y+6.5,owner:'solo',damage:10,v:0});step(s,.01);assert.equal(s.status,'won');});
test('非法位置不会污染角色坐标，合法位置限制边界',()=>{const s=createState();step(s,.01,{solo:{x:NaN,y:Infinity}});assert.equal(s.players[0].x,170);step(s,.01,{solo:{x:-500,y:5000}});assert.equal(s.players[0].x,53);assert.equal(s.players[0].y,735);});

test('随机攻速的文案与实际增益一致',()=>{for(const r of [0,.2,.5,.8,.999]){const buff=rollBuff('rate',false,()=>r);assert.equal(buff.label,`攻速 +${buff.value}%`);const p=player('a'),before=p.rate;applyBuff(p,buff);assert.ok(Math.abs(p.rate/before-(1+buff.value/100))<1e-10);}});
test('敌人按时间平滑成长，开局无精英，后续关卡温和递增',async()=>{const {difficulty}=await import('../src/simulation.js');const early=difficulty(1,0),late=difficulty(1,40);assert.equal(early.normalHp,18);assert.equal(early.eliteChance,0);assert.equal(difficulty(1,11.9).eliteChance,0);assert.equal(late.normalHp,79);let prev=early;for(let t=1;t<=40;t++){const d=difficulty(1,t);assert.ok(d.normalHp>=prev.normalHp);assert.ok(d.eliteHp>=prev.eliteHp);assert.ok(d.normalSpeed>=prev.normalSpeed);assert.ok(d.eliteSpeed>=prev.eliteSpeed);assert.ok(d.spawnInterval<=prev.spawnInterval);assert.ok(d.eliteChance>=prev.eliteChance);prev=d;}assert.equal(difficulty(2,0).normalHp,23);assert.ok(difficulty(1,40,2).normalHp>late.normalHp);assert.ok(difficulty(1,40,2).spawnInterval<late.spawnInterval);});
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
test('所有模式在任意时间与种子下只生成正向数学门',()=>{
 for(const mode of ['campaign','endless','hex'])for(const time of [1,7,13,19,25,31,37,60,120,600])for(const r of [0,.1,.21,.5,.99]){
  const s=createState(['solo'],1,mode);s.gateCount=3;s.time=time;const g=rollGate(s,()=>r);assert.equal(g.negative,false);assert.equal(g.left.negative,false);assert.equal(g.right.negative,false);assert.notEqual(g.left.kind,g.right.kind);
  for(const buff of [g.left,g.right]){const p=s.players[0],before=structuredClone(p);applyBuff(p,buff);for(const key of ['damage','rate','crew','shield','lifesteal','damageCap','rateCap','critChance','critDamage','critDamageCap'])assert.ok(p[key]>=before[key]);}
 }
});
test('旧版负面数据不再扣属性，也不能继续生成负面选项',()=>{
 assert.throws(()=>rollBuff('damage',true),/removed/);assert.throws(()=>rollBuff('rate',true),/removed/);
 for(const mode of ['campaign','endless','hex']){const p=createState(['solo'],1,mode).players[0];Object.assign(p,{crew:7,damage:30,rate:6});const before=structuredClone(p);for(const kind of ['damage','rate'])applyBuff(p,{kind,value:10,negative:true});assert.deepEqual(p,before);}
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
test('随机门序列持续带来净成长且完全没有负收益（固定种子）',()=>{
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
  assert.equal(negativeCount,0);penalties+=negativeCount;
 }
 assert.ok(minimumPower>30);assert.ok(total/500>120);assert.equal(penalties,0);
});

test('通关继承只保留额外成长，负属性不跨关，生命与战场重置',()=>{
 const s=createState();Object.assign(s.players[0],{damage:20,rate:4,crew:3,shield:.4,hp:12});s.status='won';s.time=60;s.score=2000;
 const next=advanceState(s),p=next.players[0];
 assert.equal(next.stage,2);assert.equal(p.damage,13);assert.equal(p.rate,3.3);assert.equal(p.crew,2);assert.equal(p.shield,.12);assert.equal(p.hp,100);
 assert.equal(next.time,0);assert.equal(next.score,0);assert.deepEqual(next.bullets,[]);assert.equal(next.gateCount,0);assert.equal(s.players[0].hp,12);
 const weak=carryStats({...player('x'),damage:6,rate:2});assert.equal(weak.damage,10);assert.equal(weak.rate,3);
});
test('继承人数、攻速、伤害和减伤有上限，连续100关无法无限滚雪球',()=>{
 let s=createState();for(let i=0;i<100;i++){
  Object.assign(s.players[0],{damage:200,rate:12,crew:15,shield:.75});s.status='won';s=advanceState(s);
  const p=s.players[0];assert.equal(p.crew,5);assert.ok(p.damage<=50&&p.rate<=6&&p.shield<=.15);
  assert.ok(p.damage*p.rate*p.crew<=30*5.5);assert.ok(p.damage*p.rate*p.crew>30);
 }
 assert.equal(s.stage,101);
});
test('双人通关分别继承各自属性，阵亡玩家复活，失败重开不继承',()=>{
 const s=createState(['a','b'],5);s.status='won';Object.assign(s.players[0],{damage:40,crew:15});Object.assign(s.players[1],{rate:9,shield:.6,hp:0});
 const next=advanceState(s);assert.equal(next.stage,6);assert.equal(next.players[0].crew,5);assert.equal(next.players[1].crew,1);assert.ok(next.players[1].rate>3);assert.equal(next.players[1].hp,100);assert.equal(next.players[0].shield,0);
 next.status='lost';const retry=advanceState(next);assert.equal(retry.stage,1);assert.deepEqual(retry.players,[player('a',0),player('b',1)]);
});
test('第五关与第一关压力显著不同，1到20关持续递进',()=>{
 const first=difficulty(1,30),fifth=difficulty(5,30);
 assert.ok(fifth.normalHp>first.normalHp*2.5);assert.ok(fifth.bossHp>first.bossHp*3);
 assert.ok(fifth.spawnInterval<first.spawnInterval*.7);assert.ok(fifth.eliteChance>first.eliteChance);assert.equal(fifth.bossShots,9);
 assert.ok((fifth.normalHp/fifth.spawnInterval)/(first.normalHp/first.spawnInterval)>3.5);
 for(let stage=2;stage<=20;stage++){
  const a=difficulty(stage-1,30),b=difficulty(stage,30);assert.ok(b.normalHp>a.normalHp);assert.ok(b.bossHp>a.bossHp);assert.ok(b.damageScale>a.damageScale);assert.ok(b.spawnInterval<=a.spawnInterval);assert.ok(b.eliteChance>=a.eliteChance);
 }
});
test('Boss弹幕从5发升为9发，第三关起精英会射击',()=>{
 for(const stage of [1,3,5]){
  const s=createState(['solo'],stage);s.time=41;s.bossSpawned=true;s.gate=999;s.players[0].shot=999;
  s.enemies=[{id:100,x:240,y:150,hp:9999,maxHp:9999,r:48,speed:0,boss:true,fire:0}];
  step(s,.01);assert.equal(s.bullets.filter(b=>b.owner==='enemy').length,difficulty(stage,41).bossShots);
  const e=createState(['solo'],stage);e.spawn=999;e.gate=999;e.players[0].shot=999;e.enemies=[{id:100,x:200,y:120,hp:999,maxHp:999,r:23,speed:0,boss:false,fire:0}];step(e,.01);
  assert.equal(e.bullets.filter(b=>b.owner==='enemy').length,stage>=3?1:0);
 }
});

test('人数流向上取整保留骨干，15人保留5人，低人数也有收益',()=>{
 for(const [crew,expected] of [[1,1],[2,2],[3,2],[5,3],[8,4],[15,5]]){
  const c=carryStats({...player('a'),crew});assert.equal(c.crew,expected);assert.equal(c.damage,10);assert.equal(c.rate,3);
 }
 let s=createState();s.players[0].crew=15;s.status='won';s=advanceState(s);assert.equal(s.players[0].crew,5);assert.equal(volleyColumns(s.players[0].crew),3);
 for(let i=0;i<100;i++){s.status='won';s=advanceState(s);}assert.equal(s.players[0].crew,2);
});
test('强化攻击只在限时内提高实际伤害，重复拾取不会叠倍率',()=>{
 const p=player('a');applyItem(p,'power');applyItem(p,'power');assert.equal(p.powerTime,8);assert.equal(p.damage,10);
 assert.equal(fireVolley(p).reduce((n,b)=>n+b.damage,0),15);
 const s=createState();Object.assign(s.players[0],p);s.spawn=s.gate=s.itemTimer=999;
 for(let i=0;i<81;i++)step(s,.1);assert.equal(s.players[0].powerTime,0);assert.equal(fireVolley(s.players[0])[0].damage,10);
});
test('散射增加2列与扇形轨迹，总伤害受控，满编最多10列',()=>{
 for(const crew of [1,3,15]){
  const p=player('a');p.crew=crew;applyItem(p,'spread');const bullets=fireVolley(p);
  assert.equal(bullets.length,Math.min(10,volleyColumns(crew)+2));assert.ok(bullets[0].vx<0);assert.ok(bullets.at(-1).vx>0);
  assert.ok(Math.abs(bullets.reduce((n,b)=>n+b.damage,0)-10*crew*1.15)<1e-8);
  applyItem(p,'power');assert.ok(Math.abs(fireVolley(p).reduce((n,b)=>n+b.damage,0)-10*crew*1.725)<1e-8);
 }
 const s=createState();s.players[0].crew=15;applyItem(s.players[0],'spread');step(s,.01,{solo:{x:-100,y:999}});
 assert.equal(combatColumns(s.players[0]),10);assert.ok(fireVolley(s.players[0]).every(b=>b.x>=53&&b.x<=427));assert.ok(s.bullets.filter(b=>b.owner==='solo').every(b=>b.x>0&&b.x<480));
});
test('护盾吸收伤害并正确结算溢出，受击保护仍生效',()=>{
 const s=createState();s.spawn=s.gate=s.itemTimer=999;const p=s.players[0];applyItem(p,'barrier');
 const bullet=damage=>({x:p.x,y:p.y-2,v:180,owner:'enemy',damage});
 s.bullets=[bullet(20)];step(s,.01);assert.equal(p.hp,100);assert.equal(p.barrier,15);
 s.bullets=[bullet(40)];step(s,.01);assert.equal(p.hp,100);assert.equal(p.barrier,15);
 p.hurtCooldown=0;s.bullets=[bullet(40)];step(s,.01);assert.equal(p.hp,75);assert.equal(p.barrier,0);
 applyItem(p,'barrier');applyItem(p,'barrier');assert.equal(p.barrier,35);
 p.shield=.5;p.hurtCooldown=0;s.bullets=[bullet(20)];step(s,.01);assert.equal(p.barrier,25);assert.equal(p.hp,75);
});
test('护盾到期消失，同一件道具只能由一名活跃玩家获得',()=>{
 const s=createState(['a','b']);s.spawn=s.gate=s.itemTimer=999;s.players.forEach(p=>{p.x=240;p.y=665;});
 s.items=[{id:999,x:240,y:664,kind:'barrier'}];step(s,.01);assert.equal(s.items.length,0);assert.equal(s.players[0].barrier,35);assert.equal(s.players[1].barrier,0);
 for(let i=0;i<101;i++)step(s,.1);assert.equal(s.players[0].barrier,0);assert.equal(s.players[0].barrierTime,0);
});
test('道具不直接重复刷新同类型，场上最多两件，Boss阶段仍可补给',()=>{
 const s=createState();s.spawn=s.gate=999;let previous;
 for(let i=0;i<20;i++){s.items=[];s.itemTimer=0;step(s,.01);assert.equal(s.items.length,1);assert.notEqual(s.items[0].kind,previous);previous=s.items[0].kind;}
 s.items=[{id:1,x:90,y:100,kind:'power'},{id:2,x:390,y:100,kind:'spread'}];s.itemTimer=0;step(s,.01);assert.equal(s.items.length,2);
 s.items=[];s.bossSpawned=true;s.itemTimer=0;step(s,.01);assert.equal(s.items.length,1);
});
test('临时道具不参与通关继承，不跨关，散射到期恢复原弹道',()=>{
 const s=createState();const before=carryStats(s.players[0]);for(const kind of ['power','spread','barrier'])applyItem(s.players[0],kind);
 assert.deepEqual(carryStats(s.players[0]),before);s.status='won';const p=advanceState(s).players[0];assert.equal(p.powerTime,0);assert.equal(p.spreadTime,0);assert.equal(p.barrier,0);assert.equal(p.barrierTime,0);
 const other=createState();other.spawn=other.gate=other.itemTimer=999;applyItem(other.players[0],'spread');for(let i=0;i<81;i++)step(other,.1);assert.equal(combatColumns(other.players[0]),1);
});

test('等输出的纯人数流和纯伤害流继承后仍接近，避免人数成为唯一最优解',()=>{
 const crew=carryStats({...player('a'),crew:15});const attack=carryStats({...player('b'),damage:150});
 const a=crew.damage*crew.rate*crew.crew,b=attack.damage*attack.rate*attack.crew;
 assert.ok(Math.max(a,b)/Math.min(a,b)<=1.15);assert.ok(a<=165&&b<=165);
 const speed=carryStats({...player('c'),rate:12});const smallSquad=carryStats({...player('d'),crew:4});
 const c=speed.damage*speed.rate*speed.crew,d=smallSquad.damage*smallSquad.rate*smallSquad.crew;
 assert.ok(Math.max(c,d)/Math.min(c,d)<=1.15);
});

test('散射保留原直射弹道的单目标伤害，避免低人数拾取后变弱',()=>{
 for(const crew of [1,3,8,15]){
  const p=player('a');p.crew=crew;const before=fireVolley(p);applyItem(p,'spread');const after=fireVolley(p).slice(1,-1);
  assert.equal(after.length,before.length);for(let i=0;i<before.length;i++){assert.equal(after[i].x,before[i].x);assert.equal(after[i].damage,before[i].damage);assert.equal(after[i].vx,0);}
 }
});
