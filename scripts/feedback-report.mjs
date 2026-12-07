import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFeedback} from '../server/feedback.mjs';
export function summarizeFeedback(records,{now=Date.now(),since=now-86400000}={}){
 const rows=records.filter(row=>Number.isFinite(Date.parse(row.createdAt))&&Date.parse(row.createdAt)<=now).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
 const recent=rows.filter(row=>Date.parse(row.createdAt)>=since),byCategory={};for(const row of recent)byCategory[row.category]=(byCategory[row.category]||0)+1;
 return {generatedAt:new Date(now).toISOString(),since:new Date(since).toISOString(),total:rows.length,newCount:recent.length,pendingOwnerReview:rows.filter(row=>row.status==='pending_owner_review').length,byCategory,
  feedback:recent.slice(-100).map(({id,createdAt,category,nickname,message,version,serverVersion,context,status})=>({id,createdAt,category,nickname,message,version,serverVersion,context,status})),omitted:Math.max(0,recent.length-100),policy:'仅汇总和提出方案，任何游戏修改均须作者明确确认'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2),get=key=>{const i=args.indexOf(key);return i>=0?args[i+1]:undefined;};
 const file=resolve(get('--file')||'data/feedback.jsonl'),raw=get('--since');const since=raw?Date.parse(raw):Date.now()-86400000;
 if(!Number.isFinite(since))throw Error('--since 必须为有效日期');
 console.log(JSON.stringify(summarizeFeedback(await readFeedback(file),{since}),null,2));
}
