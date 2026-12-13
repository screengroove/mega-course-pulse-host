const base=process.env.QUEUE_URL;
if(!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(base)) throw Error('Unexpected queue URL');
const headers={authorization:'Bearer '+process.env.RUNNER_KEY};
const until=Date.now()+35*60*1000;
while(Date.now()<until){
  const res=await fetch(base+'/next',{headers,redirect:'error'});
  if(!res.ok)throw Error('Queue unavailable '+res.status);
  const job=await res.json();
  if(job){
    const run=await fetch('http://127.0.0.1:8792/',{method:'POST',headers:{'content-type':'application/json','webhook-id':job.id,'webhook-signature':job.sig,'webhook-timestamp':job.ts},body:job.body});
    if(run.ok){
      await fetch(base+'/done',{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({id:job.id}),redirect:'error'});
      console.log('Delivered signed course request');
    }else console.log('Host returned',run.status);
  }
  await new Promise(resolve=>setTimeout(resolve,2500));
}
