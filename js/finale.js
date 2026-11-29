/**
 * FINALE — X against the Warden, and the world coming back on.
 *
 * The card game was the last lock. What is left is not a lock: it is the thing
 * living in X's network. With its modules seated and its processing sequence
 * repaired, X can finally contest it.
 *
 * X's core sits at the tower; the Warden looms over the city to the left. Their
 * energy meets between them — then the Warden's purple drains, lifts, and
 * leaves, and cyan sweeps back across the planet.
 */
(function () {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ======================================================================
     VISUAL EFFECTS — two auras, their clash, the departure and the recovery
     ====================================================================== */
  class FinaleFX {
    constructor(canvasId, containerId) {
      this.canvas = document.getElementById(canvasId);
      this.container = document.getElementById(containerId);
      if (!this.canvas || !this.container) return;

      this.ctx = this.canvas.getContext('2d');
      this.dpr = window.devicePixelRatio || 1;
      this.width = 1;
      this.height = 1;

      this.running = false;
      this.time = 0;
      this.lastTime = 0;

      // Anchors read off story5.gif
      this.core = { x: 0.56, y: 0.35 };
      this.wardenPos = { x: 0.22, y: 0.26 };
      this.clashPoint = { x: 0.39, y: 0.31 };

      this.xLevel = 0;
      this.xTarget = 0;
      this.wardenLevel = 0;
      this.wardenTarget = 0;

      this.rings = [];
      this.sparks = [];
      this.ascent = [];

      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      if (!this.container) return;
      const rect = this.container.getBoundingClientRect();
      this.width = Math.max(1, rect.width);
      this.height = Math.max(1, rect.height);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = this.width + 'px';
      this.canvas.style.height = this.height + 'px';
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.scale(this.dpr, this.dpr);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    stop() { this.running = false; }

    setLevels(x, warden) {
      this.xTarget = x;
      this.wardenTarget = warden;
    }

    sparkBurst(count, colour) {
      const cx = this.clashPoint.x * this.width;
      const cy = this.clashPoint.y * this.height;

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (1 + Math.random() * 5) * (this.width / 1400);
        this.sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.012 + Math.random() * 0.022,
          size: 1 + Math.random() * 2.4,
          colour
        });
      }
    }

    /** Purple motes tearing upward as the Warden's signal pulls out. */
    ascentBurst(count) {
      const wx = this.wardenPos.x * this.width;
      const wy = this.wardenPos.y * this.height;

      for (let i = 0; i < count; i++) {
        this.ascent.push({
          x: wx + (Math.random() - 0.5) * this.width * 0.10,
          y: wy + (Math.random() - 0.5) * this.height * 0.14,
          vx: (-1.2 - Math.random() * 2.2) * (this.width / 1400),
          vy: (-2.4 - Math.random() * 3.2) * (this.width / 1400),
          life: 1,
          decay: 0.006 + Math.random() * 0.010,
          size: 1.4 + Math.random() * 2.6,
          colour: Math.random() < 0.7 ? '190, 120, 255' : '255, 150, 230'
        });
      }
    }

    /** Cyan rings washing out of the core as systems come back. */
    ringsPulse(count) {
      for (let i = 0; i < count; i++) {
        this.rings.push({
          r: 10 + i * 20,
          max: this.width * 0.75,
          alpha: 0.65,
          delay: i * 0.18
        });
      }
    }

    loop(now) {
      if (!this.running) return;
      const dt = Math.min(48, now - this.lastTime) / 16.67;
      this.lastTime = now;
      this.time += dt;

      this.xLevel += (this.xTarget - this.xLevel) * 0.07 * dt;
      this.wardenLevel += (this.wardenTarget - this.wardenLevel) * 0.07 * dt;

      const c = this.ctx;
      c.clearRect(0, 0, this.width, this.height);

      this.drawCore(c);
      this.drawWarden(c);
      this.drawRings(c, dt);
      this.drawSparks(c, dt);
      this.drawAscent(c, dt);

      if (this.xLevel > 0.3) this.spawnAmbient();

      requestAnimationFrame(this.loop);
    }

    drawCore(c) {
      if (this.xLevel <= 0.02) return;

      const cx = this.core.x * this.width;
      const cy = this.core.y * this.height;
      const breathe = 0.8 + 0.2 * Math.sin(this.time * 0.06);
      const r = this.width * 0.11 * breathe * (0.7 + 0.3 * this.xLevel);

      const grad = c.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, `rgba(150, 245, 255, ${0.55 * this.xLevel})`);
      grad.addColorStop(0.45, `rgba(90, 220, 255, ${0.22 * this.xLevel})`);
      grad.addColorStop(1, 'rgba(60, 180, 255, 0)');

      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = grad;
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    drawWarden(c) {
      if (this.wardenLevel <= 0.02) return;

      const jitter = this.xLevel > 0.3 && this.wardenLevel > 0.3
        ? (Math.random() - 0.5) * 10
        : 0;

      const wx = this.wardenPos.x * this.width + jitter;
      const wy = this.wardenPos.y * this.height + jitter * 0.5;
      const r = this.width * 0.16 * (0.8 + 0.2 * Math.sin(this.time * 0.09));

      const grad = c.createRadialGradient(wx, wy, 0, wx, wy, r);
      grad.addColorStop(0, `rgba(190, 120, 255, ${0.5 * this.wardenLevel})`);
      grad.addColorStop(0.5, `rgba(150, 80, 230, ${0.2 * this.wardenLevel})`);
      grad.addColorStop(1, 'rgba(120, 60, 200, 0)');

      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = grad;
      c.beginPath();
      c.arc(wx, wy, r, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    drawRings(c, dt) {
      if (!this.rings.length) return;

      c.save();
      c.globalCompositeOperation = 'lighter';

      const cx = this.core.x * this.width;
      const cy = this.core.y * this.height;

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const ring = this.rings[i];

        if (ring.delay > 0) {
          ring.delay -= dt / 60;
          continue;
        }

        ring.r += dt * 6;
        ring.alpha -= dt * 0.006;

        if (ring.alpha <= 0 || ring.r >= ring.max) {
          this.rings.splice(i, 1);
          continue;
        }

        c.globalAlpha = ring.alpha;
        c.strokeStyle = 'rgba(140, 240, 255, 0.9)';
        c.lineWidth = 2;
        c.shadowBlur = 18;
        c.shadowColor = 'rgba(140, 240, 255, 0.9)';
        c.beginPath();
        c.ellipse(cx, cy, ring.r, ring.r * 0.55, 0, 0, Math.PI * 2);
        c.stroke();
      }

      c.restore();
    }

    drawSparks(c, dt) {
      c.save();
      c.globalCompositeOperation = 'lighter';

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.98;
        s.vy = s.vy * 0.98 + 0.06 * dt;
        s.life -= s.decay * dt;

        if (s.life <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }

        c.globalAlpha = s.life;
        c.fillStyle = `rgba(${s.colour}, ${s.life})`;
        c.shadowBlur = 10;
        c.shadowColor = `rgba(${s.colour}, 1)`;
        c.beginPath();
        c.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
        c.fill();
      }

      c.restore();
    }

    drawAscent(c, dt) {
      c.save();
      c.globalCompositeOperation = 'lighter';

      for (let i = this.ascent.length - 1; i >= 0; i--) {
        const p = this.ascent[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= p.decay * dt;

        if (p.life <= 0 || p.y < -0.1 * this.height) {
          this.ascent.splice(i, 1);
          continue;
        }

        c.globalAlpha = p.life;
        c.fillStyle = `rgba(${p.colour}, ${p.life})`;
        c.shadowBlur = 12;
        c.shadowColor = `rgba(${p.colour}, 1)`;
        c.beginPath();
        c.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        c.fill();
      }

      c.restore();
    }

    spawnAmbient() {
      if (Math.random() > 0.25) return;
      this.sparks.push({
        x: this.core.x * this.width + (Math.random() - 0.5) * this.width * 0.2,
        y: this.core.y * this.height + (Math.random() - 0.5) * this.height * 0.2,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.4 - Math.random() * 0.6,
        life: 1,
        decay: 0.008 + Math.random() * 0.012,
        size: 0.8 + Math.random() * 1.6,
        colour: '150, 240, 255'
      });
    }
  }

  /* ======================================================================
     THE SCENE
     ====================================================================== */
  class Finale {
    constructor() {
      this.scene = document.getElementById('finale-scene');
      if (!this.scene) return;

      this.stage = document.getElementById('fin-stage');
      this.fx = new FinaleFX('fin-canvas', 'fin-stage');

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
      if (this.hasStarted) {
        this.scene.classList.add('visible');
        return;
      }
      this.hasStarted = true;

      document.getElementById('chamber4-scene').classList.remove('visible');
      this.scene.classList.add('visible');

      await sleep(900);
      this.fx.resize();
      this.fx.start();

      this.setTitle('X // RESTORED');
      await sleep(400);

      await this.say('WARDEN', 'A clever trick with a card. It changes nothing. I will hold this world until my fleet arrives.', true);
      await this.say('TERMINAL X', 'You pulled three modules out of me and thought that made me small.', false);
      await this.say('TERMINAL X', 'You rewrote my corridors and thought that made you the owner of this facility.', false);
      await this.say('TERMINAL X', 'I have my full capacity back. Let me show you exactly what that means.', false);

      await this.clash();

      await sleep(400);
      await this.say('WARDEN', 'This is not... possible—', true);
      await this.say('TERMINAL X', 'It is. And your fleet will arrive to a world that can see it coming.', false);

      await this.departure();
      await this.say('TERMINAL X', 'There it goes. One signal, pulling out of my network, away from Earth.', false);
      await this.say('TERMINAL X', 'And look at the city. Traffic is coming back up. The grids are balancing. The calls are being answered.', false);

      this.recover();
      await sleep(1000);
      await this.say('TERMINAL X', 'Twenty minutes ago this planet was frozen solid. It is not frozen now.', false, 'WATCH IT LEAVE ▶');

      this.showOverlay();
    }

    async clash() {
      this.setTitle('X // OVERRIDE');
      if (window.soundEngine) window.soundEngine.playPowerSurge();

      this.fx.setLevels(1, 1);
      this.stage.classList.add('fin-shake');
      this.fx.sparkBurst(30, '150, 240, 255');

      await sleep(900);

      // The Warden shoves back
      this.fx.setLevels(0.65, 1);
      if (window.soundEngine) window.soundEngine.playFailBuzz();
      await sleep(550);

      // X answers
      this.fx.setLevels(1, 0.9);
      this.fx.sparkBurst(26, '150, 240, 255');
      await sleep(550);

      // The Warden buckles
      this.fx.setLevels(1, 0.45);
      this.fx.sparkBurst(34, '255, 150, 210');
      await sleep(650);

      // Its grip fails
      this.fx.setLevels(1, 0);
      if (window.soundEngine) window.soundEngine.playCollapse();
      this.fx.sparkBurst(46, '200, 240, 255');
      await sleep(500);

      this.stage.classList.remove('fin-shake');
      this.setTitle('X // IN CONTROL');
      if (window.soundEngine) window.soundEngine.playSuccessArpeggio();
      await sleep(400);
    }

    async departure() {
      this.setTitle('WARDEN // WITHDRAWING');
      this.fx.setLevels(1, 0);
      this.fx.ascentBurst(44);
      if (window.soundEngine) window.soundEngine.playCollapse();
      await sleep(1500);
    }

    recover() {
      this.setTitle('EARTH // ONLINE');
      this.fx.setLevels(0.55, 0);
      this.fx.ringsPulse(4);

      this.stage.classList.add('fin-recover');
      setTimeout(() => this.stage.classList.remove('fin-recover'), 1700);

      const glow = document.getElementById('fin-door-glow');
      if (glow) glow.classList.add('active');

      if (window.soundEngine) window.soundEngine.playSuccessArpeggio();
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

  window.FinaleFX = FinaleFX;
  window.Finale = Finale;
})();
