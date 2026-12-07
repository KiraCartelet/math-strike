type Entry={nickname:string;score:number;time:number};
const names:Record<string,string>={'solo-endless':'单人无尽','coop-endless':'双人无尽','solo-campaign':'单人闯关','coop-campaign':'双人闯关'};
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
async function request(path:string,body?:unknown){
 for(let attempt=0;attempt<(body?1:2);attempt++){
  let response:Response;
  try{response=await fetch('/api/leaderboard'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});}
  catch{if(!body&&attempt===0)continue;throw Error('排行榜连接超时，请点击“刷新榜单”重试；你在服务器电脑上也可使用 localhost:5173。');}
  if([502,503,504,524].includes(response.status)&&!body&&attempt===0)continue;
  let data;try{data=await response.json();}catch{throw Error('排行榜服务暂时不可用，请稍后刷新榜单。');}
  if(!response.ok)throw Error(data.error||'排行榜暂时无法连接，请稍后重试');return data;
 }
 throw Error('排行榜连接超时，请刷新榜单重试');
}
export function setupLeaderboard({onOpen}:{onOpen:()=>()=>void}){
 const panel=document.createElement('dialog');panel.id='leaderboard-dialog';panel.innerHTML=`<div class="community-content"><header class="community-header"><h2>公开排行榜 · TOP 5</h2><button aria-label="关闭排行榜">×</button></header><label>选择榜单 <select>${Object.entries(names).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label><p>按分数排序，同分时存活更久者优先。</p><div class="leaderboard-rows" aria-live="polite"></div><button class="secondary" data-refresh>刷新榜单</button><p class="muted">记录保存在本机服务器，重启后保留。</p></div>`;document.body.append(panel);
 const select=panel.querySelector('select')!,rows=panel.querySelector('.leaderboard-rows')!;
 let restore=()=>{},generation=0,current:{board:string;ticket:Promise<string|null>}|null=null,previousFocus:HTMLElement|null=null;
 const load=async()=>{const seq=++generation;rows.textContent='正在读取…';try{const data=await request('?board='+select.value);if(seq!==generation)return;rows.innerHTML=data.entries.length?`<ol>${data.entries.map((e:Entry)=>`<li><strong>${escape(e.nickname)}</strong><span>${e.score.toLocaleString()} 分 · ${e.time} 秒</span></li>`).join('')}</ol>`:'还没有记录，来争夺第一名！';}catch(error){if(seq===generation)rows.textContent=error instanceof Error?error.message:'读取失败，请重试';}};
 select.onchange=()=>void load();panel.querySelector<HTMLButtonElement>('[data-refresh]')!.onclick=()=>void load();panel.querySelector('header button')!.addEventListener('click',()=>panel.close());panel.addEventListener('close',()=>{restore();previousFocus?.focus();});panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();panel.close();}});
 document.addEventListener('click',e=>{if(!(e.target as HTMLElement).closest('[data-leaderboard]')||panel.open)return;previousFocus=document.activeElement as HTMLElement;restore=onOpen();if(current)select.value=current.board;panel.showModal();void load();});
 return {isOpen:()=>panel.open,begin(state:any,online:boolean){const board=(online?'coop':'solo')+'-'+state.mode;current={board,ticket:request('/run',{board,stage:state.stage}).then(data=>data.token as string).catch(()=>null)};},async finish(state:any,myId:string,container:HTMLElement){
  const run=current;if(!run)return;const player=state.players.find((p:any)=>p.id===myId)||state.players[0];const result={score:state.score,time:state.time,weapon:player.weapon||'rifle',crew:Math.min(1000000,Math.floor(player.crew))};
  container.textContent='正在检查上榜资格…';try{const data=await request('?board='+run.board);if(!container.isConnected)return;const entries:Entry[]=data.entries;const eligible=result.score>0&&(entries.length<5||entries.some(e=>result.score>e.score||(result.score===e.score&&Math.floor(result.time)>e.time)));if(!eligible){container.textContent='本局暂未进入前五，再挑战一次！';return;}const token=await run.ticket;if(!token){container.textContent='本局未连接排行榜，请重新开局后挑战。';return;}
   container.innerHTML='<form class="leaderboard-upload"><label>进入前五！留下昵称<input maxlength="20" required placeholder="1～20字昵称" aria-label="排行榜昵称"></label><button class="primary" type="submit">上传成绩</button><p role="status"></p></form>';const form=container.querySelector('form')!,input=form.querySelector('input')!,button=form.querySelector('button')!,status=form.querySelector('p')!;let busy=false,pending:unknown=null;form.onsubmit=async e=>{e.preventDefault();if(busy||!input.value.trim())return;pending??={...result,token,nickname:input.value.trim()};busy=true;button.disabled=true;input.disabled=true;status.textContent='正在保存…';try{const saved=await request('/submit',pending);status.textContent=saved.rank>0?`已保存，当前第 ${saved.rank} 名！`:'已保存，榜单已更新';button.textContent='已上传';}catch(error){status.textContent=error instanceof Error?error.message:'上传失败，请重试';button.disabled=false;}finally{busy=false;}};
  }catch{container.textContent='排行榜暂时无法连接，可稍后查看。';}
 }};
}
