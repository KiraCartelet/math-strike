import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,step,applyBuff,player} from '../src/simulation.js';
test('四类增益正确计算并限制无限成长',()=>{const p=player('a');applyBuff(p,'crew');assert.equal(p.crew,3);applyBuff(p,'damage');assert.equal(p.damage,15);applyBuff(p,'rate');assert.ok(Math.abs(p.rate-3.9)<1e-10);applyBuff(p,'shield');assert.equal(p.shield,.2);for(let i=0;i<100;i++){for(const k of ['crew','damage','rate','shield'])applyBuff(p,k);}assert.equal(p.crew,15);assert.equal(p.damage,200);assert.equal(p.rate,12);assert.equal(p.shield,.75);});
test('左右数学门按走位选择且每道门只拾取一次',()=>{const s=createState();s.players[0].x=100;s.gates=[{id:1,y:664,left:0,right:1}];step(s,.01);assert.equal(s.players[0].crew,3);assert.equal(s.gates.length,0);step(s,.01);assert.equal(s.players[0].crew,3);});
test('自动射击造成命中，击杀计入共享得分',()=>{const s=createState();s.enemies=[{id:9,x:170,y:630,hp:5,maxHp:5,r:15,speed:0,boss:false,fire:1}];step(s,.01);assert.equal(s.score,50);assert.equal(s.players[0].kills,1);});
test('双人中一人阵亡仍可继续，两人阵亡结束',()=>{const s=createState(['a','b']);s.players[0].hp=0;step(s,.01);assert.equal(s.status,'playing');s.players[1].hp=0;step(s,.01);assert.equal(s.status,'lost');});
test('Boss 在40秒出现，击败后获胜',()=>{const s=createState();s.time=40;step(s,.01);assert.equal(s.enemies.filter(e=>e.boss).length,1);const boss=s.enemies.find(e=>e.boss);boss.hp=1;s.bullets.push({x:boss.x,y:boss.y+6.5,owner:'solo',damage:10,v:0});step(s,.01);assert.equal(s.status,'won');});
test('非法位置不会污染角色坐标，合法位置限制边界',()=>{const s=createState();step(s,.01,{solo:{x:NaN,y:Infinity}});assert.equal(s.players[0].x,170);step(s,.01,{solo:{x:-500,y:5000}});assert.equal(s.players[0].x,53);assert.equal(s.players[0].y,735);});
