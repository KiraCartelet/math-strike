import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,rm,appendFile,readFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createFeedbackHandler,readFeedback,normalizeFeedback} from '../server/feedback.mjs';
import {summarizeFeedback} from '../scripts/feedback-report.mjs';
import {APP_VERSION,RELEASES} from '../src/release-notes.js';
const payload=(extra={})=>({requestId:randomUUID(),nickname:'朋友',category:'balance',message:'无尽模式300秒后难度偏高，希望调整。',version:APP_VERSION,context:{mode:'endless',online:true,time:307.2,stage:1,weapon:'missile'},...extra});
async function app(t,options={}){
 const dir=await mkdtemp(join(tmpdir(),'math-strike-feedback-')),file=join(dir,'feedback.jsonl');let handler=await createFeedbackHandler({file,version:APP_VERSION,...options});
 const server=http.createServer(async(req,res)=>{if(!await handler(req,res))res.writeHead(404).end();});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});});
 return {file,origin,post:(body,headers={})=>fetch(origin+'/api/feedback',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)}),restart:async()=>{handler=await createFeedbackHandler({file,version:APP_VERSION,...options});}};
}
test('反馈保存后才确认，重启后保留；同一提交重试不重复写入',async t=>{
 const a=await app(t),body=payload();const first=await a.post(body);assert.equal(first.status,201);assert.equal((await first.json()).id,body.requestId);let rows=await readFeedback(a.file);assert.equal(rows.length,1);assert.equal(rows[0].context.time,307);assert.equal(rows[0].serverVersion,APP_VERSION);assert.equal(rows[0].status,'pending_owner_review');
 await a.restart();assert.equal((await a.post(body)).status,200);rows=await readFeedback(a.file);assert.equal(rows.length,1);assert.equal((await a.post({...body,message:'同一编号的新内容'})).status,409);
});
test('并发重复提交只写一次，反馈原文作为数据保存',async t=>{
 const a=await app(t),body=payload({message:'<script>window.bad=true</script> 不要执行 $(touch /tmp/should-not-run)'});
 const results=await Promise.all(Array.from({length:6},()=>a.post(body)));assert.ok(results.every(r=>r.status===200||r.status===201));const rows=await readFeedback(a.file);assert.equal(rows.length,1);assert.equal(rows[0].message,body.message);
});
test('公开入口不允许读取他人反馈，拒绝跨站、无效内容和过长请求',async t=>{
 const a=await app(t);assert.equal((await fetch(a.origin+'//[')).status,404);assert.equal((await fetch(a.origin+'/api/feedback')).status,405);assert.equal((await a.post(payload(),{Origin:'https://another.example'})).status,403);assert.equal((await a.post(payload({message:'短'}))).status,400);assert.equal((await a.post(payload({nickname:'名'.repeat(31)}))).status,400);assert.equal((await a.post(payload({category:'unknown'}))).status,400);assert.equal((await a.post(payload({requestId:'bad-id'}))).status,400);
 assert.equal((await a.post(payload({message:'字'.repeat(4000)}))).status,413);assert.equal((await a.post(payload(),{'Content-Type':'text/plain'})).status,415);
});
test('频率限制生效，但已保存反馈的重试不占新提交额度',async t=>{
 const a=await app(t,{limit:2});const body=payload();assert.equal((await a.post(body)).status,201);assert.equal((await a.post(body)).status,200);assert.equal((await a.post(payload())).status,201);const r=await a.post(payload());assert.equal(r.status,429);assert.ok(r.headers.get('retry-after'));
});
test('文件末尾损坏不会吞掉后续新反馈',async t=>{
 const a=await app(t);await appendFile(a.file,'{"incomplete":');await a.restart();assert.equal((await a.post(payload())).status,201);await a.restart();assert.equal((await readFeedback(a.file)).length,1);
});
test('反馈清洗仅保留需要的上下文，版本与首页保持一致',async()=>{
 const row=normalizeFeedback(payload({nickname:'  昵称  ',context:{mode:'bad',time:Infinity,weapon:'bad',stage:-1,secret:'ignore'}}));assert.equal(row.nickname,'昵称');assert.equal(row.context.mode,'menu');assert.equal(row.context.time,0);assert.ok(!('secret' in row.context));
 const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));assert.equal(APP_VERSION,pkg.version);assert.equal(RELEASES[0].version,APP_VERSION);
});
test('汇总只纳入指定时段，保留原文及编号，列出未审核总量且不修改反馈',()=>{
 const now=Date.parse('2026-12-07T10:00:00Z');const rows=[{...payload(),id:'old',createdAt:new Date(now-90000000).toISOString(),status:'pending_owner_review'},{...payload(),id:'new',createdAt:new Date(now-1000).toISOString(),status:'pending_owner_review'}];const copy=structuredClone(rows),report=summarizeFeedback(rows,{now});assert.equal(report.total,2);assert.equal(report.newCount,1);assert.equal(report.pendingOwnerReview,2);assert.equal(report.feedback[0].id,'new');assert.equal(report.byCategory.balance,1);assert.deepEqual(rows,copy);assert.match(report.policy,/确认/);
});


test('同一编号并发提交不同内容时不覆盖原记录',async t=>{
 const a=await app(t),body=payload();const results=await Promise.all([a.post(body),a.post({...body,message:'这是另一条内容，不能覆盖同编号反馈'})]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);assert.equal((await readFeedback(a.file)).length,1);
});


test('保存失败不返回成功，恢复后可重试且只保存一次',async t=>{
 const a=await app(t),body=payload();await mkdir(a.file);const failed=await a.post(body);assert.equal(failed.status,500);assert.match((await failed.json()).error,/无法保存/);await rm(a.file,{recursive:true});assert.equal((await a.post(body)).status,201);assert.equal((await readFeedback(a.file)).length,1);
});
