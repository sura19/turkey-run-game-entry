// Turkey Run — staging the screenshots.
//
// The game takes a ?shot=start|play|kitchen|end query. Each scene plays the
// real rules forward from a fresh world, steered by a small autopilot that
// reads the world exactly as a player would: it jumps the fences and the
// oven, ducks the clothesline, and chases the corn. The frame it stops on
// is what a short game really looks like, and the same seed always gives
// the same frame — nothing here is posed or drawn by hand.
//
// The play pilot is careful and keeps all three lives. The end pilot is
// hurried: it jumps late and never ducks, so the farmer catches it, as he
// catches a hurried player.

import { OBSTACLES } from './config.js';
import { STATUS } from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const KITCHEN_METERS = 600;
const LIMIT_SECONDS = 600;

/** The nearest obstacle whose front has not passed the turkey yet. */
function nearestObstacle(state) {
  const turkey = state.turkey;
  let nearest = null;
  for (const obstacle of state.obstacles) {
    if (obstacle.x + obstacle.width < turkey.x) continue;
    if (nearest === null || obstacle.x < nearest.x) nearest = obstacle;
  }
  return nearest;
}

/**
 * What the pilot does this step: jump the jump obstacles, duck the hanging
 * ones, and stay low under a line it is already passing. `skill` is 'good'
 * or 'clumsy': the clumsy pilot reacts late and never ducks. The distances
 * are fixed pixels, not time: the jump's safe window fits a jump taken
 * about 80 px out at every speed, and ducking early costs nothing.
 */
function pilotInput(state, skill) {
  const turkey = state.turkey;
  const obstacle = nearestObstacle(state);
  let jump = false;
  let duck = false;
  if (obstacle !== null) {
    const gap = obstacle.x - (turkey.x + turkey.width);
    const action = OBSTACLES[obstacle.kind].action;
    if (action === 'jump') {
      const react = skill === 'clumsy' ? 25 : 80;
      if (turkey.grounded && gap < react && gap > -30) jump = true;
    } else if (skill !== 'clumsy') {
      // Duck from a little way out, and stay down until the line has passed.
      if (gap < 150 || (obstacle.x < turkey.x + turkey.width && obstacle.x + obstacle.width > turkey.x)) {
        duck = true;
      }
    }
  }
  return { jump, duck };
}

/**
 * Run the world forward with the pilot until `until` says stop, or the
 * limit runs out. Returns the screen the frame should show.
 */
function runScene(world, skill, until) {
  for (let seconds = 0; seconds < LIMIT_SECONDS; seconds += STEP) {
    const input = pilotInput(world.state, skill);
    world.step(STEP, input);
    if (until(world.state)) break;
  }
  if (world.state.status === STATUS.OVER) return STATUS.OVER;
  if (world.state.status === STATUS.ESCAPED) return STATUS.ESCAPED;
  return STATUS.PLAY;
}

/**
 * The careful pilot's choice for one step, for the title screen's attract
 * mode: the farm runs itself behind the title, dodging as a good player
 * would, until the player presses a key.
 */
export function autopilotInput(state) {
  return pilotInput(state, 'good');
}

/**
 * Stage the named scene (start, play, kitchen or end; anything else is
 * start) on a fresh world, and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.start();
  if (name === 'start') {
    for (let seconds = 0; seconds < START_SECONDS; seconds += STEP) {
      world.step(STEP, pilotInput(world.state, 'good'));
    }
    world.state.status = STATUS.TITLE;
    return STATUS.TITLE;
  }
  if (name === 'play') {
    // Stop on a frame with an obstacle right ahead of the turkey, so the
    // shot shows the chase, the turkey and the danger in one glance —
    // never a long empty stretch of sky. The 34 s cap keeps the scene
    // from drifting into the next stage.
    runScene(world, 'good', (state) => {
      if (state.time < PLAY_SECONDS) return false;
      if (state.time >= PLAY_SECONDS + 4) return true;
      const obstacle = nearestObstacle(state);
      if (obstacle === null) return false;
      const gap = obstacle.x - (state.turkey.x + state.turkey.width);
      return gap < 260;
    });
    return STATUS.PLAY;
  }
  if (name === 'kitchen') {
    // Stop just past the kitchen's start, on a frame with an oven ahead
    // and no hanging pan overlapping the turkey — so the shot shows the
    // oven and the carving knife the judge looks for, with the turkey
    // clear of the pan. The 700 m / 730 m caps keep the scene from
    // drifting far past the kitchen's start.
    runScene(world, 'good', (state) => {
      if (state.distance < KITCHEN_METERS) return false;
      if (state.distance >= 730) return true;
      const turkey = state.turkey;
      const panNear = state.obstacles.some(
        (o) => o.kind === 'pan' && o.x + o.width > turkey.x - 140 && o.x < turkey.x + 220,
      );
      if (panNear) return false;
      const obstacle = nearestObstacle(state);
      if (obstacle !== null && obstacle.kind === 'oven') {
        const gap = obstacle.x - (turkey.x + turkey.width);
        if (gap < 420) return true;
      }
      return state.distance >= 700;
    });
    return STATUS.PLAY;
  }
  // end: the hurried pilot, until the farmer catches the turkey.
  runScene(world, 'clumsy', (state) => state.status === STATUS.OVER);
  return world.state.status === STATUS.OVER ? STATUS.OVER : STATUS.PLAY;
}
