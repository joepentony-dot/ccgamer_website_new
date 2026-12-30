// Use the same MP3 endpoint as game pages. No extra probes, preload or file copies.
const origin='https://pub-2f6ac7261f6347f59524930d84e71a92.r2.dev';
export function streamUrl(track,buildTrackUrl){
  if(!/^[a-z0-9][a-z0-9-]*$/.test(track.slug))throw Error('Invalid game slug');
  const url=buildTrackUrl(track.slug);
  if(url!==origin+'/'+track.slug+'.mp3')throw Error('Unexpected track location');
  return url;
}

export function createPlayer({createAudio=()=>new Audio(), buildTrackUrl, meter}){
  let active;
  function stop(){
    const previous=active;
    active=null;
    if(!previous)return;
    clearTimeout(previous.timer);
    const audio=previous.audio;
    audio.onloadedmetadata=audio.ontimeupdate=audio.onended=audio.onerror=audio.onpause=null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    meter(false);
  }
  function play(track,{allowed,started,remaining,failed}){
    stop();
    if(!allowed())return failed();
    const audio=createAudio();
    const turn=active={audio};
    function finish(){if(active===turn)stop();}
    function fail(unavailable=false){
      if(active!==turn)return;
      stop();
      failed(unavailable);
    }
    try{
      audio.preload='none';
      const start=track.slug==='creatures'?15:0;
      const end=start+8;
      const mediaFailed=()=>fail([2,3,4].includes(audio.error?.code));
      audio.onerror=mediaFailed;
      audio.onloadedmetadata=()=>{
        if(active!==turn || !start)return;
        if(audio.duration<end){fail(true);return;}
        // A browser may ignore the media fragment. Seek before playing in that case.
        if(audio.currentTime<start)audio.currentTime=start;
      };
      audio.onended=finish;
      audio.ontimeupdate=()=>{if(audio.currentTime>=end)finish();};
      audio.src=streamUrl(track,buildTrackUrl)+'#t='+start+','+end;
      turn.timer=setTimeout(fail,8000);
      audio.play().then(()=>{
        if(active!==turn)return;
        clearTimeout(turn.timer);
        if(!allowed()){fail();return;}
        if(start && !(audio.currentTime>=start && audio.currentTime<end)){fail(true);return;}
        const ms=Math.min(8000,remaining());
        if(ms<=0||active!==turn){finish();return;}
        meter(true);
        turn.timer=setTimeout(finish,ms);
        audio.onpause=finish;
        started();
      }).catch(mediaFailed);
    }catch{fail();}
  }
  return {play,stop};
}
