// Local fixture rehearsal only. No production audio, identity or ranking.
export const PUBLIC_RELEASE_ENABLED = false;
export const ROUND_MS = 15000;
export const FIXTURES = Object.freeze([
  { id: 'orbit', title: 'Orbit Rescue', pulses: 1, frequency: 440 },
  { id: 'cavern', title: 'Cavern Courier', pulses: 2, frequency: 520 },
  { id: 'neon', title: 'Neon Rally', pulses: 3, frequency: 600 },
  { id: 'reef', title: 'Reef Patrol', pulses: 4, frequency: 680 },
  { id: 'tower', title: 'Tower Signal', pulses: 5, frequency: 760 },
  { id: 'cosmic', title: 'Cosmic Depot', pulses: 6, frequency: 840 }
].map(Object.freeze));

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

export function createFixtureChallenge({ random = Math.random, clock = () => performance.now(), rounds = 5 } = {}) {
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > FIXTURES.length) throw new RangeError('Invalid round count');
  const deck = shuffle(FIXTURES, random).slice(0, rounds).map(correct => ({
    correct, options: shuffle([correct, ...shuffle(FIXTURES.filter(f => f !== correct), random).slice(0, 3)], random)
  }));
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
    result = Object.freeze({ answer, correctId: deck[index].correct.id, correctTitle: deck[index].correct.title, correct, points });
    phase = 'revealed';
  }
  function tick() {
    if (phase === 'playing' && now() >= deadline) settle(null, ROUND_MS);
    return snapshot();
  }
  function snapshot() {
    const round = deck[index];
    return Object.freeze({ phase, round: index + 1, total: rounds, score,
      remainingMs: phase === 'playing' ? Math.max(0, deadline - now()) : 0,
      options: round ? Object.freeze(round.options.map(({id,title}) => Object.freeze({id,title}))) : Object.freeze([]),
      result, eligibleForSubmission: false });
  }
  function next() {
    if (phase !== 'ready' && phase !== 'revealed') return snapshot();
    if (index + 1 >= deck.length) { phase = 'finished'; return snapshot(); }
    index++; result = null; deadline = now() + ROUND_MS; phase = 'playing';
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
    if (phase !== 'playing') return null;
    const {pulses, frequency} = deck[index].correct;
    return Object.freeze({pulses, frequency});
  }
  return Object.freeze({ next, answer, tick, cue });
}
