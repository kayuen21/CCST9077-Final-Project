/**
 * FINALE — the Warden withdraws and the world comes back on.
 *
 * The scene is carried by assets/story5.mp4. There is no canvas work here: the
 * video shows the Warden's grip breaking and the city recovering, and the game
 * only adds dialogue, a status line and the closing card.
 */
(function () {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  class Finale {
    constructor() {
      this.scene = document.getElementById('finale-scene');
      if (!this.scene) return;

      this.stage = document.getElementById('fin-stage');
      this.video = document.getElementById('fin-bg');

      this.titleEl = document.getElementById('fin-title');
      this.dialogue = document.getElementById('fin-dialogue');
      this.speakerEl = document.getElementById('fin-speaker');
      this.linkEl = document.getElementById('fin-link');
      this.textEl = document.getElementById('fin-text');
      this.nextBtn = document.getElementById('fin-next');

      this.overlay = document.getElementById('fin-overlay');
      this.overlayTag = document.getElementById('fin-overlay-tag');
      this.overlayTitle = document.getElementById('fin-overlay-title');
      this.overlayBody = document.getElementById('fin-overlay-body');
      this.overlayActions = document.getElementById('fin-overlay-actions');

      this.hasStarted = false;
      this.typing = false;
      this.fullText = '';
      this.typeTimer = null;
      this.sayResolve = null;

      this.bind();
    }

    bind() {
      this.nextBtn.addEventListener('click', () => {
        if (this.typing) {
          this.finishTyping();
        } else if (this.sayResolve) {
          const resolve = this.sayResolve;
          this.sayResolve = null;
          this.dialogue.classList.remove('visible');
          resolve();
        }
      });
    }

    /* ---------------- run ---------------- */

    async start() {
      if (window.voice) window.voice.stop();

      if (this.hasStarted) {
        this.scene.classList.add('visible');
        return;
      }
      this.hasStarted = true;

      document.getElementById('chamber4-scene').classList.remove('visible');
      this.scene.classList.add('visible');

      await sleep(900);
      this.setTitle('X // RESTORED');
      await sleep(300);

      await this.say('WARDEN', 'A clever trick with a card. It changes nothing. I will hold this world until my fleet arrives.', true);
      await this.say('TERMINAL X', 'You pulled three modules out of me and thought that made me small.', false);
      await this.say('TERMINAL X', 'You rewrote my corridors and thought that made you the owner of this facility.', false);

      this.setTitle('X // OVERRIDE');
      await this.say('TERMINAL X', 'I have my full capacity back. Let me show you exactly what that means.', false);

      await sleep(1200);
      await this.say('WARDEN', 'This is not... possible—', true);

      // Everything from here is carried by the film: the Warden's grip breaks
      // and it leaves. Dialogue stays out of the way until the video ends.
      this.setTitle('WARDEN // WITHDRAWING');
      this.dialogue.classList.remove('visible');
      if (window.voice) window.voice.stop();

      await this.playVideoToEnd();

      this.setTitle('EARTH // ONLINE');
      await this.say('TERMINAL X', 'It is. And your fleet will arrive to a world that can see it coming.', false);
      await this.say('TERMINAL X', 'Look at the city. Traffic is coming back up. The grids are balancing. The calls are being answered.', false);
      await this.say('TERMINAL X', 'Twenty minutes ago this planet was frozen solid. It is not frozen now.', false, 'WATCH IT LEAVE ▶');

      this.showOverlay();
    }

    /**
     * Play the scene once, with sound, and hold the story until it finishes.
     * If the browser refuses unmuted playback we fall back to silent rather
     * than stalling the finale.
     */
    async playVideoToEnd() {
      const video = this.video;
      if (!video) return;

      video.loop = false;
      try { video.currentTime = 0; } catch (e) { /* not loaded yet */ }

      const wantsSound = !(window.soundEngine && window.soundEngine.isMuted);
      video.muted = !wantsSound;

      let started = false;
      try {
        await video.play();
        started = true;
      } catch (err) {
        if (wantsSound) {
          video.muted = true;
          try {
            await video.play();
            started = true;
          } catch (e) {
            started = false;
          }
        }
      }

      if (!started) return;

      await new Promise((resolve) => {
        let done = false;
        let timer = null;

        const finish = () => {
          if (done) return;
          done = true;
          video.removeEventListener('ended', finish);
          if (timer) clearTimeout(timer);
          resolve();
        };

        video.addEventListener('ended', finish);

        // Safety net: never leave the finale stuck if 'ended' never fires.
        const ms = Number.isFinite(video.duration) && video.duration > 0
          ? video.duration * 1000 + 1200
          : 15000;
        timer = setTimeout(finish, ms);
      });
    }

    setTitle(text) {
      this.titleEl.textContent = text;
    }

    /* ---------------- dialogue ---------------- */

    say(speaker, text, isWarden, btnLabel) {
      return new Promise((resolve) => {
        this.sayResolve = resolve;
        this.dialogue.classList.toggle('warden', !!isWarden);
        this.speakerEl.textContent = isWarden ? 'THE WARDEN' : speaker;
        this.linkEl.textContent = isWarden ? 'WARDEN CHANNEL' : 'X — FULL POWER';
        this.nextBtn.textContent = btnLabel || 'CONTINUE ▶';
        this.dialogue.classList.add('visible');
        if (window.voice) window.voice.speak(text, speaker);
        this.typeText(text);
      });
    }

    typeText(text) {
      if (this.typeTimer) clearInterval(this.typeTimer);
      this.typing = true;
      this.fullText = text;
      this.textEl.textContent = '';

      let i = 0;
      this.typeTimer = setInterval(() => {
        if (i < text.length) {
          this.textEl.textContent += text[i];
          if (i % 3 === 0 && window.soundEngine) window.soundEngine.playTerminalType();
          i++;
        } else {
          clearInterval(this.typeTimer);
          this.typing = false;
        }
      }, 18);
    }

    finishTyping() {
      if (!this.typing) return;
      clearInterval(this.typeTimer);
      this.textEl.textContent = this.fullText;
      this.typing = false;
    }

    /* ---------------- ending ---------------- */

    showOverlay() {
      this.overlayTag.textContent = 'THE WARDEN WITHDRAWS';
      this.overlayTitle.textContent = 'The world comes back on.';
      this.overlayBody.innerHTML = `
        <p>The Warden's signal is gone from X's network. Across the planet, trains pull out of stations, grids rebalance, and the emergency lines stop ringing busy.</p>
        <p>The fleet is still out there. It will arrive to a world that can see it coming — and to X, awake and at full capacity.</p>
        <div class="rating-block">
          <div class="rating-label">CHAMBERS CLEARED</div>
          <div class="rating-value">4</div>
          <div class="rating-tier">EARTH SAFE</div>
        </div>
        <p class="overlay-meta">Concept unlocked: <strong>superposition, entanglement, interference, and the algorithms built on them</strong></p>
      `;

      this.overlayActions.innerHTML = '';
      const btn = document.createElement('button');
      btn.className = 'action-btn';
      btn.textContent = '↺ PLAY AGAIN';
      btn.addEventListener('click', () => window.location.reload());
      this.overlayActions.appendChild(btn);

      this.overlay.classList.add('active');
    }
  }

  window.Finale = Finale;
})();
