// Adapted mechanics for Math Strike; values intentionally differ from League of Legends.
export const hexCatalog=[
 {id:'inferno',tier:'gold',stats:{},name:'扳机炼狱',tag:'连射 · 吸血',color:'#ffad72',description:'2秒内命中10次，向命中点周围最多6个敌人释放火力脉冲；随后3秒对残血目标暴击、吸血+5%。冷却5秒。'},
 {id:'faith',tier:'silver',stats:{},name:'濒死信念',tag:'生存 · 复苏',color:'#ff9dbb',description:'濒死时4秒后复苏，恢复50%最大生命，获得2秒无敌和4秒25%额外输出；触发冷却120秒，冷却期间再死亡仍会失败。'},
 {id:'mind',tier:'silver',stats:{},name:'超强大脑',tag:'攻击 · 护盾',color:'#81d7ff',description:'获得随基础攻击和攻速成长的护盾，上限为最大生命40%；破盾后12秒重建，与补给护盾独立。'},
 {id:'icathia',tier:'silver',stats:{},name:'艾卡西亚的陷落',tag:'生命 · 灼烧',color:'#c7a0ff',description:'每0.5秒灼烧自身100范围内最多12个敌人。伤害随武器输出和最大生命成长，适合护盾、减伤构筑。'},
 {id:'ultimate',tier:'gold',stats:{},name:'终极蜕变',tag:'武器 · 进化',color:'#f8d987',description:'当前武器立即满级并进化：步枪狙击追加半伤第二枪；导弹处决锁定2个目标、范围+25%；轨道枪穿透+2、扫射变宽。切枪后进化保留。'},
 {id:'jewel',tier:'prismatic',stats:{critChance:.50,critDamage:.50},name:'珠光护手',tag:'暴击 · 技能',color:'#f4b3ff',description:'获得50个百分点暴击率和50个百分点暴伤，满级技能可以暴击；超过100%的暴击率按1:1转为暴伤，暴伤超过当前上限时储存，突破后释放。附加触发不重复暴击。'},
 {id:'titan',tier:'prismatic',stats:{attack:.15},name:'歌利亚巨人',tag:'生命 · 防线',color:'#99dfad',description:'攻击提高15%，最大生命提高35%，立即补足增加的生命；吸血每秒恢复上限、护盾及灼烧光环随生命联动提升。'},
 {id:'blood',tier:'silver',stats:{},name:'鲜血护盾',tag:'吸血 · 转化',color:'#ff9ca9',description:'吸血+3%（仍受15%上限限制）。满血时将50%溢出吸血转为护盾，最多储存20%最大生命，与突破回响共用额度。'},
 {id:'compound',tier:'gold',stats:{},name:'复利引擎',tag:'数学 · 成长',color:'#77efc5',description:'正向攻击、攻速门的成长收益提高20%；队友门额外增加1人。属性上限仍有效。'},
 {id:'echo',tier:'prismatic',stats:{},name:'突破回响',tag:'上限 · 护盾',color:'#ffe18f',description:'上限突破的上限增量与即时属性增量提高至1.5倍；同时回复10%最大生命并获得15%最大生命护盾，共享护盾上限20%。'},
 {id:'cooldown',tier:'silver',stats:{},name:'冷却传动',tag:'攻速 · 满级技能',color:'#84dce2',description:'满级技能冷却缩短25%；正向攻速门再减少1秒剩余冷却。高攻速成长流也能强化专属技能。'},
 {id:'giant',tier:'prismatic',stats:{},name:'巨人杀手',tag:'精英 · Boss',color:'#eab18a',description:'对精英与Boss的全部伤害提高20%，可与步枪狙击、导弹重弹和轨道枪扫射联动。'},
 {id:'steady',tier:'gold',stats:{},name:'一板一眼',tag:'攻速 · 转换',color:'#f4cd70',description:'实际射击频率固定为每秒1次，将全部攻速持续转为攻击，按原理论输出的110%换算；后续攻速成长和武器攻速加成同样转为伤害。成长上限、储存和突破仍有效。'},
 {id:'basics',tier:'prismatic',stats:{},name:'回归基本功',tag:'步枪 · 伤害 · 射速',color:'#d6a9ff',description:'将武器重置并锁定为一级步枪，武器升级与切换、所有道具失效，清除当前道具增益和武器进化；伤害提高30%，射速提高30%。数学词条仍正常生效。'},
 {id:'strength',tier:'silver',stats:{attack:.1},name:'大力',tag:'攻击',color:'#c2d3e0',description:'攻击力提高10%，作为固有加成，不占用基础攻击成长上限。'},
 {id:'dexterity',tier:'silver',stats:{speed:.1},name:'灵巧',tag:'攻速',color:'#c2d3e0',description:'攻速提高10%，不占用基础攻速成长上限；持有一板一眼时转为攻击。'},
 {id:'critical',tier:'gold',stats:{critChance:.5,critDamage:.25},name:'关键暴击',tag:'暴击',color:'#f4cd70',description:'获得50个百分点暴击率和25个百分点暴伤。暴率最高100%，暴伤超出当前上限的部分储存；持有珠光护手时溢出暴率照常转为暴伤。'},
 {id:'ascension',tier:'prismatic',stats:{},name:'飞升仪式',tag:'Boss · 成长',color:'#d6a9ff',description:'击败Boss后立即回复全部生命，获得10秒50%攻击加成及50点独立护盾，并追加2道二选一数学门。奖励门错开投放，不占海克斯选择次数；护盾持续至耗尽，重复触发刷新，不叠层。'},
 {id:'prismGift',tier:'gold',reward:'prismatic',stats:{},name:'质变:棱彩',tag:'随机 · 棱彩',color:'#f4cd70',description:'立即随机获得1个尚未拥有的棱彩海克斯，只计1次选择，不额外保留质变卡。'},
 {id:'goldGift',tier:'silver',reward:'gold',stats:{},name:'质变:黄金',tag:'随机 · 黄金',color:'#c2d3e0',description:'立即随机获得1个尚未拥有且符合条件的黄金海克斯，只计1次选择，不额外保留质变卡。'},
 {id:'silverGift',tier:'prismatic',reward:'any',rewardCount:2,stats:{},name:'质变:混沌',tag:'随机 · 不限品质',color:'#d6a9ff',description:'立即随机获得2个不同、尚未拥有且符合条件的海克斯，不限品质，这次仍只计1次选择，不占用额外选择次数。'},
];
/** @type {Record<string,{name:string,color:string,weight:number}>} */
export const hexTiers={prismatic:{name:'棱彩',color:'#d6a9ff',weight:25},gold:{name:'黄金',color:'#f4cd70',weight:35},silver:{name:'白银',color:'#c2d3e0',weight:40}};
export const hasHex=(p,id)=>!!p.hex?.owned.includes(id);
export const hexById=id=>hexCatalog.find(h=>h.id===id);
export function makeHexPlayer(){return {owned:[],ascensionTime:0,ascensionShield:0,ward:0,wardCap:0,wardRecharge:0,guard:0,reviveDelay:0,reviveCooldown:0,immune:0,rebirth:0,inferno:0,infernoCooldown:0,hits:[],auraTimer:0,ultimates:[]};}
const rewardPool=(s,tier)=>hexCatalog.filter(h=>(tier==='any'||h.tier===tier)&&!h.reward&&!hasHex(s.players[0],h.id)&&(h.id!=='ultimate'||!hasHex(s.players[0],'basics')&&(s.players[0].weaponLevels?.[s.players[0].weapon]||1)>=2));
export function availableHexes(s){const p=s.players[0];if(s.hexMode.picks>=6)return [];return hexCatalog.filter(h=>!hasHex(p,h.id)&&!s.hexMode.used?.includes(h.id)&&(h.id!=='ultimate'||!hasHex(p,'basics')&&(p.weaponLevels?.[p.weapon]||1)>=2)&&(!h.reward||rewardPool(s,h.reward).length>=(h.rewardCount||1)));}
const sample=(pool,count,rng)=>{const list=[...pool],out=[];while(out.length<count&&list.length)out.push(list.splice(Math.min(list.length-1,Math.floor(rng()*list.length)),1)[0]);return out;};
export function rollHexTier(s,rng=Math.random){const pool=availableHexes(s),tiers=Object.keys(hexTiers).filter(t=>pool.filter(h=>h.tier===t).length>=2),total=tiers.reduce((n,t)=>n+hexTiers[t].weight,0);let roll=Math.min(.999999999999,rng())*total;for(const tier of tiers){roll-=hexTiers[tier].weight;if(roll<0)return tier;}return tiers.at(-1)||null;}
export function rollHexChoices(s,rng=Math.random,exclude=[],tier=null){
 tier??=rollHexTier(s,rng);if(!tier)return [];let pool=availableHexes(s).filter(h=>h.tier===tier);if(pool.length<2)return [];
 const fresh=pool.filter(h=>!exclude.includes(h.id)),chosen=sample(fresh,Math.min(2,fresh.length),rng);chosen.push(...sample(pool.filter(h=>!chosen.includes(h)),2-chosen.length,rng));
 s.hexMode.tier=tier;return chosen.map(h=>h.id);
}
export function initHexMode(s){s.players[0].hex=makeHexPlayer();s.hexMode={offers:[],picks:0,rerolls:2,nextAt:120,tier:null,used:[],lastGranted:[],upgradeFrom:null,bonusGates:0};s.hexMode.offers=rollHexChoices(s);}
function grantHex(p,id){const h=p.hex;h.owned.push(id);
 if(id==='titan'){const gain=Math.round(p.maxHp*.35);p.maxHp+=gain;p.hp+=gain;}
 if(id==='jewel'){addHexCritDamage(p,.5);addCritChance(p,.5);}
 if(id==='critical'){addHexCritDamage(p,.25);addCritChance(p,.5);}
 if(id==='blood')p.lifesteal=Math.min(.15,p.lifesteal+.03);
 if(id==='mind'){h.wardCap=mindCapacity(p);h.ward=h.wardCap;}
 if(id==='steady')p.shot=0;
 if(id==='basics'){p.weapon='rifle';p.weaponLevels={rifle:1,missile:0,rail:0};h.ultimates=[];p.masteryCooldown=0;p.switchTime=0;p.powerTime=p.spreadTime=p.barrierTime=p.barrier=0;p.shot=0;}
 if(id==='ultimate'&&!hasHex(p,'basics')){p.weaponLevels={...p.weaponLevels,[p.weapon]:3};h.ultimates.push(p.weapon);}
}
export function chooseHex(s,id,rng=Math.random){
 const card=hexById(id),mode=s.hexMode,p=s.players[0];
 if(!card||s.mode!=='hex'||!mode?.offers.includes(id)||mode.picks>=6||hasHex(p,id)||mode.used?.includes(id))return false;
 const count=card.rewardCount||1;
 const granted=card.reward?sample(rewardPool(s,card.reward),count,rng).map(h=>h.id):[id];
 if(granted.length!==count)return false;
 for(const reward of granted)grantHex(p,reward);
 mode.used??=[];mode.used.push(id);mode.lastGranted=granted;mode.picks++;mode.offers=[];mode.upgradeFrom=null;
 mode.nextAt=mode.picks>=6?Infinity:mode.picks*120;
 if(card.reward)effect(s,p,'获得：'+granted.map(reward=>hexById(reward).name).join('、'),0xf4cd70);
 return true;
}
export function rerollHex(s,rng=Math.random){
 const mode=s.hexMode;if(s.mode!=='hex'||!mode?.offers.length||mode.rerolls<=0)return false;
 const tier=mode.tier||hexById(mode.offers[0]).tier,next={silver:'gold',gold:'prismatic',prismatic:null}[tier],upgrade=rng()<.2;
 const canUpgrade=next&&availableHexes(s).filter(h=>h.tier===next).length>=2,target=upgrade&&canUpgrade?next:tier;
 const offers=rollHexChoices(s,rng,mode.offers,target);if(offers.length!==2)return false;
 mode.upgradeFrom=target!==tier?tier:null;mode.offers=offers;mode.rerolls--;return true;
}
export function hexUltimate(p,id=p.weapon){return !hasHex(p,'basics')&&!!p.hex?.ultimates.includes(id);}
export const hexAttack=p=>1+(hasHex(p,'titan')?.15:0)+(hasHex(p,'strength')?.1:0)+(p.hex?.ascensionTime>0?.5:0);
export const hexSpeed=p=>(hasHex(p,'dexterity')?1.1:1)*(hasHex(p,'basics')?1.3:1);
export const hexEffectiveDamage=p=>hasHex(p,'steady')?Math.min(1e100,p.damage*p.rate*hexSpeed(p)*1.1):p.damage;
export const hexEffectiveRate=p=>hasHex(p,'steady')?1:p.rate*hexSpeed(p);
export const hexOutput=p=>hexAttack(p)*(hasHex(p,'basics')?1.3:1)*(p.hex?.rebirth>0?1.25:1);
// Flat perk/conversion rewards respect the current cap and bank overflow as growth points.
export function addHexCritDamage(p,gain){const actual=Math.min(gain,Math.max(0,p.critDamageCap-p.critDamage));p.critDamage+=actual;if(p.endless)p.critDamageGrowth=Math.min(1e100,p.critDamageGrowth+Math.max(0,gain-actual)*100);}
export function addCritChance(p,gain){const total=Math.max(0,(p.critChance||0)+gain),overflow=Math.max(0,total-1);p.critChance=Math.min(1,total);if(overflow>0&&hasHex(p,'jewel'))addHexCritDamage(p,overflow);return hasHex(p,'jewel')?overflow:0;}
export function hexStatText(h){const s=h.stats;return [s.attack?'攻击 +'+Math.round(s.attack*100)+'%':'',s.speed?'攻速 +'+Math.round(s.speed*100)+'%':'',s.critChance?'暴率 +'+Math.round(s.critChance*100)+'%':'',s.critDamage?'暴伤 +'+Math.round(s.critDamage*100)+'%':''].filter(Boolean).join(' · ');}
export const hexCooldown=(p,base)=>base*(hasHex(p,'cooldown')?.75:1);
const mindCapacity=p=>Math.min(p.maxHp*.4,10+hexEffectiveDamage(p)*hexAttack(p)*.25+hexEffectiveRate(p)*.8);
const effect=(s,p,text,color=0xd4a0ff)=>s.effects.push({id:++s.serial,x:p.x,y:p.y-75,text,color,life:1.2});
export function hexGate(p,buff){
 if(!p.hex||buff.negative)return;
 if(hasHex(p,'cooldown')&&buff.kind==='rate'&&!buff.negative)p.masteryCooldown=Math.max(0,p.masteryCooldown-1);
 if(hasHex(p,'echo')&&['damageCap','rateCap','critDamageCap'].includes(buff.kind)){p.hp=Math.min(p.maxHp,p.hp+p.maxHp*.1);p.hex.guard=Math.min(p.maxHp*.2,p.hex.guard+p.maxHp*.15);}
}
export function hexBossKill(s,p){if(s.mode!=='hex'||!hasHex(p,'ascension')||p.hp<=0)return;p.hp=p.maxHp;p.hex.ascensionTime=10;p.hex.ascensionShield=50;s.hexMode.bonusGates=(s.hexMode.bonusGates||0)+2;effect(s,p,'飞升仪式 · 满血 · 攻击+50% · 护盾50',0xd6a9ff);}
export function hexTick(s,dt,{dps,hit}){
 if(s.mode!=='hex')return;const p=s.players[0],h=p.hex;
 for(const key of ['immune','rebirth','inferno','infernoCooldown','reviveCooldown','ascensionTime'])h[key]=Math.max(0,h[key]-dt);
 if(h.reviveDelay>0){h.reviveDelay=Math.max(0,h.reviveDelay-dt);if(h.reviveDelay===0){p.hp=p.maxHp*.5;h.immune=2;h.rebirth=4;p.hurtCooldown=2;effect(s,p,'濒死复苏',0xff9dbb);}}
 if(p.hp<=0)return;
 if(hasHex(p,'mind')){
  const cap=mindCapacity(p);if(h.ward>0)h.ward=Math.min(cap,h.ward+Math.max(0,cap-h.wardCap));h.wardCap=cap;
  if(h.ward<=0){h.wardRecharge=Math.max(0,h.wardRecharge-dt);if(h.wardRecharge===0){h.ward=cap;effect(s,p,'护盾重建',0x81d7ff);}}
 }
 if(hasHex(p,'icathia')){h.auraTimer-=dt;if(h.auraTimer<=0){h.auraTimer=.5;for(const e of s.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-p.x,e.y-p.y)<=100).slice(0,12))hit(p,e,dps(p)*.06+p.maxHp*.015*(hasHex(p,'basics')?1.3:1));s.effects.push({id:++s.serial,kind:'explosion',x:p.x,y:p.y,radius:100,color:0xc7a0ff,life:.3,maxLife:.3});}}
 if(s.time>=s.hexMode.nextAt&&s.hexMode.picks<6){s.hexMode.upgradeFrom=null;s.hexMode.offers=rollHexChoices(s);s.hexMode.nextAt=Infinity;}
}
export function hexAbsorb(p,damage){
 const h=p.hex;if(!h)return damage;if(h.immune>0)return 0;
 const ward=Math.min(h.ward,damage);h.ward-=ward;damage-=ward;if(ward>0&&h.ward<=0)h.wardRecharge=12;
 const guard=Math.min(h.guard,damage);h.guard-=guard;damage-=guard;const ascension=Math.min(h.ascensionShield||0,damage);h.ascensionShield=Math.max(0,(h.ascensionShield||0)-ascension);return damage-ascension;
}
export function hexLethal(p){const h=p.hex;if(h&&p.hp<=0&&hasHex(p,'faith')&&h.reviveCooldown<=0&&h.reviveDelay<=0){h.reviveCooldown=120;h.reviveDelay=4;}}
export function hexDamage(s,p,e,b,damage){
 if(hasHex(p,'giant')&&(e.boss||e.r>20))damage*=1.2;
 const guaranteed=p.hex?.inferno>0&&e.hp/e.maxHp<=.3,chance=Math.max(0,Math.min(1,p.critChance||0));
 const allowed=!b.proc&&(!b.skill||hasHex(p,'jewel')||guaranteed);
 if(allowed&&(guaranteed||(chance>=1||(chance>0&&Math.random()<chance)))){damage*=Math.max(1,p.critDamage||1.75);if((p.critFxCooldown||0)<=0){s.effects.push({id:++s.serial,x:e.x,y:e.y-30,text:'暴击',color:0xffe18f,life:.6});p.critFxCooldown=.25;}}
 return damage;
}
export function hexHeal(p,dealt){
 const extra=p.hex?.inferno>0?.05:0,potential=Math.min(dealt*(p.lifesteal+extra),p.healBudget),heal=Math.min(potential,Math.max(0,p.maxHp-p.hp));p.hp+=heal;
 const overflow=hasHex(p,'blood')?Math.max(0,potential-heal):0;p.healBudget-=heal+overflow;if(overflow)p.hex.guard=Math.min(p.maxHp*.2,p.hex.guard+overflow*.5);
}
export function hexOnHit(s,p,e,b,{dps,hit}){
 const h=p.hex;if(!h||b.proc||!hasHex(p,'inferno')||h.infernoCooldown>0)return;
 h.hits=h.hits.filter(t=>s.time-t<=2);h.hits.push(s.time);
 if(h.hits.length>=10){h.hits=[];h.infernoCooldown=5;h.inferno=3;effect(s,p,'扳机炼狱',0xffad72);for(const target of s.enemies.filter(t=>t.hp>0&&Math.hypot(t.x-e.x,t.y-e.y)<=180).slice(0,6))hit(p,target,dps(p)*.6);}
}
export function hexStatus(p){if(!p.hex)return '';const h=p.hex;return [h.reviveDelay>0?'复苏 '+Math.ceil(h.reviveDelay)+'秒':'',h.inferno>0?'炼狱 '+Math.ceil(h.inferno)+'秒':'',h.immune>0?'无敌 '+Math.ceil(h.immune)+'秒':'',h.ascensionTime>0?'飞升攻击+50% · '+Math.ceil(h.ascensionTime)+'秒':'',hasHex(p,'faith')&&h.reviveDelay<=0?(h.reviveCooldown>0?'复苏冷却 '+Math.ceil(h.reviveCooldown)+'秒':'复苏就绪'):''].filter(Boolean).join(' · ');}
