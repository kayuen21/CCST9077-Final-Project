/**
 * VOICE — spoken dialogue via the Web Speech API.
 *
 * No keys, no network, no audio files: speechSynthesis is built into the
 * browser. Each speaker gets a different delivery:
 *
 *   X        calm, near-neutral pitch
 *   WARDEN   deep and slow
 *   YOU      slightly bright and quick
 *
 * The voice obeys the existing sound toggle — muting the game stops it too.
 */
(function () {
  'use strict';

  const PROFILES = {
    x: { pitch: 1.05, rate: 1.0 },
    warden: { pitch: 0.5, rate: 0.84 },
    you: { pitch: 1.2, rate: 1.06 }
  };

  function profileFor(speaker) {
    const name = String(speaker || '').toUpperCase();
    if (name.includes('WARDEN')) return PROFILES.warden;
    if (name.includes('YOU')) return PROFILES.you;
    return PROFILES.x;
  }

  class Voice {
    constructor() {
      this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
      this.enabled = true;
      this.speaking = false;
      this.token = 0;

      if (!this.supported) return;

      // Some browsers populate the voice list late; touching it here warms it up.
      window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        window.speechSynthesis.getVoices();
      });

      // Route the existing mute button through the voice as well.
      if (window.soundEngine && typeof window.soundEngine.toggleMute === 'function') {
        const original = window.soundEngine.toggleMute.bind(window.soundEngine);
        window.soundEngine.toggleMute = () => {
          const on = original();
          if (!on) this.stop();
          return on;
        };
      }
    }

    setEnabled(on) {
      this.enabled = !!on;
      if (!this.enabled) this.stop();
    }

    stop() {
      this.token += 1;
      this.speaking = false;
      if (this.supported) window.speechSynthesis.cancel();
    }

    /** Strip markup and characters that trip the synthesiser up. */
    clean(text) {
      return String(text)
        .replace(/<[^>]+>/g, ' ')
        .replace(/[—–]/g, ', ')
        .replace(/[“”"]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    }

    speak(text, speaker) {
      if (!this.supported || !this.enabled) return;
      if (window.soundEngine && window.soundEngine.isMuted) return;

      const line = this.clean(text);
      if (!line) return;

      const profile = profileFor(speaker);
      const token = ++this.token;

      // Chrome silently drops an utterance queued in the same tick as cancel().
      window.speechSynthesis.cancel();

      setTimeout(() => {
        if (token !== this.token) return;

        const utterance = new SpeechSynthesisUtterance(line);
        utterance.pitch = profile.pitch;
        utterance.rate = profile.rate;
        utterance.volume = 1;

        const voices = window.speechSynthesis
          .getVoices()
          .filter((v) => v.lang && v.lang.toLowerCase().indexOf('en') === 0);

        if (voices.length) utterance.voice = voices[0];
        utterance.lang = utterance.voice ? utterance.voice.lang : 'en-US';

        utterance.onstart = () => { this.speaking = true; };
        utterance.onend = () => { this.speaking = false; };
        utterance.onerror = () => { this.speaking = false; };

        this.speaking = true;
        window.speechSynthesis.speak(utterance);
      }, 40);
    }
  }

  window.voice = new Voice();
})();
