import { spawn } from 'node:child_process';

const base = new URL(process.env.QUEUE_URL);
if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash)
  throw new Error('Set QUEUE_URL to the approved HTTPS origin');

function queue(path, body) {
  return new Promise((resolve, reject) => {
    const args = ['--fail-with-body','--silent','--show-error','--max-time','15','--proto','=https','--header','@-'];
    if (body) args.push('--header','Content-Type: application/json','--data',JSON.stringify(body));
    const child = spawn('curl',[...args,new URL(path,base).href],{stdio:['pipe','pipe','pipe']});
    let output = '';
    child.stdout.on('data', bytes => { output += bytes; });
    child.on('error',reject);
    child.on('close',code => {
      if (code !== 0) return reject(new Error('Queue request failed ('+code+')'));
      try { resolve(output ? JSON.parse(output) : null); } catch { reject(new Error('Queue returned an unexpected response')); }
    });
    child.stdin.end('Authorization: Bearer '+process.env.RUNNER_KEY+'\n');
  });
}

const until = Date.now() + 35 * 60 * 1000;
let unavailable = 0;
while (Date.now() < until) {
  let job;
  try {
    job = await queue('/next');
    unavailable = 0;
  } catch (error) {
    if (++unavailable >= 3) throw error;
    await new Promise(resolve => setTimeout(resolve,10000));
    continue;
  }
  if (job) {
    const run = await fetch('http://127.0.0.1:8792/', {
      method:'POST', redirect:'error',
      headers:{'content-type':'application/json','webhook-id':job.id,'webhook-signature':job.sig,'webhook-timestamp':job.ts},
      body:job.body
    });
    if (run.ok) {
      await queue('/done',{id:job.id,lease:job.lease});
      console.log('Delivered signed course request');
    } else {
      console.log('Host returned',run.status);
    }
  }
  await new Promise(resolve => setTimeout(resolve,2500));
}
