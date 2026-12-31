// Shared unranked clock and settlement. The fixture API stays separate from the website playlist.
export const PUBLIC_RELEASE_ENABLED = false;
export const ROUND_MS = 15000;
import {FIXTURES,validFixtureMode,fixtureLabel} from './fixture-signals.mjs';
export {FIXTURES};

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('Invalid random source');
    const j = Math.floor(value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createFixtureChallenge({ random = Math.random, clock = () => performance.now(), rounds = 5, mode = 'game' } = {}) {
  if(!validFixtureMode(mode))throw new RangeError('Invalid challenge mode');
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > FIXTURES.length) throw new RangeError('Invalid round count');
  const deck = shuffle(FIXTURES, random).slice(0, rounds).map(correct => ({
    correct, options: shuffle([correct, ...shuffle(FIXTURES.filter(f => f !== correct), random).slice(0, 3)], random)
  }));
  return createRoundEngine({deck, mode, clock, label: item => fixtureLabel(item,mode)});
}

export const MUSIC_QUESTIONS = 10;

// A ten-track set includes both machines. Avoid recent games whenever the
// approved pool is large enough. Repeated composer/year choices collapse to one.
export function createMusicChallenge({tracks, mode='game', recent=[], random=Math.random, clock=()=>performance.now()}) {
  if(!['game','composer','year','system'].includes(mode))throw new RangeError('Invalid music mode');
  const label = item => mode==='game'?item.title:String(item[mode]);
  const usable=tracks.filter(item=>item.id && item.title && ['C64','AMIGA'].includes(item.system) && label(item)?.trim() && (mode==='game'||item[mode]));
  if(new Set(usable.map(item=>item.id)).size!==usable.length)throw new Error('Duplicate track');
  const required=mode==='system'?2:4;
  const unique=new Map(usable.map(item=>[label(item).trim().toLowerCase(),item]));
  if(unique.size<required || usable.length<MUSIC_QUESTIONS)throw new RangeError('Insufficient music choices');
  const byPlatform=['C64','AMIGA'].map(system=>shuffle(usable.filter(t=>t.system===system),random)
    .sort((a,b)=>recent.lastIndexOf(a.id)-recent.lastIndexOf(b.id)));
  if(byPlatform.some(pool=>!pool.length))throw new RangeError('Both platforms required');
  const chosen=byPlatform.flatMap(pool=>pool.splice(0,1));
  chosen.push(...shuffle(byPlatform.flat(),random)
    .sort((a,b)=>recent.lastIndexOf(a.id)-recent.lastIndexOf(b.id)).slice(0,MUSIC_QUESTIONS-chosen.length));
  const question=correct=>{
    const others=[...unique.values()].filter(t=>label(t).trim().toLowerCase()!==label(correct).trim().toLowerCase());
    const choices=[correct,...shuffle(others,random).slice(0,required-1)];
    return {correct,options:mode==='system'?choices.sort((a,b)=>b.system.localeCompare(a.system)):shuffle(choices,random)};
  };
  const deck=shuffle(chosen,random).map(question);
  const used=new Set(chosen.map(t=>t.id));
  function replacement(t){
    const spare=shuffle(usable.filter(v=>v.system===t.system && !used.has(v.id)),random)
      .sort((a,b)=>recent.lastIndexOf(a.id)-recent.lastIndexOf(b.id))[0];
    if(!spare)return null;
    used.add(spare.id);
    return question(spare);
  }
  return createRoundEngine({deck,mode,clock,label,stream:true,replacement});
}

function createRoundEngine({deck,mode,clock,label,stream=false,replacement}){
  const rounds=deck.length;
  let index = -1, phase = 'ready', deadline = 0, score = 0, result = null, lastTime = -Infinity;
  function now() {
    const value = clock();
    if (!Number.isFinite(value)) throw new RangeError('Invalid clock');
    lastTime = Math.max(lastTime, value);
    return lastTime;
  }
  function settle(answer, elapsed) {
    const correct = answer === deck[index].correct.id;
    const points = correct ? 100 + Math.floor(Math.max(0, ROUND_MS - elapsed) / 1000) : 0;
    score += points;
    result = Object.freeze({ answer, correctId: deck[index].correct.id, correctTitle: label(deck[index].correct), correct, points });
    phase = 'revealed';
  }
  function tick() {
    if (phase === 'playing' && now() >= deadline) settle(null, ROUND_MS);
    return snapshot();
  }
  function snapshot() {
    const round = deck[index];
    return Object.freeze({ mode, phase, round: index + 1, total: rounds, score,
      remainingMs: phase === 'playing' ? Math.max(0, deadline - now()) : 0,
      options: round ? Object.freeze(round.options.map(f => Object.freeze({id:f.id,title:label(f)}))) : Object.freeze([]),
      result, eligibleForSubmission: false });
  }
  function next() {
    if (phase !== 'ready' && phase !== 'revealed') return snapshot();
    if (index + 1 >= deck.length) { phase = 'finished'; return snapshot(); }
    index++; result = null;
    if(stream)phase='loading';
    else {deadline = now() + ROUND_MS; phase = 'playing';}
    return snapshot();
  }
  function answer(id) {
    tick();
    if (phase !== 'playing' || !deck[index].options.some(option => option.id === id)) return snapshot();
    const elapsed = now() - (deadline - ROUND_MS);
    if (elapsed >= ROUND_MS) settle(null, ROUND_MS);
    else settle(id, elapsed);
    return snapshot();
  }
  function cue() {
    tick();
    if(stream && ['loading','playing','revealed'].includes(phase))return deck[index].correct;
    if (phase !== 'playing') return null;
    const {pulses, frequency} = deck[index].correct;
    return Object.freeze({pulses, frequency});
  }
  if(stream)return Object.freeze({next,answer,tick,cue,replaceUnavailable(){
    if(phase!=='loading')return false;
    const spare=replacement(deck[index].correct);
    if(!spare)return false;
    deck[index]=spare;
    return true;
  },begin(id){
    if(phase==='loading' && deck[index].correct.id===id){
      deadline=now()+ROUND_MS;
      phase='playing';
    }
    return tick();
  }});
  return Object.freeze({ next, answer, tick, cue });
}
