class FeedbackManager {
  constructor() {
    this.audioCtx = null;
    this.wakeLock = null;
    this.wantWakeLock = false;
    this.onWakeLockChange = null;
    this.prefs = { sound: true, voice: true, vibrate: true };
    this.frVoice = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this._loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this._loadVoices());
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.wantWakeLock) {
        this.requestWakeLock();
      }
    });
  }

  setPrefs(prefs) {
    this.prefs = { ...this.prefs, ...prefs };
  }

  _loadVoices() {
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      this.frVoice =
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('fr-fr')) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('fr')) ||
        null;
    } catch {
      this.frVoice = null;
    }
  }

  unlockAudio() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioContextClass();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
    } catch {
      // Ignore audio unlock errors
    }
  }

  _playTone(freq, durationSec, startOffset = 0, type = 'sine', volume = 0.28) {
    if (!this.prefs.sound) return;
    this.unlockAudio();
    if (!this.audioCtx) return;

    try {
      const now = this.audioCtx.currentTime + startOffset;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore Web Audio errors
    }
  }

  beepCountdown() {
    this._playTone(720, 0.12, 0, 'triangle', 0.25);
    this.vibrate(45);
  }

  beepWorkStart() {
    this._playTone(880, 0.14, 0, 'triangle', 0.32);
    this._playTone(1320, 0.24, 0.13, 'triangle', 0.35);
    this.vibrate([90, 60, 140]);
  }

  beepRestStart() {
    this._playTone(660, 0.16, 0, 'sine', 0.28);
    this._playTone(440, 0.28, 0.15, 'sine', 0.28);
    this.vibrate(140);
  }

  beepFinish() {
    this._playTone(523.25, 0.14, 0, 'triangle', 0.3);
    this._playTone(659.25, 0.14, 0.14, 'triangle', 0.3);
    this._playTone(783.99, 0.14, 0.28, 'triangle', 0.32);
    this._playTone(1046.5, 0.42, 0.42, 'triangle', 0.36);
    this.vibrate([120, 80, 120, 80, 260]);
  }

  vibrate(pattern) {
    if (!this.prefs.vibrate) return;
    try {
      if (navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Unsupported browser
    }
  }

  speak(text) {
    if (!this.prefs.voice || !text) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fr-FR';
      utter.rate = 1.04;
      utter.pitch = 1.0;
      if (this.frVoice) utter.voice = this.frVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis failed
    }
  }

  stopSpeech() {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore
    }
  }

  async requestWakeLock() {
    this.wantWakeLock = true;
    if (!('wakeLock' in navigator)) {
      this.onWakeLockChange?.(false);
      return false;
    }
    try {
      if (this.wakeLock) {
        this.onWakeLockChange?.(true);
        return true;
      }
      this.wakeLock = await navigator.wakeLock.request('screen');
      this.wakeLock.addEventListener('release', () => {
        this.wakeLock = null;
        this.onWakeLockChange?.(false);
      });
      this.onWakeLockChange?.(true);
      return true;
    } catch {
      this.onWakeLockChange?.(false);
      return false;
    }
  }

  async releaseWakeLock() {
    this.wantWakeLock = false;
    try {
      if (this.wakeLock) {
        await this.wakeLock.release();
        this.wakeLock = null;
      }
    } catch {
      this.wakeLock = null;
    }
    this.onWakeLockChange?.(false);
  }
}

export const feedback = new FeedbackManager();
