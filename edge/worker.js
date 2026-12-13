export class PulseQueue {
  constructor(state,env){this.store=state.storage;this.env=env;}
  async fetch(req){
    const url=new URL(req.url);
    if(url.pathname==='/next' || url.pathname==='/done'){
      if(req.headers.get('authorization')!=='Bearer '+this.env.RUNNER_KEY)return new Response(null,{status:403});
      if(url.pathname==='/next' && req.method==='GET'){
        const pending=await this.store.list({prefix:'job:',limit:1});
        return Response.json(pending.size?[...pending.values()][0]:null);
      }
      if(url.pathname==='/done' && req.method==='POST'){
        const {id}=await req.json();
        await this.store.delete('job:'+id);
        return new Response(null,{status:204});
      }
    }
    if(req.method!=='POST'||url.pathname!=='/')return new Response(null,{status:404});
    const id=req.headers.get('webhook-id')??'',ts=req.headers.get('webhook-timestamp')??'',sig=req.headers.get('webhook-signature')??'';
    if(!/^[\w.-]{1,150}$/.test(id)||!/^\d{10}$/.test(ts)||Math.abs(Date.now()/1000-Number(ts))>300)return new Response(null,{status:401});
    if(Number(req.headers.get('content-length'))>524288)return new Response(null,{status:413});
    const body=await req.text();if(body.length>524288)return new Response(null,{status:413});
    const raw=Uint8Array.from(atob(this.env.PING_KEY.slice(6)),c=>c.charCodeAt(0));
    const key=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['verify']);
    const bytes=new TextEncoder().encode(id+'.'+ts+'.'+body);
    let verified=false;
    for(const part of sig.split(' '))if(/^v1,[a-zA-Z0-9+/]{43}=$/.test(part))
      verified ||= await crypto.subtle.verify('HMAC',key,Uint8Array.from(atob(part.slice(3)),c=>c.charCodeAt(0)),bytes);
    if(!verified)return new Response(null,{status:401});
    const existing=await this.store.get('seen:'+id);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join(',');
    if(existing&&existing!==hash)return new Response(null,{status:409});
    if(!existing)await this.store.put({['seen:'+id]:hash,['job:'+id]:{id,ts,sig,body}});
    return new Response(null,{status:202});
  }
}
export default {fetch(req,env){
  if(req.method==='GET'&&new URL(req.url).pathname==='/.well-known/mega-pulse.json')
    return Response.json({owner:env.OWNER,agents:{pulse:{wakes:'pulse',may:['answer']},'test-writer':{wakes:'test',may:['test']}}});
  return env.QUEUE.get(env.QUEUE.idFromName('course')).fetch(req);
}};
