const configurations = {
  hover: { frequencies: [1450], duration: .018, strength: .021, cutoff: 980 },
  click: { frequencies: [880, 1320], duration: .024, strength: .024, cutoff: 480 },
  transition: { frequencies: [590, 884], duration: .046, strength: .022, cutoff: 320 },
  airlock: { frequencies: [310, 465], duration: .085, strength: .020, cutoff: 180 },
  lock: { frequencies: [740, 1110], duration: .034, strength: .022, cutoff: 420 },
  glide: { frequencies: [520, 780], duration: .052, strength: .018, cutoff: 280 },
  reticle: { frequencies: [980, 1470], duration: .028, strength: .019, cutoff: 540 },
  uplink: { frequencies: [440, 660, 880], duration: .11, strength: .024, cutoff: 240 },
} as const;

export type SpatialCue = keyof typeof configurations;

export function playSpatialCue(context: AudioContext, destination: AudioNode, kind: SpatialCue) {
  const {frequencies, duration, strength, cutoff} = configurations[kind];
  const start = context.currentTime;
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  const pitch = 1 + (Math.random() - .5) * .06;
  filter.type = 'highpass';
  filter.frequency.value = cutoff;
  envelope.gain.setValueAtTime(.0001, start);
  envelope.gain.linearRampToValueAtTime(strength, start + .004);
  envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
  filter.connect(envelope).connect(destination);

  frequencies.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    oscillator.type = index ? 'triangle' : 'sine';
    oscillator.frequency.value = pitch * frequency;
    oscillator.connect(filter);
    oscillator.onended = () => {
      oscillator.disconnect();
      if (index === frequencies.length - 1) {
        filter.disconnect();
        envelope.disconnect();
      }
    };
    oscillator.start(start);
    oscillator.stop(start + duration);
  });
}
