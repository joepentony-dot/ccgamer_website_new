import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../js/ccg-community-auth.js',import.meta.url),'utf8');
function setup(){
 const handlers={}; const message={dataset:{}}; const button={disabled:false};
 const forms={}; let calls=[], fields={username:'RetroFan64',display_name:"Seán O'Brien",email:'retro@gmail.com',password:'long-password'};
 for(const id of ['ccg-signin-form','ccg-signup-form','ccg-username-form']) forms[id]={addEventListener:(e,fn)=>{handlers[id]=fn},querySelector:()=>button,reset(){}};
 const modal={setAttribute(){},addEventListener(){},querySelector:(id)=>forms[id.slice(1)]};
 const document={createElement:()=>modal,body:{appendChild(){}},getElementById:()=>message,querySelectorAll:()=>[],addEventListener(){}};
 let response=async()=>({data:{user:{},session:null}});
 const window={location:{pathname:'/'},addEventListener(){},ccgSupabase:{getClient:async()=>({auth:{signUp:async x=>{calls.push(x);return response()}}})}};
 vm.runInNewContext(source,{window,document,console:{error(){}},FormData:class{get(key){return fields[key]}}});
 window.ccgCommunityAuth.openAuthModal('signup');
 return {submit:()=>handlers['ccg-signup-form']({preventDefault(){}}),fields,calls,message,button,modal,setResponse:fn=>{response=fn}};
}
test('valid deliberate public names passed to the signup API',async()=>{const x=setup();await x.submit();assert.equal(x.calls.length,1);assert.equal(x.calls[0].options.data.username,'RetroFan64');assert.equal(x.calls[0].options.data.display_name,"Seán O'Brien");assert.match(x.message.textContent,/confirmation link/);});
test('reject placeholder, ID, email-derived display name and weak password before request',async()=>{for(const [key,bad] of [['username','fc18fb47'],['username','player-cfg123'],['display_name','Member'],['display_name','name@example.com'],['display_name','12345678'],['password','short']]){const x=setup();x.fields[key]=bad;await x.submit();assert.equal(x.calls.length,0,key+': '+bad);assert.equal(x.message.dataset.type,'error');}});
test('double submit is bounded, rejected request restores controls',async()=>{const x=setup();let finish;x.setResponse(()=>new Promise(r=>{finish=r}));const work=x.submit();await Promise.resolve();await Promise.resolve();await x.submit();assert.equal(x.calls.length,1);assert.equal(x.button.disabled,true);finish({error:{message:'Please register with a valid, permanent email address.'}});await work;assert.equal(x.button.disabled,false);assert.match(x.message.textContent,/permanent email/);});
test('network rejection restores controls',async()=>{const x=setup();x.setResponse(async()=>{throw Error('Failed to fetch')});await x.submit();assert.equal(x.button.disabled,false);assert.equal(x.message.dataset.type,'error');});

test('malformed, reserved and known disposable addresses fail before request',async()=>{
 for(const email of ['bad-address','x@localhost','x@some.invalid','x@example.com','x@sub.YOPMAIL.COM','x@MAILINATOR.COM','x@-bad.co.uk','x@bad-.co.uk','x@@gmail.com','x y@gmail.com','a'.repeat(65)+'@gmail.com','x@'+'a'.repeat(64)+'.com']){
 const x=setup();x.fields.email=email;await x.submit();assert.equal(x.calls.length,0,email);assert.equal(x.message.dataset.type,'error');assert.match(x.message.textContent,/permanent email/);
 }
});
test('valid plus-addressing, custom domains and case variants remain usable',async()=>{
 for(const email of ['test.member+ccg@gmail.com','first.last@my-custom-domain.co.uk','IrishName@OUTLOOK.COM']){
 const x=setup();x.fields.email=email;await x.submit();assert.equal(x.calls.length,1,email);assert.equal(x.calls[0].email,email);
 }
});
