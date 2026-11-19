// Serve one production build and two actual replacement files. Service URLs are local test fixtures.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const [binary,temp]=process.argv.slice(2);
const evidence=await mkdtemp(join(temp,'clarity-config-'));
const root='dist/trails-frontend-clarity/browser';
const file=join(evidence,'trails.conf');
const calls=[];
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path.endsWith('/capabilities')){
    calls.push([path,req.headers.authorization,req.headers.cookie]);
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify([{name:'AUTHENTICATION_REQUIRED',description:'Access policy',value:path.startsWith('/first')?'false':'true'}]));
  }
  const names={'/live':'index.html','/trails.conf':null};
  const name=names[path]??path.slice(1);
  try {
    const bytes=await readFile(path==='/trails.conf'?file:join(root,name));
    res.setHeader('Content-Type',({'.js':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png'})[extname(name)]??'text/plain');
    if(path==='/live')res.setHeader('Set-Cookie','test_cookie=present; Path=/');
    res.end(bytes);
  }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
  const malformed=`http:///127.0.0.1:${server.address().port}/invalid`;
  for(const [i,prefix,expected] of [[1,'/first','Unrestricted access'],[2,'/second/api/','Sign in to Trails'],[3,'','Access blocked'],[4,malformed,'Access blocked']]){
    const start=calls.length;
    await writeFile(file,`TRAILS_SERVICE_LOCATION=${prefix}\n`);
    const page=spawn(binary,['--headless=new','--no-first-run','--disable-background-networking',
      `--user-data-dir=${join(evidence,'browser')}`,'--dump-dom','--virtual-time-budget=6000',`http://127.0.0.1:${server.address().port}/live`],{stdio:['ignore','pipe','ignore']});
    let dom='';page.stdout.on('data',b=>dom+=b);
    assert.equal(await new Promise(resolve=>page.on('exit',resolve)),0);
    assert.ok(dom.includes(expected),expected);
    console.log(JSON.stringify({load:i,prefix,expected,discovery:calls.slice(start)}));
  }
  assert.deepEqual(calls,[['/first/api/capabilities',undefined,undefined],['/second/api/capabilities',undefined,undefined]]);
  console.log('Discovery URLs verified; no cookies or authorization. Empty and malformed locations blocked without discovery.');
}finally{server.close();}
