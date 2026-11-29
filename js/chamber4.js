/**
 * CHAMBER 4 — THE WARDEN'S QUANTUM CARD GAME
 *
 * Eight face-down cards, indexed 000..111. Their hidden colours form a function
 * f: {0,1}^3 -> {0,1} that is promised to be either CONSTANT (all one colour) or
 * BALANCED (exactly four of each). One use of X's reader must decide which.
 *
 * The reader is the real Deutsch-Jozsa circuit:
 *
 *   |000> --H(x3)--> uniform superposition
 *         --oracle--> multiply amplitude x by (-1)^f(x)   (phase kickback)
 *         --H(x3)--> interfere
 *         --measure--> a single 3-bit outcome
 *
 *   outcome 000  -> f was constant
 *   anything else -> f was balanced
 *
 * Where the weight ends up:
 *   constant f -> every amplitude lands on 000, so the read is always 000.
 *   balanced f -> the 000 amplitude cancels exactly to zero, so 000 is
 *                 impossible; the remaining weight may be spread across other
 *                 outcomes, which is why the measurement samples rather than
 *                 takes the peak.
 * In both cases the rule "000 means constant, anything else means balanced"
 * holds with certainty.
 */
(function () {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const TILES = [
    { id: 'prepare', label: 'PREPARE SUPERPOSITION', note: 'prepare a quantum indicator' },
    { id: 'query', label: 'QUERY CARDS', note: 'use the quantum indicator to request the colour of each card' },
    { id: 'interfere', label: 'INTERFERE', note: 'cancel or accumulate weight' },
    { id: 'measure', label: 'MEASURE', note: 'read the surviving result' },
    // Plausible-sounding trap; it must not be visually distinguishable.
    { id: 'decoy', label: "REVEAL EVERY CARD'S COLOUR", note: 'inspect all eight at the same time' }
  ];

  const CORRECT_SEQUENCE = ['prepare', 'query', 'interfere', 'measure'];

  const STEP_STATUS = {
    prepare: 'PREPARE — all eight inputs at once',
    query: 'QUERY — the cards mark each path',
    interfere: 'INTERFERE — the impossible paths cancel',
    measure: 'MEASURE — one outcome survives',
    decoy: 'REVEAL EVERY CARD — attempting to read them all'
  };

  /* ---------------- Walsh–Hadamard over 3 qubits ---------------- */

  function popcount(v) {
    let c = 0;
    let n = v;
    while (n) {
      c += n & 1;
      n >>= 1;
    }
    return c;
  }

  function hadamard3(vec) {
    const n = 8;
    const inv = 1 / Math.sqrt(n);
    const out = new Array(n).fill(0);

    for (let y = 0; y < n; y++) {
      let sum = 0;
      for (let x = 0; x < n; x++) {
        const sign = popcount(x & y) % 2 === 0 ? 1 : -1;
        sum += sign * vec[x];
      }
      out[y] = sum * inv;
    }
    return out;
  }

  /** Runs the circuit and returns the measured 3-bit string. */
  function runDeutschJozsa(truthTable) {
    // |000>
    let state = new Array(8).fill(0);
    state[0] = 1;

    // PREPARE SUPERPOSITION
    state = hadamard3(state);

    // QUERY — phase kickback from the oracle
    for (let x = 0; x < 8; x++) {
      if (truthTable[x]) state[x] = -state[x];
    }

    // INTERFERE
    state = hadamard3(state);

    // MEASURE — draw an outcome according to |amplitude|^2.
    // For a constant f all the weight sits on 000. For a balanced f the 000
    // amplitude cancels exactly to zero, so 000 is impossible; how the rest is
    // spread depends on the particular f, which is why we sample rather than
    // just take the peak.
    const probs = state.map((a) => a * a);
    const total = probs.reduce((s, p) => s + p, 0) || 1;

    const weights = probs.map((p) => {
      const q = p / total;
      return q < 1e-9 ? 0 : q; // discard floating-point dust as impossible
    });

    let chosen = weights.findIndex((w) => w > 0);
    let roll = Math.random();
    let acc = 0;

    for (let i = 0; i < 8; i++) {
      if (weights[i] === 0) continue;
      acc += weights[i];
      if (roll <= acc) {
        chosen = i;
        break;
      }
    }

    if (chosen < 0) chosen = 0;
    return chosen.toString(2).padStart(3, '0');
  }

  /* ======================================================================
     VISUAL EFFECTS — floating embers over the stone table
     ====================================================================== */
  class Chamber4FX {
    constructor(canvasId, containerId) {
      this.canvas = document.getElementById(canvasId);
      this.container = document.getElementById(containerId);
      if (!this.canvas || !this.container) return;

      this.ctx = this.canvas.getContext('2d');
      this.dpr = window.devicePixelRatio || 1;
      this.width = 1;
      this.height = 1;

      this.running = false;
      this.embers = [];
      this.rings = [];
      this.lastTime = 0;
      this.time = 0;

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
      if (!this.embers.length) this.seed(32);
    }

    seed(count) {
      this.embers = [];
      for (let i = 0; i < count; i++) {
        this.embers.push({
          x: Math.random(),
          y: 0.35 + Math.random() * 0.6,
          size: 0.7 + Math.random() * 1.8,
          vy: -0.00016 - Math.random() * 0.0003,
          alpha: 0.1 + Math.random() * 0.3,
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

    ring(color) {
      this.rings.push({
        r: 0,
        max: this.width * 0.42,
        alpha: 0.7,
        color: color || '#7ff6ff'
      });
    }

    loop(now) {
      if (!this.running) return;
      const dt = Math.min(48, now - this.lastTime) / 16.67;
      this.lastTime = now;
      this.time += dt;

      const c = this.ctx;
      c.clearRect(0, 0, this.width, this.height);

      this.drawEmbers(c, dt);
      this.drawRings(c, dt);

      requestAnimationFrame(this.loop);
    }

    drawEmbers(c, dt) {
      c.save();
      for (const e of this.embers) {
        e.y += e.vy * dt;
        if (e.y < 0.3) { e.y = 1.02; e.x = Math.random(); }
        const twinkle = 0.5 + 0.5 * Math.sin(this.time * 0.02 + e.phase);
        c.globalAlpha = e.alpha * twinkle;
        c.fillStyle = 'rgba(255, 190, 140, 0.9)';
        c.beginPath();
        c.arc(e.x * this.width, e.y * this.height, e.size, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    drawRings(c, dt) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const cx = this.width * 0.5;
      const cy = this.height * 0.36;

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const ring = this.rings[i];
        ring.r += dt * 6;
        ring.alpha -= dt * 0.008;

        if (ring.alpha <= 0 || ring.r >= ring.max) {
          this.rings.splice(i, 1);
          continue;
        }

        c.globalAlpha = ring.alpha;
        c.strokeStyle = ring.color;
        c.lineWidth = 2;
        c.shadowBlur = 14;
        c.shadowColor = ring.color;
        c.beginPath();
        c.ellipse(cx, cy, ring.r, ring.r * 0.34, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
  }

  /* ======================================================================
     GAME LOGIC
     ====================================================================== */
  class Chamber4Game {
    constructor() {
      this.scene = document.getElementById('chamber4-scene');
      if (!this.scene) return;

      this.fx = new Chamber4FX('c4-canvas', 'c4-stage');

      this.statusEl = document.getElementById('c4-status');
      this.cardsEl = document.getElementById('c4-cards');
      this.tableEl = document.getElementById('c4-table');
      this.fxEl = document.getElementById('c4-fx');
      this.panel = document.getElementById('c4-panel');
      this.slotsEl = document.getElementById('c4-slots');
      this.deckEl = document.getElementById('c4-deck');
      this.runBtn = document.getElementById('c4-run');
      this.resultEl = document.getElementById('c4-result');
      this.outcomeEl = document.getElementById('c4-outcome');
      this.outcomeNoteEl = document.getElementById('c4-outcome-note');
      this.answerConstantBtn = document.getElementById('c4-answer-constant');
      this.answerBalancedBtn = document.getElementById('c4-answer-balanced');

      this.dialogue = document.getElementById('c4-dialogue');
      this.speakerEl = document.getElementById('c4-speaker');
      this.linkEl = document.getElementById('c4-link');
      this.textEl = document.getElementById('c4-text');
      this.nextBtn = document.getElementById('c4-next');

      this.overlay = document.getElementById('c4-overlay');
      this.overlayCard = document.getElementById('c4-overlay-card');
      this.overlayTag = document.getElementById('c4-overlay-tag');
      this.overlayTitle = document.getElementById('c4-overlay-title');
      this.overlayBody = document.getElementById('c4-overlay-body');
      this.overlayActions = document.getElementById('c4-overlay-actions');

      this.truthTable = [];
      this.isConstant = true;
      this.output = '000';
      this.slots = [null, null, null, null];
      this.deck = [];
      this.ran = false;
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
      this.runBtn.addEventListener('click', () => this.runCircuit());
      this.answerConstantBtn.addEventListener('click', () => this.answer(true));
      this.answerBalancedBtn.addEventListener('click', () => this.answer(false));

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

      document.getElementById('c4-sound-toggle').addEventListener('click', (e) => {
        if (!window.soundEngine) return;
        const on = window.soundEngine.toggleMute();
        e.currentTarget.classList.toggle('muted', !on);
      });

      document.getElementById('c4-fs-toggle').addEventListener('click', () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
    }

    /* ---------------- entry ---------------- */

    async enter() {
      document.getElementById('chamber3-scene').classList.remove('visible');

      if (this.hasEntered) {
        this.scene.classList.add('visible');
        return;
      }
      this.hasEntered = true;

      this.scene.classList.add('visible');
      await sleep(900);

      this.fx.resize();
      this.fx.start();
      this.setStatus('CHAMBER 4 — THE FINAL LOCK');

      this.deal();
      this.renderCards();

      await sleep(500);
      await this.say('TERMINAL X', 'This is as far as I can walk you. The last door is the Warden\'s own, and it will not take a code.', 'CONTINUE ▶', false);
      await this.say('WARDEN', 'Eight cards. Each one is a colour, and each one is hidden. The eight together are either all one colour, or exactly half red and half black.', 'CONTINUE ▶', true);
      await this.say('WARDEN', 'You may use X\'s reader once. Once. Answer correctly and you walk out. Answer wrongly, and you stay down here with me.', 'CONTINUE ▶', true);
      await this.say('TERMINAL X', 'The reader is a Deutsch–Jozsa circuit. Prepare all eight inputs at once, query the cards, let interference cancel what cannot be true, then measure. Every step has to be in that order.', 'CONTINUE ▶', false);
      await this.say('TERMINAL X', 'If you measure before you interfere, all you will get is noise. Build the sequence first.', 'BUILD THE SEQUENCE ▶', false);

      this.panel.classList.add('revealed');
      this.deck = TILES.map((t) => t.id);
      this.shuffle(this.deck);
      this.slots = [null, null, null, null];
      this.renderSequence();
      this.setStatus('ARRANGE THE READER\'S FOUR STEPS IN ORDER');
    }

    say(speaker, text, btnLabel, isWarden) {
      return new Promise((resolve) => {
        this.sayResolve = resolve;
        this.dialogue.classList.toggle('warden', !!isWarden);
        this.speakerEl.textContent = speaker;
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

    /* ---------------- the hidden deal ---------------- */

    deal() {
      this.isConstant = Math.random() < 0.5;

      if (this.isConstant) {
        const colour = Math.random() < 0.5;
        this.truthTable = new Array(8).fill(colour);
      } else {
        const table = [true, true, true, true, false, false, false, false];
        this.shuffle(table);
        this.truthTable = table;
      }

      // The circuit is run for real. Its verdict is authoritative: 000 means
      // the function was constant, anything else means balanced.
      this.output = runDeutschJozsa(this.truthTable);
      this.isConstant = this.output === '000';

      // Phase kickback: a phase-flipped card reads MINUS, the rest read PLUS.
      // truthTable[i] === true means the card is black (flipped).
      this.signs = this.truthTable.map((flipped) => (flipped ? -1 : 1));
      this.allSameSign = this.signs.every((s) => s === this.signs[0]);
      this.reinforcedSign = this.signs[0] > 0 ? '+' : '−';
    }

    renderCards() {
      this.cardsEl.innerHTML = '';
      for (let i = 0; i < 8; i++) {
        const card = document.createElement('div');
        card.className = 'c4-card';
        card.dataset.index = String(i);
        // No index label any more — the card carries only its phase indicator.
        card.innerHTML = '<span class="c4-ind"></span>';
        this.cardsEl.appendChild(card);
      }
    }

    indicators() {
      return Array.from(this.cardsEl.querySelectorAll('.c4-ind'));
    }

    /** Put a sign over a card: '+' for red (no flip), '−' for black (flipped). */
    setIndicator(index, sign) {
      const el = this.cardsEl.querySelector(`.c4-card[data-index="${index}"] .c4-ind`);
      if (!el) return;
      el.textContent = sign;
      el.classList.remove('plus', 'minus', 'gone');
      el.classList.add('show', sign === '−' ? 'minus' : 'plus');
    }

    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    /* ---------------- sequence builder ---------------- */

    renderSequence() {
      this.slotsEl.innerHTML = '';

      this.slots.forEach((tileId, i) => {
        const slot = document.createElement('button');
        slot.className = 'c3-slot' + (tileId ? ' filled' : '');
        slot.dataset.index = String(i);

        const tile = TILES.find((t) => t.id === tileId);
        slot.innerHTML = `
          <span class="c3-slot-num">${i + 1}</span>
          <span class="c3-slot-text">${tile ? tile.label : 'empty'}</span>
          ${tile ? '<span class="c3-slot-clear">✕</span>' : ''}
        `;

        if (tile) slot.addEventListener('click', () => this.clearSlot(i));
        this.slotsEl.appendChild(slot);
      });

      this.deckEl.innerHTML = '';
      this.deck.forEach((tileId) => {
        if (this.slots.includes(tileId)) return;

        const tile = TILES.find((t) => t.id === tileId);
        const card = document.createElement('button');
        card.className = 'c3-card';
        card.innerHTML = `
          <span class="c3-card-label">${tile.label}</span>
          <span class="c3-card-note">${tile.note}</span>
        `;
        card.addEventListener('click', () => this.placeTile(tileId));
        this.deckEl.appendChild(card);
      });

      this.runBtn.disabled = this.slots.some((s) => !s) || this.busy || this.ran;
    }

    placeTile(tileId) {
      if (this.busy || this.ran) return;
      const index = this.slots.indexOf(null);
      if (index === -1) return;

      this.slots[index] = tileId;
      if (window.soundEngine) window.soundEngine.playClick();
      this.renderSequence();

      // Immediate feedback: show what that step does to the cards.
      this.clearFx();
      this.playStepFx(tileId);
    }

    clearSlot(index) {
      if (this.busy || this.ran) return;
      this.slots[index] = null;
      if (window.soundEngine) window.soundEngine.playClick();
      this.renderSequence();
    }

    /* ---------------- running the reader ---------------- */

    async runCircuit() {
      if (this.busy || this.ran) return;
      if (this.slots.some((s) => !s)) return;

      this.busy = true;
      this.runBtn.disabled = true;

      if (this.slots.includes('decoy')) {
        await this.haltDecoy();
        return;
      }

      const measureAt = this.slots.indexOf('measure');
      const interfereAt = this.slots.indexOf('interfere');
      if (measureAt !== -1 && interfereAt !== -1 && measureAt < interfereAt) {
        await this.haltNoInterference();
        return;
      }

      if (!this.slots.every((id, i) => id === CORRECT_SEQUENCE[i])) {
        await this.haltWrongOrder();
        return;
      }

      await this.executeSequence();
    }

    async executeSequence() {
      this.clearFx();
      this.panel.classList.add('running');

      // Play each step the player committed to, in the order they chose —
      // which by now is known to be the correct one.
      for (let i = 0; i < this.slots.length; i++) {
        const id = this.slots[i];
        this.setStatus(STEP_STATUS[id]);
        await this.playStepFx(id);
      }

      this.panel.classList.remove('running');
      this.ran = true;
      this.busy = false;
      this.panel.classList.add('resolved');
      this.showResult();
    }

    /* ---------------- per-step animation over the cards ---------------- */

    cardCentres() {
      const table = this.tableEl.getBoundingClientRect();
      return Array.from(this.cardsEl.querySelectorAll('.c4-card')).map((card) => {
        const r = card.getBoundingClientRect();
        return {
          x: r.left - table.left + r.width / 2,
          y: r.top - table.top + r.height / 2,
          w: r.width,
          h: r.height
        };
      });
    }

    /**
     * Position is optional: pass null to let the stylesheet place the element
     * (needed for full-row effects like the flash and the scan line).
     */
    spawnFx(className, x, y, delay = 0, life = 1300) {
      if (!this.fxEl) return null;
      const el = document.createElement('div');
      el.className = className;
      if (x !== null && x !== undefined) el.style.left = `${x}px`;
      if (y !== null && y !== undefined) el.style.top = `${y}px`;
      if (delay) el.style.animationDelay = `${delay}s`;
      this.fxEl.appendChild(el);
      setTimeout(() => el.remove(), life + delay * 1000);
      return el;
    }

    clearFx() {
      if (this.fxEl) this.fxEl.innerHTML = '';

      this.cardsEl.querySelectorAll('.c4-card').forEach((c) => {
        c.classList.remove('querying', 'glitch');
      });
      this.cardsEl.classList.remove('prepared', 'interfering');

      this.indicators().forEach((el) => {
        el.className = 'c4-ind';
        el.textContent = '';
        el.style.removeProperty('--dx');
      });
    }

    /** Fire the animation that belongs to one control step. */
    async playStepFx(id) {
      const centres = this.cardCentres();
      if (!centres.length) return;

      switch (id) {
        case 'prepare':
          await this.fxPrepare(centres);
          break;
        case 'query':
          await this.fxQuery(centres);
          break;
        case 'interfere':
          await this.fxInterfere(centres);
          break;
        case 'measure':
          await this.fxMeasure(centres);
          break;
        case 'decoy':
          await this.fxDecoy(centres);
          break;
        default:
          break;
      }
    }

    /** PREPARE — every card opens into superposition: ripples and ghosts. */
    async fxPrepare(centres) {
      this.cardsEl.classList.add('prepared');
      if (window.soundEngine) window.soundEngine.playQuantumShake();
      this.fx.ring('#7ff6ff');

      centres.forEach((c, i) => {
        this.spawnFx('fx-ring', c.x, c.y, i * 0.055);
      });

      // Every card starts in superposition with the same phase: all PLUS.
      this.indicators().forEach((el, i) => {
        setTimeout(() => {
          el.textContent = '+';
          el.classList.remove('minus');
          el.classList.add('show', 'plus');
        }, i * 60);
      });

      await sleep(820);
      this.cardsEl.classList.remove('prepared');
    }

    /** QUERY — each card picks up its phase: PLUS for red, MINUS for black. */
    async fxQuery(centres) {
      for (let i = 0; i < centres.length; i++) {
        const c = centres[i];
        const card = this.cardsEl.querySelector(`.c4-card[data-index="${i}"]`);

        this.spawnFx('fx-beam', c.x, c.y - c.h * 0.15, 0, 900);

        const sign = this.signs[i] > 0 ? '+' : '−';
        this.setIndicator(i, sign);

        if (card) card.classList.add('querying');
        if (window.soundEngine) window.soundEngine.playTerminalType();

        await sleep(105);
        if (card) setTimeout(() => card.classList.remove('querying'), 340);
      }

      await sleep(380);
      this.setStatus('QUERY DONE — + MARKS A RED CARD, − MARKS A BLACK CARD');
    }

    /**
     * INTERFERE — all eight phases slide together. Identical signs reinforce
     * into one large sign; opposing signs cancel to nothing.
     */
    async fxInterfere(centres) {
      this.cardsEl.classList.add('interfering');
      if (window.soundEngine) window.soundEngine.playCollapse();
      this.fx.ring('#ffffff');

      const meanX = centres.reduce((s, c) => s + c.x, 0) / centres.length;
      const markY = centres[0].y - centres[0].h * 0.55;

      this.indicators().forEach((el, i) => {
        el.style.setProperty('--dx', `${meanX - centres[i].x}px`);
        el.classList.add('converge');
      });

      const height = this.tableEl.clientHeight;
      this.spawnFx('fx-flash', null, height / 2, 0.25, 1100);

      await sleep(620);

      if (this.allSameSign) {
        // Reinforcement: one big surviving sign.
        const merged = this.spawnFx('fx-merge', meanX, markY, 0, 2600);
        if (merged) {
          merged.textContent = this.reinforcedSign;
          merged.classList.add(this.reinforcedSign === '+' ? 'plus' : 'minus');
        }
        this.indicators().forEach((el) => el.classList.add('gone'));
      } else {
        // Cancellation: the phases annihilate and nothing is left.
        this.spawnFx('fx-annihilate', meanX, markY, 0, 1500);
        this.indicators().forEach((el) => el.classList.add('gone'));
      }

      await sleep(620);
      this.cardsEl.classList.remove('interfering');
    }

    /** MEASURE — a scan sweeps the row and the surviving value is read. */
    async fxMeasure(centres) {
      if (window.soundEngine) window.soundEngine.playCollapse();

      const width = this.tableEl.clientWidth;
      const height = this.tableEl.clientHeight;

      const scan = this.spawnFx('fx-scan', width / 2, null, 0, 1000);
      if (scan) scan.style.setProperty('--sweep', `${width * 0.5}px`);
      await sleep(420);

      this.spawnFx('fx-focus', width / 2, height / 2, 0, 900);
      this.fx.ring('#00ff88');

      await sleep(520);
    }

    /** DECOY — every colour tries to surface at once, and cannot. */
    async fxDecoy(centres) {
      if (window.soundEngine) window.soundEngine.playFailBuzz();

      // No verdict mark here — placing this tile must not spoil the trap.
      // The cards glitch and the signs scramble without settling.
      const cards = this.cardsEl.querySelectorAll('.c4-card');
      cards.forEach((c) => c.classList.add('glitch'));

      const inds = this.indicators();
      for (let pass = 0; pass < 4; pass++) {
        inds.forEach((el) => {
          const sign = Math.random() < 0.5 ? '+' : '−';
          el.textContent = sign;
          el.classList.remove('plus', 'minus');
          el.classList.add('show', sign === '+' ? 'plus' : 'minus');
        });
        await sleep(120);
      }

      inds.forEach((el) => {
        el.classList.remove('show', 'plus', 'minus');
        el.textContent = '';
      });

      await sleep(260);
      cards.forEach((c) => c.classList.remove('glitch'));
    }

    showResult() {
      const outcome = this.outcomeEl;
      outcome.className = 'c4-outcome';

      if (this.allSameSign) {
        outcome.textContent = this.reinforcedSign;
        outcome.classList.add(this.reinforcedSign === '+' ? 'plus' : 'minus');
        this.outcomeNoteEl.textContent = 'REINFORCED';
      } else {
        outcome.textContent = '∅';
        outcome.classList.add('none');
        this.outcomeNoteEl.textContent = 'CANCELLED';
      }

      this.resultEl.classList.add('shown');
      this.answerConstantBtn.disabled = false;
      this.answerBalancedBtn.disabled = false;

      if (window.soundEngine) window.soundEngine.playSuccessArpeggio();
      this.setStatus(this.allSameSign
        ? 'THE PHASES REINFORCED INTO ONE SIGN'
        : 'THE PHASES CANCELLED — NOTHING SURVIVED');
    }

    /* ---------------- halts ---------------- */

    async haltDecoy() {
      this.busy = false;
      this.runBtn.disabled = false;
      if (window.soundEngine) window.soundEngine.playFailBuzz();
      this.setStatus('INVALID CONTROL — SEQUENCE HALTED');

      this.showOverlay({
        tag: 'SEQUENCE HALTED',
        tone: 'bad',
        title: 'There is no step that reveals every card.',
        body: `
          <p>The reader cannot inspect all eight colours directly. Looking at a card forces it to settle, and you only have one use.</p>
          <p>The whole point of the circuit is that it never needs to look. <strong>Interference</strong> cancels the paths that cannot be the answer, so a single measurement is enough.</p>
        `,
        actions: [{ label: '↺ REBUILD SEQUENCE', primary: true, onClick: () => this.resetSequence() }]
      });
    }

    async haltNoInterference() {
      this.busy = false;
      this.runBtn.disabled = false;
      if (window.soundEngine) window.soundEngine.playFailBuzz();
      this.setStatus('MEASURE BEFORE INTERFERENCE — HALTED');

      this.showOverlay({
        tag: 'SEQUENCE HALTED',
        tone: 'bad',
        title: 'Interference has to come first.',
        body: `
          <p>You put <strong>MEASURE</strong> ahead of <strong>INTERFERE</strong>. If you look before the paths have cancelled, every outcome is still equally likely — you learn nothing.</p>
          <p>Interference is what turns eight equal possibilities into one certain answer. Measure afterwards.</p>
        `,
        actions: [{ label: '↺ REBUILD SEQUENCE', primary: true, onClick: () => this.resetSequence() }]
      });
    }

    async haltWrongOrder() {
      this.busy = false;
      this.runBtn.disabled = false;
      if (window.soundEngine) window.soundEngine.playFailBuzz();
      this.setStatus('SEQUENCE INVALID — STAGES OUT OF ORDER');

      this.showOverlay({
        tag: 'SEQUENCE INVALID',
        tone: 'bad',
        title: 'Those steps will not run in that order.',
        body: `
          <p>Nothing can cancel before there is something to cancel, and nothing can be measured before the cancelling is done.</p>
          <p>Create the possibilities, mark them with the cards, let them interfere, then look.</p>
        `,
        actions: [{ label: '↺ REBUILD SEQUENCE', primary: true, onClick: () => this.resetSequence() }]
      });
    }

    resetSequence() {
      this.hideOverlay();
      this.clearFx();
      this.busy = false;
      this.slots = [null, null, null, null];
      this.deck = TILES.map((t) => t.id);
      this.shuffle(this.deck);
      this.renderSequence();
      this.setStatus('ARRANGE THE READER\'S FOUR STEPS IN ORDER');
    }

    /* ---------------- answering ---------------- */

    async answer(saysConstant) {
      if (this.solved || this.busy || !this.ran) return;

      this.busy = true;
      this.answerConstantBtn.disabled = true;
      this.answerBalancedBtn.disabled = true;

      if (saysConstant === this.isConstant) {
        await this.onCorrect();
      } else {
        await this.onWrong();
      }
    }

    async onCorrect() {
      this.solved = true;
      this.setStatus('THE WARDEN FLIPS THE CARDS');

      if (window.soundEngine) window.soundEngine.playDoorUnlock();

      // The Warden turns every card over, one after another.
      for (let i = 0; i < 8; i++) {
        const card = this.cardsEl.querySelector(`.c4-card[data-index="${i}"]`);
        if (card) {
          // truthTable[i] === true is a phase-flipped card, i.e. BLACK.
          card.classList.add('revealed', this.truthTable[i] ? 'black' : 'red');
        }
        if (window.soundEngine) window.soundEngine.playClick();
        await sleep(110);
      }

      this.fx.ring('#00ff88');

      await sleep(400);
      await this.say('WARDEN', 'You did not uncover every card. You uncovered exactly what you needed.', 'CONTINUE ▶', true);
      await this.say('TERMINAL X', 'One query. That is all a Deutsch–Jozsa circuit ever needs — the answer was in the interference, not in the cards.', 'CONTINUE ▶', false);
      await this.say('TERMINAL X', 'And now my modules are back and my circuits are clean. There is one thing left in this facility that is not a lock.', 'CONTINUE ▶', false);

      // The card game was the last lock. What is left is the Warden itself.
      if (window.finale) {
        this.fx.stop();
        window.finale.start();
      } else {
        this.showOverlay({
          tag: 'YOU ESCAPED',
          tone: 'good',
          title: 'One query was enough.',
          body: `
            <p>The eight phases came together and <strong>${this.allSameSign ? `reinforced into a single ${this.reinforcedSign}` : 'cancelled to nothing'}</strong> — and the cards confirm it: the deal was <strong>${this.isConstant ? 'all one colour' : 'four red, four black'}</strong>.</p>
            <p class="overlay-meta">Concept unlocked: <strong>Deutsch–Jozsa &amp; interference</strong></p>
          `,
          actions: [
            { label: '↺ PLAY AGAIN', primary: true, onClick: () => window.location.reload() }
          ]
        });
      }
    }

    async onWrong() {
      this.busy = false;

      if (window.soundEngine) window.soundEngine.playFailBuzz();
      this.setStatus('WRONG ANSWER — THE READER IS SPENT');

      // The Warden turns them over anyway, to twist the knife.
      for (let i = 0; i < 8; i++) {
        const card = this.cardsEl.querySelector(`.c4-card[data-index="${i}"]`);
        if (card) card.classList.add('revealed', this.truthTable[i] ? 'black' : 'red');
        await sleep(70);
      }

      this.showOverlay({
        tag: 'THE WARDEN WINS THIS ROUND',
        tone: 'bad',
        title: 'The reader was right. You were not.',
        body: `
          <p>The phases came together and <strong>${this.allSameSign ? `reinforced into a single ${this.reinforcedSign}` : 'cancelled to nothing'}</strong>. Under the inscription that means <strong>${this.allSameSign ? 'all one colour' : 'half each'}</strong> — and the cards bear it out.</p>
          <p>The measurement does not lie; the reading of it can. Try the lock again.</p>
        `,
        actions: [{ label: '↺ RESET THE LOCK', primary: true, onClick: () => this.retryLock() }]
      });
    }

    retryLock() {
      this.hideOverlay();
      this.clearFx();
      this.ran = false;
      this.solved = false;
      this.busy = false;
      this.panel.classList.remove('resolved');
      this.resultEl.classList.remove('shown');
      this.outcomeEl.className = 'c4-outcome';
      this.outcomeEl.textContent = '';
      this.outcomeNoteEl.textContent = '';
      this.answerConstantBtn.disabled = true;
      this.answerBalancedBtn.disabled = true;

      this.slots = [null, null, null, null];
      this.deck = TILES.map((t) => t.id);
      this.shuffle(this.deck);

      this.deal();
      this.renderCards();
      this.renderSequence();
      this.setStatus('THE CARDS RESHUFFLE — BUILD THE SEQUENCE AGAIN');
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

  window.runDeutschJozsa = runDeutschJozsa;
  window.Chamber4Game = Chamber4Game;
})();
