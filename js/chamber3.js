/**
 * CHAMBER 3 — X'S CENTRAL CHAMBER
 *
 * MODULE SOCKETS
 *   Three algorithm modules were pulled from their sockets. Each task needs the
 *   algorithm that actually solves it; the module's digit builds a 3-digit code.
 *     Factor a large integer                  -> Shor          (4)
 *     Search an unstructured collection       -> Grover        (2)
 *     Constant-vs-balanced decision problem   -> Deutsch-Jozsa (7)
 *   Correct code: 427. Powering the sockets reboots X.
 */
(function () {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const MODULES = [
    { id: 'shor', name: 'Shor', digit: '4' },
    { id: 'grover', name: 'Grover', digit: '2' },
    { id: 'dj', name: 'Deutsch–Jozsa', digit: '7' }
  ];

  const TASKS = [
    { id: 'factor', text: 'Factor a large integer', answer: 'shor' },
    { id: 'search', text: 'Search an unstructured collection', answer: 'grover' },
    { id: 'decide', text: 'Distinguish a constant function from a balanced one', answer: 'dj' }
  ];

  const CORRECT_CODE = TASKS
    .map((t) => MODULES.find((m) => m.id === t.answer).digit)
    .join('');

  /* ======================================================================
     VISUAL EFFECTS — core pulse and rising energy motes
     ====================================================================== */
  class Chamber3FX {
    constructor(canvasId, containerId) {
      this.canvas = document.getElementById(canvasId);
      this.container = document.getElementById(containerId);
      if (!this.canvas || !this.container) return;

      this.ctx = this.canvas.getContext('2d');
      this.dpr = window.devicePixelRatio || 1;
      this.width = 1;
      this.height = 1;

      this.running = false;
      this.motes = [];
      this.sparks = [];
      this.lastTime = 0;
      this.time = 0;

      this.core = { x: 0.5, y: 0.42 };
      this.coreLevel = 0.35;   // 0..1, rises as X is repaired
      this.errorFlash = 0;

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
      if (!this.motes.length) this.seedMotes(34);
    }

    seedMotes(count) {
      this.motes = [];
      for (let i = 0; i < count; i++) {
        this.motes.push({
          x: Math.random(),
          y: 0.2 + Math.random() * 0.8,
          size: 0.7 + Math.random() * 1.9,
          vy: -0.00012 - Math.random() * 0.0003,
          alpha: 0.12 + Math.random() * 0.32,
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

    stop() { this.running = false; }

    setLevel(v) { this.coreLevel = Math.max(0, Math.min(1, v)); }

    surge(count = 30) {
      for (let i = 0; i < count; i++) {
        this.sparks.push({
          x: this.width * (0.4 + Math.random() * 0.2),
          y: this.height * (0.34 + Math.random() * 0.18),
          vx: (Math.random() - 0.5) * 2.2 * (this.width / 1400),
          vy: (Math.random() - 0.5) * 2.2 * (this.width / 1400),
          life: 1,
          decay: 0.012 + Math.random() * 0.018,
          size: 1 + Math.random() * 2.2,
          color: Math.random() > 0.35 ? '#7ff6ff' : '#ffffff'
        });
      }
    }

    failFlash() { this.errorFlash = 1; }

    loop(now) {
      if (!this.running) return;
      const dt = Math.min(48, now - this.lastTime) / 16.67;
      this.lastTime = now;
      this.time += dt;
      this.errorFlash = Math.max(0, this.errorFlash - dt * 0.02);

      const c = this.ctx;
      c.clearRect(0, 0, this.width, this.height);

      this.drawCore(c);
      this.drawMotes(c, dt);
      this.drawSparks(c, dt);

      requestAnimationFrame(this.loop);
    }

    drawCore(c) {
      const cx = this.core.x * this.width;
      const cy = this.core.y * this.height;
      const breathe = 0.5 + 0.5 * Math.sin(this.time * 0.018);
      const radius = this.width * (0.10 + 0.05 * this.coreLevel + 0.012 * breathe);

      const grad = c.createRadialGradient(cx, cy, 0, cx, cy, radius);
      const strength = 0.08 + 0.30 * this.coreLevel + 0.06 * breathe;
      const color = this.errorFlash > 0 ? '255, 80, 110' : '120, 220, 255';

      grad.addColorStop(0, `rgba(${color}, ${strength})`);
      grad.addColorStop(0.55, `rgba(${color}, ${strength * 0.35})`);
      grad.addColorStop(1, `rgba(${color}, 0)`);

      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = grad;
      c.beginPath();
      c.arc(cx, cy, radius, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    drawMotes(c, dt) {
      c.save();
      for (const m of this.motes) {
        m.y += m.vy * dt;
        if (m.y < 0.05) { m.y = 1.02; m.x = Math.random(); }
        const twinkle = 0.5 + 0.5 * Math.sin(this.time * 0.025 + m.phase);
        c.globalAlpha = m.alpha * twinkle * (0.5 + this.coreLevel);
        c.fillStyle = 'rgba(170, 236, 255, 0.9)';
        c.beginPath();
        c.arc(m.x * this.width, m.y * this.height, m.size, 0, Math.PI * 2);
        c.fill();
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
        s.vx *= 0.99;
        s.vy *= 0.99;
        s.life -= s.decay * dt;
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }
        c.globalAlpha = s.life;
        c.fillStyle = s.color;
        c.shadowBlur = 9;
        c.shadowColor = s.color;
        c.beginPath();
        c.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
  }

  /* ======================================================================
     GAME LOGIC
     ====================================================================== */
  class Chamber3Game {
    constructor() {
      this.scene = document.getElementById('chamber3-scene');
      if (!this.scene) return;

      this.fx = new Chamber3FX('c3-canvas', 'c3-stage');

      this.statusEl = document.getElementById('c3-status');
      this.tasksEl = document.getElementById('c3-tasks');
      this.codeEl = document.getElementById('c3-code');
      this.powerBtn = document.getElementById('c3-power');

      this.part1 = document.getElementById('c3-part1');

      this.dialogue = document.getElementById('c3-dialogue');
      this.speakerEl = document.getElementById('c3-speaker');
      this.textEl = document.getElementById('c3-text');
      this.nextBtn = document.getElementById('c3-next');

      this.overlay = document.getElementById('c3-overlay');
      this.overlayCard = document.getElementById('c3-overlay-card');
      this.overlayTag = document.getElementById('c3-overlay-tag');
      this.overlayTitle = document.getElementById('c3-overlay-title');
      this.overlayBody = document.getElementById('c3-overlay-body');
      this.overlayActions = document.getElementById('c3-overlay-actions');

      this.assignment = [null, null, null];  // module id per task
      this.part1Solved = false;
      this.solved = false;
      this.busy = false;
      this.hasEntered = false;

      this.typing = false;
      this.fullText = '';
      this.typeTimer = null;
      this.sayResolve = null;

      this.bind();
    }

    bind() {
      this.powerBtn.addEventListener('click', () => this.powerSockets());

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

      document.getElementById('c3-sound-toggle').addEventListener('click', (e) => {
        if (!window.soundEngine) return;
        const on = window.soundEngine.toggleMute();
        e.currentTarget.classList.toggle('muted', !on);
      });

      document.getElementById('c3-fs-toggle').addEventListener('click', () => {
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
      document.getElementById('chamber2-scene').classList.remove('visible');

      if (this.hasEntered) {
        this.scene.classList.add('visible');
        return;
      }
      this.hasEntered = true;

      this.scene.classList.add('visible');
      await sleep(900);

      this.fx.resize();
      this.fx.start();
      this.setStatus('CHAMBER 3 — X\'S CENTRAL CHAMBER');

      await sleep(400);
      await this.say('TERMINAL X', 'My core. You actually reached it.');
      await this.say('TERMINAL X', 'But look at the sockets. The Warden pulled three of my algorithm modules out of their places, and without them I cannot think at full speed.');
      await this.say('TERMINAL X', 'Each socket has a task written on it. Drop in the algorithm that actually solves that task — the module\'s number becomes part of the unlock code.');
      await this.say('TERMINAL X', 'Get all three right and the sockets take power. After that, I can reboot.');

      this.part1.classList.add('revealed');
      this.renderTasks();
      this.updateCode();
      this.setStatus('ASSIGN THE THREE MODULES TO THEIR TASKS');
    }

    say(speaker, text, btnLabel) {
      return new Promise((resolve) => {
        this.sayResolve = resolve;
        this.speakerEl.textContent = speaker;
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

    /* ---------------- part 1 : sockets ---------------- */

    renderTasks() {
      this.tasksEl.innerHTML = '';

      TASKS.forEach((task, i) => {
        const row = document.createElement('div');
        row.className = 'c3-task';
        row.dataset.index = String(i);

        const label = document.createElement('div');
        label.className = 'c3-task-text';
        label.innerHTML = `<span class="c3-task-idx">${i + 1}</span>${task.text}`;
        row.appendChild(label);

        const chips = document.createElement('div');
        chips.className = 'c3-chips';

        MODULES.forEach((mod) => {
          const chip = document.createElement('button');
          chip.className = 'c3-chip';
          chip.dataset.module = mod.id;
          chip.innerHTML = `<span class="c3-chip-name">${mod.name}</span><span class="c3-chip-digit">${mod.digit}</span>`;
          chip.addEventListener('click', () => this.selectModule(i, mod.id));
          chips.appendChild(chip);
        });

        row.appendChild(chips);
        this.tasksEl.appendChild(row);
      });

      this.refreshTaskRows();
    }

    selectModule(taskIndex, moduleId) {
      if (this.part1Solved || this.busy) return;

      // A module sits in exactly one socket: clear it from wherever it was.
      this.assignment = this.assignment.map((id) => (id === moduleId ? null : id));
      this.assignment[taskIndex] = moduleId;

      if (window.soundEngine) window.soundEngine.playClick();
      this.refreshTaskRows();
      this.updateCode();
    }

    refreshTaskRows() {
      this.tasksEl.querySelectorAll('.c3-task').forEach((row) => {
        const index = Number(row.dataset.index);
        row.classList.remove('wrong');

        row.querySelectorAll('.c3-chip').forEach((chip) => {
          chip.classList.toggle('selected', this.assignment[index] === chip.dataset.module);
          chip.disabled = this.part1Solved;
        });
      });
    }

    updateCode() {
      const digits = this.assignment.map((id) => {
        const mod = MODULES.find((m) => m.id === id);
        return mod ? mod.digit : '·';
      });

      this.codeEl.querySelectorAll('.c3-digit').forEach((el, i) => {
        el.textContent = digits[i];
        el.classList.toggle('filled', digits[i] !== '·');
      });

      const complete = this.assignment.every(Boolean);
      this.powerBtn.disabled = !complete || this.part1Solved || this.busy;
    }

    async powerSockets() {
      if (this.busy || this.part1Solved) return;
      if (!this.assignment.every(Boolean)) return;

      this.busy = true;
      this.powerBtn.disabled = true;
      this.setStatus('SENDING CODE TO THE SOCKETS...');
      if (window.soundEngine) window.soundEngine.playCollapse();

      await sleep(500);

      const code = this.assignment
        .map((id) => MODULES.find((m) => m.id === id).digit)
        .join('');

      if (code === CORRECT_CODE) {
        await this.onSocketsPowered(code);
      } else {
        await this.onSocketsRejected(code);
      }
    }

    async onSocketsPowered(code) {
      this.part1Solved = true;
      this.busy = false;

      this.powerBtn.textContent = 'SOCKETS ONLINE ✓';
      this.powerBtn.disabled = true;
      this.codeEl.classList.add('accepted');

      TASKS.forEach((task, i) => {
        const row = this.tasksEl.querySelector(`.c3-task[data-index="${i}"]`);
        if (row) row.classList.add('correct');
      });
      this.refreshTaskRows();
      this.tasksEl.querySelectorAll('.c3-chip').forEach((c) => { c.disabled = true; });

      this.fx.setLevel(0.65);
      this.fx.surge(26);
      if (window.soundEngine) window.soundEngine.playSuccessArpeggio();
      this.setStatus(`CODE ${code} ACCEPTED — MODULES SEATED`);

      await this.reboot(code);
    }

    async onSocketsRejected(code) {
      this.busy = false;
      this.fx.failFlash();
      if (window.soundEngine) window.soundEngine.playFailBuzz();
      this.setStatus(`CODE ${code} REJECTED — A MODULE IS IN THE WRONG SOCKET`);

      this.codeEl.classList.add('rejected');
      setTimeout(() => this.codeEl.classList.remove('rejected'), 900);

      TASKS.forEach((task, i) => {
        const row = this.tasksEl.querySelector(`.c3-task[data-index="${i}"]`);
        if (row) row.classList.toggle('wrong', this.assignment[i] !== task.answer);
      });

      this.updateCode();

      this.showOverlay({
        tag: 'CODE REJECTED',
        tone: 'bad',
        title: 'The sockets will not take that code.',
        body: `
          <p>${code} is not the code this core expects. At least one task is holding the wrong algorithm.</p>
          <p>Think about what each algorithm is actually famous for: one <strong>factors</strong> big numbers, one <strong>searches</strong> an unordered pile, and one answers a single yes/no question about a function by testing it <strong>only once</strong>.</p>
        `,
        actions: [
          { label: '↺ REASSIGN MODULES', primary: true, onClick: () => this.hideOverlay() }
        ]
      });
    }

    /* ---------------- reboot ---------------- */

    async reboot(code) {
      this.solved = true;
      this.busy = true;
      this.fx.setLevel(1);
      this.fx.surge(40);

      if (window.soundEngine) {
        window.soundEngine.playSuccessArpeggio();
        setTimeout(() => window.soundEngine.playPowerSurge(), 450);
      }
      this.setStatus('SOCKETS POWERED — REBOOTING CORE');

      const glow = document.getElementById('c3-core-glow');
      if (glow) glow.classList.add('active');

      await sleep(800);
      await this.say('TERMINAL X', 'All three modules seated, and the socket code checks out. My core is drawing power again.');
      await this.say('TERMINAL X', 'I am rebooting at full capacity. It has been a long time since I could think at this speed.');
      await this.say('TERMINAL X', 'There is one last door. The Warden is holding it personally, and it will not open for anything as ordinary as a key.');

      await sleep(400);

      this.showOverlay({
        tag: 'CHAMBER 3 CLEARED',
        tone: 'good',
        title: 'Core restored.',
        body: `
          <p>Three modules seated and the sockets powered. X is back to full capacity.</p>
          <div class="rating-block">
            <div class="rating-label">SOCKET CODE</div>
            <div class="rating-value">${code}</div>
            <div class="rating-tier">ACCEPTED</div>
          </div>
          <p class="overlay-meta">Concept unlocked: <strong>Shor, Grover &amp; Deutsch–Jozsa</strong></p>
        `,
        actions: [
          { label: 'PROCEED TO CHAMBER 4 ▶', primary: true, onClick: () => this.nextChamber() }
        ]
      });
    }

    nextChamber() {
      this.hideOverlay();
      this.fx.stop();

      if (window.chamber4) {
        window.chamber4.enter();
      } else {
        this.showOverlay({
          tag: 'CHAMBER 4',
          tone: 'info',
          title: "The Warden's Lock",
          body: '<p>The final door is still being built.</p>',
          actions: [{ label: 'BACK TO THE CORE', primary: false, onClick: () => this.hideOverlay() }]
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

  window.Chamber3FX = Chamber3FX;
  window.Chamber3Game = Chamber3Game;
})();
