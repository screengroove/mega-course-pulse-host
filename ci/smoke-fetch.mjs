import {writeFileSync} from 'node:fs';
const normalFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = String(input);
  if (url === 'http://127.0.0.1:12437/v1/chat/completions') {
    const response = await normalFetch(input,options);
    try {
      const result = await response.clone().json();
      const candidate = JSON.parse(result.choices[0].message.content);
      const test = typeof candidate.test === 'string' ? candidate.test : '';
      console.log('Synthetic model diagnostics', JSON.stringify({http:response.status,
        pathPresent:typeof candidate.path==='string',testCharacters:test.length,
        usesExport:test.includes('ownerOf'),usesVitest:test.includes('vitest'),usesNull:test.includes('null')}));
    } catch {console.log('Synthetic model response could not be decoded',response.status);}
    return response;
  }
  if (url === 'https://hq.mega.dev/rig/tracker/issues/12') return Response.json({
    number:12, state:'open', title:'Digest prints null instead of — for a missing owner',
    body:'The exported ownerOf(value) formatter in src/digest/owner.ts should return the em dash character for a null owner.'
  });
  if (url === 'https://hq.mega.dev/local-ci-fixture' && options?.method === 'POST') {
    const reply = JSON.parse(options.body);
    if (typeof reply.red !== 'string' || !/expected|assertion/i.test(reply.red)) throw Error('No failing assertion in the test result');
    writeFileSync(process.env.SMOKE_RESULT,'Observed a failing assertion in the isolated runner.\n',{mode:0o600});
    return new Response(null,{status:202});
  }
  throw Error('Unexpected outbound request in synthetic smoke');
};
