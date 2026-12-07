import {mkdir,readFile,open} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
export const boards=['solo-hex','solo-endless','coop-endless','solo-campaign','coop-campaign'];
const hash=token=>createHash('sha256').update(token).digest('hex');
export const compareScores=(a,b)=>b.score-a.score||b.time-a.time||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id);
export const topFive=(rows,board)=>rows.filter(row=>row.board===board).sort(compareScores).slice(0,5);
const publicRow=({nickname,score,time,stage,weapon,crew,createdAt})=>({nickname,score,time,stage,weapon,crew,createdAt});
const fail=(status,message)=>Object.assign(Error(message),{status});
export async function createLeaderboardHandler({file=resolve('data/leaderboard.jsonl'),version,now=()=>Date.now(),limit=30}={}){
 let rows=[];try{rows=(await readFile(file,'utf8')).split('\n').filter(Boolean).flatMap(line=>{try{const r=JSON.parse(line);return boards.includes(r.board)&&r.id&&typeof r.nickname==='string'&&Number.isSafeInteger(r.score)&&Number.isFinite(r.time)?[r]:[];}catch{return [];}});}catch(e){if(e.code!=='ENOENT')throw e;}
 const runs=new Map(),buckets=new Map();let queue=Promise.resolve();
 const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
 return async(req,res)=>{
  const url=new URL(req.url,'http://localhost');if(!['/api/leaderboard','/api/leaderboard/run','/api/leaderboard/submit'].includes(url.pathname))return false;
  try{
   if(url.pathname==='/api/leaderboard'&&req.method==='GET'){
    const board=url.searchParams.get('board')||'solo-endless';if(!boards.includes(board))throw fail(400,'请选择有效榜单');json(res,200,{board,entries:topFive(rows,board).map(publicRow)});return true;
   }
   if(req.method!=='POST'||url.pathname==='/api/leaderboard')throw fail(405,'不支持此请求方式');
   if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)throw fail(403,'请在游戏内上传成绩');
   if(!String(req.headers['content-type']||'').startsWith('application/json'))throw fail(415,'请求格式不正确');
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw fail(413,'请求过长');chunks.push(chunk);}
   let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail(400,'请求格式不正确');}if(!body||typeof body!=='object')throw fail(400,'请求格式不正确');
   const time=now();for(const [k,r] of runs)if(time-r.startedAt>90000000)runs.delete(k);
   for(const [k,b] of buckets)if(time-b.start>600000)buckets.delete(k);
   const key=String(req.headers['cf-connecting-ip']||req.socket.remoteAddress||'local');let bucket=buckets.get(key);if(!bucket){bucket={start:time,count:0};buckets.set(key,bucket);}if(++bucket.count>limit)throw fail(429,'操作较频繁，请稍后重试');
   if(url.pathname==='/api/leaderboard/run'){
    if(!boards.includes(body.board)||!Number.isSafeInteger(body.stage)||body.stage<1||body.stage>10000)throw fail(400,'对局信息不正确');
    const elapsed=body.elapsed??0;if(!Number.isFinite(elapsed)||elapsed<0||elapsed>86400)throw fail(400,'对局时长不正确');
    if(runs.size>=10000)throw fail(503,'排行榜暂忙，请稍后再试');const token=randomUUID();runs.set(hash(token),{board:body.board,stage:body.stage,startedAt:time-elapsed*1000});json(res,201,{token});return true;
   }
   if(typeof body.token!=='string'||body.token.length>100)throw fail(400,'缺少本局凭证，请重新开局');
   const id=hash(body.token),run=runs.get(id);
   if(typeof body.nickname!=='string'||!body.nickname.trim()||body.nickname.length>20||/[\p{Cc}\p{Cf}]/u.test(body.nickname))throw fail(400,'请填写1～20字昵称，不含控制字符');
   if(!Number.isSafeInteger(body.score)||body.score<=0||body.score%50!==0||!Number.isFinite(body.time)||body.time<1||body.time>86400||body.score>Math.ceil(body.time)*10000)throw fail(400,'成绩数据不正确');
   if(!['rifle','missile','rail'].includes(body.weapon)||!Number.isSafeInteger(body.crew)||body.crew<1||body.crew>1000000)throw fail(400,'人物信息不正确');
   const entry={id,nickname:body.nickname.trim(),score:body.score,time:Math.floor(body.time),weapon:body.weapon,crew:body.crew};
   const job=queue.then(async()=>{
    const existing=rows.find(r=>r.id===id);if(existing){if(['nickname','score','time','weapon','crew'].some(k=>existing[k]!==entry[k]))throw fail(409,'本局成绩已经上传，不能重复修改');return {duplicate:true,row:existing};}
    if(!run||entry.time>(time-run.startedAt)/1000+5)throw fail(400,'对局连接已失效或时长不符，请重试上传');
    Object.assign(entry,{board:run.board,stage:run.stage,createdAt:new Date(time).toISOString(),version});
    if(!topFive([...rows,entry],run.board).some(r=>r.id===id))throw fail(409,'榜单已更新，本局暂未进入前五');
    await mkdir(dirname(file),{recursive:true,mode:0o700});const handle=await open(file,'a',0o600);try{await handle.writeFile('\n'+JSON.stringify(entry)+'\n');await handle.sync();}finally{await handle.close();}
    rows.push(entry);runs.delete(id);return {duplicate:false,row:entry};
   });queue=job.catch(()=>{});const result=await job;
   const top=topFive(rows,result.row.board);json(res,result.duplicate?200:201,{rank:top.findIndex(r=>r.id===id)+1,entries:top.map(publicRow)});
  }catch(e){if(!e.status)console.error('Leaderboard storage failed:',e.code||'unknown');json(res,e.status||500,{error:e.status?e.message:'暂时无法保存，昵称已保留，请重试'});}return true;
 };
}
