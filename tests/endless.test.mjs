import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,step,applyBuff,advanceState,difficulty,fireVolley,squadOffsets} from '../src/simulation.js';
import {presentation,position} from '../src/network.js';
test('无尽每分钟刷Boss，击杀不结算，失败重开仍为无尽',()=>{
 const s=createState(['a','b'],1,'endless');s.players.forEach(p=>p.shot=999);
 s.time=59.9;step(s,.05);assert.equal(s.enemies.some(e=>e.boss),false);step(s,.05);step(s,.001);
 const boss=s.enemies.find(e=>e.boss);assert.ok(boss);s.bullets=[{x:boss.x,y:boss.y+6.5,owner:'a',damage:1e9}];step(s,.01);
 assert.equal(s.status,'playing');assert.equal(s.bossKills,1);
 s.time=119.99;step(s,.02);assert.equal(s.enemies.filter(e=>e.boss).length,1);assert.equal(s.nextBoss,180);
 s.status='lost';const retry=advanceState(s);assert.equal(retry.mode,'endless');assert.equal(retry.time,0);assert.equal(retry.players[0].endless,true);
});
test('无尽突破原属性上限，高攻速折算伤害且画面实体数量受控',()=>{
 const s=createState(['solo'],1,'endless'),p=s.players[0];
 for(let i=0;i<100;i++){applyBuff(p,{kind:'crew',value:3});applyBuff(p,{kind:'damage',value:1.5});applyBuff(p,{kind:'rate',value:30});}
 assert.ok(p.crew>15&&p.damage>200&&p.rate>12);assert.equal(squadOffsets(p.crew).length,15);
 const bullets=fireVolley(p);assert.ok(bullets.length<=10);assert.ok(Math.abs(bullets.reduce((n,b)=>n+b.damage,0)/(p.damage*p.crew*p.rate/20)-1)<1e-10);
 step(s,.01,{solo:{x:0,y:999}});assert.ok(p.y>=450);assert.ok(Number.isFinite(p.damage));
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
