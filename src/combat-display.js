import {weaponDps,squadPower,firingRate} from './simulation.js';
// Per-person main-volley damage, before critical/target bonuses and splash damage.
export function combatDisplay(p){
 const rate=firingRate(p);
 return {damage:weaponDps(p)/Math.max(1,squadPower(p))/rate,rate,baseDamage:p.damage,damageCap:p.damageCap,baseRate:p.rate,rateCap:p.rateCap};
}
