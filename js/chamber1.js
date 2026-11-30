/**
 * CHAMBER 1 — THE SUPERPOSITION CHAMBER
 *
 * The puzzle: the ball began LEFT, then the machine applied one quantum shake.
 * The player builds a procedure from SHAKE and OPEN, then runs it.
 *
 *   [OPEN]                -> 50 / 50 coin flip        -> FAIL (not guaranteed)
 *   [SHAKE, OPEN]         -> always LEFT              -> PASS
 *   [SHAKE, SHAKE, OPEN]  -> 50 / 50 again            -> FAIL
 *
 * Anything with an odd number of shakes before OPEN is deterministic.
 */
(function () {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ======================================================================
     VISUAL EFFECTS — ripples, motes and the door glow over s2.jpg
     ====================================================================== */
  class Chamber1FX {
    constructor(canvasId, containerId) {
      this.canvas = document.getElementById(canvasId);
      this.container = document.getElementById(containerId);
      if (!this.canvas || !this.container) return;

      this.ctx = this.canvas.getContext('2d');
      this.dpr = window.devicePixelRatio || 1;
      this.width = 1;
      this.height = 1;

      this.running = false;
      this.ripples = [];
      this.motes = [];
      this.sparks = [];
      this.lastTime = 0;
      this.time = 0;

      // Normalised anchors read off s2.jpg (16:9)
      this.cube = { x: 0.493, y: 0.385 };
      this.door = { x: 0.725, y: 0.45 };

      this.cubeGlow = 0;   // 0..1 breathing halo
      this.shakePulse = 0;  // decays after each shake
      this.doorOpen = 0;    // 0..1 once the door unlocks
      this.doorRed = 0;     // 0..1 flash on failure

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

      if (!this.motes.length) this.seedMotes(30);
    }

    seedMotes(count) {
      this.motes = [];
      for (let i = 0; i < count; i++) {
        this.motes.push({
          x: Math.random(),
          y: Math.random(),
          size: 0.7 + Math.random() * 1.9,
          vx: (Math.random() - 0.5) * 0.00022,
          vy: -0.00012 - Math.random() * 0.00028,
          alpha: 0.15 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    stop() {
      this.running = false;
    }

    /** Concentric rings expanding out of the floating cube. */
    shake(strength = 1) {
      this.shakePulse = 1;
      for (let i = 0; i < 3; i++) {
        this.ripples.push({
          radius: 0,
          maxRadius: (this.width * 0.16 + i * this.width * 0.05) * strength,
          speed: 0.55 + i * 0.16,
          alpha: 0.75,
          width: 2.4 - i * 0.5,
          color: '#7fe9ff'
        });
      }
      this.emitSparks(16);
    }

    /** A tighter burst for the moment of observation. */
    collapseFlash(side) {
      this.ripples.push({
        radius: 0,
        maxRadius: this.width * 0.13,
        speed: 1.1,
        alpha: 0.95,
        width: 3,
        color: '#ffffff'
      });
      this.emitSparks(22, this.cube.y + 0.12);
      this.shakePulse = 0.5;
    }

    emitSparks(count, originYOverride) {
      const originX = this.cube.x * this.width;
      const originY = (originYOverride !== undefined ? originYOverride : this.cube.y) * this.height;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.6 + Math.random() * 2.4) * (this.width / 1200);
        this.sparks.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - speed * 0.3,
          life: 1,
          decay: 0.012 + Math.random() * 0.02,
          size: 1 + Math.random() * 2,
          color: Math.random() > 0.35 ? '#8ff3ff' : '#ffffff'
        });
      }
    }

    openDoor() {
      this.doorOpen = 1;
      this.doorRed = 0;
    }

    failDoor() {
      this.doorRed = 1;
    }

    reset() {
      this.doorOpen = 0;
      this.doorRed = 0;
      this.ripples = [];
      this.sparks = [];
    }

    loop(now) {
      if (!this.running) return;
      const dt = Math.min(48, now - this.lastTime) / 16.67;
      this.lastTime = now;
      this.time += dt;

      const c = this.ctx;
      c.clearRect(0, 0, this.width, this.height);

      this.shakePulse = Math.max(0, this.shakePulse - dt * 0.018);

      this.drawCubeHalo(c);
      this.drawRipples(c, dt);
      this.drawSparks(c, dt);
      this.drawMotes(c, dt);
      this.drawDoor(c, dt);

      requestAnimationFrame(this.loop);
    }

    drawCubeHalo(c) {
      const cx = this.cube.x * this.width;
      const cy = this.cube.y * this.height;
      const breathe = 0.5 + 0.5 * Math.sin(this.time * 0.021);
      const radius = this.width * (0.10 + 0.014 * breathe + 0.05 * this.shakePulse);

      const grad = c.createRadialGradient(cx, cy, 0, cx, cy, radius);
      const strength = 0.16 + 0.10 * breathe + 0.34 * this.shakePulse;
      grad.addColorStop(0, `rgba(150, 240, 255, ${strength})`);
      grad.addColorStop(0.55, `rgba(80, 190, 255, ${strength * 0.34})`);
      grad.addColorStop(1, 'rgba(40, 120, 220, 0)');

      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = grad;
      c.beginPath();
      c.arc(cx, cy, radius, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    drawRipples(c, dt) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const cx = this.cube.x * this.width;
      const cy = this.cube.y * this.height;

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.radius += r.speed * dt * (this.width / 900);
        r.alpha -= dt * 0.012;

        if (r.alpha <= 0 || r.radius >= r.maxRadius) {
          this.ripples.splice(i, 1);
          continue;
        }

        const progress = r.radius / r.maxRadius;
        c.globalAlpha = r.alpha * (1 - progress);
        c.strokeStyle = r.color;
        c.lineWidth = r.width * (1 - progress * 0.6);
        c.shadowBlur = 16;
        c.shadowColor = r.color;
        c.beginPath();
        // Slightly squashed ellipse reads as a field around the cube
        c.ellipse(cx, cy, r.radius, r.radius * 0.72, 0, 0, Math.PI * 2);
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
        s.vx *= 0.985;
        s.vy = s.vy * 0.985 - 0.012 * dt;
        s.life -= s.decay * dt;
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }
        c.globalAlpha = s.life;
        c.fillStyle = s.color;
        c.shadowBlur = 8;
        c.shadowColor = s.color;
        c.beginPath();
        c.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    drawMotes(c, dt) {
      c.save();
      for (const m of this.motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -0.05) m.y = 1.05;
        if (m.x < -0.05) m.x = 1.05;
        if (m.x > 1.05) m.x = -0.05;

        const twinkle = 0.55 + 0.45 * Math.sin(this.time * 0.03 + m.phase);
        c.globalAlpha = m.alpha * twinkle;
        c.fillStyle = 'rgba(200, 236, 255, 0.85)';
        c.beginPath();
        c.arc(m.x * this.width, m.y * this.height, m.size, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    drawDoor(c, dt) {
      if (this.doorOpen <= 0 && this.doorRed <= 0) return;

      this.doorRed = Math.max(0, this.doorRed - dt * 0.008);

      const cx = this.door.x * this.width;
      const cy = this.door.y * this.height;
      const rx = this.width * 0.115;
      const ry = this.height * 0.30;
      const pulse = 0.75 + 0.25 * Math.sin(this.time * 0.06);

      const color = this.doorOpen > 0 ? '0, 255, 136' : '255, 51, 102';
      const strength = this.doorOpen > 0 ? 0.42 * pulse : 0.55 * this.doorRed;

      const grad = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
      grad.addColorStop(0, `rgba(${color}, ${strength})`);
      grad.addColorStop(0.6, `rgba(${color}, ${strength * 0.35})`);
      grad.addColorStop(1, `rgba(${color}, 0)`);

      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = grad;
      c.beginPath();
      c.ellipse(cx, cy, rx * 1.25, ry, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  /* ======================================================================
     GAME LOGIC — two rounds of ten boxes
     ====================================================================== */

  /**
   * Ten boxes sit in a row. Each ball is either CERTAIN (settled on the side it
   * started) or SUPERPOSED (in two places at once).
   *
   * A shake flips the box you click AND the boxes immediately beside it. Box 1
   * has one neighbour, box 10 has one neighbour, everything between has two.
   *
   * That turns the round into a Lights Out puzzle: the shake set is a vector x
   * over GF(2), and clearing the row means A·x = s, where A has 1s on the main
   * diagonal and the two adjacent diagonals. For n = 10, det(A) = -1, so A is
   * invertible and EVERY starting arrangement has exactly one solution. The
   * round is therefore always winnable and never a guess — only the solution
   * is not obvious, which is the point.
   *
   *   Game 1: all balls began LEFT.  Some were shaken -> superposed.
   *   Game 2: all balls began RIGHT. Some were shaken -> superposed.
   *
   * Only certainty is shown, never which side a ball is on.
   */
  const BOX_COUNT = 10;

  const LOCKS = [
    {
      side: 'LEFT',
      body: 'Ten boxes. Every ball began on the <strong>LEFT</strong>, and then the Warden shook some of them, leaving those balls superposed.',
      accent: 'Remember: a shake also moves the boxes on either side.',
      accent: 'The lock opens when all ten balls are certain on LEFT again.',
      splitCount: 4,
      intro: 'GAME 1 — SETTLE ALL TEN ON THE LEFT'
    },
    {
      side: 'RIGHT',
      body: 'Ten fresh boxes. This time every ball began on the <strong>RIGHT</strong>, and the Warden shook some of them, leaving those balls superposed.',
      accent: 'Remember: a shake also moves the boxes on either side.',
      accent: 'The lock opens when all ten balls are certain on RIGHT again.',
      splitCount: 6,
      intro: 'GAME 2 — SETTLE ALL TEN ON THE RIGHT'
    }
  ];

  class Chamber1Game {
    constructor() {
      this.scene = document.getElementById('chamber1-scene');
      this.stage = document.getElementById('c1-stage');
      if (!this.scene) return;

      this.fx = new Chamber1FX('c1-canvas', 'c1-stage');

      this.statusEl = document.getElementById('c1-status');
      this.rackEl = document.getElementById('c1-rack');
      this.pipsEl = document.getElementById('c1-pips');
      this.doorLocksEl = document.getElementById('c1-door-locks');
      this.lockNumEl = document.getElementById('c1-lock-num');
      this.uncertainEl = document.getElementById('c1-uncertain');
      this.plaqueTitleEl = document.getElementById('c1-plaque-title');
      this.plaqueBodyEl = document.getElementById('c1-plaque-body');
      this.plaqueAccentEl = document.getElementById('c1-plaque-accent');

      this.dialogue = document.getElementById('c1-dialogue');
      this.speakerEl = document.getElementById('c1-speaker');
      this.textEl = document.getElementById('c1-text');
      this.nextBtn = document.getElementById('c1-next');

      this.overlay = document.getElementById('c1-overlay');
      this.overlayCard = document.getElementById('c1-overlay-card');
      this.overlayTag = document.getElementById('c1-overlay-tag');
      this.overlayTitle = document.getElementById('c1-overlay-title');
      this.overlayBody = document.getElementById('c1-overlay-body');
      this.overlayActions = document.getElementById('c1-overlay-actions');

      this.lockIndex = 0;
      this.power = 0;
      this.powerMax = 0;
      this.balls = [];
      this.lockActions = 0;
      this.lockPars = [0, 0];
      this.totalActions = 0;
      this.clearedLocks = 0;
      this.busy = false;
      this.lockDone = false;
      this.hasEntered = false;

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

      document.getElementById('c1-sound-toggle').addEventListener('click', (e) => {
        if (!window.soundEngine) return;
        const on = window.soundEngine.toggleMute();
        e.currentTarget.classList.toggle('muted', !on);
      });

      document.getElementById('c1-fs-toggle').addEventListener('click', () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
    }

    /* ---------------- entry ---------------- */

    async enter() {
      if (window.voice) window.voice.stop();

      if (this.hasEntered) {
        this.scene.classList.add('visible');
        return;
      }
      this.hasEntered = true;

      document.getElementById('transition-screen').classList.remove('active');
      document.getElementById('chamber1-modal').classList.remove('active');

      this.scene.classList.add('visible');
      await sleep(950);

      this.fx.resize();
      this.fx.start();
      this.setStatus('CHAMBER 1 — THE SUPERPOSITION CHAMBER');

      await sleep(400);
      await this.say('TERMINAL X', 'Chamber 1. Two locks, ten boxes each.');
      await this.say('TERMINAL X', 'Every ball inside is either certain, or in two places at once. A SHAKE flips the box you touch back and forth between those two states.');
      await this.say('TERMINAL X', 'That is the catch: a shake does not stop at the box you clicked. The boxes on either side shake with it.');
      await this.say('TERMINAL X', 'The first lock: every ball began on the LEFT, and the Warden shook some of them loose. Settle all ten and the door releases.');
      await this.say('TERMINAL X', 'The second lock is the same problem mirrored: every ball began on the RIGHT. Walk out of both and the corridor is yours.');
      await this.say('WARDEN', 'Two locks, ten boxes, and every shake you spend drags two innocent neighbours with it. Let us see how long you last.');

      document.getElementById('c1-console').classList.add('revealed');
      this.startLock(0);
    }

    say(speaker, text, btnLabel) {
      return new Promise((resolve) => {
        this.sayResolve = resolve;
        const isWarden = speaker === 'WARDEN';
        this.dialogue.classList.toggle('warden', isWarden);
        this.speakerEl.textContent = isWarden ? 'THE WARDEN' : speaker;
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

    setStatus(text) {
      this.statusEl.innerHTML = `<span class="pulse-dot"></span> ${text}`;
    }

    /* ---------------- the neighbour rule ---------------- */

    /** The box you click plus the boxes either side of it. */
    targetsFor(index) {
      return [index - 1, index, index + 1].filter((i) => i >= 0 && i < BOX_COUNT);
    }

    popcount(v) {
      let c = 0;
      let n = v;
      while (n) {
        c += n & 1;
        n >>= 1;
      }
      return c;
    }

    /**
     * Brute-force the one shake set that settles every box. Ten boxes means
     * 1024 candidates, and the solution is unique, so the first hit is it.
     */
    solve(split) {
      for (let mask = 0; mask < (1 << BOX_COUNT); mask++) {
        const reach = new Array(BOX_COUNT).fill(0);
        for (let i = 0; i < BOX_COUNT; i++) {
          if (!(mask & (1 << i))) continue;
          this.targetsFor(i).forEach((j) => { reach[j] ^= 1; });
        }
        if (reach.every((v, i) => v === split[i])) return mask;
      }
      return -1;
    }

    makeBalls(splitCount) {
      const balls = Array.from({ length: BOX_COUNT }, () => ({ split: false }));
      const order = Array.from({ length: BOX_COUNT }, (_, i) => i);

      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }

      order.slice(0, splitCount).forEach((i) => { balls[i].split = true; });
      if (!balls.some((b) => b.split)) balls[0].split = true;

      return balls;
    }

    /* ---------------- lock setup ---------------- */

    startLock(index) {
      this.lockIndex = index;
      const cfg = LOCKS[index];

      // n = 10 is always solvable, but regenerate rather than hand out an
      // impossible rack if that ever stops being true.
      let balls;
      let mask = -1;
      for (let guard = 0; guard < 20 && mask < 0; guard++) {
        balls = this.makeBalls(cfg.splitCount);
        mask = this.solve(balls.map((b) => (b.split ? 1 : 0)));
      }
      if (mask < 0) mask = 0;

      this.balls = balls;
      const par = this.popcount(mask);

      this.lockPars[index] = par;
      this.lockActions = 0;
      this.powerMax = Math.max(6, par + 4);
      this.power = this.powerMax;
      this.lockDone = false;
      this.busy = false;

      this.plaqueTitleEl.textContent = `CHAMBER 1 // GAME ${index + 1}`;
      this.plaqueBodyEl.innerHTML = cfg.body;
      this.plaqueAccentEl.textContent = cfg.accent;
      this.lockNumEl.textContent = String(index + 1);

      this.fx.reset();
      this.renderRack();
      this.renderPips();
      this.refreshDoorLocks();
      this.renderUncertain();
      this.setStatus(cfg.intro);
      this.updateControls();
    }

    renderRack() {
      this.rackEl.innerHTML = '';

      this.balls.forEach((ball, i) => {
        const slot = document.createElement('div');
        slot.className = 'slot ' + (ball.split ? 'split' : 'settled');
        slot.dataset.index = String(i);
        slot.innerHTML = `
          <div class="slot-side">BOX ${i + 1}</div>
          <div class="slot-visual">
            <div class="slot-ball"></div>
            <div class="slot-wave"></div>
          </div>
          <div class="slot-state">${ball.split ? 'SUPERPOSED' : 'CERTAIN'}</div>
        `;
        slot.addEventListener('click', () => this.shake(i));
        this.rackEl.appendChild(slot);
      });
    }

    renderUncertain() {
      const unresolved = this.balls.filter((b) => b.split).length;
      this.uncertainEl.textContent = `${unresolved} / ${this.balls.length}`;
      this.uncertainEl.classList.toggle('clear', unresolved === 0);
    }

    refreshSlot(i) {
      const slot = this.rackEl.querySelector(`.slot[data-index="${i}"]`);
      if (!slot) return;

      const ball = this.balls[i];
      slot.classList.toggle('split', ball.split);
      slot.classList.toggle('settled', !ball.split);

      const state = slot.querySelector('.slot-state');
      if (state) state.textContent = ball.split ? 'SUPERPOSED' : 'CERTAIN';
    }

    renderPips() {
      this.pipsEl.innerHTML = '';
      for (let i = 0; i < this.powerMax; i++) {
        const pip = document.createElement('div');
        pip.className = 'pip';
        this.pipsEl.appendChild(pip);
      }
      this.updatePips();
    }

    updatePips() {
      const pips = this.pipsEl.querySelectorAll('.pip');
      pips.forEach((pip, i) => pip.classList.toggle('spent', i >= this.power));
      this.pipsEl.classList.toggle('depleted', this.power <= 0);
    }

    refreshDoorLocks() {
      this.doorLocksEl.querySelectorAll('.dl-seg').forEach((seg, i) => {
        seg.classList.toggle('lit', i < this.clearedLocks);
      });
    }

    updateControls() {
      const canShake = !this.busy && !this.lockDone && this.power > 0;
      this.rackEl.querySelectorAll('.slot').forEach((slot) => {
        slot.classList.toggle('locked', !canShake);
      });
    }

    /* ---------------- shaking ---------------- */

    async shake(index) {
      if (this.busy || this.lockDone || this.power <= 0) return;

      this.busy = true;
      this.power -= 1;
      this.lockActions += 1;
      this.updatePips();
      this.updateControls();

      const targets = this.targetsFor(index);

      if (window.soundEngine) window.soundEngine.playQuantumShake();
      this.fx.shake(targets.length > 1 ? 1 : 0.7);

      this.setStatus(targets.length > 2
        ? `BOX ${index + 1} — SHAKING ITS NEIGHBOURS TOO`
        : `BOX ${index + 1} — ONE NEIGHBOUR`);

      targets.forEach((i) => {
        const slot = this.rackEl.querySelector(`.slot[data-index="${i}"]`);
        if (slot) slot.classList.add('shaking');
      });

      await sleep(330);

      targets.forEach((i) => {
        this.balls[i].split = !this.balls[i].split;
        this.refreshSlot(i);
      });

      this.renderUncertain();

      await sleep(250);

      targets.forEach((i) => {
        const slot = this.rackEl.querySelector(`.slot[data-index="${i}"]`);
        if (slot) slot.classList.remove('shaking');
      });

      this.busy = false;
      this.updateControls();

      const remaining = this.balls.filter((b) => b.split).length;

      if (remaining === 0) {
        await this.onLockCleared();
      } else if (this.power === 0) {
        await this.onPowerOut(remaining);
      } else {
        this.setStatus(`${remaining} STILL IN TWO PLACES AT ONCE`);
      }
    }

    /* ---------------- outcomes ---------------- */

    async onLockCleared() {
      this.lockDone = true;
      this.busy = true;
      this.clearedLocks += 1;
      this.totalActions += this.lockActions;
      this.refreshDoorLocks();
      this.updateControls();

      this.setStatus(`GAME ${this.lockIndex + 1} CLEARED`);
      if (window.soundEngine) window.soundEngine.playSuccessArpeggio();
      this.fx.shake(1.5);

      await sleep(650);

      if (this.lockIndex === 0) {
        await this.say('TERMINAL X', 'All ten certain. You found it — and notice the solution was not the boxes you would have picked one at a time. Neighbours matter.');
        await this.say('WARDEN', 'One lock. Do not celebrate. The second one starts from the other side.');
        this.startLock(1);
      } else {
        this.fx.openDoor();
        if (window.soundEngine) setTimeout(() => window.soundEngine.playDoorUnlock(), 400);

        const glow = document.getElementById('c1-door-glow');
        if (glow) glow.classList.add('active');

        await this.say('TERMINAL X', 'Every ball on the RIGHT and every ball certain. Both locks are open.');
        await this.say('WARDEN', '...Fine. Take the corridor. It will not be so gentle.');
        this.finishChamber();
      }
    }

    async onPowerOut(remaining) {
      this.lockDone = true;
      this.busy = true;
      this.updateControls();

      if (window.soundEngine) window.soundEngine.playFailBuzz();
      this.fx.failDoor();
      this.setStatus('X POWER DEPLETED — THE LOCK RESETS');

      this.showOverlay({
        tag: 'OUT OF POWER',
        tone: 'bad',
        title: 'The rack ran dry.',
        body: `
          <p>X has no charge left and <strong>${remaining}</strong> ball${remaining > 1 ? 's are' : ' is'} still in two places at once. The lock gives up on you and re-seeds itself.</p>
          <p>Work left to right and count carefully — every shake costs you <em>three</em> boxes, not one.</p>
        `,
        actions: [
          { label: '↺ RETRY THIS GAME', primary: true, onClick: () => this.retryLock() }
        ]
      });
    }

    retryLock() {
      this.hideOverlay();
      this.startLock(this.lockIndex);
    }

    finishChamber() {
      this.solved = true;
      const par = this.lockPars.reduce((a, b) => a + b, 0);

      let rating = 'ELEGANT';
      let note = 'You used barely more shakes than the puzzles required.';

      if (this.totalActions > par) {
        rating = 'EFFICIENT';
        note = 'A few extra shakes, but the neighbours make that understandable.';
      }
      if (this.totalActions > par + 3) {
        rating = 'BRUTE FORCE';
        note = 'You shook your way through it. The Warden is unimpressed; X is just glad it worked.';
      }

      this.setStatus('CHAMBER 1 CLEARED');

      this.showOverlay({
        tag: 'CHAMBER 1 CLEARED',
        tone: 'good',
        title: 'Certain, all twenty.',
        body: `
          <div class="rating-block">
            <div class="rating-label">SHAKES USED</div>
            <div class="rating-value">${this.totalActions}</div>
            <div class="rating-tier">${rating}</div>
          </div>
          <p class="overlay-meta">Concept unlocked: <strong>superposition</strong></p>
        `,
        actions: [
          { label: 'PROCEED TO CHAMBER 2 ▶', primary: true, onClick: () => this.nextChamber() }
        ]
      });
    }

    nextChamber() {
      this.hideOverlay();
      this.fx.stop();

      if (window.chamber2) {
        window.chamber2.enter();
      } else {
        this.showOverlay({
          tag: 'CHAMBER 2',
          tone: 'info',
          title: "The Spy's Corridor",
          body: '<p>The corridor is still being built.</p>',
          actions: [{ label: 'BACK TO CHAMBER 1', primary: false, onClick: () => this.hideOverlay() }]
        });
      }
    }

    /* ---------------- overlays ---------------- */

    showOverlay(cfg) {
      this.overlayTag.textContent = cfg.tag;
      this.overlayTitle.textContent = cfg.title;
      this.overlayBody.innerHTML = cfg.body;
      this.overlayCard.className = 'c1-overlay-card tone-' + cfg.tone;
      this.overlayActions.innerHTML = '';

      cfg.actions.forEach((action) => {
        const btn = document.createElement('button');
        btn.className = action.primary ? 'action-btn' : 'c1-ghost-btn';
        btn.textContent = action.label;
        btn.addEventListener('click', () => {
          if (window.soundEngine) window.soundEngine.playClick();
          action.onClick();
        });
        this.overlayActions.appendChild(btn);
      });

      this.overlay.classList.add('active');
    }

    hideOverlay() {
      this.overlay.classList.remove('active');
    }
  }

  window.Chamber1FX = Chamber1FX;
  window.Chamber1Game = Chamber1Game;
})();
