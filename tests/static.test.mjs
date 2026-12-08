import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {brotliDecompressSync,gunzipSync} from 'node:zlib';
import {createStaticHandler} from '../server/static.mjs';
test('生产脚本按协商压缩，禁用压缩时原文返回，缓存更新后不会返回旧脚本',async()=>{const root=await mkdtemp(join(tmpdir(),'math-static-'));try{await mkdir(join(root,'assets'));const file=join(root,'assets','game-abc.js'),source='console.log("数学突围");\n'.repeat(200);await writeFile(file,source);const serve=createStaticHandler(root);async function request(accept,url='/assets/game-abc.js',method='GET'){const headers={};let body,status=200;await serve({url,method,headers:{'accept-encoding':accept}},{setHeader(k,v){headers[k]=v;},writeHead(code){status=code;return this;},end(data){body=data;}});return {headers,body,status};}
for(const [accept,encoding,decompress] of [['br, gzip','br',brotliDecompressSync],['gzip','gzip',gunzipSync],['br;q=0, gzip;q=1','gzip',gunzipSync]]){const r=await request(accept);assert.equal(r.status,200);assert.equal(r.headers['Content-Encoding'],encoding);assert.equal(decompress(r.body).toString(),source);assert.ok(r.body.length<Buffer.byteLength(source)/4);assert.match(r.headers['Cache-Control'],/immutable/);assert.equal(r.headers.Vary,'Accept-Encoding');}
const raw=await request('br;q=0,gzip;q=0');assert.equal(raw.headers['Content-Encoding'],undefined);assert.equal(raw.body.toString(),source);assert.equal((await request('gzip','/assets/game-abc.js','HEAD')).body,undefined);
await writeFile(file,source+'newVersion();');assert.equal(gunzipSync((await request('gzip')).body).toString(),source+'newVersion();');await writeFile(join(root,'index.html'),'<p>正在加载游戏</p>');assert.equal((await request('br','/')).headers['Cache-Control'],'no-cache');assert.equal((await request('br','/missing.js')).status,404);assert.equal((await request('br','/%2e%2e%2fsecret')).status,403);
}finally{await rm(root,{recursive:true,force:true});}});
