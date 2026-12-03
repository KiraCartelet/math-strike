export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function player(id,index=0){return {id,x:index?310:170,y:665,hp:100,maxHp:100,damage:10,rate:3,crew:1,shield:0,hurtCooldown:0,shot:0,kills:0,evolution:1};}
export function createState(ids=['solo'],stage=1){return {stage,time:0,status:'playing',players:ids.map(player),enemies:[],bullets:[],gates:[],effects:[],score:0,spawn:0,gate:1,serial:0,gateCount:0,penaltyCount:0,bossSpawned:false};}
// 仅继承本局超出基础值的15%，总开局输出封顶为初始值的2.25倍。
export function carryStats(p){
 const crew=1+Math.min(1,Math.floor(Math.max(0,p.crew-1)*.15));
 const damageBonus=Math.min(3,Math.max(0,p.damage-10)*.15);
 const rateBonus=Math.min(.75,Math.max(0,p.rate-3)*.15);
 const budget=2.25/crew;
 let lo=0,hi=1;
 if((1+damageBonus/10)*(1+rateBonus/3)<=budget)lo=1;
 else for(let i=0;i<32;i++){
  const t=(lo+hi)/2;
  if((1+damageBonus*t/10)*(1+rateBonus*t/3)<=budget)lo=t;else hi=t;
 }
 return {crew,damage:Math.floor((10+damageBonus*lo)*1000+1e-8)/1000,
  rate:Math.floor((3+rateBonus*lo)*1000+1e-8)/1000,
  shield:Math.min(.08,Math.max(0,p.shield)*.15)};
}
export function advanceState(previous){
 const won=previous.status==='won';
 const next=createState(previous.players.map(p=>p.id),won?previous.stage+1:1);
 if(won)next.players.forEach(p=>Object.assign(p,carryStats(previous.players.find(old=>old.id===p.id))));
 return next;
}
export const gateTypes=[
 {symbol:'+',color:0x50edbc,kind:'crew'},
 {symbol:'×',color:0xd4a0ff,kind:'damage'},
 {symbol:'−',color:0x69c7ff,kind:'shield'},
 {symbol:'÷',color:0xffcc71,kind:'rate'},
];
const pick=(items,rng)=>items[Math.min(items.length-1,Math.floor(rng()*items.length))];
export function rollBuff(kind,negative=false,rng=Math.random){
 const type=gateTypes.find(t=>t.kind===kind);
 if(!type)throw new Error('Unknown buff kind');
 if(negative&&!['damage','rate'].includes(kind))throw new Error('Unsupported penalty');
 const value=negative?pick([8,10,10,12],rng):pick({
  crew:[1,2,2,3],damage:[1.15,1.25,1.35,1.35,1.5,1.65],
  rate:[15,20,25,30,40,50],shield:[8,12,12,16,20],
 }[kind],rng);
 const label=negative?`${kind==='damage'?'伤害':'攻速'} −${value}%`:
  kind==='crew'?`队友 +${value}`:kind==='damage'?`伤害 ×${value}`:
  kind==='rate'?`攻速 +${value}%`:`减伤 +${value}%`;
 return {...type,value,negative,label,...(negative?{symbol:'−',color:0xff7d95}:{})};
}
export function rollGate(s,rng=Math.random){
 const first=s.gateCount===0;
 // 每关至多一次负收益，先获得至少三次成长机会，Boss前恢复正收益。
 const negative=s.time>=18&&s.time<=30&&s.gateCount>=3&&s.penaltyCount===0&&rng()<.22;
 let kinds;
 if(negative){kinds=rng()<.5?['damage','rate']:['rate','damage'];s.penaltyCount++;}
 else if(first){kinds=rng()<.5?['crew','damage']:['damage','crew'];}
 else{
  const a=pick(gateTypes,rng).kind;
  let b=pick(gateTypes.filter(t=>t.kind!==a),rng).kind;
  if(['shield','rate'].includes(a)&&['shield','rate'].includes(b))b=pick(['crew','damage'],rng);
  kinds=[a,b];
 }
 s.gateCount++;
 return {id:++s.serial,y:first?250:-45,left:rollBuff(kinds[0],negative,rng),right:rollBuff(kinds[1],negative,rng),negative};
}
export function volleyColumns(crew){return clamp(1+Math.floor((crew-1)/2),1,8);}
export function squadOffsets(crew){
 const count=clamp(Math.floor(crew),1,15);
 return Array.from({length:count},(_,j)=>{
  if(j===0)return {x:0,y:0};
  const row=Math.floor((j-1)/5),col=(j-1)%5,n=Math.min(5,count-1-row*5);
  return {x:(col-(n-1)/2)*24,y:(row+1)*25};
 });
}
export function applyBuff(p,buff){
 const {kind,value,negative}=buff;
 const before={crew:p.crew,damage:p.damage,rate:p.rate,shield:p.shield};
 if(kind==='crew')p.crew=clamp(p.crew+value,1,15);
 if(kind==='damage')p.damage=clamp(p.damage*(negative?1-value/100:value),6,200);
 if(kind==='shield')p.shield=clamp(p.shield+value/100,0,.75);
 if(kind==='rate')p.rate=clamp(p.rate*(1+(negative?-value:value)/100),2,12);
 p.evolution=Math.min(4,1+Math.floor((p.crew-1)/4)+(p.damage>=22?1:0));
 return before[kind]===p[kind]?'已达属性上限/下限':buff.label;
}
// 固定时间曲线：玩家拿到强力增益后仍能享受优势，敌人不会按当前战力追涨。
export function difficulty(stage,time,playerCount=1){
 const progress=clamp((time-6)/34,0,1);
 const n=Math.max(0,stage-1);
 const level=1+.28*n+.025*n*n;
 const team=1+Math.max(0,playerCount-1)*.3;
 return {
  normalHp:Math.round(18*(1+3.4*progress**1.5)*level*team),
  eliteHp:Math.round(45*(1+2.8*progress**1.5)*level*team),
  normalSpeed:52+38*progress+Math.min(45,n*4),
  eliteSpeed:40+25*progress+Math.min(30,n*3),
  spawnInterval:(1.7-1.05*progress)/((1+Math.max(0,playerCount-1)*.25)*(1+Math.min(1.25,n*.13))),
  eliteChance:time<Math.max(5,12-n*1.5)?0:Math.min(.6,.08+.035*n+.2*clamp((time-12)/28,0,1)),
  damageScale:1+n*.1,
  bossHp:Math.round(850*(1+.4*n+.035*n*n)*(1+Math.max(0,playerCount-1)*.65)),
  bossShots:5+2*Math.min(2,Math.floor(n/2)),
  bossInterval:Math.max(.7,1.9-n*.1-clamp((time-40)/40,0,1)*.6),
  eliteShoots:stage>=3,
  eliteInterval:Math.max(1.4,3-n*.12),
 };
}
function hurt(p,damage){
 if(p.hp<=0||p.hurtCooldown>0)return;
 p.hp=Math.max(0,p.hp-damage*(1-p.shield));
 p.hurtCooldown=.65;
}
function fx(s,x,y,text,color=0x50edbc){s.effects.push({id:++s.serial,x,y,text,color,life:1.2});}
export function step(s,dt,inputs={}){
 if(s.status!=='playing')return;s.time+=dt;s.effects.forEach(e=>e.life-=dt);s.effects=s.effects.filter(e=>e.life>0);
 for(const p of s.players){p.hurtCooldown=Math.max(0,(p.hurtCooldown||0)-dt);if(p.hp<=0)continue;const i=inputs[p.id]||{};p.x=clamp(Number.isFinite(i.x)?i.x:p.x,53+(volleyColumns(p.crew)-1)*9,427-(volleyColumns(p.crew)-1)*9);p.y=clamp(Number.isFinite(i.y)?i.y:p.y,450,735-Math.ceil((p.crew-1)/5)*25);p.shot-=dt;if(p.shot<=0){p.shot=1/p.rate;const count=volleyColumns(p.crew);for(let j=0;j<count;j++)s.bullets.push({x:p.x+(j-(count-1)/2)*18,y:p.y-25,v:0,owner:p.id,damage:p.damage*p.crew/count});}}
 const d=difficulty(s.stage,s.time,s.players.length);
 s.spawn-=dt;
 if(s.spawn<=0&&!s.bossSpawned){
  s.spawn=d.spawnInterval;
  const elite=Math.random()<d.eliteChance;
  const hp=elite?d.eliteHp:d.normalHp;
  s.enemies.push({id:++s.serial,x:65+Math.random()*350,y:-35,hp,maxHp:hp,r:elite?23:15,speed:elite?d.eliteSpeed:d.normalSpeed,damage:(elite?16:10)*d.damageScale,boss:false,fire:2});
 }
 s.gate-=dt;
 if(s.gate<=0&&!s.bossSpawned){
  s.gate=6;
  s.gates.push(rollGate(s));
 }
 if(s.time>=40&&!s.bossSpawned){
  s.bossSpawned=true;
  s.enemies.push({id:++s.serial,x:240,y:-70,hp:d.bossHp,maxHp:d.bossHp,r:48,speed:38,damage:24*d.damageScale,boss:true,fire:1.8});
  fx(s,240,300,'警告 · BOSS 来袭',0xff6a88);
 }
 for(const g of s.gates){g.y+=112*dt;for(const p of s.players){if(p.hp>0&&Math.abs(g.y-p.y)<30){const t=p.x<240?g.left:g.right;const previousColumns=volleyColumns(p.crew);const message=applyBuff(p,t);fx(s,p.x,p.y-65,message,t.color);if(volleyColumns(p.crew)>previousColumns)fx(s,p.x,p.y-100,`弹道扩展 · ${volleyColumns(p.crew)}列`,0x50edbc);g.y=1000;break;}}}s.gates=s.gates.filter(g=>g.y<850);
 for(const e of s.enemies){e.y+=e.boss&&e.y>=170?0:e.speed*dt;if(e.boss){e.x=240+Math.sin(s.time*1.3)*125;e.fire-=dt;if(e.fire<=0){e.fire=d.bossInterval;const spread=(d.bossShots-1)/2;for(let j=-spread;j<=spread;j++)s.bullets.push({x:e.x,y:e.y+30,v:180+Math.min(60,(s.stage-1)*8),vx:j*(d.bossShots===5?55:40),owner:'enemy',damage:10*d.damageScale});}}else if(d.eliteShoots&&e.r>20&&e.y>50&&e.y<430){e.fire-=dt;if(e.fire<=0){e.fire=d.eliteInterval;const target=s.players.find(p=>p.hp>0);if(target)s.bullets.push({x:e.x,y:e.y+20,v:175,vx:clamp((target.x-e.x)*.3,-85,85),owner:'enemy',damage:8*d.damageScale});}}for(const p of s.players){if(p.hp>0&&Math.hypot(e.x-p.x,e.y-p.y)<e.r+18){if(!(p.hurtCooldown>0)){hurt(p,e.damage??(e.boss?24:10));fx(s,p.x,p.y-40,'受到伤害',0xff6a88);}if(!e.boss)e.hp=0;}}if(e.y>825){e.hp=0;for(const p of s.players)p.hp=Math.max(0,p.hp-3*d.damageScale*(1-p.shield));}}
 for(const b of s.bullets){b.y+=(b.owner==='enemy'?b.v:-650)*dt;b.x+=(b.vx||0)*dt;if(b.owner==='enemy'){for(const p of s.players){if(p.hp>0&&Math.hypot(p.x-b.x,p.y-b.y)<20){hurt(p,b.damage);b.y=1000;break;}}}else{for(const e of s.enemies){if(e.hp>0&&Math.hypot(e.x-b.x,e.y-b.y)<e.r+5){e.hp-=b.damage;b.y=-100;if(e.hp<=0){s.score+=e.boss?1000:50;const p=s.players.find(p=>p.id===b.owner);if(p)p.kills++;fx(s,e.x,e.y,e.boss?'BOSS 击破':'+50',e.boss?0xffcc71:0x50edbc);if(e.boss)s.status='won';}break;}}}}
 s.bullets=s.bullets.filter(b=>b.y>-60&&b.y<850&&b.x>0&&b.x<480);s.enemies=s.enemies.filter(e=>e.hp>0);if(s.players.every(p=>p.hp<=0))s.status='lost';
}
