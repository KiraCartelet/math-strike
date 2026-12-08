// Presentation only: combine active shields using their existing combat capacities.
export function shieldDisplay(p){
 const owned=p.hex?.owned||[],temporary=p.barrierTime>0?Math.max(0,p.barrier||0):0;
 const current=temporary+Math.max(0,p.hex?.ward||0)+Math.max(0,p.hex?.guard||0)+Math.max(0,p.hex?.ascensionShield||0);
 const capacity=Math.max(current,(p.barrierTime>0?35:0)+(owned.includes('mind')?Math.max(0,p.hex.wardCap||0):0)+(owned.some(id=>id==='blood'||id==='echo')?p.maxHp*.2:0)+(owned.includes('ascension')?50:0));
 return {current,capacity,percent:capacity>0?Math.min(100,current/capacity*100):0};
}
