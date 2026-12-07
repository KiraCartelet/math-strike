import http from 'node:http';
import {createLeaderboardHandler} from './leaderboard.mjs';
import {createFeedbackHandler} from './feedback.mjs';
import {APP_VERSION} from '../src/release-notes.js';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {WebSocketServer} from 'ws';
import {createState,advanceState,step} from '../src/simulation.js';
const production=process.env.NODE_ENV==='production';
const vite=production?null:await (await import('vite')).createServer({server:{middlewareMode:true,fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/data/**']}},appType:'spa'});
const feedback=await createFeedbackHandler({file:process.env.FEEDBACK_FILE||resolve('data/feedback.jsonl'),version:APP_VERSION});
const leaderboard=await createLeaderboardHandler({file:process.env.LEADERBOARD_FILE||resolve('data/leaderboard.jsonl'),version:APP_VERSION});
const server=http.createServer(async(req,res)=>{if(await leaderboard(req,res)||await feedback(req,res))return;if(vite)return vite.middlewares(req,res);try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const root=resolve('dist');const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+'/')){res.writeHead(403).end();return;}const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(file)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end('Not found');}});
const wss=new WebSocketServer({server,path:'/room',maxPayload:2048});const rooms=new Map();let serial=0;
const send=(ws,msg)=>{if(ws.readyState===1)ws.send(JSON.stringify(msg));};
const broadcast=(r,msg)=>r.clients.forEach(c=>send(c.ws,msg));
function lobby(r){broadcast(r,{type:'lobby',code:r.code,players:r.clients.map(c=>c.id),host:r.clients[0]?.id});}
wss.on('connection',ws=>{const client={ws,id:'p'+(++serial),room:null};send(ws,{type:'hello',id:client.id});ws.on('message',raw=>{try{const m=JSON.parse(raw);if(m.type==='ping'){send(ws,{type:'pong',time:m.time});return;}if(m.type==='create'||m.type==='join'){if(client.room)return;if(rooms.size>=500&&m.type==='create')return send(ws,{type:'error',message:'房间已满，请稍后重试'});let r;if(m.type==='create'){let code;do{code=Math.random().toString(36).slice(2,8).toUpperCase();}while(rooms.has(code));r={code,clients:[],state:null,inputs:{}};rooms.set(code,r);}else{r=rooms.get(String(m.code).toUpperCase());if(!r)return send(ws,{type:'error',message:'找不到房间，请核对房间码'});if(r.clients.length>=2||r.state)return send(ws,{type:'error',message:'房间已满或已经开始'});}r.clients.push(client);client.room=r;lobby(r);}const r=client.room;if(!r)return;if(m.type==='start'&&m.mode==='hex')return send(ws,{type:'error',message:'海克斯无尽暂仅支持单人'});if(m.type==='start'&&r.clients[0]===client&&r.clients.length===2&&(!r.state||r.state.status!=='playing')){r.state=r.state?advanceState(r.state):createState(r.clients.map(c=>c.id),1,m.mode==='endless'?'endless':'campaign');r.inputs={};broadcast(r,{type:'started'});}if(m.type==='input'&&r.state&&Number.isFinite(m.x)&&Number.isFinite(m.y))r.inputs[client.id]={x:Math.max(53,Math.min(427,m.x)),y:Math.max(450,Math.min(735,m.y))};}catch{send(ws,{type:'error',message:'无效消息'});}});ws.on('close',()=>{const r=client.room;if(!r)return;r.clients=r.clients.filter(c=>c!==client);if(!r.clients.length)rooms.delete(r.code);else{r.state=null;r.inputs={};broadcast(r,{type:'peer-left'});lobby(r);}});});
let tick=0;
setInterval(()=>{tick++;for(const r of rooms.values())if(r.state){step(r.state,1/30,r.inputs);if(tick%2===0){
 // 15Hz snapshots, rounded coordinates, omit simulation-only projectile fields.
 const packet=JSON.stringify({type:'state',state:{...r.state,bullets:r.state.bullets.map(({x,y,v,vx,owner,powered,spread,weapon,speed,finisher})=>({x,y,v,vx,owner,powered,spread,weapon,speed,finisher}))}},(key,value)=>
  ['shot','fireInterval','critFxCooldown','healBudget','spawn','gate','itemTimer','lastItemKind','fire'].includes(key)?undefined:
  typeof value==='number'&&Number.isFinite(value)?Math.round(value*1000)/1000:value);
 for(const c of r.clients)if(c.ws.readyState===1&&c.ws.bufferedAmount<65536)c.ws.send(packet);
}}},1000/30);
server.listen(Number(process.env.PORT)||5173,'0.0.0.0',()=>console.log('Math Strike ready: http://localhost:'+(process.env.PORT||5173)));
