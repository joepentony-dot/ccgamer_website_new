// Change only after owner, exact-head CI, native browser and independent release approval.
// Never use a URL query, cookie, localStorage, or caller-supplied score to unlock production.
export const PUBLIC_PRACTICE_ENABLED=false;
export function practiceAvailable({hostname,protocol}){
  return (hostname==='127.0.0.1'&&protocol==='http:')||
    (PUBLIC_PRACTICE_ENABLED&&hostname==='www.cheekycommodoregamer.co.uk'&&protocol==='https:');
}

export const PUBLIC_SOUNDTRACK_ENABLED=true;
export function soundtrackAvailable(location){
  return PUBLIC_SOUNDTRACK_ENABLED && location.origin==='https://www.cheekycommodoregamer.co.uk';
}
