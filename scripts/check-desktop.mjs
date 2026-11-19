// Desktop acceptance driver: no downloaded driver or browser package.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const [binary, origin, evidenceRoot] = process.argv.slice(2);
const evidence = await mkdtemp(join(evidenceRoot, 'clarity-desktop-'));
const profile = await mkdtemp(join(tmpdir(), 'clarity-profile-'));
const browser = spawn(binary, ['--headless=new','--disable-background-networking','--no-first-run',
  '--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'], {stdio:'ignore'});
console.log('Desktop evidence:', evidence);
async function until(fn) {
  for (let i=0;i<150;i++) { const value=await fn(); if(value)return value; await delay(100); }
  throw Error(`Timed out: ${fn}`);
}
let socket;
try {
  const port=await until(async()=> (await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=> '')).split('\n')[0]);
  const targets=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
  const pending=new Map(), requests=[],errors=[];
  let seq=0;
  function call(method, params={}) {
    const id=++seq;
    return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
  }
  socket.onmessage=({data})=>{
    const msg=JSON.parse(data);
    if(msg.id){const job=pending.get(msg.id);pending.delete(msg.id);msg.error?job.reject(Error(msg.error.message)):job.resolve(msg.result);}
    if(msg.method==='Fetch.requestPaused'){
      const {requestId,request}=msg.params;
      requests.push(request.url);
      const allowed=new URL(request.url).origin===origin && !/\/api(?:\/|$)|\/trails\.conf(?:\?|$)/.test(new URL(request.url).pathname);
      void call(allowed?'Fetch.continueRequest':'Fetch.failRequest',allowed?{requestId}:{requestId,errorReason:'BlockedByClient'});
      if(!allowed)errors.push('Unexpected request: '+request.url);
    }
    if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.text);
  };
  const evaluate=async(expression)=>{
    const res=await call('Runtime.evaluate',{expression,returnByValue:true});
    if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description||expression);
    return res.result.value;
  };
  const key=async(key,code,number,modifiers=0)=>{
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:number,modifiers,
      ...(key==='Enter' && type==='keyDown'?{text:'\r',unmodifiedText:'\r'}:{})});
  };
  const tab=()=>key('Tab','Tab',9), enter=()=>key('Enter','Enter',13), esc=()=>key('Escape','Escape',27);
  const focus=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
  const see=async text=>{
    try {await until(()=>evaluate(`document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`));}
    catch {throw Error(`Missing ${text}: ${await evaluate('document.body.innerText.slice(0,400)')} ${errors.join('; ')}`);}
  };
  async function shot(name){
    const {data}=await call('Page.captureScreenshot');
    await writeFile(join(evidence,name+'.png'),Buffer.from(data,'base64'));
  }
  await call('Page.enable');await call('Runtime.enable');await call('Fetch.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1050,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:origin});await see('Enter offline preview');
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('.login-wrapper .login-body .login-group input')].map(i=>i.labels[0].textContent.trim())`),['Username','Password','Client ID','Client secret']);
  assert.match(await evaluate(`getComputedStyle(document.querySelector('.login-wrapper')).backgroundImage`),/preview-landscape\.png/);
  await tab();assert.match(await evaluate('document.activeElement.href'),/preview\/plans$/);
  await shot('01-login');await enter();await see('Available test plans');await shot('02-plans');
  await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Retired').click()`);
  await see('Legacy checkout');await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Active').click()`);
  await see('Checkout flow');const trigger='button[aria-label="Actions for Checkout flow"]';
  await focus(trigger);await evaluate('window.dialogOpener=document.activeElement;true');await enter();await see('Run test plan');await enter();
  await until(()=>evaluate(`Boolean(document.querySelector('[role=dialog]'))`));await shot('03-run');
  for(let i=0;i<8;i++){await tab();assert.ok(await evaluate(`!!document.activeElement.closest('[role=dialog]')`));}
  await esc();await until(()=>evaluate('document.activeElement===window.dialogOpener'));
  await enter();await see('Open modeller');
  await until(()=>evaluate(`document.activeElement.textContent.trim()==='Run test plan'`));
  await key('ArrowDown','ArrowDown',40);
  await until(()=>evaluate(`document.activeElement.getAttribute('href')==='/preview/model/21'`));await enter();
  await see('Available elements');await until(()=>evaluate(`document.querySelector('a[href="/preview/model/21"]')?.getAttribute('aria-current')==='page'`));
  assert.equal(await evaluate(`document.querySelectorAll('a[aria-current="page"]').length`),1);
  assert.match(await evaluate(`document.querySelector('.graph-viewport svg').getAttribute('aria-label')`),/Open basket/);
  await focus('[aria-label="Graph toolbar"] button:nth-of-type(2)');await enter();await see('125%');
  await focus('[aria-label="Graph toolbar"] button:nth-of-type(3)');await enter();await see('100%');await shot('04-modeller');
  await focus('a[href="/preview/results"]');await enter();await see('Execution history'.toUpperCase());await shot('05-results');
  const ids=()=>evaluate(`[...document.querySelectorAll('tbody tr')].map(row=>Number(row.cells[0].textContent))`);
  const newest=[7653,7652,7651,7650,7649,7648,7647,7646,7645,7644];
  assert.deepEqual(await ids(),newest);
  await focus('input[type=search]');await call('Input.insertText',{text:'7653'});await until(()=>evaluate('document.querySelectorAll("tbody tr").length===1'));
  assert.deepEqual(await ids(),[7653]);
  await evaluate(`const search=document.querySelector('input[type=search]');search.value='';search.dispatchEvent(new Event('input'))`);
  await until(async()=>(await ids()).length===10);assert.deepEqual(await ids(),newest);
  await focus('th button');await enter();await until(()=>evaluate(`document.querySelector('th[aria-sort]').ariaSort==='ascending'`));
  assert.deepEqual(await ids(),[7628,7629,7630,7631,7632,7633,7634,7635,7636,7637]);
  await focus('footer button:last-child');await enter();await see('Page 2 of 3');
  assert.deepEqual(await ids(),[7638,7639,7640,7641,7642,7643,7644,7645,7646,7647]);
  await focus('td a');await enter();await see('Test result details');
  await see('Run #7638');await see('Action #76380');
  await until(()=>evaluate(`document.querySelector('figure img')?.naturalWidth>0`));
  await focus('details details summary');await enter();await enter();await shot('06-detail');
  await focus('main a[href="/preview/results"]');await enter();await see('Search ID');
  await focus('a[href="/login"]');await enter();await see('Sign in to Trails');
  assert.deepEqual(errors,[]);
  await writeFile(join(evidence,'requests.json'),JSON.stringify(requests,null,2));
  console.log('Six states, keyboard traversal, modal focus, result filtering/sorting/paging, inline capture and network isolation passed.',requests.length,'requests');
} finally {
  socket?.close();browser.kill();
}
