export class ChiptuneSynth {
  private context: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private readonly bpm = 104;
  private readonly lead: number[] = [220, 174.61, 261.63, 196, 220, 174.61, 164.81, 220, 146.83, 220, 164.81, 220];
  private readonly bass: number[] = [110, 87.31, 130.81, 98, 110, 87.31, 82.41, 110, 73.42, 110, 82.41, 110];

  start() {
    if (this.timer !== null) return;
    this.context = this.context ?? new AudioContext();
    const beat = (60 / this.bpm) * 1000;
    this.timer = window.setInterval(() => this.tick(), beat / 2);
  }

  stop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  click() {
    this.sfx(880, 0.06, 'square');
  }

  hit() {
    this.sfx(120, 0.12, 'triangle');
  }

  dieRoll() {
    this.sfx(500, 0.18, 'square');
    this.sfx(620, 0.16, 'triangle', 0.04);
  }

  private tick() {
    const idx = this.step % this.lead.length;
    this.playVoice(this.lead[idx], 0.14, 'square');
    this.playVoice(this.bass[idx], 0.2, 'triangle', 0.01);
    this.step += 1;
  }

  private sfx(freq: number, duration: number, type: OscillatorType, delay = 0) {
    this.playVoice(freq, duration, type, delay);
  }

  private playVoice(freq: number, duration: number, type: OscillatorType, delay = 0) {
    if (!this.context) return;
    const t0 = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain).connect(this.context.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }
}
