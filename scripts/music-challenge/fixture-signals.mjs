// Fictional non-musical test signals; no game audio.
export const FIXTURES = Object.freeze([
  { id: 'orbit', title: 'Orbit Rescue', pulses: 1, frequency: 440 },
  { id: 'cavern', title: 'Cavern Courier', pulses: 2, frequency: 520 },
  { id: 'neon', title: 'Neon Rally', pulses: 3, frequency: 600 },
  { id: 'reef', title: 'Reef Patrol', pulses: 4, frequency: 680 },
  { id: 'tower', title: 'Tower Signal', pulses: 5, frequency: 760 },
  { id: 'cosmic', title: 'Cosmic Depot', pulses: 6, frequency: 840 }
].map(Object.freeze));
