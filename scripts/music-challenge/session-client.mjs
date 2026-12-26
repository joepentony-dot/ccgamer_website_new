// Browser transport only: never generates a question, score or deadline.
export class FixtureRequestError extends Error {
  constructor(code){super(code);this.code=code;}
}
export function createSessionClient({fetcher=globalThis.fetch.bind(globalThis)}={}){
  async function request(command,body){
    const response=await fetcher('/fixture/'+command,{method:'POST',credentials:'same-origin',
      headers:{'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(5000)});
    const data=await response.json();
    if(!response.ok)throw new FixtureRequestError(data.error||'FIXTURE_UNAVAILABLE');
    return data;
  }
  const pair=state=>({sessionId:state.sessionId,roundToken:state.roundToken});
  return Object.freeze({start:(requestId,mode='game')=>request('start',{requestId,mode}),resume:()=>request('resume',{}),
    read:state=>request('read',{sessionId:state.sessionId}),cue:state=>request('cue',pair(state)),
    answer:(state,choiceId)=>request('answer',{...pair(state),choiceId}),next:state=>request('next',pair(state)),
    openOverlay:state=>request('overlay-open',{sessionId:state.sessionId}),closeOverlay:()=>request('overlay-close',{})});
}
