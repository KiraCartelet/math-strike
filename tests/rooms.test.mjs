import test from 'node:test';
import assert from 'node:assert/strict';
import {WebSocket} from 'ws';
const origin=process.env.TEST_ORIGIN||'ws://localhost:5173/room';
function client(){const ws=new WebSocket(origin);const queue=[];ws.on('message',raw=>queue.push(JSON.parse(raw)));return {ws,queue};}
async function receive(c,type){const until=Date.now()+5000;while(Date.now()<until){const i=c.queue.findIndex(m=>m.type===type);if(i>=0)return c.queue.splice(i,1)[0];await new Promise(r=>setTimeout(r,20));}throw Error('Timed out: '+type);}
test('真实双客户端创建、加入、开始、同步及断线恢复大厅',async()=>{const a=client(),b=client();try{await receive(a,'hello');await receive(b,'hello');a.ws.send(JSON.stringify({type:'create'}));const room=await receive(a,'lobby');b.ws.send(JSON.stringify({type:'join',code:room.code}));assert.equal((await receive(b,'lobby')).players.length,2);a.ws.send(JSON.stringify({type:'start'}));await receive(a,'started');await receive(b,'started');const s=await receive(a,'state');assert.equal(s.state.players.length,2);assert.equal((await receive(b,'state')).state.stage,1);let ga,gb;while(!ga){const m=await receive(a,'state');ga=m.state.gates[0];}while(!gb){const m=await receive(b,'state');gb=m.state.gates.find(g=>g.id===ga.id);}assert.deepEqual(ga.left,gb.left);assert.deepEqual(ga.right,gb.right);assert.equal(typeof ga.left.value,'number');assert.ok(ga.left.label);let ia,ib;while(!ia){const m=await receive(a,'state');assert.ok(m.state.time<10,'item should spawn within 10 seconds');ia=m.state.items[0];}while(!ib){const m=await receive(b,'state');assert.ok(m.state.time<10,'peer should see same item');ib=m.state.items.find(i=>i.id===ia.id);}assert.equal(ia.kind,ib.kind);assert.equal(ia.x,ib.x);assert.ok(['power','spread','barrier'].includes(ia.kind));const c=client();await receive(c,'hello');c.ws.send(JSON.stringify({type:'join',code:room.code}));assert.match((await receive(c,'error')).message,/已满|已经开始/);c.ws.close();b.ws.close();await receive(a,'peer-left');const l=await receive(a,'lobby');if(l.players.length!==1)assert.equal((await receive(a,'lobby')).players.length,1);}finally{a.ws.close();b.ws.close();}});

test('双人无尽同步、输入权威位置与延迟探测',async()=>{
 const a=client(),b=client();try{
 const hello=await receive(a,'hello');await receive(b,'hello');a.ws.send(JSON.stringify({type:'create'}));const room=await receive(a,'lobby');
 b.ws.send(JSON.stringify({type:'join',code:room.code}));await receive(b,'lobby');a.ws.send(JSON.stringify({type:'start',mode:'endless'}));await receive(a,'started');await receive(b,'started');
 const first=await receive(a,'state');assert.equal(first.state.mode,'endless');assert.ok(first.state.players.every(p=>p.damageCap===40&&p.rateCap===6&&p.damageGrowth===0&&p.rateGrowth===0));assert.equal((await receive(b,'state')).state.mode,'endless');
 a.ws.send(JSON.stringify({type:'input',x:390,y:700}));let reached=false;
 for(let i=0;i<10;i++){const m=await receive(b,'state');if(m.state.players.find(p=>p.id===hello.id).x===390){reached=true;break;}}assert.ok(reached);
 a.ws.send(JSON.stringify({type:'ping',time:1234}));assert.equal((await receive(a,'pong')).time,1234);
 }finally{a.ws.close();b.ws.close();}
});
