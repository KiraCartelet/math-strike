import {clamp,combatColumns} from './simulation.js';
export function position(p,target){const margin=(combatColumns(p)-1)*9;return {x:clamp(target.x,53+margin,427-margin),y:clamp(target.y,450,735-Math.ceil((Math.min(15,p.crew)-1)/5)*25)};}
// Interpolate remote entities over one snapshot interval; local input responds immediately.
export function presentation(previous,current,alpha,target,id,elapsed=0){
 const result={...current};
 for(const key of ['players','enemies','gates','items','weaponChoices']){
  const old=new Map((previous?.[key]||[]).map(p=>[p.id,p]));
  result[key]=(current[key]||[]).map(p=>{const before=old.get(p.id);const shown=before?{...p,x:p.x===undefined?undefined:before.x+(p.x-before.x)*alpha,y:before.y+(p.y-before.y)*alpha}:{...p};
   if(key==='players'&&p.id===id&&p.hp>0)Object.assign(shown,position(p,target));return shown;});
 }
 result.bullets=current.bullets.map(b=>b.finisher?{...b}:({...b,x:b.x+(b.vx||0)*Math.min(.1,elapsed),y:b.y+(b.owner==='enemy'?b.v:-(b.speed||650))*Math.min(.1,elapsed)}));
 return result;
}
