import {mkdir,readFile,open} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
const categories=new Set(['bug','balance','weapon','network','suggestion','other']);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
export function normalizeFeedback(body){
 if(!body||typeof body!=='object'||!uuid.test(body.requestId||''))throw Error('请重新打开反馈表单后提交');
 if(!categories.has(body.category))throw Error('请选择反馈类型');
 if(typeof body.message!=='string'||body.message.trim().length<3||body.message.length>2000)throw Error('请填写3～2000字的反馈内容');
 if(body.nickname!==undefined&&(typeof body.nickname!=='string'||body.nickname.length>30))throw Error('昵称最多30字');
 const raw=body.context&&typeof body.context==='object'?body.context:{};
 return {id:body.requestId.toLowerCase(),category:body.category,nickname:text(body.nickname,30),message:body.message.trim(),version:text(body.version,30),
  context:{mode:['menu','campaign','endless','hex'].includes(raw.mode)?raw.mode:'menu',online:raw.online===true,time:Number.isFinite(raw.time)?Math.max(0,Math.min(604800,Math.round(raw.time))):0,
   stage:Number.isFinite(raw.stage)?Math.max(1,Math.min(10000,Math.round(raw.stage))):1,weapon:['rifle','missile','rail'].includes(raw.weapon)?raw.weapon:'rifle'}};
}
export async function readFeedback(file){
 try{return (await readFile(file,'utf8')).split('\n').filter(Boolean).flatMap(line=>{try{const row=JSON.parse(line);return row.id&&row.createdAt&&row.message?[row]:[];}catch{return [];}});}catch(error){if(error.code==='ENOENT')return [];throw error;}
}
export async function createFeedbackHandler({file=resolve('data/feedback.jsonl'),version,now=()=>Date.now(),limit=8,windowMs=600000}={}){
 const existing=await readFeedback(file),records=new Map(existing.map(row=>[row.id,row])),pending=new Map(),buckets=new Map();let queue=Promise.resolve();
 const fingerprint=row=>JSON.stringify({id:row.id,category:row.category,nickname:row.nickname,message:row.message,version:row.version,context:row.context});
 const save=row=>{
  const inFlight=pending.get(row.id);if(inFlight){if(inFlight.key!==fingerprint(row)){const error=Error('反馈内容已变化，请重新提交');error.status=409;throw error;}return inFlight.job;}
  const job=queue.then(async()=>{
   const previous=records.get(row.id);if(previous){if(fingerprint(previous)!==fingerprint(row)){const error=Error('反馈内容已变化，请重新提交');error.status=409;throw error;}return {row:previous,duplicate:true};}
   const entry={...row,createdAt:new Date(now()).toISOString(),serverVersion:version,status:'pending_owner_review'};
   await mkdir(dirname(file),{recursive:true,mode:0o700});
   const handle=await open(file,'a',0o600);try{await handle.writeFile('\n'+JSON.stringify(entry)+'\n','utf8');await handle.sync();}finally{await handle.close();}
   records.set(row.id,entry);return {row:entry,duplicate:false};
  });queue=job.catch(()=>{});pending.set(row.id,{job,key:fingerprint(row)});job.finally(()=>pending.delete(row.id)).catch(()=>{});return job;
 };
 const json=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
 return async(req,res)=>{
  if(String(req.url||'').split('?')[0]!=='/api/feedback')return false;
  if(req.method!=='POST'){res.setHeader('Allow','POST');json(res,405,{error:'此入口仅用于提交反馈'});return true;}
  try{
   if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host){json(res,403,{error:'请在游戏页面提交反馈'});return true;}
   if(!String(req.headers['content-type']||'').startsWith('application/json')){json(res,415,{error:'请求格式不正确'});return true;}
   let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>8192){json(res,413,{error:'反馈内容过长'});return true;}chunks.push(chunk);}
   let row;try{row=normalizeFeedback(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch(error){json(res,400,{error:error instanceof SyntaxError?'请求格式不正确':error.message});return true;}
   const old=records.get(row.id);if(old&&fingerprint(old)!==fingerprint(row)){json(res,409,{error:'反馈内容已变化，请重新提交'});return true;}
   if(!old&&!pending.has(row.id)){
    const key=String(req.headers['cf-connecting-ip']||req.socket.remoteAddress||'local');const current=now();
    if(buckets.size>10000)for(const [k,v] of buckets)if(current-v.start>=windowMs)buckets.delete(k);
    const bucket=buckets.get(key);if(bucket&&current-bucket.start<windowMs){if(bucket.count>=limit){res.setHeader('Retry-After',String(Math.ceil((windowMs-current+bucket.start)/1000)));json(res,429,{error:'反馈提交较频繁，请稍后再试'});return true;}bucket.count++;}else buckets.set(key,{start:current,count:1});
   }
   const result=await save(row);json(res,result.duplicate?200:201,{id:result.row.id,createdAt:result.row.createdAt,message:'已收到反馈，将汇总给作者确认'});
  }catch(error){if(error.status)json(res,error.status,{error:error.message});else{console.error('Feedback storage failed:',error.code||'unknown');json(res,500,{error:'暂时无法保存，请稍后重试，已填写内容会保留'});}}
  return true;
 };
}
