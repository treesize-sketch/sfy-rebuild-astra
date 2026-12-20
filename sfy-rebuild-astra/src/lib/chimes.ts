// chimes.ts — shared workout audio. Plays through Web Audio so sounds mix
// OVER the user's music (no <audio> element, no media-session takeover).
//
// The bell is the REAL boxing-bell recording from Derek's original app
// (public/bell.mp3), decoded into a buffer and fired through a compressor.
// Synthesized strikes remain as a fallback if the sample can't load.
//
// Bluetooth rule (phone-tested Jul 10): BT sinks power down between short
// sounds and swallow them. While any timer is active we run an inaudible
// keep-alive tone so the route never sleeps and every bell lands full volume.

class ChimesEngine {
  private ctx: AudioContext | null = null;
  private master: DynamicsCompressorNode | null = null;
  private bellBuffer: AudioBuffer | null = null;
  private bellLoading = false;
  private keepAliveNodes: { osc: OscillatorNode; gain: GainNode } | null = null;
  private keepAliveCount = 0;

  /** Call from a user gesture (button tap) to unlock audio on iOS/Android. */
  unlock() {
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createDynamicsCompressor();
        this.master.threshold.value = -10;
        this.master.ratio.value = 5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
      this.loadBell();
      this.strike(0, 440, 0.0001, 0.03); // silent blip completes the unlock
    } catch {}
  }

  /** Fetch + decode the real bell once, in the background. */
  private loadBell() {
    if (this.bellBuffer || this.bellLoading || !this.ctx) return;
    this.bellLoading = true;
    fetch("/bell.mp3")
      .then((r) => r.arrayBuffer())
      .then((buf) => this.ctx!.decodeAudioData(buf))
      .then((decoded) => {
        this.bellBuffer = decoded;
      })
      .catch(() => {
        this.bellLoading = false; // allow a retry on next unlock
      });
  }

  /** Keep the audio route (esp. Bluetooth) awake while a timer runs. Ref-counted. */
  keepAliveStart() {
    this.keepAliveCount++;
    if (this.keepAliveNodes || !this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 50; // sub-audible pilot tone
      gain.gain.value = 0.004;
      osc.connect(gain).connect(this.ctx.destination); // bypass compressor
      osc.start();
      this.keepAliveNodes = { osc, gain };
    } catch {}
  }

  keepAliveStop() {
    this.keepAliveCount = Math.max(0, this.keepAliveCount - 1);
    if (this.keepAliveCount > 0) return;
    try {
      this.keepAliveNodes?.osc.stop();
      this.keepAliveNodes?.osc.disconnect();
      this.keepAliveNodes?.gain.disconnect();
    } catch {}
    this.keepAliveNodes = null;
  }

  /** Play the real bell sample (full volume), optionally delayed/pitched. */
  private ring(atSec: number, rate = 1, gain = 1.0) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.bellBuffer) return false;
    try {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = this.bellBuffer;
      src.playbackRate.value = rate;
      g.gain.value = gain;
      src.connect(g).connect(master);
      src.start(ctx.currentTime + atSec);
      return true;
    } catch {
      return false;
    }
  }

  /** Synth fallback: fundamental + inharmonic partials = metallic strike. */
  private strike(atSec: number, freq = 820, gain = 0.9, dur = 0.9) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    try {
      const t = ctx.currentTime + atSec;
      const partials: [number, number][] = [
        [1.0, 1.0],
        [2.76, 0.55],
        [5.4, 0.28],
        [8.9, 0.12],
      ];
      for (const [mult, amt] of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq * mult;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain * amt, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (mult === 1 ? 1 : 0.6));
        osc.connect(g).connect(master);
        osc.start(t);
        osc.stop(t + dur + 0.1);
      }
    } catch {}
  }

  /** Countdown tick (3-2-1). Long enough that Bluetooth can't eat it. */
  tick() {
    this.strike(0, 1240, 0.55, 0.3);
  }

  /** THE bell — one clean boxing-round DING. Phase change / rest over. */
  bell() {
    if (!this.ring(0)) this.strike(0, 820, 0.95, 1.1);
  }

  /** Triple ring — session/intervals complete. */
  victory() {
    if (this.bellBuffer) {
      this.ring(0);
      this.ring(0.45);
      this.ring(0.9, 1.12);
    } else {
      this.strike(0, 820, 0.95, 0.8);
      this.strike(0.3, 980, 0.95, 0.8);
      this.strike(0.6, 1240, 0.98, 1.4);
    }
  }

  vibrate(pattern: number | number[]) {
    try {
      navigator.vibrate?.(pattern);
    } catch {}
  }
}

let singleton: ChimesEngine | null = null;
export function getChimes(): ChimesEngine {
  if (!singleton) singleton = new ChimesEngine();
  return singleton;
}
