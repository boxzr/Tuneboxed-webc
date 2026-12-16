import {spawn} from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path';
const out=process.argv[2]; const only=process.argv.slice(3); const SH=JSON.parse(fs.readFileSync(out+'/shots.json','utf8'));
const exe=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f=>fs.existsSync(f));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tbshot-')); const port=9300+Math.floor(Math.random()*600);
const p=spawn(exe,['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+dir,'--no-first-run','--window-size=1280,720','--use-angle=d3d11','--enable-gpu','about:blank'],{stdio:'ignore'});
const sl=ms=>new Promise(r=>setTimeout(r,ms)); let t; for(let i=0;i<50&&!t;i++){await sl(200);try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r); let id=0;const cb={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id)cb[d.id]?.(d.result||d)};
const c=(method,params={})=>new Promise(r=>{cb[++id]=r;ws.send(JSON.stringify({id,method,params}))});
await c('Page.enable');
for(const [n,o] of Object.entries(SH)){ if(only.length&&!only.includes(n))continue;
 await c('Page.navigate',{url:'http://localhost:5199/faq'}); await sl(1800);
 const r=await c('Runtime.evaluate',{expression:`import('/src/_stills.tsx').then(m=>m.shoot(${JSON.stringify(o)}))`,awaitPromise:true,returnByValue:true});
 const v=r.result?.value; if(!v){console.log(n,JSON.stringify(r).slice(0,600));continue} console.log(n,'cast',v.n);
 for(const k of ['bg','k','w','n3'])fs.writeFileSync(`${out}/${n}_${k}.png`,Buffer.from(v[k].split(',')[1],'base64'));}
await c('Browser.close').catch(()=>{});await sl(400);p.kill();try{fs.rmSync(dir,{recursive:true,force:true})}catch{}process.exit(0)
