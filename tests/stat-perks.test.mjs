import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,weaponDps,firingRate,fireVolley,applyBuff,rollBuff} from '../src/simulation.js';
import {chooseHex,hexById,hexEffectiveDamage,hexEffectiveRate,hexAttack} from '../src/hexes.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),`${a} vs ${b}`);
const state=()=>createState(['solo'],1,'hex');
function grant(s,id){s.hexMode.offers=[id];assert.ok(chooseHex(s,id));}
test('大力白银攻击+10%，基础满额也生效，和巨人攻击加成相加',()=>{const s=state(),p=s.players[0];p.damage=p.damageCap;const before=weaponDps(p);grant(s,'strength');near(weaponDps(p),before*1.1);near(p.damage,p.damageCap);grant(s,'titan');near(hexAttack(p),1.25);near(weaponDps(p),before*1.25);assert.equal(hexById('strength').tier,'silver');});
test('灵巧白银攻速+10%，实际射击和DPS一起提升，高攻速仍守预算',()=>{const s=state(),p=s.players[0],before=weaponDps(p);grant(s,'dexterity');near(hexEffectiveRate(p),3.3);near(firingRate(p),3.3);near(weaponDps(p),before*1.1);assert.equal(p.rate,3);p.crew=80;p.rate=100;assert.ok(fireVolley(p).length*firingRate(p)<=160+1e-8);assert.equal(hexById('dexterity').tier,'silver');});
test('灵巧与大力支持一板一眼，攻速转为攻击而不提高固定频率',()=>{const s=state(),p=s.players[0];grant(s,'steady');grant(s,'dexterity');near(firingRate(p),1);near(hexEffectiveDamage(p),36.3);near(weaponDps(p),36.3);grant(s,'strength');near(weaponDps(p),39.93);assert.equal(p.rate,3);});
test('关键暴击黄金获得50点暴率25点暴伤，单独持有不授予技能暴击或溢出转换',()=>{const s=state(),p=s.players[0];grant(s,'critical');near(p.critChance,.5);near(p.critDamage,1.75);assert.equal(p.hex.owned.includes('jewel'),false);assert.equal(hexById('critical').tier,'gold');p.critChance=1;const before=p.critDamage;applyBuff(p,{kind:'critChance',value:15});near(p.critDamage,before);});
test('关键暴击超出暴伤上限时储存，珠光使溢出暴率继续转换并可突破释放',()=>{const s=state(),p=s.players[0];grant(s,'jewel');p.critChance=.9;p.critDamage=2.4;grant(s,'critical');near(p.critChance,1);near(p.critDamage,2.5);near(p.critDamageGrowth,55);applyBuff(p,rollBuff('critDamageCap'));assert.ok(p.critDamage>2.6&&p.critDamage<=3);assert.ok(p.critDamageGrowth<55);});
test('三项选择均不可重复叠加',()=>{for(const id of ['strength','dexterity','critical']){const s=state();grant(s,id);s.hexMode.offers=[id];const before=structuredClone(s);assert.equal(chooseHex(s,id),false);assert.deepEqual(s,before);}});
