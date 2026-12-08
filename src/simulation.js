import {hasHex,initHexMode,hexUltimate,hexOutput,hexAttack,hexEffectiveDamage,hexEffectiveRate,addCritChance,hexCooldown,hexGate,hexBossKill,hexTick,hexAbsorb,hexLethal,hexDamage,hexHeal,hexOnHit} from './hexes.js';
export const isEndless=mode=>mode==='endless'||mode==='hex';
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function player(id,index=0){return {id,x:index?310:170,y:665,hp:100,maxHp:100,damage:10,rate:3,crew:1,shield:0,hurtCooldown:0,shot:0,fireInterval:1/3,kills:0,evolution:1,powerTime:0,spreadTime:0,barrierTime:0,barrier:0,lifesteal:0,healBudget:0,endless:false,damageGrowth:0,rateGrowth:0,damageCap:200,rateCap:12,critChance:0,critDamage:1.75,critDamageCap:2.5,critDamageGrowth:0,critFxCooldown:0,weapon:'rifle',weaponLevels:{rifle:1,missile:0,rail:0},masteryCooldown:0,switchTime:0};}
export function createState(ids=['solo'],stage=1,mode='campaign'){if(mode==='hex'&&ids.length!==1)throw new Error('海克斯无尽暂仅支持单人');const s={mode,nextBoss:isEndless(mode)?60:40,bossKills:0,stage,time:0,status:'playing',players:ids.map((id,i)=>({...player(id,i),endless:isEndless(mode),damageCap:isEndless(mode)?40:200,rateCap:isEndless(mode)?6:12})),enemies:[],bullets:[],gates:[],effects:[],score:0,spawn:0,gate:1,serial:0,gateCount:0,items:[],itemTimer:7,lastItemKind:null,bossSpawned:false,weaponTimer:60,weaponChoices:[]};if(mode==='hex')initHexMode(s);return s;}
// 继承额外成长的30%；人数向上取整保留骨干，小队总开局输出最多为初始值5.5倍。
export function carryStats(p){
 const crew=1+Math.min(4,Math.ceil(Math.max(0,p.crew-1)*.3));
 const damageBonus=Math.min(40,Math.max(0,p.damage-10)*.3);
 const rateBonus=Math.min(3,Math.max(0,p.rate-3)*.3);
 const chanceBonus=Math.min(.3,Math.max(0,p.critChance||0)*.3),critBonus=Math.min(.3,Math.max(0,(p.critDamage||1.75)-1.75)*.3);
 const power=t=>(1+damageBonus*t/10)*(1+rateBonus*t/3)*(1+chanceBonus*t*(.75+critBonus*t));
 const budget=5.5/crew;
 let lo=0,hi=1;
 if(power(1)<=budget)lo=1;
 else for(let i=0;i<32;i++){
  const t=(lo+hi)/2;
  if(power(t)<=budget)lo=t;else hi=t;
 }
 return {crew,damage:Math.floor((10+damageBonus*lo)*1000+1e-8)/1000,
  rate:Math.floor((3+rateBonus*lo)*1000+1e-8)/1000,
  shield:Math.min(.15,Math.max(0,p.shield)*.3),critChance:Math.floor(chanceBonus*lo*1e6)/1e6,critDamage:1.75+Math.floor(critBonus*lo*1e6)/1e6};
}
export function advanceState(previous){
 const won=previous.status==='won';
 const next=createState(previous.players.map(p=>p.id),won?previous.stage+1:1,previous.mode);
 if(won)next.weaponTimer=previous.weaponTimer;
 if(won)next.players.forEach(p=>Object.assign(p,carryStats(previous.players.find(old=>old.id===p.id)),{weapon:previous.players.find(old=>old.id===p.id).weapon||'rifle',weaponLevels:{...previous.players.find(old=>old.id===p.id).weaponLevels}}));
 return next;
}
export const gateTypes=[
 {symbol:'+',color:0x50edbc,kind:'crew'},
 {symbol:'×',color:0xd4a0ff,kind:'damage'},
 {symbol:'−',color:0x69c7ff,kind:'shield'},
 {symbol:'÷',color:0xffcc71,kind:'rate'},
 {symbol:'♥',color:0xff86ac,kind:'lifesteal'},
 {symbol:'暴',color:0xffdc80,kind:'critChance'},
 {symbol:'!',color:0xffa1c8,kind:'critDamage'},
];
const breakthroughTypes=[{symbol:'↑',color:0xffa967,kind:'damageCap'},{symbol:'↑',color:0xffe18f,kind:'rateCap'},{symbol:'↑',color:0xffa1c8,kind:'critDamageCap'}];
// Convert wire values to the shared 20–100 growth scale.
const growthDisplay=(kind,value)=>Math.round(20+80*(kind==='damage'?((value-1)*100-15)/50:kind==='critDamage'?(value-12)/18:(value-15)/35));
const growthLabel=(kind,value)=>`${kind==='damage'?'攻击':kind==='critDamage'?'暴伤':'攻速'}成长 +${growthDisplay(kind,value)}`;
const pick=(items,rng)=>items[Math.min(items.length-1,Math.floor(rng()*items.length))];
export function rollBuff(kind,negative=false,rng=Math.random,mode='campaign'){
 if(negative)throw new Error('Negative buffs have been removed');
 const type=[...gateTypes,...breakthroughTypes].find(t=>t.kind===kind);if(!type)throw new Error('Unknown buff kind');
 if(kind==='critChance'){const value=5+Math.min(10,Math.floor(rng()*11));return {...type,value,negative:false,label:`暴击率 +${value}%`};}
 if(kind==='critDamage'){const grade=20+Math.min(80,Math.floor(rng()*81)),value=12+(grade-20)*18/80;return {...type,value,negative:false,label:growthLabel(kind,value)};}
 if(kind==='critDamageCap')return {...type,value:.3,negative:false,label:'暴伤上限 +30%'};
 if(kind==='damageCap'||kind==='rateCap'){const value=kind==='damageCap'?20:1.5;return {...type,value,negative:false,label:`${kind==='damageCap'?'伤害':'攻速'}上限 +${value}`};}
 if(isEndless(mode)&&['damage','rate'].includes(kind)){
  const grade=20+Math.min(80,Math.floor(rng()*81)),value=kind==='damage'?1+(15+(grade-20)*50/80)/100:15+(grade-20)*35/80;
  return {...type,value,negative:false,label:growthLabel(kind,value)};
 }
 const value=pick({crew:[1,2,2,3],damage:[1.15,1.25,1.35,1.35,1.5,1.65],lifesteal:[1,1,2,2,3],rate:[15,20,25,30,40,50],shield:[8,12,12,16,20]}[kind],rng);
 const label=kind==='crew'?`队友 +${value}`:kind==='damage'?`伤害 ×${value}`:kind==='lifesteal'?`吸血 +${value}%`:kind==='rate'?`攻速 +${value}%`:`减伤 +${value}%`;
 return {...type,value,negative:false,label};
}
export function rollGate(s,rng=Math.random,ritual=false){
 const first=!ritual&&s.gateCount===0;
 const breakthrough=!ritual&&isEndless(s.mode)&&s.time>=30&&(s.gateCount+1)%6===0;
 let kinds;
 if(breakthrough){const a=pick(breakthroughTypes,rng).kind;kinds=[a,pick(breakthroughTypes.filter(t=>t.kind!==a),rng).kind];}
 else if(first){kinds=rng()<.5?['crew','damage']:['damage','crew'];}
 else{
  const available=gateTypes.filter(t=>t.kind!=='critChance'||s.players.some(p=>(p.critChance||0)<1||hasHex(p,'jewel')));
  const a=pick(available,rng).kind;
  let b=pick(available.filter(t=>t.kind!==a),rng).kind;
  if(['shield','rate','lifesteal','critDamage'].includes(a)&&['shield','rate','lifesteal','critDamage'].includes(b))b=pick(['crew','damage'],rng);
  kinds=[a,b];
 }
 if(!ritual)s.gateCount++;
 return {id:++s.serial,ritual,y:first?250:-45,left:rollBuff(kinds[0],false,rng,s.mode),right:rollBuff(kinds[1],false,rng,s.mode),negative:false,breakthrough};
}
export function volleyColumns(crew){return clamp(1+Math.floor((crew-1)/2),1,8);}
export const itemTypes=[
 {kind:'power',symbol:'P',label:'火力强化',detail:'伤害 +50% · 8秒',color:0xffa967},
 {kind:'spread',symbol:'散',label:'散射弹幕',detail:'额外2列 · 扇形散射 · 8秒',color:0xd4a0ff},
 {kind:'barrier',symbol:'盾',label:'能量护盾',detail:'吸收35伤害 · 10秒',color:0x69c7ff},
];
export function applyItem(p,kind){
 if(hasHex(p,'basics'))return;
 if(kind==='power')p.powerTime=8;
 else if(kind==='spread')p.spreadTime=8;
 else if(kind==='barrier'){p.barrierTime=10;p.barrier=35;}
 else throw new Error('Unknown item kind');
}
export function combatColumns(p){return volleyColumns(p.crew)+(p.spreadTime>0?2:0)+2*weaponFor(p).wingPairs;}
// Keep early squad growth; additional recruits beyond 15 have square-root output gains.
export function squadPower(p){return p.endless&&p.crew>15?15+Math.sqrt(p.crew-15):p.crew;}
export function defenseMultiplier(p){return p.endless?1+Math.min(.3,.6*p.shield):1;}
export const weaponTypes=[
 {id:'rifle',name:'制式步枪',symbol:'枪',detail:'均衡连射',color:0x50edbc,rate:1,power:1,speed:650},
 {id:'missile',name:'高爆导弹',symbol:'弹',detail:'慢射范围爆炸',color:0xffb36b,rate:.55,power:.85,speed:400},
 {id:'rail',name:'穿透轨道枪',symbol:'轨',detail:'贯穿3目标',color:0x79dfff,rate:.7,power:.95,speed:950},
];
export function weaponLevel(p,id=p.weapon||'rifle'){if(hasHex(p,'basics'))return id==='rifle'?1:0;return clamp(Math.floor(p.weaponLevels?.[id]??(id===(p.weapon||'rifle')?1:0)),0,3);}
export function weaponFor(p){
 const locked=hasHex(p,'basics'),w=weaponTypes.find(w=>w.id===(locked?'rifle':p.weapon))||weaponTypes[0],level=Math.max(1,weaponLevel(p,w.id)),up=level-1,evolved=hexUltimate(p,w.id);
 const radius=(75+20*up)*(w.id==='missile'&&hexUltimate(p,w.id)?1.25:1),pierce=3+up+(w.id==='rail'&&hexUltimate(p,w.id)?2:0),wingPairs=w.id==='rifle'?up:0;
 const detail=w.id==='rail'?`贯穿${pierce}目标`:w.id==='missile'?`爆炸半径${radius}`:wingPairs?`侧翼弹道 +${wingPairs*2}发`:'均衡连射';
 return {...w,name:evolved?({rifle:'终极步枪',missile:'终极导弹',rail:'终极轨道枪'}[w.id]||w.name):w.name,level,radius,pierce,wingPairs,rateBonus:1+.04*up,rate:w.rate*(1+.04*up),power:w.power*(1+.05*up),detail,
  mastery:locked?'回归基本功 · 武器与道具无效':level===3?`${(evolved?{rifle:'双重狙击',missile:'双重处决',rail:'宽域扫列 · 主弹×10'}:{rifle:'狙击最高生命',missile:'处决最前敌人',rail:'扫列 · 主弹×10'})[w.id]} · ${hexCooldown(p,({rifle:4,missile:8,rail:5})[w.id]||4)}秒`:'满级解锁专属技能',
  bonus:locked?'回归基本功 · 锁定LV.1':up?`武器攻击 +${up*5}% · ${hasHex(p,'steady')?'攻速转攻击':'攻速'} +${up*4}%`:'重复拾取升至 LV.2'};
}
export function equipWeapon(p,id){
 if(!weaponTypes.some(w=>w.id===id))throw new Error('Unknown weapon');
 if(hasHex(p,'basics'))return;
 const switched=p.weapon!==id;
 const level=p.weapon===id?Math.min(3,weaponLevel(p,id)+1):Math.max(1,weaponLevel(p,id));p.weaponLevels={...p.weaponLevels,[id]:level};p.weapon=id;p.shot=0;if(switched){p.damage=Math.max(p.damage,Math.min(p.damageCap,p.damage*1.02));p.rate=Math.max(p.rate,Math.min(p.rateCap,p.rate*1.02));p.switchTime=15;}
}
export function weaponPickupPreview(p,id){
 if(hasHex(p,'basics')){const w=weaponFor(p);return {...w,label:'一级步枪 · 已锁定',action:'武器升级无效'};}
 const before=weaponLevel(p,id),next={...p};equipWeapon(next,id);const w=weaponFor(next);
 return {...w,label:`${w.name} LV.${w.level}`,action:p.weapon!==id?'切换武器':before<3?'升一级':'保持满级'};
}
export function volleyRows(crew){return clamp(1+Math.ceil(Math.max(0,crew-15)/16),1,6);}
// Aggregate excessive visual fire into projectile damage while preserving theoretical DPS.
export function firingRate(p){if(hasHex(p,'steady'))return 1;return Math.min(20,hexEffectiveRate(p)*weaponFor(p).rate,160/combatColumns(p));}
// Merge simultaneous rows before lowering cadence; preserve the same total damage budget.
export function firingRows(p){return Math.max(1,Math.min(volleyRows(p.crew),Math.floor(160/(combatColumns(p)*firingRate(p))+1e-9)));}
export const outputMultiplier=p=>hexOutput(p)*(p.switchTime>0?1.2:1);
export function fireVolley(p){
 const base=volleyColumns(p.crew),count=combatColumns(p),rows=firingRows(p),spread=p.spreadTime>0,powered=p.powerTime>0,w=weaponFor(p);
 const total=Math.min(1e100,hexEffectiveDamage(p)*squadPower(p)*defenseMultiplier(p)*outputMultiplier(p)*(powered?1.5:1)*(hexEffectiveRate(p)*w.rateBonus/firingRate(p))*w.power);
 return Array.from({length:count*rows},(_,index)=>{
  const row=Math.floor(index/count),j=index%count,side=(count-base)/2,wing=j<side||j>=side+base;
  const distance=j<side?side-j:j-side-base+1,wingPower=distance<=w.wingPairs?.04:.075;
  return {x:p.x+(j-(count-1)/2)*18,y:p.y-25-row*14,v:0,speed:w.speed,
   vx:wing?(j<side?-1:1)*(distance<=w.wingPairs?35+20*(distance-1):65+20*w.wingPairs):0,owner:p.id,damage:wing?total*wingPower/rows:total/(base*rows),powered,spread,weapon:w.id,weaponLevel:w.level,radius:w.radius,pierce:w.pierce,row};
 });
}
export function rollWeaponChoice(s,rng=Math.random){
 const options=Object.fromEntries(s.players.map(p=>{
  const other=pick(weaponTypes.filter(w=>w.id!==p.weapon),rng).id;
  return [p.id,rng()<.5?{left:p.weapon,right:other}:{left:other,right:p.weapon}];
 }));
 return {id:++s.serial,y:150,options,picked:[]};
}
export const railDamageMultiplier=hits=>Math.max(.6,1-.1*hits);
export function weaponDps(p){const w=weaponFor(p);return Math.min(1e100,hexEffectiveDamage(p)*squadPower(p)*defenseMultiplier(p)*outputMultiplier(p)*hexEffectiveRate(p)*w.rateBonus*w.power*(p.powerTime>0?1.5:1));}
function masteryStep(s,p,dt){
 if(p.hp<=0)return;
 p.masteryCooldown=Math.max(0,(p.masteryCooldown||0)-dt);
 if(weaponLevel(p)<3||p.masteryCooldown>0)return;
 const enemies=s.enemies.filter(e=>e.hp>0&&e.y>=0&&e.y<825);if(!enemies.length)return;
 const damage=weaponDps(p),b={owner:p.id,skill:true};
 if(p.weapon==='rifle'){
  const target=enemies.reduce((a,e)=>e.hp>a.hp?e:a);
  dealHit(s,target,b,damage*1.8);p.masteryCooldown=hexCooldown(p,4);
  if(hexUltimate(p)){const second=enemies.filter(e=>e!==target&&e.hp>0).sort((a,b)=>b.hp-a.hp)[0];if(second){dealHit(s,second,b,damage*.9);s.effects.push({id:++s.serial,kind:'beam',x:p.x,y:p.y,toX:second.x,toY:second.y,color:0xd4a0ff,life:.3,maxLife:.3});}}
  s.effects.push({id:++s.serial,kind:'beam',x:p.x,y:p.y,toX:target.x,toY:target.y,color:0x50edbc,life:.3,maxLife:.3});
  fx(s,target.x,target.y-35,'精准狙击',0x50edbc);
 }else if(p.weapon==='missile'){
  const targets=[...enemies].sort((a,b)=>b.y-a.y).slice(0,hexUltimate(p)?2:1);
  for(const target of targets){s.bullets.push({x:p.x,y:p.y-25,owner:p.id,weapon:'missile',speed:1200,damage:damage*4,radius:weaponFor(p).radius,targetId:target.id,finisher:true,skill:true});fx(s,target.x,target.y-35,target.boss?'重弹锁定':'处决锁定',0xffb36b);}
  p.masteryCooldown=hexCooldown(p,8);
 }else{
  const width=hexUltimate(p)?28:12;const count=x=>enemies.filter(e=>Math.abs(e.x-x)<=e.r+width).length;
  const target=enemies.reduce((a,e)=>count(e.x)>count(a.x)?e:a);
  const targets=enemies.filter(e=>Math.abs(e.x-target.x)<=e.r+width).sort((a,b)=>b.y-a.y).slice(0,12);
  const beamDamage=(fireVolley(p).find(shot=>shot.row===0&&shot.vx===0)?.damage||0)*10;
  targets.forEach(e=>dealHit(s,e,b,beamDamage));p.masteryCooldown=hexCooldown(p,5);
  s.effects.push({id:++s.serial,kind:'beam',x:target.x,y:825,toX:target.x,toY:0,color:0x79dfff,life:.4,maxLife:.4});
  fx(s,target.x,350,'纵列扫射',0x79dfff);
 }
}
export function squadOffsets(crew){
 const count=clamp(Math.floor(crew),1,15);
 return Array.from({length:count},(_,j)=>{
  if(j===0)return {x:0,y:0};
  const row=Math.floor((j-1)/5),col=(j-1)%5,n=Math.min(5,count-1-row*5);
  return {x:(col-(n-1)/2)*24,y:(row+1)*25};
 });
}
// Growth is relative to today's cap, so a breakthrough restores growth potential.
const gainText=(before,after)=>{const visible=Math.abs(Number(after.toFixed(1))-Number(before.toFixed(1)));return visible>0?visible.toFixed(1):'<0.1';};
const growthPoints=(kind,value)=>10+.9*growthDisplay(kind,value);
const growthScale={damage:.207,rate:.322,critDamage:(.207+.322)/2};
function growStat(p,stat,points){
 const cap=p[stat+'Cap'],bank=stat+'Growth';
 const ratio=clamp(p[stat]/cap,0,1);
 const amount=cap*growthScale[stat]*(points/100)*(1-ratio)**.75;
 const actual=Math.min(cap-p[stat],amount);
 p[stat]=clamp(p[stat]+actual,stat==='damage'?6:2,cap);
 const consumed=amount>0?points*actual/amount:0;
 p[bank]=Math.min(1e100,p[bank]+Math.max(0,points-consumed));
}
const percent=n=>Math.abs(n*100)>=1e6?(n*100).toExponential(1)+'%':Number((n*100).toFixed(1))+'%';
function growCritDamage(p,points){
 const span=Math.max(.01,p.critDamageCap-1.75),ratio=clamp((p.critDamage-1.75)/span,0,1);
 const amount=points/100*(1-ratio)**.75,actual=Math.max(0,Math.min(p.critDamageCap-p.critDamage,amount));
 p.critDamage+=actual;
 if(p.endless)p.critDamageGrowth=Math.min(1e100,p.critDamageGrowth+(amount>0?points*(1-actual/amount):points));
}
const breakthroughLabel=(kind,value)=>kind==='critDamageCap'?'暴伤上限 +'+percent(value):(kind==='damageCap'?'伤害':'攻速')+'上限 +'+value;
export function applyBuff(p,buff){
 if(buff.negative)return '负面效果已移除';
 const {kind}=buff,factor=hasHex(p,'echo')&&['damageCap','rateCap','critDamageCap'].includes(kind)?1.5:1,value=buff.value*factor;
 const label=factor>1?breakthroughLabel(kind,value)+' · 回响×1.5':buff.label;
 const before=p[kind],beforeConverted=hexEffectiveDamage(p)*hexAttack(p);
 if(kind==='critChance'){const oldDamage=p.critDamage,overflow=addCritChance(p,value/100),label=p.critChance===before?'暴击率已达100%':`暴击率 +${percent(p.critChance-before)}`;return overflow>0?`${label} · 溢出转暴伤 +${percent(overflow)}${p.critDamage-oldDamage+1e-8<overflow?'（超出上限部分已储存）':''}`:label;}
 // Only the growable span counts; the innate 175% is not a growth budget.
 if(kind==='critDamage'){growCritDamage(p,Math.max(0,p.critDamageCap-1.75)*growthScale.critDamage*growthPoints(kind,value));return p.critDamage===before?(p.endless?'暴伤成长已储存 · 突破后生效':'暴伤已达当前上限'):`暴击伤害 +${percent(p.critDamage-before)}`;}
 if(kind==='critDamageCap'){const old=p.critDamage;p.critDamageCap=Math.min(1e100,p.critDamageCap+value);p.critDamage=Math.min(p.critDamageCap,p.critDamage+.05*factor);const bank=p.critDamageGrowth;p.critDamageGrowth=0;if(bank>0)growCritDamage(p,bank);return `${label} · 暴伤 +${percent(p.critDamage-old)}`;}
 const bonusStat=kind==='damageCap'?'damage':kind==='rateCap'?'rate':null;
 const beforeBonus=bonusStat?p[bonusStat]:0;
 let healthGain=0;
 if(p.endless&&['damage','rate','damageCap','rateCap'].includes(kind)){
  if(bonusStat){
   p[kind]=Math.min(1e100,p[kind]+value);
   p[bonusStat]=Math.min(p[kind],p[bonusStat]+(bonusStat==='damage'?3:.3)*factor);
   const bank=bonusStat+'Growth',stored=p[bank];p[bank]=0;
   if(stored>0)growStat(p,bonusStat,stored);
  }else growStat(p,kind,growthPoints(kind,value)*(hasHex(p,'compound')?1.2:1));
 }else{
  if(kind==='crew')p.crew=clamp(p.crew+value+(hasHex(p,'compound')?1:0),1,p.endless?1e100:15);
  if(kind==='damage')p.damage=clamp(p.damage*value,6,200);
  if(kind==='rate')p.rate=clamp(p.rate*(1+value/100),2,12);
 }
 if(kind==='shield'){
  p.shield=clamp(p.shield+value/100,0,.75);
  if(p.endless&&p.shield>before){
   healthGain=Math.max(1,Math.round((p.shield-before)*80));p.maxHp+=healthGain;
   if(p.hp>0)p.hp=Math.min(p.maxHp,p.hp+healthGain);
  }
 }
 if(kind==='lifesteal')p.lifesteal=clamp(p.lifesteal+value/100,0,.15);
 p.evolution=Math.min(4,1+Math.floor((p.crew-1)/4)+(p.damage>=22?1:0));
 if(p.endless&&hasHex(p,'steady')&&['damage','rate','damageCap','rateCap'].includes(kind)){const after=hexEffectiveDamage(p)*hexAttack(p),message=Math.abs(after-beforeConverted)<1e-8?'成长已储存 · 先突破':'转化攻击 +'+gainText(beforeConverted,after);return bonusStat?`${label} · ${message}`:message;}
 if(p.endless&&['damage','rate'].includes(kind))return Math.abs(p[kind]-before)<1e-8?
  '强化已储存 · 突破上限生效':`${kind==='damage'?'伤害':'攻速'} ${p[kind]>before?'+':'−'}${gainText(before,p[kind])}${kind==='rate'?'/秒':''}`;
 if(p.endless&&bonusStat)return `${label} · ${bonusStat==='damage'?'伤害':'攻速'} +${gainText(beforeBonus,p[bonusStat])}${bonusStat==='rate'?'/秒':''}`;
 if(healthGain>0)return `减伤 +${Math.round((p.shield-before)*100)}% · 生命 +${healthGain} · 防线火力提升`;
 return before===p[kind]?'已达属性上限/下限':kind==='crew'&&hasHex(p,'compound')?`队友 +${p.crew-before}`:buff.label;
}
// Preview the same calculation used on pickup, against this client's own player.
export function buffPreview(p,buff){
 if(buff.negative)return {label:'负面效果已移除',detail:'属性保持不变'};
 if(buff.kind==='critChance'&&hasHex(p,'jewel')&&p.critChance+buff.value/100>1){const next={...p};const message=applyBuff(next,buff);return {label:buff.label,detail:`${message} · 暴伤 ${percent(p.critDamage)}→${percent(next.critDamage)}`};}
 const shownLabel=buff.kind==='critDamage'?growthLabel(buff.kind,buff.value):hasHex(p||{},'echo')&&['damageCap','rateCap','critDamageCap'].includes(buff.kind)?breakthroughLabel(buff.kind,buff.value*1.5)+' · 回响×1.5':buff.label;
 if(['critChance','critDamage','critDamageCap'].includes(buff.kind)){const next={...p};applyBuff(next,buff);const stat=buff.kind==='critDamageCap'?'critDamage':buff.kind,delta=next[stat]-p[stat];return {label:shownLabel,detail:delta>0?`实际 +${percent(delta)} · ${percent(p[stat])}→${percent(next[stat])}`:stat==='critChance'?'暴击率已达100%':p.endless?'暴伤已满 · 先突破':'已达暴伤上限'};}
 if(hasHex(p||{},'compound')&&buff.kind==='crew')return {label:`队友 +${buff.value+1}`,detail:'复利引擎 +1人'};
 if(!p?.endless||!['damage','rate','damageCap','rateCap','shield'].includes(buff.kind))return {label:buff.label,detail:''};
 const next={...p};applyBuff(next,buff);
 if(buff.kind==='shield')return {label:`减伤 +${Math.round((next.shield-p.shield)*100)}%`,detail:next.shield>p.shield?`生命 +${next.maxHp-p.maxHp} · 火力 +${Math.round((defenseMultiplier(next)-defenseMultiplier(p))*100)}%`:'减伤已满'};
 const kind=buff.kind,stat=kind==='damageCap'?'damage':kind==='rateCap'?'rate':kind;

 const fmt=n=>Math.abs(n)>=1e4?n.toExponential(1):n.toFixed(1);
 if(hasHex(p,'steady')){const before=hexEffectiveDamage(p)*hexAttack(p),after=hexEffectiveDamage(next)*hexAttack(next),label=kind==='damageCap'||kind==='rateCap'?shownLabel:growthLabel(kind,buff.value);return {label,detail:Math.abs(after-before)<1e-8?'转攻 +0 · 已满，先突破':`转攻 +${gainText(before,after)} · ${fmt(before)}→${fmt(after)}`};}
 const delta=next[stat]-p[stat];
 if(kind==='damageCap'||kind==='rateCap')return {label:shownLabel,
  detail:`实际 +${Math.abs(delta)<1e-8?'0':gainText(p[stat],next[stat])}${stat==='rate'?'/秒':''} · ${fmt(p[stat])}→${fmt(next[stat])}`};
 const label=growthLabel(kind,buff.value);
 if(Math.abs(delta)<1e-8)return {label,detail:'实际 +0 · 已满，先突破'};
 // Match the sidebar's visible precision rather than displaying hidden growth points.
 return {label,detail:`实际 ${delta>0?'+':'−'}${gainText(p[stat],next[stat])}${stat==='rate'?'/秒':''} · ${fmt(p[stat])}→${fmt(next[stat])}`};
}
// 固定时间曲线：玩家拿到强力增益后仍能享受优势，敌人不会按当前战力追涨。
export function difficulty(stage,time,playerCount=1,mode='campaign'){
 const result=baseDifficulty(stage,time,playerCount,mode);
 for(const key of ['normalHp','eliteHp','bossHp'])result[key]=Math.max(1,Math.round(result[key]*.9));
 return result;
}
function baseDifficulty(stage,time,playerCount=1,mode='campaign'){
 const progress=clamp((time-6)/34,0,1);
 const n=isEndless(mode)?Math.max(0,time/60):Math.max(0,stage-1);
 // Keep the original health curve through minute ten; later gains are additive.
 const healthMinute=isEndless(mode)?Math.min(n,10):n;
 const growth=isEndless(mode)?Math.min(1e90,1.7**Math.min(4,healthMinute)*(1+.22*Math.max(0,healthMinute-4))*(1+.08*Math.max(0,healthMinute-2))):1;
 const level=1+.28*healthMinute+.025*healthMinute*healthMinute;
 const team=1+Math.max(0,playerCount-1)*.3;
 const arsenal=1+.04*Math.min(n,8)*progress;
 const result={
  normalHp:Math.round(18*(1+3.4*progress**1.5)*level*team*arsenal*growth),
  eliteHp:Math.round(45*(1+2.8*progress**1.5)*level*team*arsenal*growth),
  normalSpeed:52+38*progress+Math.min(45,n*4),
  eliteSpeed:40+25*progress+Math.min(30,n*3),
  spawnInterval:Math.max(.18,(1.7-1.05*progress)/((1+Math.max(0,playerCount-1)*.25)*(1+Math.min(1.25,n*.13))*(1+.12*progress))),
  eliteChance:time<Math.max(5,12-n*1.5)?0:Math.min(.6,.08+.035*n+.24*clamp((time-12)/28,0,1)),
  damageScale:isEndless(mode)?1+.12*n+.65*Math.log1p(n):1+n*.1,
  bossHp:Math.round(918*growth*(1+.4*healthMinute+.035*healthMinute*healthMinute)*(1+.04*Math.min(n,8))*(1+Math.max(0,playerCount-1)*.65)),
  bossShots:5+2*Math.min(2,Math.floor(n/2)),
  bossInterval:Math.max(.7,(1.9-n*.1-clamp((time-40)/40,0,1)*.6)*.92),
  eliteShoots:isEndless(mode)?time>=120:stage>=3,
  eliteInterval:Math.max(1.4,(3-n*.12)*.94),
 };
 if(isEndless(mode)){
  const late=Math.max(0,n-7),healthLate=Math.max(0,healthMinute-7),hpMultiplier=1+.35*healthLate+.12*healthLate*healthLate;
  for(const key of ['normalHp','eliteHp','bossHp'])result[key]=Math.round(result[key]*hpMultiplier);
  result.damageScale*=1+.15*late+.05*late*late;
  if(n>10){
   const elapsed=n-10,whole=Math.floor(elapsed),fraction=elapsed-whole;
   // Solo hex normal enemies gain 30k, then 40k, 50k... per minute.
   // Scale from the ten-minute baseline so mode/team and enemy ratios stay intact.
   const extra=(30000*whole+5000*whole*(whole-1)+(30000+10000*whole)*fraction)/1.2;
   const multiplier=1+extra/baseDifficulty(1,600,1,'endless').normalHp;
   for(const key of ['normalHp','eliteHp','bossHp'])result[key]=Math.round(result[key]*multiplier);
  }
 }
 if(mode==='hex'){const hpMultiplier=1+.2*clamp((time-120)/180,0,1);for(const key of ['normalHp','eliteHp','bossHp'])result[key]=Math.round(result[key]*hpMultiplier);result.damageScale*=1.2;}
 return result;
}
function absorbDamage(p,damage){
 if(p.hp<=0||p.hex?.immune>0)return;
 const incoming=damage*(1-p.shield);
 const absorbed=Math.min(p.barrierTime>0?p.barrier:0,incoming);
 p.barrier=Math.max(0,p.barrier-absorbed);
 p.hp=Math.max(0,p.hp-hexAbsorb(p,incoming-absorbed));hexLethal(p);
}
function hurt(p,damage){
 if(p.hp<=0||p.hurtCooldown>0)return;
 absorbDamage(p,damage);
 p.hurtCooldown=.65;
}
function fx(s,x,y,text,color=0x50edbc){s.effects.push({id:++s.serial,x,y,text,color,life:1.2});}
export function step(s,dt,inputs={}){
 if(s.status!=='playing'||s.hexMode?.offers.length)return;s.time+=dt;hexTick(s,dt,{dps:weaponDps,hit:(p,e,n)=>dealHit(s,e,{owner:p.id,proc:true},n)});if(s.hexMode?.offers.length)return;s.effects.forEach(e=>e.life-=dt);s.effects=s.effects.filter(e=>e.life>0);
 for(const p of s.players){p.critFxCooldown=Math.max(0,(p.critFxCooldown||0)-dt);p.switchTime=Math.max(0,(p.switchTime||0)-dt);p.healBudget=Math.min(p.maxHp*.08,(p.healBudget||0)+p.maxHp*.08*dt);p.hurtCooldown=Math.max(0,(p.hurtCooldown||0)-dt);p.powerTime=Math.max(0,p.powerTime-dt);p.spreadTime=Math.max(0,p.spreadTime-dt);p.barrierTime=Math.max(0,p.barrierTime-dt);if(p.barrierTime===0)p.barrier=0;if(p.hp<=0)continue;const i=inputs[p.id]||{};p.x=clamp(Number.isFinite(i.x)?i.x:p.x,53+(combatColumns(p)-1)*9,427-(combatColumns(p)-1)*9);p.y=clamp(Number.isFinite(i.y)?i.y:p.y,450,735-Math.ceil((Math.min(15,p.crew)-1)/5)*25);const interval=1/firingRate(p);if(p.fireInterval>0&&interval!==p.fireInterval)p.shot=Math.max(0,p.shot)*interval/p.fireInterval;p.fireInterval=interval;p.shot-=dt;if(p.shot<=0){p.shot+=interval;s.bullets.push(...fireVolley(p));}}
 const d=difficulty(s.stage,s.time,s.players.length,s.mode);
 s.spawn-=dt;
 if(s.spawn<=0&&(isEndless(s.mode)||!s.bossSpawned)){
  s.spawn=d.spawnInterval;
  const elite=Math.random()<d.eliteChance;
  const hp=elite?d.eliteHp:d.normalHp;
  s.enemies.push({id:++s.serial,x:65+Math.random()*350,y:-35,hp,maxHp:hp,r:elite?23:15,speed:elite?d.eliteSpeed:d.normalSpeed,damage:(elite?25:16)*d.damageScale,boss:false,fire:2});
 }
 s.gate-=dt;
 if(s.gate<=0&&(isEndless(s.mode)||!s.bossSpawned)){
  s.gate=6;
  s.gates.push(rollGate(s));
 }
 if(s.mode==='hex'&&s.hexMode.bonusGates>0&&s.gate>2.1&&s.weaponTimer>4&&s.gates.every(g=>g.y>180)&&s.weaponChoices.every(c=>c.y>180)){s.gates.push(rollGate(s,Math.random,true));s.hexMode.bonusGates--;}
 s.itemTimer-=dt;
 if(s.itemTimer<=0){
  s.itemTimer=9+Math.random()*3;
  if(s.items.length<2){
   const type=pick(itemTypes.filter(t=>t.kind!==s.lastItemKind),Math.random);
   s.lastItemKind=type.kind;
   s.items.push({id:++s.serial,x:90+Math.random()*300,y:150,kind:type.kind});
  }
 }
 s.weaponTimer-=dt;
 if(s.weaponTimer<=0){s.weaponTimer=60;s.weaponChoices.push(rollWeaponChoice(s));}
 for(const choice of s.weaponChoices){
  choice.y+=115*dt;
  for(const p of s.players){
   if(p.hp<=0||choice.picked.includes(p.id)||Math.abs(choice.y-p.y)>=30)continue;
   const id=choice.options[p.id]?.[p.x<240?'left':'right'];if(!id)continue;
   equipWeapon(p,id);choice.picked.push(p.id);if(hasHex(p,'basics')){fx(s,p.x,p.y-85,'回归基本功 · 武器升级无效',0xd6a9ff);continue;}const w=weaponFor(p);
   fx(s,p.x,p.y-85,`${w.name} LV.${w.level}`,w.color);fx(s,p.x,p.y-115,w.level===3?w.mastery:w.bonus,w.color);
  }
 }
 s.weaponChoices=s.weaponChoices.filter(c=>c.y<850);
 for(const item of s.items){
  item.y+=115*dt;
  const p=s.players.find(p=>p.hp>0&&Math.hypot(p.x-item.x,p.y-item.y)<35);
  if(p){if(item.kind==='weapon'){equipWeapon(p,item.weapon);const w=weaponFor(p);fx(s,p.x,p.y-85,`${w.name} LV.${w.level}`,w.color);fx(s,p.x,p.y-115,`${w.detail} · ${w.bonus}`,w.color);}else{applyItem(p,item.kind);const type=itemTypes.find(t=>t.kind===item.kind);if(hasHex(p,'basics'))fx(s,p.x,p.y-85,'回归基本功 · 道具无效',0xd6a9ff);else{fx(s,p.x,p.y-85,type.label,type.color);fx(s,p.x,p.y-115,type.detail,type.color);}}item.y=1000;}
 }
 s.items=s.items.filter(item=>item.y<850);
 if(s.time>=s.nextBoss){
  s.nextBoss=isEndless(s.mode)?s.nextBoss+60:Infinity;
  s.bossSpawned=true;
  s.enemies.push({id:++s.serial,x:240,y:-70,hp:d.bossHp,maxHp:d.bossHp,r:48,speed:38,damage:32*d.damageScale,boss:true,fire:1.8});
  fx(s,240,300,`警告 · ${isEndless(s.mode)?Math.floor(s.time/60)+' 分钟 ':''}BOSS 来袭`,0xff6a88);
 }
 for(const g of s.gates){g.y+=112*dt;for(const p of s.players){if(p.hp>0&&Math.abs(g.y-p.y)<30){const t=p.x<240?g.left:g.right;const previousColumns=volleyColumns(p.crew),previousRows=volleyRows(p.crew);const message=applyBuff(p,t);hexGate(p,t);fx(s,p.x,p.y-65,message,t.color);if(volleyColumns(p.crew)>previousColumns||volleyRows(p.crew)>previousRows)fx(s,p.x,p.y-100,`弹幕扩展 · ${combatColumns(p)}列×${volleyRows(p.crew)}行`,0x50edbc);g.y=1000;break;}}}s.gates=s.gates.filter(g=>g.y<850);
 for(const e of s.enemies){if(e.hp<=0)continue;e.y+=e.boss&&e.y>=170?0:e.speed*dt;if(e.boss){e.x=240+Math.sin(s.time*1.3)*125;e.fire-=dt;if(e.fire<=0){e.fire=d.bossInterval;const spread=(d.bossShots-1)/2;for(let j=-spread;j<=spread;j++)s.bullets.push({x:e.x,y:e.y+30,v:180+Math.min(60,(s.stage-1)*8),vx:j*(d.bossShots===5?55:40),owner:'enemy',damage:15*d.damageScale});}}else if(d.eliteShoots&&e.r>20&&e.y>50&&e.y<430){e.fire-=dt;if(e.fire<=0){e.fire=d.eliteInterval;const target=s.players.find(p=>p.hp>0);if(target)s.bullets.push({x:e.x,y:e.y+20,v:175,vx:clamp((target.x-e.x)*.3,-85,85),owner:'enemy',damage:12*d.damageScale});}}for(const p of s.players){if(p.hp>0&&Math.hypot(e.x-p.x,e.y-p.y)<e.r+18){if(!(p.hurtCooldown>0)){hurt(p,e.damage??(e.boss?24:10));fx(s,p.x,p.y-40,'受到伤害',0xff6a88);}if(!e.boss)e.hp=0;}}if(e.y>825){e.hp=0;for(const p of s.players)absorbDamage(p,(e.r>20?24:14)*d.damageScale);}}
 for(const p of s.players)masteryStep(s,p,dt);
 for(const b of s.bullets){
  if(b.dead)continue;
  const oldX=b.x,oldY=b.y;
  if(b.finisher){const target=s.enemies.find(e=>e.id===b.targetId&&e.hp>0);if(!target){b.dead=true;continue;}const dx=target.x-b.x,dy=target.y-b.y,dist=Math.hypot(dx,dy)||1,move=Math.min(dist,b.speed*dt);b.x+=dx/dist*move;b.y+=dy/dist*move;}else{b.y+=(b.owner==='enemy'?b.v:-(b.speed||650))*dt;b.x+=(b.vx||0)*dt;}
  if(b.owner==='enemy'){
   for(const p of s.players)if(p.hp>0&&Math.hypot(p.x-b.x,p.y-b.y)<20){hurt(p,b.damage);b.dead=true;break;}
  }else{
   let hit=null;
   for(const e of s.enemies)if(e.hp>0&&(!b.finisher||e.id===b.targetId)&&(!b.hitIds||!b.hitIds.includes(e.id))&&segmentDistanceSquared(e.x,e.y,oldX,oldY,b.x,b.y)<(e.r+5)**2)(hit??=[]).push(e);
   if(!hit)continue;
   hit.sort((a,c)=>(a.x-oldX)**2+(a.y-oldY)**2-((c.x-oldX)**2+(c.y-oldY)**2));
   for(const target of hit){
    if(target.hp<=0)continue;
    if(b.weapon==='missile'){
     dealHit(s,target,b,b.finisher&&!target.boss?target.hp:b.damage);
     for(const e of s.enemies)if(e!==target&&e.hp>0&&Math.hypot(e.x-target.x,e.y-target.y)<=(b.radius||75))dealHit(s,e,b,b.damage*.65);
     s.effects.push({id:++s.serial,kind:'explosion',x:target.x,y:target.y,radius:b.radius||75,color:0xffb36b,life:.3,maxLife:.3});b.dead=true;
    }else if(b.weapon==='rail'){
     b.hitIds??=[];dealHit(s,target,b,b.damage*railDamageMultiplier(b.hitIds.length));b.hitIds.push(target.id);if(b.hitIds.length>=(b.pierce||3))b.dead=true;
    }else{dealHit(s,target,b,b.damage);b.dead=true;}
    if(b.dead)break;
   }
  }
 }
 s.bullets=s.bullets.filter(b=>!b.dead&&b.y>-60&&b.y<850&&b.x>0&&b.x<480);s.enemies=s.enemies.filter(e=>e.hp>0);if(s.effects.length>80)s.effects=s.effects.slice(-80);if(s.players.every(p=>p.hp<=0&&!p.hex?.reviveDelay))s.status='lost';
}

function segmentDistanceSquared(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;const t=len?clamp(((px-ax)*dx+(py-ay)*dy)/len,0,1):0;return (px-ax-t*dx)**2+(py-ay-t*dy)**2;}
function dealHit(s,e,b,damage){
 if(e.hp<=0)return;const p=s.players.find(p=>p.id===b.owner);if(p)damage=hexDamage(s,p,e,b,damage);const dealt=Math.min(e.hp,damage);e.hp-=damage;
 if(p&&p.hp>0)hexHeal(p,dealt);
 if(e.hp<=0){s.score+=e.boss?1000:50;if(p)p.kills++;fx(s,e.x,e.y,e.boss?'BOSS 击破':'+50',e.boss?0xffcc71:0x50edbc);if(e.boss){s.bossKills++;if(p)hexBossKill(s,p);if(!isEndless(s.mode))s.status='won';}}
 if(p&&p.hp>0&&dealt>0)hexOnHit(s,p,e,b,{dps:weaponDps,hit:(owner,target,n)=>dealHit(s,target,{owner:owner.id,proc:true},n)});
}
