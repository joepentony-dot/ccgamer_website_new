import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
import test from 'node:test';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
// Exercise checked-in Edge Function code with deliberately synthetic external
// adapters. No API keys, actual recipient data, secrets, or external requests.
// The webhook dependency is mocked: this is NOT cryptographic signature testing.
const authSource = read('../supabase/functions/send-auth-email/index.ts')
  .replace(/^import "jsr:@supabase\/functions-js\/edge-runtime\.d\.ts";\r?\n/m, '')
  .replace(/^import \{ Webhook \} from "https:\/\/esm\.sh\/standardwebhooks@1\.0\.0";\r?\n/m, '');
const notificationSource = read('../supabase/functions/send-new-game-notification/handler.ts')
  .replace(/^import \{ createClient \} from "https:\/\/esm\.sh\/@supabase\/supabase-js@2";\r?\n/m, '')
  .replace(/^import \{\s*brandedFrom,\s*buildBrandedAttachments,\s*buildBrandedEmailHtml,\s*buildBrandedPlainText,\s*\} from "\.\/email-template\.ts";\r?\n/m, '');
const templateSource = read('../supabase/functions/send-new-game-notification/email-template.ts').replace(/^export\s+/gm, '');
const compile = source => {
  assert.doesNotMatch(source, /^\s*import\s/m, 'Unexpected external import in offline fixture');
  return stripTypeScriptTypes(source,{mode:'transform'});
};
const site = 'https://www.cheekycommodoregamer.co.uk';
const db = 'https://fixture.invalid';
const resend = 'https://api.resend.com/emails';
const config = {
  SUPABASE_URL: db, SUPABASE_ANON_KEY: 'fixture-anon',
  SUPABASE_SERVICE_ROLE_KEY:'fixture-service', RESEND_API_KEY:'fixture-resend',
  SEND_EMAIL_HOOK_SECRET:'fixture-hook', EMAIL_FROM:'CCG <sender@fixture.invalid>',
  SITE_URL:site
};
const req = (body, headers={}, method='POST') => new Request('https://local-fixture.invalid/edge', {
  method, headers:{'Content-Type':'application/json',...headers}, ...(method==='POST'?{body:JSON.stringify(body)}:{})
});
const goodHeaders={origin:site,apikey:'fixture-anon',authorization:'Bearer fixture-session'};
const goodPayload={content_type:'game',content_name:'Fictional local fixture',content_slug:'offline-fixture',content_url:'/games/offline-fixture.html',notify_members:true};

function captureHandler(source, injected, environment, fetchMock) {
  let handler;
  const context=vm.createContext({
    ...injected, fetch:fetchMock, URL, URLSearchParams, Response, Request, Headers,
    console:{log(){},error(){}}, Deno:{env:{get:k=>environment[k]},serve:fn=>{handler=fn}}
  });
  vm.runInContext(compile(source),context,{timeout:1000});
  assert.equal(typeof handler,'function');
  return handler;
}
function authHarness({valid=true,env={},providerStatus=200}={}) {
  const calls=[];
  class FixtureWebhook {
    constructor(secret){assert.equal(secret,'fixture-hook');}
    verify(raw,headers){
      if(!valid || headers['webhook-signature']!=='fixture-valid') throw Error('synthetic invalid webhook');
      return JSON.parse(raw);
    }
  }
  const handler=captureHandler(authSource,{Webhook:FixtureWebhook},{...config,...env},async (url,opts)=>{
    assert.equal(url,resend,'all unexpected network routes are blocked');
    assert.equal(opts.headers.Authorization,'Bearer fixture-resend');
    calls.push(JSON.parse(opts.body));
    return new Response('{}',{status:providerStatus});
  });
  return {handler,calls};
}
const signed={'webhook-signature':'fixture-valid'};
const authPayload={user:{email:'signup@fixture.invalid',user_metadata:{display_name:'<Fixture & Alias>'}},email_data:{email_action_type:'signup',token_hash:'synthetic-token#1',redirect_to:site+'/auth/login.html'}};
test('signed signup builds properly escaped, actionable verification email without opt-in or real sends', async ()=>{
  let {handler,calls}=authHarness();
  let result=await handler(req(authPayload,signed));
  assert.equal(result.status,200); assert.equal(calls.length,1);
  let mail=calls[0];assert.deepEqual(mail.to,['signup@fixture.invalid']);
  assert.match(mail.subject,/Confirm your/);assert.match(mail.html,/&lt;Fixture &amp; Alias&gt;/);
  assert.doesNotMatch(mail.html,/<Fixture & Alias>/);
  const link=mail.text.match(/CONFIRM MY CCG ACCOUNT: (.+)/)[1];
  const url=new URL(link);assert.equal(url.origin,db);assert.equal(url.pathname,'/auth/v1/verify');
  assert.equal(url.searchParams.get('type'),'signup');assert.equal(url.searchParams.get('token'),'synthetic-token#1');
  assert.equal(url.searchParams.get('redirect_to'),site+'/auth/login.html');
  assert.equal(mail.attachments[0].path,site+'/resources/images/email/ccg-email-banner.png');
});
test('recovery generates a distinct secure reset link',async()=>{
  let {handler,calls}=authHarness();let payload=structuredClone(authPayload);payload.email_data.email_action_type='recovery';payload.email_data.token_hash='fixture-recovery';
  let r=await handler(req(payload,signed));assert.equal(r.status,200);assert.equal(calls.length,1);assert.match(calls[0].subject,/Reset/);assert.match(calls[0].text,/type=recovery/);
});
test('unsigned/malformed webhook path rejects without provider calls (verifier stub, not cryptographic validation)',async()=>{
  let {handler,calls}=authHarness({valid:false});let r=await handler(req(authPayload,{}));assert.equal(r.status,500);assert.equal(calls.length,0);
});
test('missing auth mail configuration fails closed with zero provider requests',async()=>{
  let {handler,calls}=authHarness({env:{RESEND_API_KEY:''}});let r=await handler(req(authPayload,signed));assert.equal(r.status,500);assert.equal(calls.length,0);
});
test('non-POST auth hook method cannot send',async()=>{
  let {handler,calls}=authHarness();let r=await handler(req(null,{},'GET'));assert.equal(r.status,405);assert.equal(calls.length,0);
});
test('auth mail provider failure is surfaced, not success',async()=>{
  let {handler,calls}=authHarness({providerStatus:429});let r=await handler(req(authPayload,signed));assert.equal(r.status,500);assert.equal(calls.length,1);assert.match(await r.text(),/Unable to send/);
});
test('missing valid auth recipient never sends',async()=>{
  let {handler,calls}=authHarness();let p=structuredClone(authPayload);p.user.email='invalid';let r=await handler(req(p,signed));assert.equal(r.status,500);assert.equal(calls.length,0);
});

const templateContext=vm.createContext({URL,URLSearchParams});
vm.runInContext(compile(templateSource+'\nglobalThis.exports={brandedFrom,buildBrandedAttachments,buildBrandedEmailHtml,buildBrandedPlainText};'),templateContext,{timeout:1000});
const profiles=[
  {id:'game-only',notify_new_games:true,notify_newsletter:false,banned:false,unsub_token:'fixture-token-g'},
  {id:'news-only',notify_new_games:false,notify_newsletter:true,banned:false,unsub_token:'fixture-token-n'},
  {id:'both',notify_new_games:true,notify_newsletter:true,banned:false,unsub_token:'fixture-token-b'},
  {id:'unconfirmed',notify_new_games:true,notify_newsletter:true,banned:false,unsub_token:'fixture-token-u'},
  {id:'banned',notify_new_games:true,notify_newsletter:true,banned:true,unsub_token:'fixture-token-x'},
  {id:'opted-out',notify_new_games:false,notify_newsletter:false,banned:false,unsub_token:'fixture-token-o'},
  {id:'orphan',notify_new_games:true,notify_newsletter:true,banned:false,unsub_token:'fixture-token-z'}
];
const users=profiles.filter(p=>p.id!=='orphan').map(p=>({id:p.id,email:p.id+'@fixture.invalid',email_confirmed_at:p.id==='unconfirmed'?null:'2026-12-01T00:00:00Z'}));
function notificationHarness({role='admin',invalidSession=false,duplicate=false,providerFailure=[],env={},recipientProfiles=profiles,outcomeFault='',activityFault='',providerDetail='{"id":"fixture-message"}',providerThrow=false,linkFault=''}={}) {
  let sends=[], queries=[], writes=[];
  const providerFailed=new Set(providerFailure);
  const service={
    auth:{admin:{listUsers:async({page})=>({data:{users:page===1?users:[]},error:null})}},
    async rpc(name,{p_claim,p_member,p_address,p_channel}){
      if(name==='ccg_issue_announcement_link'){
        assert.equal(p_address,p_member+'@fixture.invalid');
        assert.ok(recipientProfiles.some(p=>p.id===p_member&&p[p_channel]===true&&!p.banned));
        if(linkFault==='throw')throw Error('private fixture');
        if(linkFault==='invalid')return {data:'bad',error:null};
        if(linkFault==='missing')return {data:null,error:null};
        if(linkFault==='error')return {data:null,error:{message:'private fixture'}};
        return {data:({'both':'b','game-only':'a','news-only':'c'})[p_member].repeat(64),error:null};
      }
      assert.equal(name,'ccg_reserve_member_announcement');
      assert.equal(p_claim.recipient_scope,'members');
      assert.equal(p_claim.status,'processing');
      if(duplicate || writes.some(w=>w.method==='insert'&&w.table==='content_announcements'&&w.row.content_type===p_claim.content_type&&w.row.content_slug===p_claim.content_slug))return {data:null,error:{code:'PCC01'}};
      writes.push({table:'content_announcements',method:'insert',row:p_claim});
      return {data:'00000000-0000-4000-8000-000000000001',error:null};
    },
    from(table) {
      let method='select',filters=[],row;
      const q={
        select(){return q},eq(k,v){filters.push([k,v]);return q},gte(){return q},in(){return q},limit(){return q},
        insert(v){method='insert';row=v;return q},update(v){method='update';row=v;return q},
        async maybeSingle(){
          if(table==='content_announcements'&&method==='update'){
            assert.deepEqual(filters,[['id','00000000-0000-4000-8000-000000000001'],['status','processing']]);
            writes.push({table,method,row});
            if(outcomeFault==='throw')throw Error('synthetic transport failure');
            if(outcomeFault==='error')return {data:null,error:{message:'synthetic audit failure'}};
            if(outcomeFault==='zero')return {data:null,error:null};
            if(outcomeFault==='wrong')return {data:{id:'wrong'},error:null};
            return {data:{id:'00000000-0000-4000-8000-000000000001'},error:null};
          }
          assert.equal(table,'profiles');assert.ok(filters.some(([k,v])=>k==='id'&&v==='actor'));return {data:{role},error:null};
        },
        async single(){assert.equal(table,'content_announcements');assert.equal(method,'insert');writes.push({table,method,row});return {data:{id:'00000000-0000-4000-8000-000000000001'},error:null}},
        then(resolve,reject){try{
          queries.push({table,method,filters});
          if(method!=='select'){
            writes.push({table,method,row});
            if(table==='admin_activity_log'&&activityFault==='throw')throw Error('synthetic secondary log transport failure');
            return Promise.resolve({data:null,error:table==='admin_activity_log'&&activityFault==='error'?{message:'synthetic secondary log failure'}:null}).then(resolve,reject);
          }
          if(table==='content_announcements')return Promise.resolve({data:duplicate?[{id:'prior'}]:[],error:null}).then(resolve,reject);
          if(table==='profiles')return Promise.resolve({data:recipientProfiles.filter(p=>filters.every(([k,v])=>p[k]===v)),error:null}).then(resolve,reject);
          throw Error('Unanticipated mock query '+table);
        }catch(err){return Promise.reject(err).then(resolve,reject)}}
      };return q;
    }
  };
  const handler=captureHandler(notificationSource,{...templateContext.exports,createClient:(url,key)=>{
    assert.equal(url,db);assert.equal(key,'fixture-service');return service;
  }},{...config,...env},async(url,opts)=>{
    if(url===db+'/auth/v1/user'){assert.equal(opts.headers.apikey,'fixture-anon');return new Response(JSON.stringify(invalidSession?{}:{id:'actor',email:'actor@fixture.invalid'}),{status:invalidSession?401:200})}
    assert.equal(url,resend,'all unexpected network routes are blocked');
    assert.equal(opts.headers.Authorization,'Bearer fixture-resend');let m=JSON.parse(opts.body);sends.push(m);
    if(providerThrow)throw Error(providerDetail);
    return new Response(providerDetail,{status:providerFailed.has(m.to[0])?429:200});
  });
  return {handler,sends,queries,writes};
}
test('game announcements send only to confirmed, opted-in, non-banned members with member-specific unsubscribe links',async()=>{
  let h=notificationHarness();let r=await h.handler(req(goodPayload,goodHeaders));let result=await r.json();
  assert.equal(r.status,200);assert.equal(result.attempted,2);assert.equal(result.sent,2);assert.equal(result.failed,0);
  assert.deepEqual(h.sends.map(m=>m.to[0]).sort(),['both@fixture.invalid','game-only@fixture.invalid']);
  assert.ok(h.queries.some(q=>q.table==='profiles'&&q.filters.some(([k,v])=>k==='notify_new_games'&&v===true)&&q.filters.some(([k,v])=>k==='banned'&&v===false)));
  assert.match(h.sends.find(m=>m.to[0]==='both@fixture.invalid').text,/#stop=b{64}/);
});
test('newsletter recipients are selected independently of game consent',async()=>{
  let h=notificationHarness();let r=await h.handler(req({...goodPayload,content_type:'retro_special'},goodHeaders));let result=await r.json();
  assert.equal(r.status,200);assert.equal(result.preference,'notify_newsletter');
  assert.deepEqual(h.sends.map(m=>m.to[0]).sort(),['both@fixture.invalid','news-only@fixture.invalid']);
});
test('administrator-only test mode sends to authenticated actor, not member or supplied email',async()=>{
  let h=notificationHarness({role:'editor'});let r=await h.handler(req({...goodPayload,notify_members:false,test_email:true,email:'third-party@fixture.invalid'},goodHeaders));let body=await r.json();
  assert.equal(r.status,200);assert.equal(body.scope,'test');assert.deepEqual(h.sends.map(m=>m.to[0]),['actor@fixture.invalid']);
});
test('editor cannot notify all members',async()=>{
  let h=notificationHarness({role:'editor'});let r=await h.handler(req(goodPayload,goodHeaders));assert.equal(r.status,403);assert.equal(h.sends.length,0);assert.equal(h.writes.length,0);
});
test('ordinary member cannot send test or member announcements',async()=>{
  let h=notificationHarness({role:'user'});let r=await h.handler(req(goodPayload,goodHeaders));assert.equal(r.status,403);assert.equal(h.sends.length,0);
});
test('unknown origin, absent API key, and expired session each fail before email delivery',async()=>{
  for(let [opts,headers,status] of [[{}, {...goodHeaders,origin:'https://other.invalid'},403],[{}, {origin:site,authorization:goodHeaders.authorization},401],[{invalidSession:true},goodHeaders,401]]) {
    let h=notificationHarness(opts);let r=await h.handler(req(goodPayload,headers));assert.equal(r.status,status);assert.equal(h.sends.length,0);
  }
});
test('ambiguous recipient modes and off-site content URL are rejected',async()=>{
  for(let payload of [{...goodPayload,test_email:true},{...goodPayload,notify_members:false},{...goodPayload,content_url:'https://other.invalid/path'}]){
    let h=notificationHarness();let r=await h.handler(req(payload,goodHeaders));assert.equal(r.status,400);assert.equal(h.sends.length,0);
  }
});
test('existing recent announcement blocks a sequential duplicate before sending',async()=>{
  let h=notificationHarness({duplicate:true});let r=await h.handler(req(goodPayload,goodHeaders));assert.equal(r.status,409);assert.equal(h.sends.length,0);assert.equal(h.writes.length,0);
});
test('zero eligible recipients causes zero provider requests', async()=>{
  let h=notificationHarness({recipientProfiles:[]});let r=await h.handler(req(goodPayload,goodHeaders));let result=await r.json();assert.equal(result.attempted,0);assert.equal(h.sends.length,0);
});
test('all provider failures surface a 502 with exact counts',async()=>{
  let h=notificationHarness({providerFailure:['game-only@fixture.invalid','both@fixture.invalid']});let r=await h.handler(req(goodPayload,goodHeaders));let result=await r.json();assert.equal(r.status,502);assert.equal(result.attempted,2);assert.equal(result.sent,0);assert.equal(result.failed,2);
});
test('partial provider failure retains correct partial-send counts and log',async()=>{
  let h=notificationHarness({providerFailure:['game-only@fixture.invalid']});let r=await h.handler(req(goodPayload,goodHeaders));let result=await r.json();assert.equal(r.status,200);assert.equal(result.attempted,2);assert.equal(result.sent,1);assert.equal(result.failed,1);assert.ok(h.writes.some(w=>w.table==='content_announcements'&&w.method==='update'&&w.row.status==='partial'));
});
test('announcement missing required config fails closed before accessing any provider',async()=>{
  let h=notificationHarness({env:{RESEND_API_KEY:''}});let r=await h.handler(req(goodPayload,goodHeaders));assert.equal(r.status,500);assert.equal(h.sends.length,0);assert.equal(h.writes.length,0);
});

test('plain-text and HTML member emails include only their own recipient-specific unsubscribe link; test emails expose no member token',async()=>{
  const h=notificationHarness();
  const response=await h.handler(req(goodPayload,goodHeaders));assert.equal(response.status,200);
  for (const [id,token,other] of [['both','b'.repeat(64),'a'.repeat(64)],['game-only','a'.repeat(64),'b'.repeat(64)]]) {
    const mail=h.sends.find(m=>m.to[0]===id+'@fixture.invalid');
    for (const message of [mail.html,mail.text]) {
      assert.ok(message.includes('/community/unsubscribe.html#stop='+token));
      assert.ok(!message.includes(other));assert.doesNotMatch(message,/fixture-token-/);
    }
  }
  const t=notificationHarness();await t.handler(req({...goodPayload,notify_members:false,test_email:true},goodHeaders));
  assert.equal(t.sends.length,1);assert.doesNotMatch(t.sends[0].text,/unsubscribe\.html(?:\?token=|#stop=)|Stop these emails:/);
  assert.match(t.sends[0].text,/Manage notification choices:/);
});
test('missing, rejected or malformed private link prevents member mail without falling back to profile tokens',async()=>{
  for(const linkFault of ['missing','invalid','error','throw']){
    const h=notificationHarness({linkFault});
    const response=await h.handler(req(goodPayload,goodHeaders));
    assert.equal(response.status,502);assert.equal(h.sends.length,0);
    assert.doesNotMatch(await response.text(),/private fixture|fixture-token/);
  }
});
test('administrator tests bypass member link issuance even when issuance is down',async()=>{
  const h=notificationHarness({linkFault:'throw'});
  const r=await h.handler(req({...goodPayload,notify_members:false,test_email:true},goodHeaders));
  assert.equal(r.status,200);assert.equal(h.sends.length,1);
  assert.doesNotMatch(h.sends[0].html,/#stop=|fixture-token/);
});
test('a successful HTTP status without an unambiguous message ID is never recorded as acceptance or retried',async()=>{
  for(const providerDetail of ['{}','invalid','null','{"id":"  "}','{"id":42}','{"id":"test","error":"private fixture"}']){
    const h=notificationHarness({providerDetail});
    const r=await h.handler(req(goodPayload,goodHeaders));
    assert.equal(r.status,502);assert.equal(h.sends.length,2);
    assert.equal(h.writes.find(w=>w.method==='update').row.status,'failed');
    assert.doesNotMatch(await r.text(),/private fixture/);
  }
});

test('two concurrent same-key member announcements reserve one synthetic audit row before any sends',async()=>{
  const h=notificationHarness();
  const results=await Promise.all([h.handler(req(goodPayload,goodHeaders)),h.handler(req(goodPayload,goodHeaders))]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal(h.writes.filter(w=>w.method==='insert'&&w.table==='content_announcements').length,1);
  assert.equal(h.sends.length,2);
});

test('uncertain primary outcome blocks success and never repeats member delivery',async()=>{
  for(const outcomeFault of ['throw','error','zero','wrong']){
    const h=notificationHarness({outcomeFault});
    const r=await h.handler(req(goodPayload,goodHeaders));const body=await r.json();
    assert.equal(r.status,503,outcomeFault);
    assert.equal(body.delivery_reconciliation_required,true);
    assert.equal(body.sent,2);
    assert.equal(h.sends.length,2);
    assert.equal(h.writes.filter(w=>w.table==='content_announcements'&&w.method==='update').length,1);
    assert.equal(h.writes.filter(w=>w.table==='admin_activity_log').length,0);
    const retry=await h.handler(req(goodPayload,goodHeaders));
    assert.equal(retry.status,409);
    assert.equal(h.sends.length,2);
  }
});
test('secondary log failure never overwrites a committed primary delivery outcome',async()=>{
  for(const activityFault of ['throw','error']){
    const h=notificationHarness({activityFault});
    const r=await h.handler(req(goodPayload,goodHeaders));const body=await r.json();
    assert.equal(r.status,200,activityFault);
    assert.equal(body.sent,2);assert.equal(body.activity_log_recorded,false);
    const updates=h.writes.filter(w=>w.table==='content_announcements'&&w.method==='update');
    assert.equal(updates.length,1);assert.equal(updates[0].row.status,'sent');
    assert.equal(h.sends.length,2);
  }
});

test('provider errors containing synthetic private values never enter audit or admin response',async()=>{
  const sentinel='private-recipient@fixture.invalid /community/unsubscribe.html?token=synthetic-private-token';
  for(const providerThrow of [false,true]){
    const h=notificationHarness({providerFailure:['game-only@fixture.invalid','both@fixture.invalid'],providerDetail:sentinel,providerThrow});
    const r=await h.handler(req(goodPayload,goodHeaders));
    assert.equal(r.status,502);
    const body=await r.json();assert.equal(body.attempted,2);assert.equal(body.sent,0);assert.equal(body.failed,2);
    assert.match(body.error,/Do not resend/);
    const update=h.writes.find(w=>w.table==='content_announcements'&&w.method==='update');
    assert.ok(update);
    assert.equal(update.row.error_detail,providerThrow?'Email provider acknowledgement unavailable':'Email provider returned HTTP 429');
    const retained=JSON.stringify({body,writes:h.writes});
    assert.doesNotMatch(retained,/private-recipient@fixture\.invalid|synthetic-private-token/);
  }
});

const unsubscribeSource = read('../resources/js/auth/unsubscribe-page.js')
  .replace(/^import .* from '.\/ui-helpers.js';/m,'');
function optOutPage(url, outcome) {
  const location = new URL(url,site), calls = [], messages = [];
  let click, scrubbed = false;
  const button = {disabled:true,addEventListener(type,handler){assert.equal(type,'click');click=handler;}};
  const client = {async rpc(name,params){calls.push([name,params.p_token]);return outcome;}};
  const context = vm.createContext({URLSearchParams,location,
    history:{replaceState(_a,_b,path){assert.equal(path,location.pathname);scrubbed=true;}},
    byId:id=>id==='unsubBtn'?button:{},setMessage:(_el,_msg,kind)=>messages.push(kind),
    window:{ccgSupabase:{getClient:async()=>client}}});
  vm.runInContext(unsubscribeSource,context,{timeout:1000});
  assert.equal(calls.length,0,'opening a link must not change preferences');
  return {button,calls,click,scrubbed,messages};
}
test('rendered announcement link works only after confirmation, including rapid duplicate clicks',async()=>{
  const h=notificationHarness();await h.handler(req(goodPayload,goodHeaders));
  const url=h.sends[0].text.match(/https:\/\/[^\s]+#stop=[a-f0-9]{64}/)[0];
  const page=optOutPage(url,{data:true,error:null});
  assert.equal(page.scrubbed,true);assert.equal(page.button.disabled,false);
  await Promise.all([page.click(),page.click()]);
  assert.deepEqual(page.calls,[['ccg_stop_announcements',new URL(url).hash.slice(6)]]);
  assert.equal(page.messages.at(-1),'success');assert.equal(page.button.disabled,true);
});
test('invalid, rejected and failed opt-outs never display success and never use an alternate token',async()=>{
  for(const url of ['/community/unsubscribe.html','?token=legacy#stop=bad','#stop=']){
    const page=optOutPage(url,{});assert.equal(page.button.disabled,true);assert.equal(page.click,undefined);
  }
  for(const outcome of [{data:false},{data:{success:true}},{data:true,error:{message:'failure'}}]){
    const page=optOutPage('#stop='+'c'.repeat(64),outcome);await page.click();
    assert.equal(page.messages.at(-1),'error');assert.equal(page.calls.length,1);
    assert.equal(page.button.disabled,!outcome.error);
  }
});
test('ambiguous opt-out links clear the address and cannot choose a recipient or list',()=>{
  const a='a'.repeat(64),b='b'.repeat(64);
  for(const url of ['#stop='+a+'&stop='+b,'?token=legacy#stop='+a,'?t=old&token=other',
    '?token=old&token=other','?t=old&t=other','?token=old#stop=','#stop=&stop='+b,
    '?stop='+a,'#token=old','#t=old','?stop='+a+'&token=legacy',
    '#stop='+a+'&t=old','?token=legacy#token=other','?stop='+a+'#stop='+b]){
    const page=optOutPage(url,{data:true});
    assert.equal(page.scrubbed,true);
    assert.equal(page.button.disabled,true);
    assert.equal(page.click,undefined);
    assert.equal(page.messages.at(-1),'error');
  }
});
test('legacy mailing-list links accept boolean replies without claiming announcement changes',async()=>{
  for(const query of ['?t=old','?token=old']){
    const page=optOutPage(query,{data:true});await page.click();
    assert.deepEqual(page.calls,[['unsubscribe_by_token','old']]);assert.equal(page.messages.at(-1),'success');
  }
});

function previewHarness() {
  const listeners = {}, status = {dataset:{}};
  const button = {dataset:{slug:'game-a',type:'game'}, disabled:false, addEventListener(_,fn){listeners.send=fn;},
    click(){if(!this.disabled) clicks.push(this.dataset.slug);}};
  const clicks=[], mode={value:'new_content'};
  const nodes={announceStatus:status,announceSendBtn:button,announceType:mode,
    announceNotifyMembers:{checked:true,addEventListener(){}},announceTestEmail:{checked:false,addEventListener(){}},
    announceRecipientPreview:{dataset:{}}};
  let reply;
  const client={rpc:()=>new Promise(resolve=>{reply=resolve;})};
  class Observer {
    constructor(fn){this.fn=fn;}
    observe(node){if(node===status)listeners.result=this.fn;}
  }
  const context=vm.createContext({console:{error(){}},document:{readyState:'complete',getElementById:id=>nodes[id]},
    MutationObserver:Observer,window:{ccgSupabase:{getClient:async()=>client}}});
  vm.runInContext(read('../admin/js/announcement-recipient-preview.js'),context,{timeout:1000});
  return {status,button,mode,clicks,notice:()=>listeners.result?.(),
    async verify(change,count=2){
      const pending=listeners.send({preventDefault(){},stopImmediatePropagation(){}});
      await new Promise(resolve=>setImmediate(resolve));
      change?.();
      reply({data:[{active_members:3,opted_in_members:2,eligible_recipients:count}],error:null});
      await pending;
    }};
}
test('recipient preview preserves audit warnings even for zero totals',()=>{
  const x=previewHarness();
  const warning='Delivery outcome requires reconciliation. Do not resend until the audit record is checked. Attempted: 0, sent: 0, failed: 0.';
  x.status.dataset.state='error'; x.status.textContent=warning; x.notice();
  assert.equal(x.status.textContent,warning);
});
test('member sends require unchanged content and mode after a delayed recipient check',async()=>{
  for(const edit of [x=>x.mode.value='spotlight_pick',x=>x.button.dataset.slug='game-b']){
    const x=previewHarness();
    await x.verify(()=>edit(x));
    assert.deepEqual(x.clicks,[]);
    await x.verify();
    assert.deepEqual(x.clicks,[x.button.dataset.slug]);
  }
});
test('a disabled send or invalid count cannot authorise a later click',async()=>{
  const x=previewHarness();
  await x.verify(()=>{x.button.disabled=true;});
  x.button.disabled=false;
  for(const count of [0,'unknown',-1,1.5,3])await x.verify(null,count);
  assert.deepEqual(x.clicks,[]);
  await x.verify();
  assert.deepEqual(x.clicks,['game-a']);
});
