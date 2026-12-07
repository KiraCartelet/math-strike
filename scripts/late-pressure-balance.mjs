import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const moduleFrom=async source=>import('data:text/javascript;base64,'+Buffer.from(source.replace("'./hexes.js'",JSON.stringify('file://'+root+'/src/hexes.js'))).toString('base64'));
const previous=await moduleFrom(execFileSync('git',['show','ff19588:src/simulation.js'],{cwd:root,encoding:'utf8'})),current=await moduleFrom(await readFile(root+'/src/simulation.js','utf8'));
const {chooseHex}=await import('file://'+root+'/src/hexes.js');
const priorities={offense:['inferno','ultimate','giant','jewel','echo','compound','cooldown','titan','faith','mind','blood','icathia'],survival:['faith','titan','mind','blood','icathia','inferno','jewel','giant','echo','compound','cooldown','ultimate']};
const results=[];let reached=0;
for(const [build,priority] of Object.entries(priorities))for(let seed=1;seed<=24;seed++){
 let rng=seed;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 const s=previous.createState(['solo'],1,'hex');
 const choose=s=>{if(s.hexMode.offers.length)chooseHex(s,[...s.hexMode.offers].sort((a,b)=>priority.indexOf(a)-priority.indexOf(b))[0]);};
 const value=(p,b)=>{const q=structuredClone(p);previous.applyBuff(q,b);return Math.log(Math.max(1,previous.weaponDps(q)*(1+q.critChance*(q.critDamage-1)))/Math.max(1,previous.weaponDps(p)*(1+p.critChance*(p.critDamage-1))))+Math.max(0,q.shield-p.shield)*1.5+Math.max(0,q.lifesteal-p.lifesteal)*2+(['damageCap','rateCap','critDamageCap'].includes(b.kind)?.13:0);};
 while(s.status==='playing'&&s.time<420){choose(s);const p=s.players[0],gate=s.gates.find(g=>g.y>450&&g.y<720),choice=s.weaponChoices.find(c=>c.y>450&&c.y<720);let x=p.x;if(choice)x=choice.options.solo.left===p.weapon?150:330;else if(gate)x=value(p,gate.left)>=value(p,gate.right)?150:330;else x=s.enemies.filter(e=>e.hp>0).sort((a,b)=>b.y-a.y)[0]?.x||240;previous.step(s,1/30,{solo:{x:p.x+Math.max(-11,Math.min(11,x-p.x)),y:690}});}
 if(s.status!=='playing')continue;reached++;const snapshotRng=rng;
 for(const [version,sim] of [['0.12.3',previous],['0.12.4',current]]){const state=structuredClone(s);rng=snapshotRng;const p=state.players[0],x=p.x,y=p.y;while(state.status==='playing'&&state.time<1020){choose(state);sim.step(state,1/30,{solo:{x,y}});}results.push({build,seed,version,endSeconds:+state.time.toFixed(1),weapon:p.weapon,score:state.score,bossKills:state.bossKills,hp:+p.hp.toFixed(1),crew:p.crew});}
}
const summary=[];for(const version of ['0.12.3','0.12.4']){const a=results.filter(r=>r.version===version),times=a.map(r=>r.endSeconds).sort((a,b)=>a-b);summary.push({version,snapshots:a.length,medianEndSeconds:(times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2,alive8:a.filter(r=>r.endSeconds>=480).length,alive10:a.filter(r=>r.endSeconds>=600).length,alive12:a.filter(r=>r.endSeconds>=720).length,alive17:a.filter(r=>r.endSeconds>=1020).length});}
console.log(JSON.stringify({method:'48 seeded hex lane-followers to 7min on old version; survivor snapshots cloned into old/new version; same initial RNG state; stand still thereafter, choose mandatory perks automatically, no injected stats; 30Hz/17min cap. Survivorship bias; not human win rates.',reached,summary,results},null,2));
