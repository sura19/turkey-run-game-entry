// Turkey Run — boot and the game loop.
//
// The page owns the canvas, the clock and the screens; the world owns the
// rules and the renderer owns the pixels. Each frame the loop reads the
// input, steps the world at a fixed 1/60 s, and draws. Title runs the farm
// behind it on autopilot; play runs it for real; caught or escaped waits
// for R or a click to run again. A ?shot= query stages one fixed scene
// instead and freezes it, for the screenshots.

import { VIEW } from './config.js';
import { makeInput } from './input.js';
import { createWorld, STATUS } from './world.js';
import { createRenderer } from './render.js';
import { autopilotInput, stageShot } from './shots.js';

const STEP = 1 / 60;
const BEST_KEY = 'turkey-run-best';

/** The best score, kept in the browser when it lets us. */
function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // A browser that refuses storage still plays the game.
  }
}

/** Fit the canvas to the window, keeping the 16:9 field. */
function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

function boot() {
  const canvas = document.getElementById('game');
  const statusLine = document.getElementById('status');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || 7;

  const deviceScale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * deviceScale;
  canvas.height = VIEW.height * deviceScale;
  canvas.getContext('2d').setTransform(deviceScale, 0, 0, deviceScale, 0, 0);

  const input = makeInput(canvas);
  const world = createWorld(seed);
  const renderer = createRenderer(canvas);
  world.state.best = loadBest();

  // A screenshot scene: play the real rules forward, then hold the frame.
  const shot = params.get('shot');
  let frozen = false;
  if (shot !== null) {
    const screen = stageShot(shot, world);
    world.state.status = screen;
    frozen = true;
  } else {
    world.toTitle();
  }

  fitCanvas(canvas);
  window.addEventListener('resize', () => fitCanvas(canvas));

  // Hiding the tab pauses the run: the farmer should not catch a turkey
  // whose player looked away.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.status === STATUS.PLAY) {
      world.state.status = STATUS.PAUSED;
      announce('Paused.');
    }
  });

  // For play-testing and screenshots: the live world, one handle.
  window.__game = { world, state: world.state };

  let last = performance.now();
  let leftover = 0;
  let announced = '';

  function announce(text) {
    if (text === announced) return;
    announced = text;
    statusLine.textContent = text;
  }

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!frozen) {
      leftover += elapsed;
      let steps = 0;
      while (leftover >= STEP && steps < 5) {
        leftover -= STEP;
        steps += 1;
        const state = world.state;
        if (state.status === STATUS.TITLE) {
          world.step(STEP, autopilotInput(state));
          if (input.takeStart()) {
            input.clear();
            world.start();
            announce('Running! Jump the fences, duck the lines, grab the corn.');
          }
        } else if (state.status === STATUS.PLAY) {
          if (input.takePause()) {
            state.status = STATUS.PAUSED;
            announce('Paused.');
          } else {
            world.step(STEP, { jump: input.takeJump(), duck: input.ducking() });
            if (state.status === STATUS.OVER || state.status === STATUS.ESCAPED) {
              if (state.score > state.best) {
                state.best = state.score;
                saveBest(state.best);
              }
              announce(
                state.status === STATUS.ESCAPED
                  ? `Escaped! Score ${state.score}, ${Math.floor(state.distance)} metres. Press R to run again.`
                  : `Caught! Score ${state.score}, ${Math.floor(state.distance)} metres. Press R to run again.`,
              );
            }
          }
        } else if (state.status === STATUS.PAUSED) {
          if (input.takePause()) {
            state.status = STATUS.PLAY;
            announce('Running!');
          }
        } else if (input.takeRestart()) {
          input.clear();
          world.start();
          announce('Running! Jump the fences, duck the lines, grab the corn.');
        }
      }
      if (steps === 5) leftover = 0;
    }
    renderer.draw(world.state);
    requestAnimationFrame(frame);
  }

  announce('Turkey Run. Press Space or click to run.');
  requestAnimationFrame(frame);
}

boot();
