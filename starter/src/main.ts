import './style.css';
import { STAGE_CONFIG } from './core/frameData';
import { createMatch, resetMatch, startFight, stepMatch, togglePause } from './core/combatCore';
import { ArenaScene } from './render/arenaScene';
import { MechaRig } from './render/mechaRig';
import { VfxSystem } from './render/vfxSystem';
import { SynthAudio } from './audio/synthAudio';
import { HudView } from './ui/hudView';

const canvas = document.querySelector('#arena-canvas') as HTMLCanvasElement;
const hudRoot = document.querySelector('#hud-root') as HTMLElement;

let state = createMatch({ aiEnabled: true });

const arena = new ArenaScene(canvas);
const p1Rig = new MechaRig('P1');
const p2Rig = new MechaRig('P2');
arena.scene.add(p1Rig.root);
arena.scene.add(p2Rig.root);

const vfx = new VfxSystem(arena.scene);
const audio = new SynthAudio();

const hud = new HudView(hudRoot, {
  onStart: () => {
    audio.unlock();
    state = startFight(state);
  },
  onRematch: () => {
    audio.unlock();
    state = resetMatch(state, false);
    state = startFight(state);
  },
});

let lastTime = performance.now();
let accumulator = 0;

function animate(now: number): void {
  const frameDelta = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += frameDelta;

  while (accumulator >= STAGE_CONFIG.dt) {
    const input = hud.consumeTickInput();
    if (input.start && state.phase === 'TITLE') {
      audio.unlock();
      state = startFight(state);
    } else if (input.restart) {
      audio.unlock();
      state = resetMatch(state, false);
      state = startFight(state);
    } else if (input.pause && state.phase !== 'TITLE' && state.phase !== 'MATCH_END') {
      state = togglePause(state);
    } else {
      state = stepMatch(state, input);
      vfx.emitFromEvents(state.events);
      audio.playEvents(state.events);
    }
    accumulator -= STAGE_CONFIG.dt;
  }

  const elapsedSec = now / 1000;
  p1Rig.syncFromState(state.p1, elapsedSec);
  p2Rig.syncFromState(state.p2, elapsedSec);
  vfx.update(frameDelta);
  arena.update(state, elapsedSec);
  hud.update(state);
  arena.render();

  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
