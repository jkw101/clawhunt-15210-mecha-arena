import type { CombatEvent, FighterInput, MatchState } from '../core/types';

export interface HudActions {
  onStart: () => void;
  onRematch: () => void;
}

export class HudView {
  private readonly root: HTMLElement;
  private readonly p1HpFill: HTMLElement;
  private readonly p1HpTrail: HTMLElement;
  private readonly p1HpText: HTMLElement;
  private readonly p1MeterFill: HTMLElement;
  private readonly p1MeterText: HTMLElement;
  private readonly p1Pips: HTMLElement[];

  private readonly p2HpFill: HTMLElement;
  private readonly p2HpTrail: HTMLElement;
  private readonly p2HpText: HTMLElement;
  private readonly p2MeterFill: HTMLElement;
  private readonly p2MeterText: HTMLElement;
  private readonly p2Pips: HTMLElement[];

  private readonly roundText: HTMLElement;
  private readonly timerText: HTMLElement;
  private readonly bannerEl: HTMLElement;
  private readonly modalWrap: HTMLElement;
  private readonly modalTitle: HTMLElement;
  private readonly modalSub: HTMLElement;
  private readonly modalBtn: HTMLButtonElement;

  private readonly heldKeys = new Set<string>();
  private readonly justPressed = new Set<string>();
  private lastDirTap: { dir: 'left' | 'right'; timeMs: number } | null = null;
  private dashTapTriggered = false;
  private bannerFramesLeft = 0;
  private bannerText = '';
  private bannerTone: 'cyan' | 'gold' | 'crimson' = 'cyan';
  private p1TrailPct = 100;
  private p2TrailPct = 100;
  private actions: HudActions;

  constructor(root: HTMLElement, actions: HudActions) {
    this.root = root;
    this.actions = actions;

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="fighter-card p1">
          <div class="fighter-header">
            <span class="fighter-name p1">P1 // VANGUARD-01</span>
            <span class="round-pips" id="p1-pips">
              <span class="pip"></span><span class="pip"></span>
            </span>
          </div>
          <div class="hp-track">
            <div class="hp-trail" id="p1-hp-trail"></div>
            <div class="hp-fill p1" id="p1-hp-fill"></div>
          </div>
          <div class="hp-meta">
            <span id="p1-hp-text">HP 100 / 100</span>
            <span id="p1-meter-text">OVERDRIVE 0%</span>
          </div>
          <div class="meter-track">
            <div class="meter-fill" id="p1-meter-fill"></div>
          </div>
        </div>

        <div class="timer-box">
          <div class="round-label" id="round-label">ROUND 1</div>
          <div class="timer-digits" id="timer-digits">99</div>
        </div>

        <div class="fighter-card p2">
          <div class="fighter-header">
            <span class="fighter-name p2">NEMESIS-09 // AI</span>
            <span class="round-pips" id="p2-pips">
              <span class="pip"></span><span class="pip"></span>
            </span>
          </div>
          <div class="hp-track">
            <div class="hp-trail" id="p2-hp-trail"></div>
            <div class="hp-fill p2" id="p2-hp-fill"></div>
          </div>
          <div class="hp-meta">
            <span id="p2-meter-text">OVERDRIVE 0%</span>
            <span id="p2-hp-text">HP 100 / 100</span>
          </div>
          <div class="meter-track">
            <div class="meter-fill" id="p2-meter-fill"></div>
          </div>
        </div>
      </div>

      <div class="hud-center">
        <div class="callout-banner" id="callout-banner">READY</div>
        <div class="modal-card" id="modal-card">
          <div class="modal-title" id="modal-title">MECHA ARENA</div>
          <div class="modal-sub" id="modal-sub">
            2.5D Deterministic 60Hz Mecha Combat • Timed 4f Parry • 3-Hit Scaled Cancels • Best of 3
          </div>
          <button class="action-btn" id="modal-btn" type="button">ENGAGE [ENTER]</button>
        </div>
      </div>

      <div class="hud-bottom">
        <div class="controls-strip">
          <kbd>A</kbd>/<kbd>D</kbd> Move / Guard / 4f Parry &nbsp;•&nbsp;
          <kbd>Shift</kbd> or <kbd>AA</kbd>/<kbd>DD</kbd> Dash (8f i-frames) &nbsp;•&nbsp;
          <kbd>W</kbd> Jump &nbsp;•&nbsp;
          <kbd>J</kbd> Jab &nbsp;•&nbsp;
          <kbd>K</kbd> Heavy &nbsp;•&nbsp;
          <kbd>L</kbd> Launcher &nbsp;•&nbsp;
          <kbd>U</kbd> Special (100%) &nbsp;•&nbsp;
          <kbd>P</kbd> Pause &nbsp;•&nbsp;
          <kbd>R</kbd> Rematch
        </div>
      </div>
    `;

    this.p1HpFill = this.root.querySelector('#p1-hp-fill') as HTMLElement;
    this.p1HpTrail = this.root.querySelector('#p1-hp-trail') as HTMLElement;
    this.p1HpText = this.root.querySelector('#p1-hp-text') as HTMLElement;
    this.p1MeterFill = this.root.querySelector('#p1-meter-fill') as HTMLElement;
    this.p1MeterText = this.root.querySelector('#p1-meter-text') as HTMLElement;
    this.p1Pips = Array.from(this.root.querySelectorAll('#p1-pips .pip'));

    this.p2HpFill = this.root.querySelector('#p2-hp-fill') as HTMLElement;
    this.p2HpTrail = this.root.querySelector('#p2-hp-trail') as HTMLElement;
    this.p2HpText = this.root.querySelector('#p2-hp-text') as HTMLElement;
    this.p2MeterFill = this.root.querySelector('#p2-meter-fill') as HTMLElement;
    this.p2MeterText = this.root.querySelector('#p2-meter-text') as HTMLElement;
    this.p2Pips = Array.from(this.root.querySelectorAll('#p2-pips .pip'));

    this.roundText = this.root.querySelector('#round-label') as HTMLElement;
    this.timerText = this.root.querySelector('#timer-digits') as HTMLElement;
    this.bannerEl = this.root.querySelector('#callout-banner') as HTMLElement;
    this.modalWrap = this.root.querySelector('#modal-card') as HTMLElement;
    this.modalTitle = this.root.querySelector('#modal-title') as HTMLElement;
    this.modalSub = this.root.querySelector('#modal-sub') as HTMLElement;
    this.modalBtn = this.root.querySelector('#modal-btn') as HTMLButtonElement;

    this.modalBtn.addEventListener('click', () => {
      if (this.modalBtn.dataset.mode === 'rematch') {
        this.actions.onRematch();
      } else {
        this.actions.onStart();
      }
    });

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private onKeyDown = (ev: KeyboardEvent): void => {
    const code = ev.code;
    if (!this.heldKeys.has(code)) {
      this.justPressed.add(code);
      if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyD' || code === 'ArrowRight') {
        const dir: 'left' | 'right' = code === 'KeyA' || code === 'ArrowLeft' ? 'left' : 'right';
        const now = performance.now();
        if (this.lastDirTap && this.lastDirTap.dir === dir && now - this.lastDirTap.timeMs <= 210) {
          this.dashTapTriggered = true;
          this.lastDirTap = null;
        } else {
          this.lastDirTap = { dir, timeMs: now };
        }
      }
    }
    this.heldKeys.add(code);
  };

  private onKeyUp = (ev: KeyboardEvent): void => {
    this.heldKeys.delete(ev.code);
  };

  public consumeTickInput(): FighterInput {
    const input: FighterInput = {
      left: this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft'),
      right: this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight'),
      jump:
        this.heldKeys.has('KeyW') ||
        this.heldKeys.has('ArrowUp') ||
        this.justPressed.has('Space'),
      dash:
        this.dashTapTriggered ||
        this.justPressed.has('ShiftLeft') ||
        this.justPressed.has('ShiftRight'),
      jab: this.justPressed.has('KeyJ'),
      heavy: this.justPressed.has('KeyK'),
      launcher: this.justPressed.has('KeyL'),
      special: this.justPressed.has('KeyU'),
      pause: this.justPressed.has('KeyP') || this.justPressed.has('Escape'),
      restart: this.justPressed.has('KeyR'),
      start: this.justPressed.has('Enter'),
    };
    this.justPressed.clear();
    this.dashTapTriggered = false;
    return input;
  }

  public notifyEvents(events: CombatEvent[], round: number): void {
    for (const ev of events) {
      if (ev.type === 'PARRY') {
        this.showBanner(`${ev.actor} PERFECT PARRY! +25`, 'gold', 54);
      } else if (ev.type === 'OVERDRIVE') {
        this.showBanner(`${ev.actor} OVERDRIVE LANCE!`, 'gold', 48);
      } else if ((ev.type === 'HIT' || ev.type === 'LAUNCH') && (ev.comboHits ?? 0) >= 2) {
        const scaleLabel = ev.comboHits === 2 ? '0.85x' : '0.70x';
        this.showBanner(`${ev.actor} COMBO x${ev.comboHits} (${scaleLabel})`, 'cyan', 46);
      } else if (ev.type === 'GUARD') {
        this.showBanner('DIRECTIONAL GUARD (-75%)', 'cyan', 26);
      } else if (ev.type === 'KO') {
        this.showBanner(`K.O.! ${ev.actor ? `${ev.actor} TAKES ROUND` : 'DOUBLE K.O.'}`, 'crimson', 75);
      } else if (ev.type === 'TIMEOUT') {
        this.showBanner('TIME OVER!', 'gold', 65);
      } else if (ev.type === 'ROUND_START') {
        this.showBanner(`ROUND ${round} — READY`, 'gold', 55);
      } else if (ev.type === 'FIGHT_START') {
        this.showBanner('FIGHT!', 'cyan', 36);
      } else if (ev.type === 'REMATCH') {
        this.p1TrailPct = 100;
        this.p2TrailPct = 100;
      }
    }
    if (this.bannerFramesLeft > 0) {
      this.bannerFramesLeft -= 1;
    }
  }

  private showBanner(text: string, tone: 'cyan' | 'gold' | 'crimson', frames: number): void {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerFramesLeft = frames;
  }

  public update(state: MatchState): void {
    const p1Pct = Math.max(0, Math.min(100, (state.p1.hp / state.p1.maxHp) * 100));
    const p2Pct = Math.max(0, Math.min(100, (state.p2.hp / state.p2.maxHp) * 100));
    this.p1TrailPct = Math.max(p1Pct, this.p1TrailPct - 0.55);
    this.p2TrailPct = Math.max(p2Pct, this.p2TrailPct - 0.55);
    if (p1Pct > this.p1TrailPct) this.p1TrailPct = p1Pct;
    if (p2Pct > this.p2TrailPct) this.p2TrailPct = p2Pct;

    this.p1HpFill.style.width = `${p1Pct}%`;
    this.p1HpTrail.style.width = `${this.p1TrailPct}%`;
    this.p2HpFill.style.width = `${p2Pct}%`;
    this.p2HpTrail.style.width = `${this.p2TrailPct}%`;

    this.p1HpText.textContent = `HP ${state.p1.hp.toFixed(state.p1.hp % 1 === 0 ? 0 : 1)} / ${state.p1.maxHp}`;
    this.p2HpText.textContent = `HP ${state.p2.hp.toFixed(state.p2.hp % 1 === 0 ? 0 : 1)} / ${state.p2.maxHp}`;

    const p1Meter = Math.floor(state.p1.meter);
    const p2Meter = Math.floor(state.p2.meter);
    this.p1MeterFill.style.width = `${p1Meter}%`;
    this.p2MeterFill.style.width = `${p2Meter}%`;
    this.p1MeterFill.classList.toggle('full', p1Meter >= 100);
    this.p2MeterFill.classList.toggle('full', p2Meter >= 100);
    this.p1MeterText.textContent = p1Meter >= 100 ? 'OVERDRIVE READY [U]' : `OVERDRIVE ${p1Meter}%`;
    this.p2MeterText.textContent = p2Meter >= 100 ? 'OVERDRIVE READY' : `OVERDRIVE ${p2Meter}%`;

    this.p1Pips.forEach((pip, idx) => pip.classList.toggle('won', idx < state.p1RoundsWon));
    this.p2Pips.forEach((pip, idx) => pip.classList.toggle('won', idx < state.p2RoundsWon));

    this.roundText.textContent = `ROUND ${state.round} • AI:${state.aiMode}`;
    this.timerText.textContent = String(Math.ceil(state.roundTimerFrames / 60)).padStart(2, '0');

    if (state.paused) {
      this.bannerEl.textContent = 'PAUSED — PRESS [P] TO RESUME';
      this.bannerEl.className = 'callout-banner visible gold';
    } else if (this.bannerFramesLeft > 0) {
      this.bannerEl.textContent = this.bannerText;
      this.bannerEl.className = `callout-banner visible ${this.bannerTone === 'cyan' ? '' : this.bannerTone}`.trim();
    } else {
      this.bannerEl.className = 'callout-banner';
    }

    if (state.phase === 'TITLE') {
      this.modalWrap.style.display = 'block';
      this.modalTitle.textContent = 'MECHA ARENA';
      this.modalSub.textContent =
        '2.5D Deterministic 60Hz Mecha Duel • Timed 4f Parry (+25% Meter & Stagger) • 3-Hit Scaled Cancels • 8f Dash i-Frames • Best of 3';
      this.modalBtn.textContent = 'ENGAGE [ENTER]';
      this.modalBtn.dataset.mode = 'start';
    } else if (state.phase === 'MATCH_END') {
      this.modalWrap.style.display = 'block';
      this.modalTitle.textContent = `${state.matchWinner ?? 'P1'} WINS MATCH`;
      this.modalSub.textContent = `Best-of-3 Final Score: ${state.p1RoundsWon} - ${state.p2RoundsWon} • Parries Landed: ${state.p1.parriesLanded} • Press [R] for Clean Rematch`;
      this.modalBtn.textContent = 'CLEAN REMATCH [R]';
      this.modalBtn.dataset.mode = 'rematch';
    } else {
      this.modalWrap.style.display = 'none';
    }
  }
}
