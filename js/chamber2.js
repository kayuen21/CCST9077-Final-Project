/**
 * CHAMBER 2 — THE SPY'S CORRIDOR
 *
 * The Warden is listening on this corridor, so X cannot simply send the door
 * password. Instead the facility hands out ten entangled pairs — one particle
 * to the player, one to X. Each side measures its particle on a freely chosen
 * axis and publishes only the axis, never the result.
 *
 * The four axes sit in two bases:
 *     rectilinear = { vertical, horizontal }
 *     diagonal    = { +45°, -45° }
 *
 * When both sides measure in the SAME basis, the two results are guaranteed to
 * be anti-correlated (so X flips its bits). When they cross bases, the results
 * are uncorrelated noise. Note this holds even when the exact axis differs
 * inside a basis: measuring vertical against horizontal still gives opposite
 * bits, because those are the two outcomes of the same measurement.
 *
 * The player's job is the sifting step: keep only the same-basis pairs.
 *     pairs 1, 2, 3, 4, 6, 7, 8, 10  ->  key 10011001
 */
(function () {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const AXIS_GLYPH = {
    'horizontal': '↔',
    'vertical': '↕',
    '+45°': '↗',
    '-45°': '↘'
  };

  // The four axes sit in two bases. Correlation only holds when BOTH sides
  // measured in the same basis — the exact axis inside that basis may differ.
  const AXIS_BASIS = {
    'vertical': 'rectilinear',
    'horizontal': 'rectilinear',
    '+45°': 'diagonal',
    '-45°': 'diagonal'
  };

  const BASIS_TAG = {
    rectilinear: 'R',
    diagonal: 'D'
  };

  const sameBasis = (a, b) => AXIS_BASIS[a] === AXIS_BASIS[b];

  /**
   * Twenty pairs. Twelve share a basis (usable key material), eight cross
   * bases (discarded). Of the twelve, four get sacrificed to the eavesdropper
   * test, leaving eight bits — exactly one byte of one-time pad.
   *
   * Authoring order groups the twelve together, so the deck is shuffled at
   * runtime and renumbered by position. Otherwise the answer is just the top
   * twelve rows.
   */
  const PAIR_DATA = [
    { mine: 'vertical', result: 1, xs: 'vertical' },
    { mine: 'horizontal', result: 0, xs: 'vertical' },
    { mine: '-45°', result: 1, xs: '-45°' },
    { mine: '+45°', result: 0, xs: '-45°' },
    { mine: 'vertical', result: 1, xs: 'horizontal' },
    { mine: '-45°', result: 1, xs: '+45°' },
    { mine: 'vertical', result: 0, xs: 'vertical' },
    { mine: '-45°', result: 0, xs: '-45°' },
    { mine: 'horizontal', result: 1, xs: 'horizontal' },
    { mine: '+45°', result: 0, xs: '+45°' },
    { mine: 'horizontal', result: 1, xs: 'horizontal' },
    { mine: '-45°', result: 1, xs: '-45°' },
    { mine: 'horizontal', result: 0, xs: '+45°' },
    { mine: 'vertical', result: 1, xs: '-45°' },
    { mine: '+45°', result: 0, xs: 'vertical' },
    { mine: '-45°', result: 0, xs: 'horizontal' },
    { mine: 'horizontal', result: 1, xs: '-45°' },
    { mine: 'vertical', result: 0, xs: '+45°' },
    { mine: '+45°', result: 1, xs: 'horizontal' },
    { mine: '-45°', result: 0, xs: 'vertical' }
  ];

  /** The live table for this run. Rebuilt by shufflePairs(). */
  const PAIRS = [];

  function shufflePairs() {
    PAIRS.length = 0;
    PAIR_DATA.forEach((p) => PAIRS.push({ mine: p.mine, result: p.result, xs: p.xs }));

    for (let i = PAIRS.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [PAIRS[i], PAIRS[j]] = [PAIRS[j], PAIRS[i]];
    }

    // Renumber so the table always reads 01..20 top to bottom.
    PAIRS.forEach((p, i) => { p.n = i + 1; });
  }

  /** The door code X needs to send. Eight bits, one byte. */
  const DOOR_CODE = [1, 0, 1, 1, 0, 0, 1, 0];

  /* ======================================================================
     VISUAL EFFECTS — drifting motes, a surveillance sweep and the door glow
     ====================================================================== */
  class Chamber2FX {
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

      this.door = { x: 0.5, y: 0.52 };
      this.doorOpen = 0;
      this.doorRed = 0;
      this.scan = 0;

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
      if (!this.motes.length) this.seedMotes(38);
    }

    seedMotes(count) {
      this.motes = [];
      for (let i = 0; i < count; i++) {
        this.motes.push({
          x: Math.random(),
          y: 0.15 + Math.random() * 0.8,
          size: 0.7 + Math.random() * 1.8,
          vy: -0.00008 - Math.random() * 0.00022,
          vx: (Math.random() - 0.5) * 0.00012,
          alpha: 0.12 + Math.random() * 0.35,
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

    /** A burst of correlated photon sparks between the terminal and the door. */
    photonBurst(count = 26) {
      const originX = 0.27 * this.width;
      for (let i = 0; i < count; i++) {
        this.sparks.push({
          x: originX + (Math.random() - 0.5) * this.width * 0.04,
          y: this.height * (0.45 + Math.random() * 0.1),
          vx: (Math.random() * 0.9 + 0.4) * (this.width / 1400),
          vy: (Math.random() - 0.5) * 0.7 * (this.width / 1400),
          life: 1,
          decay: 0.012 + Math.random() * 0.02,
          size: 1 + Math.random() * 2.2,
          color: Math.random() > 0.35 ? '#7ff6ff' : '#ffffff'
        });
      }
    }

    openDoor() { this.doorOpen = 1; this.doorRed = 0; }
    failDoor() { this.doorRed = 1; }

    reset() {
      this.doorOpen = 0;
      this.doorRed = 0;
      this.sparks = [];
    }

    loop(now) {
      if (!this.running) return;
      const dt = Math.min(48, now - this.lastTime) / 16.67;
      this.lastTime = now;
      this.time += dt;
      this.scan = (this.scan + dt * 0.0042) % 1;

      const c = this.ctx;
      c.clearRect(0, 0, this.width, this.height);

      this.drawMotes(c, dt);
      this.drawSurveillance(c);
      this.drawSparks(c, dt);
      this.drawDoor(c, dt);

      requestAnimationFrame(this.loop);
    }

    drawMotes(c, dt) {
      c.save();
      for (const m of this.motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < 0.08) { m.y = 0.95; m.x = Math.random(); }
        if (m.x < 0) m.x = 1;
        if (m.x > 1) m.x = 0;

        const twinkle = 0.5 + 0.5 * Math.sin(this.time * 0.02 + m.phase);
        c.globalAlpha = m.alpha * twinkle;
        c.fillStyle = 'rgba(255, 150, 165, 0.9)';
        c.beginPath();
        c.arc(m.x * this.width, m.y * this.height, m.size, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    /** The Warden's sensor sweeping down the corridor. */
    drawSurveillance(c) {
      const y = (0.16 + this.scan * 0.68) * this.height;
      const band = c.createLinearGradient(0, y - 40, 0, y + 40);
      band.addColorStop(0, 'rgba(255, 40, 70, 0)');
      band.addColorStop(0.5, 'rgba(255, 60, 90, 0.10)');
      band.addColorStop(1, 'rgba(255, 40, 70, 0)');

      c.save();
      c.fillStyle = band;
      c.fillRect(0, y - 40, this.width, 80);
      c.strokeStyle = 'rgba(255, 90, 118, 0.28)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(this.width, y);
      c.stroke();
      c.restore();
    }

    drawSparks(c, dt) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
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

    drawDoor(c, dt) {
      if (this.doorOpen <= 0 && this.doorRed <= 0) return;
      this.doorRed = Math.max(0, this.doorRed - dt * 0.008);

      const cx = this.door.x * this.width;
      const cy = this.door.y * this.height;
      const radius = this.width * 0.16;
      const pulse = 0.75 + 0.25 * Math.sin(this.time * 0.06);

      const rgb = this.doorOpen > 0 ? '0, 255, 136' : '255, 51, 102';
      const strength = this.doorOpen > 0 ? 0.4 * pulse : 0.55 * this.doorRed;

      const grad = c.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, `rgba(${rgb}, ${strength})`);
      grad.addColorStop(0.6, `rgba(${rgb}, ${strength * 0.35})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = grad;
      c.beginPath();
      c.arc(cx, cy, radius, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  /* ======================================================================
     GAME LOGIC
     ====================================================================== */
  class Chamber2Game {
    constructor() {
      this.scene = document.getElementById('chamber2-scene');
      if (!this.scene) return;

      this.fx = new Chamber2FX('c2-canvas', 'c2-stage');

      this.statusEl = document.getElementById('c2-status');
      this.panel = document.getElementById('c2-panel');
      this.tableWrap = document.getElementById('c2-table-wrap');
      this.rowsEl = document.getElementById('c2-rows');
      this.selectedEl = document.getElementById('c2-selected');
      this.keepBtn = document.getElementById('c2-keep');

      this.cryptoEl = document.getElementById('c2-crypto');
      this.bitsKeyEl = document.getElementById('c2-bits-key');
      this.bitsCipherEl = document.getElementById('c2-bits-cipher');
      this.bitsRecoveredEl = document.getElementById('c2-bits-recovered');
      this.recoveredLine = document.getElementById('c2-recovered-line');
      this.decryptBtn = document.getElementById('c2-decrypt');

      this.dialogue = document.getElementById('c2-dialogue');
      this.speakerEl = document.getElementById('c2-speaker');
      this.textEl = document.getElementById('c2-text');
      this.nextBtn = document.getElementById('c2-next');

      this.overlay = document.getElementById('c2-overlay');
      this.overlayCard = document.getElementById('c2-overlay-card');
      this.overlayTag = document.getElementById('c2-overlay-tag');
      this.overlayTitle = document.getElementById('c2-overlay-title');
      this.overlayBody = document.getElementById('c2-overlay-body');
      this.overlayActions = document.getElementById('c2-overlay-actions');

      this.phase = 'sift';        // sift -> test -> crypto -> done
      this.selected = new Set();
      this.kept = [];             // indices of same-basis pairs
      this.sacrificed = [];       // indices burned on the Eve test
      this.pad = [];
      this.cipher = [];
      this.solved = false;
      this.busy = false;
      this.decrypting = false;
      this.hasEntered = false;

      this.typing = false;
      this.fullText = '';
      this.typeTimer = null;
      this.sayResolve = null;

      this.bind();
    }

    bind() {
      this.keepBtn.addEventListener('click', () => this.primary());
      this.decryptBtn.addEventListener('click', () => this.decrypt());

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

      document.getElementById('c2-sound-toggle').addEventListener('click', (e) => {
        if (!window.soundEngine) return;
        const on = window.soundEngine.toggleMute();
        e.currentTarget.classList.toggle('muted', !on);
      });

      document.getElementById('c2-fs-toggle').addEventListener('click', () => {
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
      document.getElementById('chamber1-scene').classList.remove('visible');

      if (this.hasEntered) {
        this.scene.classList.add('visible');
        return;
      }
      this.hasEntered = true;

      this.scene.classList.add('visible');
      await sleep(900);

      this.fx.resize();
      this.fx.start();
      this.setStatus('CHAMBER 2 — THE SPY\'S CORRIDOR');

      await sleep(400);
      await this.say('TERMINAL X', 'Chamber 2. The corridor to my core — and the Warden is watching every metre of it.');
      await this.say('TERMINAL X', 'I have the password to the far door, but we cannot let the Warden read it.');
      await this.say('TERMINAL X', 'So we build a secret key first. The facility distributes twenty entangled pairs — one particle of each to you, one to me.');
      await this.say('TERMINAL X', 'Each particle is measured on an axis: vertical, horizontal, +45° or −45°. Those four axes sit in two bases — rectilinear is vertical and horizontal, diagonal is +45° and −45°. We announce only our axis, never our result.');
      await this.say('TERMINAL X', 'Vertical and +45° represent the bit 0. Horizontal and −45° represent the bit 1. When we measure in the same basis, our results are guaranteed to be correlated, even if our axes inside that basis differ. When we cross bases, the bits are unrelated.');
      await this.say('TERMINAL X', 'Keep every same-basis pair. Then we sacrifice four of them to test the line, and the rest become our one-time pad.');

      this.panel.classList.add('revealed');
      shufflePairs();
      this.renderRows();
      this.setStatus('KEEP EVERY PAIR MEASURED IN THE SAME BASIS');
      this.updateCounter();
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
      }, 16);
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

    /* ---------------- the table ---------------- */

    renderRows() {
      this.rowsEl.innerHTML = '';

      PAIRS.forEach((pair, i) => {
        const row = document.createElement('div');
        row.className = 'c2-row';
        row.dataset.index = String(i);

        const mineBasis = AXIS_BASIS[pair.mine];
        const xsBasis = AXIS_BASIS[pair.xs];

        row.innerHTML = `
          <span class="c2-num">${String(pair.n).padStart(2, '0')}</span>
          <span class="c2-axis">
            <span class="c2-fam fam-${mineBasis}">${BASIS_TAG[mineBasis]}</span>
            ${AXIS_GLYPH[pair.mine]} <em>${pair.mine}</em>
          </span>
          <span class="c2-bit">${pair.result}</span>
          <span class="c2-axis">
            <span class="c2-fam fam-${xsBasis}">${BASIS_TAG[xsBasis]}</span>
            ${AXIS_GLYPH[pair.xs]} <em>${pair.xs}</em>
          </span>
          <span class="c2-check"></span>
        `;
        row.addEventListener('click', () => this.toggleRow(i));
        this.rowsEl.appendChild(row);
      });
    }

    toggleRow(index) {
      if (this.busy || this.solved) return;

      if (this.phase === 'test' && !this.kept.includes(index)) return;
      if (this.phase === 'crypto' || this.phase === 'done') return;

      if (this.selected.has(index)) {
        this.selected.delete(index);
      } else {
        if (this.phase === 'test' && this.selected.size >= 4) return;
        this.selected.add(index);
      }

      const row = this.rowsEl.querySelector(`.c2-row[data-index="${index}"]`);
      if (row) {
        row.classList.toggle('selected', this.selected.has(index));
        row.classList.remove('bad');
      }

      if (window.soundEngine) window.soundEngine.playClick();
      this.updateCounter();
    }

    updateCounter() {
      if (this.phase === 'sift') {
        this.selectedEl.textContent = `SELECTED: ${this.selected.size}`;
        this.keepBtn.textContent = 'KEEP ▶';
        this.keepBtn.disabled = this.selected.size === 0 || this.busy || this.solved;
      } else if (this.phase === 'test') {
        this.selectedEl.textContent = `SACRIFICED: ${this.selected.size} / 4`;
        this.keepBtn.textContent = 'TEST THE LINE ▶';
        this.keepBtn.disabled = this.selected.size !== 4 || this.busy || this.solved;
      } else {
        this.keepBtn.disabled = true;
      }
    }

    /* ---------------- step 1 : sift ---------------- */

    primary() {
      if (this.busy || this.solved) return;
      if (this.phase === 'sift') return this.sift();
      if (this.phase === 'test') return this.testLine();
    }

    async sift() {
      if (this.selected.size === 0) return;

      this.busy = true;
      this.keepBtn.disabled = true;
      this.setStatus('SIFTING THE PAIRS...');
      if (window.soundEngine) window.soundEngine.playCollapse();

      await sleep(320);

      const matching = PAIRS
        .map((pair, i) => (sameBasis(pair.mine, pair.xs) ? i : -1))
        .filter((i) => i >= 0);

      const chosen = Array.from(this.selected).sort((a, b) => a - b);
      const badPicks = chosen.filter((i) => !matching.includes(i));
      const missed = matching.filter((i) => !chosen.includes(i));

      if (badPicks.length > 0) {
        await this.onMismatch(badPicks);
      } else if (missed.length > 0) {
        await this.onShortKey(chosen.length);
      } else {
        await this.onSiftComplete(matching);
      }
    }

    async onSiftComplete(matching) {
      this.kept = matching;

      this.rowsEl.querySelectorAll('.c2-row').forEach((row) => {
        const i = Number(row.dataset.index);
        row.classList.remove('selected');
        row.classList.toggle('kept', this.kept.includes(i));
        row.classList.toggle('discarded', !this.kept.includes(i));
      });

      if (window.soundEngine) window.soundEngine.playSuccessArpeggio();
      this.fx.photonBurst(22);
      this.setStatus(`${this.kept.length} PAIRS SHARE A BASIS — NOW SACRIFICE 4 TO TEST THE LINE`);

      await sleep(600);
      await this.say('TERMINAL X', 'Twelve pairs shared a basis. That is more key material than we need.');
      await this.say('TERMINAL X', 'Before we trust any of it, pick four of the twelve to sacrifice. We compare those openly. If someone has been measuring this line, those four will not agree.');
      await this.say('TERMINAL X', 'The remaining eight become our one-time pad.');

      this.phase = 'test';
      this.selected.clear();
      this.busy = false;
      this.rowsEl.querySelectorAll('.c2-row.kept').forEach((r) => r.classList.add('selectable'));
      this.updateCounter();
      this.setStatus('CHOOSE 4 PAIRS TO SACRIFICE FOR THE TEST');
    }

    /* ---------------- step 2 : eavesdropper test ---------------- */

    async testLine() {
      if (this.selected.size !== 4) return;

      this.busy = true;
      this.keepBtn.disabled = true;
      this.setStatus('COMPARING THE FOUR SACRIFICED PAIRS...');
      await sleep(450);

      this.sacrificed = Array.from(this.selected).sort((a, b) => a - b);

      this.sacrificed.forEach((i) => {
        const row = this.rowsEl.querySelector(`.c2-row[data-index="${i}"]`);
        if (row) {
          row.classList.remove('selected');
          row.classList.add('sacrificed');
        }
      });

      if (window.soundEngine) window.soundEngine.playCollapse();
      this.fx.photonBurst(14);

      await sleep(650);
      this.setStatus('4 / 4 CORRELATIONS AGREE — NO EAVESDROPPER');

      await this.say('TERMINAL X', 'All four agree. Perfectly opposite on every sacrificed pair, exactly as entanglement demands. Nobody has been measuring this line.');
      await this.say('TERMINAL X', 'Those four are spent — we published them, so they cannot protect anything now. Eight pairs remain.');

      this.phase = 'crypto';
      this.busy = false;
      this.buildPad();
      this.showCrypto();
    }

    /* ---------------- step 3 : one-time pad ---------------- */

    buildPad() {
      const remaining = this.kept
        .filter((i) => !this.sacrificed.includes(i))
        .sort((a, b) => a - b);

      this.pad = remaining.map((i) => PAIRS[i].result);
      this.cipher = this.pad.map((bit, i) => bit ^ DOOR_CODE[i]);
    }

    renderBits(el, bits, extraClass) {
      el.innerHTML = bits
        .map((b) => `<span class="c2-bit-chip${extraClass ? ' ' + extraClass : ''}">${b}</span>`)
        .join('');
    }

    showCrypto() {
      this.panel.classList.add('crypto-mode');
      this.cryptoEl.classList.add('shown');

      this.renderBits(this.bitsKeyEl, this.pad);
      this.renderBits(this.bitsCipherEl, this.cipher);

      this.decryptBtn.disabled = false;
      this.setStatus('X IS ENCRYPTING THE DOOR CODE WITH THE PAD');

      this.say('TERMINAL X', 'Eight bits each. I will XOR the door code with the pad and transmit the result in the clear — the Warden can read it all it likes.', 'CONTINUE ▶')
        .then(() => {
          this.say('TERMINAL X', 'Now run it through the pad on your side and see what comes back.', 'CONTINUE ▶');
        });
    }

    async decrypt() {
      if (this.decrypting || this.solved) return;

      this.decrypting = true;
      this.decryptBtn.disabled = true;
      this.setStatus('DECRYPTING WITH THE SHARED PAD...');
      if (window.soundEngine) window.soundEngine.playClick();

      await sleep(450);

      const recovered = this.cipher.map((bit, i) => bit ^ this.pad[i]);

      this.recoveredLine.classList.add('shown');
      this.renderBits(this.bitsRecoveredEl, recovered, 'ok');

      if (window.soundEngine) window.soundEngine.playSuccessArpeggio();

      await sleep(600);
      this.setStatus('DOOR CODE RECOVERED — CORRIDOR UNLOCKED');

      await this.say('TERMINAL X', 'Same pad, same bits, and the door code comes back exactly. The Warden saw the whole transmission and learned nothing.');
      await this.say('TERMINAL X', 'The door is unlocked. My central chamber is just beyond it.', 'ENTER THE CORE ▶');

      this.solved = true;
      this.fx.openDoor();

      const glow = document.getElementById('c2-door-glow');
      if (glow) glow.classList.add('active');
      if (window.soundEngine) window.soundEngine.playDoorUnlock();

      await sleep(700);

      this.showOverlay({
        tag: 'CHAMBER 2 CLEARED',
        tone: 'good',
        title: 'A key nobody heard.',
        body: `
          <p>Twelve pairs shared a basis. Four were spent testing the line, and the other eight became a one-time pad that never touched the wire.</p>
          <div class="rating-block">
            <div class="rating-label">ONE-TIME PAD</div>
            <div class="rating-value">${this.pad.length}</div>
            <div class="rating-tier">BITS</div>
          </div>
          <p class="overlay-meta">Concept unlocked: <strong>entanglement &amp; quantum key distribution</strong></p>
        `,
        actions: [
          { label: 'PROCEED TO CHAMBER 3 ▶', primary: true, onClick: () => this.nextChamber() }
        ]
      });
    }

    /* ---------------- failures ---------------- */

    async onMismatch(badPicks) {
      this.busy = false;
      this.updateCounter();

      if (window.soundEngine) window.soundEngine.playFailBuzz();
      this.fx.failDoor();
      this.setStatus('KEY MISMATCH — X\'S BITS DO NOT LINE UP');

      badPicks.forEach((i) => {
        const row = this.rowsEl.querySelector(`.c2-row[data-index="${i}"]`);
        if (row) row.classList.add('bad');
      });

      const list = badPicks
        .map((i) => {
          const p = PAIRS[i];
          return `<li>Pair ${p.n}: you used the <strong>${AXIS_BASIS[p.mine]}</strong> basis (${p.mine}), X used the <strong>${AXIS_BASIS[p.xs]}</strong> basis (${p.xs})</li>`;
        })
        .join('');

      this.showOverlay({
        tag: 'KEY REJECTED',
        tone: 'bad',
        title: 'Two different bases never agree.',
        body: `
          <p>You kept pairs where the two sides measured in <em>different</em> bases. Those particles were never measured on comparable axes, so your bit and X's bit have no reason to relate — and the key falls apart.</p>
          <ul class="outcome-list">${list}</ul>
          <p class="overlay-meta">Only pairs measured in the <strong>same basis</strong> are guaranteed to be opposite. The exact axis inside that basis can differ.</p>
        `,
        actions: [{ label: '↺ SIFT AGAIN', primary: true, onClick: () => this.retry() }]
      });
    }

    async onShortKey(keptCount) {
      this.busy = false;
      this.updateCounter();

      if (window.soundEngine) window.soundEngine.playFailBuzz();
      this.fx.failDoor();
      this.setStatus('KEY TOO SHORT FOR THE PAD');

      this.showOverlay({
        tag: 'KEY TOO SHORT',
        tone: 'bad',
        title: 'Nothing wrong — just incomplete.',
        body: `
          <p>Every pair you kept was valid. But you only kept <strong>${keptCount}</strong>, and we need twelve before four can be sacrificed and eight left over.</p>
          <p>X needs <em>every</em> same-basis pair. Compare the R/D tags on each row and keep all of the matches.</p>
        `,
        actions: [{ label: '↺ SIFT AGAIN', primary: true, onClick: () => this.retry() }]
      });
    }

    retry() {
      this.hideOverlay();
      this.clearCrypto();
      this.phase = 'sift';
      this.selected.clear();
      this.kept = [];
      this.sacrificed = [];
      this.pad = [];
      this.cipher = [];
      this.busy = false;
      this.decrypting = false;
      shufflePairs();
      this.renderRows();
      this.updateCounter();
      this.setStatus('KEEP EVERY PAIR MEASURED IN THE SAME BASIS');
    }

    clearCrypto() {
      this.panel.classList.remove('crypto-mode');
      this.cryptoEl.classList.remove('shown');
      this.recoveredLine.classList.remove('shown');
      this.bitsKeyEl.innerHTML = '';
      this.bitsCipherEl.innerHTML = '';
      this.bitsRecoveredEl.innerHTML = '';
    }

    nextChamber() {
      this.hideOverlay();
      this.fx.stop();

      if (window.chamber3) {
        window.chamber3.enter();
      } else {
        this.showOverlay({
          tag: 'CHAMBER 3',
          tone: 'info',
          title: 'The Central Chamber',
          body: '<p>The core is still being built.</p>',
          actions: [{ label: 'BACK TO THE CORRIDOR', primary: false, onClick: () => this.hideOverlay() }]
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

  window.Chamber2FX = Chamber2FX;
  window.Chamber2Game = Chamber2Game;
})();
