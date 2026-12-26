// Fictional non-musical test signals; no game audio.
export const FIXTURES = Object.freeze([
  { id: 'orbit', composer: 'Nova Circuit', title: 'Orbit Rescue', pulses: 1, frequency: 440 },
  { id: 'cavern', composer: 'Echo Vale', title: 'Cavern Courier', pulses: 2, frequency: 520 },
  { id: 'neon', composer: 'Pixel North', title: 'Neon Rally', pulses: 3, frequency: 600 },
  { id: 'reef', composer: 'Copper Wave', title: 'Reef Patrol', pulses: 4, frequency: 680 },
  { id: 'tower', composer: 'Vector Moon', title: 'Tower Signal', pulses: 5, frequency: 760 },
  { id: 'cosmic', composer: 'Pulse Arcade', title: 'Cosmic Depot', pulses: 6, frequency: 840 }
].map(Object.freeze));

export const FIXTURE_MODES=Object.freeze({game:Object.freeze({label:'Guess the Game',prompt:'Which fictional game uses this signal?'}),composer:Object.freeze({label:'Guess the Composer',prompt:'Which fictional composer made this signal?'})});
export function validFixtureMode(mode){return typeof mode==='string'&&Object.hasOwn(FIXTURE_MODES,mode);}
export function fixtureLabel(fixture,mode){if(!validFixtureMode(mode))throw new RangeError('Invalid challenge mode');return mode==='composer'?fixture.composer:fixture.title;}
