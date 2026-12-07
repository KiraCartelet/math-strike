import {canEnterTopFive} from './score-record.js';
type Entry={nickname:string;score:number;time:number};
const names:Record<string,string>={'solo-hex':'单人海克斯','solo-endless':'单人无尽','coop-endless':'双人无尽','solo-campaign':'单人闯关','coop-campaign':'双人闯关'};
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
async function request(path:string,body?:unknown){
 for(let attempt=0;attempt<(body?1:2);attempt++){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch('/api/leaderboard'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),signal:controller.signal});
   if([502,503,504,524].includes(response.status)&&!body&&attempt===0)continue;
   const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{throw Error(`排行榜服务返回异常（HTTP ${response.status}），请重试`);}
   if(!response.ok)throw Object.assign(Error(data.error||`排行榜请求失败（HTTP ${response.status}）`),{http:true,status:response.status});return data;
  }catch(error){
   if((error as any)?.http)throw error;
   if(!body&&attempt===0)continue;
   throw Error('排行榜连接失败，请检查网络后重试；本局分数与昵称会保留。');
  }finally{clearTimeout(timer);}
 }
 throw Error('排行榜连接超时，请刷新榜单重试');
}
export function setupLeaderboard({onOpen}:{onOpen:()=>()=>void}){
 const panel=document.createElement('dialog');panel.id='leaderboard-dialog';panel.innerHTML=`<div class="community-content"><header class="community-header"><h2>公开排行榜 · TOP 5</h2><button aria-label="关闭排行榜">×</button></header><label>选择榜单 <select>${Object.entries(names).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label><p>按分数排序，同分时存活更久者优先。</p><div class="leaderboard-rows" aria-live="polite"></div><button class="secondary" data-refresh>刷新榜单</button><p class="muted">记录保存在本机服务器，重启后保留。</p></div>`;document.body.append(panel);
 const select=panel.querySelector('select')!,rows=panel.querySelector('.leaderboard-rows')!;
 let restore=()=>{},generation=0,current:{board:string;stage:number;token:string|null;ticket:Promise<string|null>;saved:boolean;busy:boolean}|null=null,previousFocus:HTMLElement|null=null;
 const load=async()=>{const seq=++generation;rows.textContent='正在读取…';try{const data=await request('?board='+select.value);if(seq!==generation)return;rows.innerHTML=data.entries.length?`<ol>${data.entries.map((e:Entry)=>`<li><strong>${escape(e.nickname)}</strong><span>${e.score.toLocaleString()} 分 · ${e.time} 秒</span></li>`).join('')}</ol>`:'还没有记录，来争夺第一名！';}catch(error){if(seq===generation)rows.textContent=error instanceof Error?error.message:'读取失败，请重试';}};
 select.onchange=()=>void load();panel.querySelector<HTMLButtonElement>('[data-refresh]')!.onclick=()=>void load();panel.querySelector('header button')!.addEventListener('click',()=>panel.close());panel.addEventListener('close',()=>{restore();previousFocus?.focus();});panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();panel.close();}});
 document.addEventListener('click',e=>{if(!(e.target as HTMLElement).closest('[data-leaderboard]')||panel.open)return;previousFocus=document.activeElement as HTMLElement;restore=onOpen();if(current)select.value=current.board;panel.showModal();void load();});
 return {isOpen:()=>panel.open,begin(state:any,online:boolean){
  const board=(online?'coop':'solo')+'-'+state.mode;
  const run={board,stage:state.stage,saved:false,busy:false,token:null as string|null,ticket:Promise.resolve(null) as Promise<string|null>};
  run.ticket=request('/run',{board,stage:state.stage}).then(data=>run.token=data.token as string).catch(()=>null);current=run;
 },isSaved:()=>!!current?.saved,isUploading:()=>!!current?.busy,async qualifies(state:any):Promise<boolean|null>{if(!current||state.score<=0)return false;try{const data=await request('?board='+current.board);return canEnterTopFive(state.score,state.time,data.entries);}catch{return null;}},async finish(state:any,myId:string,container:HTMLElement){
  const run=current;if(!run)return;if(run.saved){container.textContent='本局成绩已上传。';return;}const player=state.players.find((p:any)=>p.id===myId)||state.players[0];
  const result={score:state.score,time:state.time,weapon:player.weapon||'rifle',crew:Math.min(1000000,Math.floor(player.crew))};
  if(result.score<=0){container.textContent='本局暂无分数，击败敌人后可上传成绩。';return;}
  container.innerHTML='<form class="leaderboard-upload"><label>上传本局成绩 · 挑战前五<input maxlength="20" required placeholder="1～20字昵称" aria-label="排行榜昵称"></label><button class="primary" type="submit">上传成绩</button><p role="status">提交时检查上榜资格，连接失败可重试。</p></form>';
  const form=container.querySelector('form')!,input=form.querySelector('input')!,button=form.querySelector('button')!,status=form.querySelector('p')!;
  let busy=false,pending:any=null;
  form.onsubmit=async e=>{
   e.preventDefault();if(busy||run.saved||!input.value.trim())return;busy=true;run.busy=true;button.disabled=true;input.disabled=true;status.textContent='正在连接并保存…';
   try{
    let token=run.token||await run.ticket;
    // Reconnect after an interrupted start request; solo elapsed time is client-simulated.
    if(!token){const data=await request('/run',{board:run.board,stage:run.stage,elapsed:result.time});token=run.token=data.token;}
    pending??={...result,token,nickname:input.value.trim()};
    const saved=await request('/submit',pending);run.saved=true;status.textContent=saved.rank>0?`已保存，当前第 ${saved.rank} 名！`:'已保存，榜单已更新';button.textContent='已上传';
   }catch(error){if((error as any)?.status===400&&error instanceof Error&&error.message.includes('对局连接')){run.token=null;run.ticket=Promise.resolve(null);pending=null;}status.textContent=error instanceof Error?error.message:'上传失败，请重试';button.disabled=false;if(!pending)input.disabled=false;}
   finally{busy=false;run.busy=false;}
  };
 }};
}
