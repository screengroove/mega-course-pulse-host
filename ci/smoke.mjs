import {spawn,execFileSync} from 'node:child_process';
import {randomBytes,createHmac} from 'node:crypto';
import {existsSync,mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';

const key=randomBytes(32);
const result=join(mkdtempSync(join(tmpdir(),'pulse-smoke-')),'result');
const child=spawn('node_modules/.bin/tsx',['src/pulse/host.ts'],{cwd:'rig',stdio:'inherit',env:{
  ...process.env,NODE_OPTIONS:'--import='+resolve('ci/smoke-fetch.mjs'),SMOKE_RESULT:result,
  PULSE_PING_KEY:'whsec_'+key.toString('base64'),PULSE_OWNER_CODE:'ci-fixture',
  PULSE_MODEL:'qwen2.5-coder:3b',PULSE_MODEL_URL:'http://127.0.0.1:12437/v1/chat/completions',PORT:'8793'
}});
try {
  for(let step=0;step<25;step++) {
    try {if((await fetch('http://127.0.0.1:8793/.well-known/mega-pulse.json')).ok)break;} catch {}
    await new Promise(resolve=>setTimeout(resolve,400));
  }
  const id='ci-functional-fixture',ts=String(Math.floor(Date.now()/1000));
  const body=JSON.stringify({kind:'test',issue:12,reply:'https://hq.mega.dev/local-ci-fixture',
    files:{'src/digest/owner.ts':'export function ownerOf(value: string | null): string { return String(value); }\n'}});
  const sig=createHmac('sha256',key).update(id+'.'+ts+'.'+body).digest('base64');
  const res=await fetch('http://127.0.0.1:8793/',{method:'POST',headers:{'content-type':'application/json','webhook-id':id,
    'webhook-timestamp':ts,'webhook-signature':'v1,'+sig},body});
  if(res.status!==202 || !existsSync(result))throw Error('Synthetic regression check failed, host status '+res.status);
  execFileSync('node_modules/.bin/tsx',[resolve('ci/green-smoke.mts'),result],{cwd:'rig',stdio:'inherit'});
  console.log('The generated regression test failed on the bug and passed on the corrected fixture.');
} finally {child.kill('SIGTERM');}
