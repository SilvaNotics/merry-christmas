const NOTE_INDEX: Record<string, number> = {
  C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11,
};

function midi(note: string): number {
  const match = /^([A-G]#?)(-?\d)$/.exec(note);
  if (!match) return 0;
  return 12 * (Number(match[2]) + 1) + NOTE_INDEX[match[1]];
}

function freq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

interface NoteEvent {
  beat: number;
  note: string;
  beats: number;
  level: number;
  voice: 'melody' | 'bass' | 'chime';
}

// "We Wish You a Merry Christmas" — the traditional English carol, in a
// music-box setting. G major, 3/4, sixteen bars with a one-beat pickup into
// each eight-bar phrase. The melody below follows the public-domain tune as
// recorded in the John Chambers ABC collection (L:1/8, M:3/4, K:G):
// D2 | G2 GA GF | E2 E2 E2 | A2 AB AG | F2 D2 D2 | B2 Bc BA | G2 E2 DD |
// E2 A2 F2 | G4 |] D2 | G2 G2 G2 | F4 F2 | G2 F2 E2 | D4 A2 | B2 A2 G2 |
// d2 D2 DD | E2 A2 F2 | G4 |]
const MELODY: Array<[string, number]> = [
  // Phrase A — the verse: "We wish you a merry Christmas..."
  ['D4', 1],
  ['G4', 1], ['G4', 0.5], ['A4', 0.5], ['G4', 0.5], ['F#4', 0.5],
  ['E4', 1], ['E4', 1], ['E4', 1],
  ['A4', 1], ['A4', 0.5], ['B4', 0.5], ['A4', 0.5], ['G4', 0.5],
  ['F#4', 1], ['D4', 1], ['D4', 1],
  ['B4', 1], ['B4', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 0.5],
  ['G4', 1], ['E4', 1], ['D4', 0.5], ['D4', 0.5],
  ['E4', 1], ['A4', 1], ['F#4', 1],
  ['G4', 2],
  // Phrase B — the refrain: "Good tidings we bring..."
  ['D4', 1],
  ['G4', 1], ['G4', 1], ['G4', 1],
  ['F#4', 2], ['F#4', 1],
  ['G4', 1], ['F#4', 1], ['E4', 1],
  ['D4', 2], ['A4', 1],
  ['B4', 1], ['A4', 1], ['G4', 1],
  ['D5', 1], ['D4', 1], ['D4', 0.5], ['D4', 0.5],
  ['E4', 1], ['A4', 1], ['F#4', 1],
  ['G4', 2],
];

interface Accompaniment {
  bass: string;
  notes: [string, string];
}

// Oom-pah-pah weights for a music box: a low thumbed bass on the downbeat,
// then two gentle broken-chord notes on beats two and three. The verse uses a
// secondary-dominant turn (A7 → D, B7 → Em) that keeps the carol buoyant; the
// refrain settles on the familiar G–D–Em–D / G–C–D7–G circle.
const ACCOMPANIMENT: Record<string, Accompaniment> = {
  G: { bass: 'G2', notes: ['D4', 'G4'] },
  C: { bass: 'C3', notes: ['E4', 'G4'] },
  A7: { bass: 'A2', notes: ['C#4', 'G4'] },
  D: { bass: 'D3', notes: ['F#4', 'A4'] },
  B7: { bass: 'B2', notes: ['D#4', 'F#4'] },
  Em: { bass: 'E3', notes: ['G4', 'B4'] },
  D7: { bass: 'D3', notes: ['F#4', 'C5'] },
};

const PHRASES: Array<{ barStarts: number[]; chords: string[] }> = [
  { barStarts: [1, 4, 7, 10, 13, 16, 19, 22], chords: ['G', 'C', 'A7', 'D', 'B7', 'Em', 'D7', 'G'] },
  { barStarts: [25, 28, 31, 34, 37, 40, 43, 46], chords: ['G', 'D', 'Em', 'D', 'G', 'C', 'D7', 'G'] },
];

function buildEvents(): { events: NoteEvent[]; totalBeats: number } {
  const events: NoteEvent[] = [];
  let beat = 0;
  for (const [note, beats] of MELODY) {
    events.push({ beat, note, beats, level: 0.108, voice: 'melody' });
    beat += beats;
  }
  const totalBeats = beat;
  for (const phrase of PHRASES) {
    for (let bar = 0; bar < phrase.barStarts.length; bar += 1) {
      const barBeat = phrase.barStarts[bar];
      const chord = ACCOMPANIMENT[phrase.chords[bar]];
      events.push({ beat: barBeat, note: chord.bass, beats: 3, level: 0.078, voice: 'bass' });
      for (let c = 0; c < chord.notes.length; c += 1) {
        events.push({
          beat: barBeat + 1 + c,
          note: chord.notes[c],
          beats: 1.4,
          level: 0.032,
          voice: 'chime',
        });
      }
    }
  }
  events.sort((a, b) => a.beat - b.beat);
  return { events, totalBeats };
}

/**
 * A complete, asset-free music box: additive bell voices, a soft arpeggio,
 * a synthetic room and the carol "We Wish You a Merry Christmas". Audio only
 * starts from a click, never on page load.
 */
export class MusicBox {
  #ctx: AudioContext | null = null;
  #master: GainNode | null = null;
  #compressor: DynamicsCompressorNode | null = null;
  #reverbSend: GainNode | null = null;
  #events: NoteEvent[] = [];
  #totalBeats = 48;
  #beatSeconds = 60 / 92;
  #timer = 0;
  #eventIndex = 0;
  #loopCount = 0;
  #nextTime = 0;
  #startTime = 0;
  #playing = false;
  #disposed = false;

  get isPlaying(): boolean {
    return this.#playing;
  }

  get context(): AudioContext | null {
    return this.#ctx;
  }

  async start(): Promise<void> {
    if (this.#disposed) return;
    const built = buildEvents();
    this.#events = built.events;
    this.#totalBeats = built.totalBeats;

    if (!this.#ctx) this.#setup();
    const ctx = this.#ctx;
    const master = this.#master;
    if (!ctx || !master) return;
    if (ctx.state === 'suspended') await ctx.resume();
    this.#loopCount = 0;
    this.#eventIndex = 0;
    this.#startTime = ctx.currentTime + 0.12;
    this.#nextTime = this.#startTime;
    this.#playing = true;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.78, ctx.currentTime + 0.45);
    this.#schedule();
    this.#timer = window.setInterval(() => this.#schedule(), 80);
  }

  stop(): void {
    this.#playing = false;
    if (this.#timer) {
      window.clearInterval(this.#timer);
      this.#timer = 0;
    }
    const ctx = this.#ctx;
    const master = this.#master;
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    }
  }

  async toggle(): Promise<boolean> {
    if (this.#playing) {
      this.stop();
      return false;
    }
    await this.start();
    return true;
  }

  /** A short clock-bell flourish for the dial hotspot, independent of the melody bus. */
  chime(): void {
    if (this.#disposed) return;
    try {
      if (!this.#ctx) this.#setup();
      const ctx = this.#ctx;
      const dry = this.#compressor;
      const send = this.#reverbSend;
      if (!ctx || !dry || !send) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const start = ctx.currentTime + 0.04;
      const bells: Array<[number, number]> = [
        [79, 0], [74, 0.13], [71, 0.26], [67, 0.39], [74, 0.56], [79, 0.8], [86, 0.98],
      ];
      for (const [note, offset] of bells) this.#ringGong(freq(note), start + offset, dry);
    } catch (error) {
      console.warn('[music-box] chime is unavailable.', error);
    }
  }

  dispose(): void {
    this.#disposed = true;
    this.stop();
    void this.#ctx?.close();
    this.#ctx = null;
  }

  #setup(): void {
    const AudioCtor =
      window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) throw new Error('Web Audio is not available');
    const ctx = new AudioCtor({ latencyHint: 'playback' });
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 16;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.24;
    master.connect(compressor);
    compressor.connect(ctx.destination);

    const convolver = ctx.createConvolver();
    const impulse = this.#makeImpulse(ctx, 2.6, 2.9);
    convolver.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.38;
    const send = ctx.createGain();
    send.gain.value = 1;
    send.connect(convolver);
    convolver.connect(wet);
    wet.connect(compressor);

    this.#ctx = ctx;
    this.#master = master;
    this.#compressor = compressor;
    this.#reverbSend = send;

    document.addEventListener('visibilitychange', this.#onVisibility);
  }

  #onVisibility = (): void => {
    if (!this.#ctx || !this.#playing) return;
    if (document.hidden) void this.#ctx.suspend();
    else void this.#ctx.resume();
  };

  #ringGong(frequency: number, time: number, target: AudioNode): void {
    const ctx = this.#ctx;
    const send = this.#reverbSend;
    if (!ctx || !send) return;
    const partials: Array<[number, number]> = [[1, 0.55], [2.01, 0.24], [2.99, 0.12], [4.12, 0.06], [5.43, 0.028]];
    for (const [ratio, level] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency * ratio, time);
      const env = ctx.createGain();
      const peak = level * 0.11;
      const decay = 1.25 / Math.sqrt(ratio);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.exponentialRampToValueAtTime(peak, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + decay);
      osc.connect(env);
      env.connect(target);
      env.connect(send);
      osc.start(time);
      osc.stop(time + decay + 0.05);
      osc.onended = () => env.disconnect();
    }
  }

  #makeImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    let seed = 0x9e3779b9;
    const rand = (): number => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return ((seed >>> 0) / 4294967295) * 2 - 1;
    };
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      let smoothed = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        smoothed = smoothed * 0.32 + rand() * 0.68;
        data[i] = smoothed * Math.exp(-decay * t * 1.7) * (1 - t) * 0.55;
      }
    }
    return buffer;
  }

  #schedule(): void {
    const ctx = this.#ctx;
    if (!ctx || !this.#playing) return;
    const horizon = ctx.currentTime + 0.22;
    let guard = 0;
    while (this.#nextTime < horizon && guard < 20) {
      guard += 1;
      const event = this.#events[this.#eventIndex];
      if (!event) {
        this.#loopCount += 1;
        this.#eventIndex = 0;
        this.#nextTime = this.#startTime + this.#loopCount * this.#totalBeats * this.#beatSeconds;
        continue;
      }
      this.#playNote(event, Math.max(ctx.currentTime + 0.005, this.#nextTime));
      this.#eventIndex += 1;
      const nextEvent = this.#events[this.#eventIndex];
      if (nextEvent) {
        this.#nextTime =
          this.#startTime + (this.#loopCount * this.#totalBeats + nextEvent.beat) * this.#beatSeconds;
      } else {
        this.#nextTime =
          this.#startTime + (this.#loopCount + 1) * this.#totalBeats * this.#beatSeconds;
      }
    }
  }

  #playNote(event: NoteEvent, time: number): void {
    const ctx = this.#ctx;
    const master = this.#master;
    const send = this.#reverbSend;
    if (!ctx || !master || !send) return;
    const f = freq(midi(event.note));
    if (f <= 0) return;
    const durationScale = this.#beatSeconds * Math.min(2.8, Math.max(0.8, event.beats));
    const decay = event.voice === 'bass' ? 2.6 : event.voice === 'chime' ? 1.15 : 1.8;

    const partials: Array<[number, number, OscillatorType]> = event.voice === 'bass'
      ? [[1, 0.95, 'triangle'], [2, 0.18, 'sine'], [3, 0.06, 'sine']]
      : event.voice === 'chime'
        ? [[1, 0.72, 'sine'], [2.01, 0.2, 'sine']]
        : [[1, 0.78, 'sine'], [2.008, 0.24, 'sine'], [3.0, 0.105, 'sine'], [4.18, 0.06, 'sine'], [5.6, 0.03, 'sine']];

    const noteGain = ctx.createGain();
    noteGain.gain.value = event.level;
    let panner: StereoPannerNode | null = null;
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.value = event.voice === 'bass' ? -0.1 : Math.max(-0.55, Math.min(0.55, (midi(event.note) - 72) / 24));
      noteGain.connect(panner);
      panner.connect(master);
      panner.connect(send);
    } else {
      noteGain.connect(master);
      noteGain.connect(send);
    }

    for (const [ratio, level, type] of partials) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = f * ratio;
      osc.detune.value = (ratio > 1.5 ? (ratio - 1) * 2.2 : 0) + (Math.random() - 0.5) * 2.4;
      const env = ctx.createGain();
      const peak = Math.max(0.0002, level * (event.voice === 'bass' ? 0.95 : 1));
      const len = decay * (ratio > 2 ? 0.62 : 1) * Math.min(1.5, 0.72 + durationScale * 0.22);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.exponentialRampToValueAtTime(peak, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.18, len));
      osc.connect(env);
      env.connect(noteGain);
      osc.start(time);
      osc.stop(time + Math.max(0.2, len) + 0.06);
      osc.onended = () => {
        env.disconnect();
      };
    }
  }
}
