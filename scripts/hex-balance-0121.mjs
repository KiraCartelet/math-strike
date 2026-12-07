import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const source=(await readFile(root+'/src/simulation.js','utf8')).replace("'./hexes.js'",JSON.stringify('file://'+root+'/src/hexes.js'));
const current=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const previous=execFileSync('git',['show','3c100a4:src/simulation.js'],{cwd:root,encoding:'utf8'}).replace("'./hexes.js'",JSON.stringify('file://'+root+'/src/hexes.js'));
const baseline=await import('data:text/javascript;base64,'+Buffer.from(previous).toString('base64'));
const {chooseHex}=await import('file://'+root+'/src/hexes.js');
const priorities={offense:['inferno','ultimate','giant','jewel','echo','compound','cooldown','titan','faith','mind','blood','icathia'],survival:['faith','titan','mind','blood','icathia','inferno','jewel','giant','echo','compound','cooldown','ultimate']};
const results=[];
for(const [build,priority] of Object.entries(priorities))for(const [pressure,sim] of [['0.12.0',baseline],['0.12.1',current]])for(let seed=1;seed<=24;seed++){
 let rng=seed;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 const s=sim.createState(['solo'],1,'hex');const p=s.players[0];
 const value=b=>{const q=structuredClone(p);sim.applyBuff(q,b);return Math.log(Math.max(1,sim.weaponDps(q)*(1+q.critChance*(q.critDamage-1)))/Math.max(1,sim.weaponDps(p)*(1+p.critChance*(p.critDamage-1))))+Math.max(0,q.shield-p.shield)*1.5+Math.max(0,q.lifesteal-p.lifesteal)*2+(['damageCap','rateCap','critDamageCap'].includes(b.kind)?.13:0);};
 while(s.status==='playing'&&s.time<360){
  if(s.hexMode.offers.length)chooseHex(s,[...s.hexMode.offers].sort((a,b)=>priority.indexOf(a)-priority.indexOf(b))[0]);
  let x=p.x;const gate=s.gates.find(g=>g.y>450&&g.y<720);const choice=s.weaponChoices.find(c=>c.y>450&&c.y<720);
  if(choice){const o=choice.options.solo;x=(o.left===p.weapon?150:330);}else if(gate){x=value(gate.left)>=value(gate.right)?150:330;}else{const e=s.enemies.filter(e=>e.hp>0).sort((a,b)=>b.y-a.y)[0];x=e?.x||240;}
  // A bounded-speed, deterministic lane follower; no prediction or human aiming model.
  sim.step(s,1/30,{solo:{x:p.x+Math.max(-11,Math.min(11,x-p.x)),y:690}});
 }
 results.push({build,pressure,seed,time:+s.time.toFixed(1),boss:s.bossKills,score:s.score,owned:p.hex.owned});
}
const summary=[];for(const build of Object.keys(priorities))for(const pressure of ['0.12.0','0.12.1']){const a=results.filter(r=>r.build===build&&r.pressure===pressure),times=a.map(r=>r.time).sort((a,b)=>a-b);summary.push({build,pressure,runs:a.length,medianSeconds:(times[11]+times[12])/2,meanBossKills:+(a.reduce((n,r)=>n+r.boss,0)/24).toFixed(2),reach120:a.filter(r=>r.time>=120).length,reach360:a.filter(r=>r.time>=360).length});}
console.log(JSON.stringify({method:'24 seeds per build/pressure; previous source from immutable commit3c100a4 vs current source, same hex perks; 30Hz/360s cap; bounded-speed lane follower, not human play',summary,results},null,2));
