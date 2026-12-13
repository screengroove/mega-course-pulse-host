import {spawn} from 'node:child_process';
function queue(path,body){
  return new Promise((resolve,reject)=>{
    const args=['--fail-with-body','--silent','--show-error','--max-time','15','--header','@-'];
    if (body) args.push('--header','Content-Type: application/json','--data',JSON.stringify(body));
    const child=spawn('curl',[...args,base+path],{stdio:['pipe','pipe','pipe']});
    let output='';child.stdout.on('data',bytes=>output+=bytes);
    child.on('error',reject);
    child.on('close',code=>code===0 ? resolve(output?JSON.parse(output):null):reject(Error('Queue request failed ('+code+')')));
    child.stdin.end('Authorization: Bearer '+process.env.RUNNER_KEY+'\n');
  });
}
const base=process.env.QUEUE_URL;
if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(base)) throw Error('Unexpected queue URL');
const headers={authorization:'Bearer '+process.env.RUNNER_KEY};
const until=Date.now()+35*60*1000;
while(Date.now()<until){
  const job=await queue('/next');
  if(job){
    const run=await fetch('http://127.0.0.1:8792/',{method:'POST',headers:{'content-type':'application/json','webhook-id':job.id,'webhook-signature':job.sig,'webhook-timestamp':job.ts},body:job.body});
    if(run.ok){
      await queue('/done',{id:job.id});
      console.log('Delivered signed course request');
    }else console.log('Host returned',run.status);
  }
  await new Promise(resolve=>setTimeout(resolve,2500));
}
