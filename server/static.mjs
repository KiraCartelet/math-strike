import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {brotliCompress,gzip} from 'node:zlib';
import {promisify} from 'node:util';
const br=promisify(brotliCompress),gz=promisify(gzip);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
export function createStaticHandler(directory){
 const root=resolve(directory),cache=new Map();
 return async(req,res)=>{try{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')){res.writeHead(403).end();return;}
  const info=await stat(file),key=info.mtimeMs+':'+info.size;let entry=cache.get(file);
  if(!entry||entry.key!==key){entry={key,data:await readFile(file),compressed:{}};cache.set(file,entry);}
  const type=types[extname(file)]||'application/octet-stream';res.setHeader('Content-Type',type);
  res.setHeader('Cache-Control',path.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache');
  res.setHeader('Vary','Accept-Encoding');
  const accepted=String(req.headers['accept-encoding']||'').split(',').map(part=>{const [name,...params]=part.trim().split(';');const q=params.find(p=>p.trim().startsWith('q='));return {name,q:q?Number(q.trim().slice(2)):1};}).filter(e=>e.q>0);
  const encoding=entry.data.length>1024&&/text\/|svg/.test(type)?['br','gzip'].filter(name=>accepted.some(e=>e.name===name)).sort((a,b)=>accepted.find(e=>e.name===b).q-accepted.find(e=>e.name===a).q)[0]:undefined;
  let data=entry.data;if(encoding){entry.compressed[encoding]||=(encoding==='br'?br:gz)(entry.data);data=await entry.compressed[encoding];res.setHeader('Content-Encoding',encoding);}
  res.setHeader('Content-Length',data.length);res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(404).end('Not found');}};
}
