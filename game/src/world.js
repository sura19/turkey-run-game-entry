// Turkey Run — the world.
//
// Everything the game is, as plain data, plus the one function that moves it
// forward: step(). The turkey runs, jumps and ducks; obstacles and corn
// scroll in from the right; the farmer closes in on every hit; the stages
// roll from the farmyard to the garden to the kitchen; at 1000 metres the
// turkey reaches the woods and escapes. The renderer only reads this state,
// it never changes it, so a screenshot staged from a fixed seed is a frame
// a real run produces.

import {
  DODGE_POINTS,
  FARMER,
  GROUND_Y,
  OBSTACLES,
  PICKUPS,
  PX_PER_METER,
  RUN,
  SPAWN,
  SPEED,
  STAGES,
  STAGE_OBSTACLES,
  TURKEY,
  VIEW,
} from './config.js';
import { makeDie } from './random.js';

export const STATUS = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  OVER: 'over',
  ESCAPED: 'escaped',
};

/** Which stage a distance in metres belongs to. */
export function stageFor(meters) {
  let stage = 0;
  for (let index = 0; index < STAGES.length; index += 1) {
    if (meters >= STAGES[index].fromMeters) stage = index;
  }
  return stage;
}

/** A fresh turkey, standing on the ground at the left of the field. */
function freshTurkey() {
  return {
    x: TURKEY.x,
    y: GROUND_Y - TURKEY.height,
    width: TURKEY.width,
    height: TURKEY.height,
    vy: 0,
    grounded: true,
    ducking: false,
    duckTimer: 0,
    stumbleTimer: 0,
    invulnerableTimer: 0,
    runPhase: 0,
  };
}

/** A fresh run: a seeded die, no obstacles, the farmer a little behind. */
export function createWorld(seed) {
  const die = makeDie(seed);
  const state = {
    seed,
    status: STATUS.TITLE,
    time: 0,
    distance: 0,
    score: 0,
    bonus: 0,
    lives: RUN.lives,
    speedMps: SPEED.base,
    stage: 0,
    stageFlash: 0,
    turkey: freshTurkey(),
    farmerGap: FARMER.startGap,
    obstacles: [],
    pickups: [],
    particles: [],
    spawnTimer: 1.1,
    dustTimer: 0,
    flash: '',
    flashTimer: 0,
    best: 0,
    cause: '',
  };

  /** The scrolling speed in logical pixels per second. */
  function speedPx() {
    return state.speedMps * PX_PER_METER;
  }

  /** Where a duck obstacle hangs: a band at the turkey's head height. */
  function obstacleBox(kind, x) {
    const spec = OBSTACLES[kind];
    if (spec.action === 'duck') {
      return { x, y: GROUND_Y - spec.hang - spec.height, width: spec.width, height: spec.height };
    }
    return { x, y: GROUND_Y - spec.height, width: spec.width, height: spec.height };
  }

  /** Two boxes, shrunk a little at the edges, so near misses feel fair. */
  function overlaps(a, b) {
    return (
      a.x + 6 < b.x + b.width - 4 &&
      a.x + a.width - 6 > b.x + 4 &&
      a.y + 4 < b.y + b.height - 2 &&
      a.y + a.height - 4 > b.y + 2
    );
  }

  /** A burst of feathers, dust or sparkles at a point. */
  function burst(x, y, count, colors, speed, up) {
    for (let index = 0; index < count; index += 1) {
      state.particles.push({
        x: x + die.range(-8, 8),
        y: y + die.range(-8, 8),
        vx: die.range(-speed, speed),
        vy: die.range(-up, up * 0.4),
        life: die.range(0.35, 0.8),
        maxLife: 0.8,
        size: die.range(3, 7),
        color: die.pick(colors),
      });
    }
  }

  /** Put one obstacle just past the right edge, with its pickup if it earns one. */
  function spawnObstacle() {
    const kinds = STAGE_OBSTACLES[state.stage];
    const kind = die.pick(kinds);
    const spec = OBSTACLES[kind];
    const x = VIEW.width + 30;
    const obstacle = { kind, ...obstacleBox(kind, x), passed: false };
    state.obstacles.push(obstacle);
    if (die.chance(SPAWN.pickupOverObstacle) && spec.action === 'jump') {
      state.pickups.push({
        kind: 'corn',
        x: x + spec.width / 2,
        y: obstacle.y - 52,
        radius: PICKUPS.corn.radius,
        taken: false,
        bob: die.range(0, Math.PI * 2),
      });
    }
    return obstacle;
  }

  /** A line of three corn cobs arcing through the air, for a jumping grab. */
  function spawnPickupLine() {
    const baseX = VIEW.width + 30;
    const heights = [GROUND_Y - 70, GROUND_Y - 130, GROUND_Y - 70];
    for (let index = 0; index < 3; index += 1) {
      state.pickups.push({
        kind: 'corn',
        x: baseX + index * 46,
        y: heights[index],
        radius: PICKUPS.corn.radius,
        taken: false,
        bob: index * 0.9,
      });
    }
  }

  /** A golden feather, high up: only a well-timed jump reaches it. */
  function spawnFeather() {
    state.pickups.push({
      kind: 'feather',
      x: VIEW.width + 30,
      y: GROUND_Y - 165,
      radius: PICKUPS.feather.radius,
      taken: false,
      bob: 0,
    });
  }

  /** Decide what comes next: an obstacle, a pickup line, or a feather. */
  function spawnNext() {
    const roll = die.float();
    if (roll < 0.12) spawnFeather();
    else if (roll < 0.12 + SPAWN.pickupLine) spawnPickupLine();
    else spawnObstacle();
    const gap = Math.max(
      SPAWN.gapMinSeconds,
      SPAWN.gapSeconds - state.distance * SPAWN.gapPerMeter,
    );
    state.spawnTimer = gap * die.range(0.9, 1.25);
  }

  /** Move the turkey: jump, duck, fall, and run in place. */
  function stepTurkey(dt, input) {
    const turkey = state.turkey;
    if (input.jump && turkey.grounded && turkey.stumbleTimer <= 0) {
      turkey.vy = TURKEY.jumpVelocity;
      turkey.grounded = false;
      turkey.ducking = false;
    }
    if (input.duck && turkey.grounded) {
      turkey.ducking = true;
      turkey.duckTimer = TURKEY.duckSeconds;
    }
    if (turkey.duckTimer > 0) {
      turkey.duckTimer -= dt;
      if (turkey.duckTimer <= 0) turkey.ducking = false;
    }
    if (!turkey.grounded && input.duck) turkey.vy += TURKEY.gravity * dt;
    turkey.vy += TURKEY.gravity * dt;
    turkey.y += turkey.vy * dt;
    const height = turkey.ducking ? TURKEY.duckHeight : TURKEY.height;
    turkey.height = height;
    if (turkey.y + height >= GROUND_Y) {
      turkey.y = GROUND_Y - height;
      turkey.vy = 0;
      turkey.grounded = true;
    }
    if (turkey.stumbleTimer > 0) turkey.stumbleTimer -= dt;
    if (turkey.invulnerableTimer > 0) turkey.invulnerableTimer -= dt;
    turkey.runPhase += dt * (turkey.grounded ? state.speedMps * 1.6 : 2);
  }

  /** Check the turkey against every obstacle and pickup on screen. */
  function stepCollisions(events) {
    const turkey = state.turkey;
    const box = { x: turkey.x, y: turkey.y, width: turkey.width, height: turkey.height };
    for (const obstacle of state.obstacles) {
      if (!obstacle.passed && obstacle.x + obstacle.width < turkey.x) {
        obstacle.passed = true;
        state.bonus += DODGE_POINTS;
        events.push({ type: 'dodge', points: DODGE_POINTS });
      }
      if (turkey.invulnerableTimer > 0) continue;
      if (overlaps(box, obstacle)) {
        obstacle.passed = true;
        state.lives -= 1;
        turkey.stumbleTimer = RUN.stumbleSeconds;
        turkey.invulnerableTimer = RUN.invulnerableSeconds;
        state.farmerGap = Math.max(30, state.farmerGap - FARMER.closeOnHit);
        state.flash = state.lives > 0 ? 'OUCH!' : 'CAUGHT!';
        state.flashTimer = 1.1;
        burst(turkey.x + 30, turkey.y + 20, 14, ['#d9a441', '#8b5a2b', '#c96f2e'], 160, 220);
        events.push({ type: 'hit', lives: state.lives });
        if (state.lives <= 0) {
          state.status = STATUS.OVER;
          state.cause = `caught by the farmer after ${Math.floor(state.distance)} m`;
          events.push({ type: 'caught' });
        }
      }
    }
    for (const pickup of state.pickups) {
      if (pickup.taken) continue;
      const dx = pickup.x - (turkey.x + turkey.width / 2);
      const dy = pickup.y - (turkey.y + turkey.height / 2);
      const reach = pickup.radius + 26;
      if (dx * dx + dy * dy < reach * reach) {
        pickup.taken = true;
        const points = PICKUPS[pickup.kind].points;
        state.bonus += points;
        state.flash = `+${points}`;
        state.flashTimer = 0.8;
        burst(pickup.x, pickup.y, 10, ['#ffd94a', '#fff3c4', '#e8a33d'], 90, 140);
        events.push({ type: 'pickup', kind: pickup.kind, points });
      }
    }
  }

  /** One frame of the run. Returns the events of the frame. */
  function step(dt, input) {
    const events = [];
    if (state.status !== STATUS.PLAY && state.status !== STATUS.TITLE) return events;
    const safe = Math.min(dt, 1 / 30);
    state.time += safe;

    // The turkey's speed grows with distance, and the stages roll on.
    state.speedMps = Math.min(SPEED.max, SPEED.base + state.distance * SPEED.perMeter);
    const stage = stageFor(state.distance);
    if (stage !== state.stage) {
      state.stage = stage;
      state.stageFlash = 2.2;
      events.push({ type: 'stage', name: STAGES[stage].name });
    }
    if (state.stageFlash > 0) state.stageFlash -= safe;
    if (state.flashTimer > 0) state.flashTimer -= safe;

    stepTurkey(safe, input);

    // The world scrolls left; the farmer recovers while the run is clean.
    const px = speedPx() * (state.turkey.stumbleTimer > 0 ? 0.55 : 1);
    state.distance += (px / PX_PER_METER) * safe;
    state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.recoverPerSecond * safe);

    state.spawnTimer -= safe;
    if (state.spawnTimer <= 0) spawnNext();
    for (const obstacle of state.obstacles) {
      obstacle.x -= px * safe;
      if (obstacle.kind === 'knife') obstacle.x -= OBSTACLES.knife.slide * safe;
    }
    for (const pickup of state.pickups) {
      pickup.x -= px * safe;
      pickup.bob += safe * 3;
    }
    state.obstacles = state.obstacles.filter((o) => o.x + o.width > -80);
    state.pickups = state.pickups.filter((p) => !p.taken && p.x > -40);

    // Dust at the turkey's feet while it runs on the ground.
    state.dustTimer -= safe;
    if (state.turkey.grounded && state.dustTimer <= 0) {
      state.dustTimer = 0.14;
      state.particles.push({
        x: state.turkey.x + 8,
        y: GROUND_Y - 4,
        vx: -px * 0.25,
        vy: -die.range(10, 40),
        life: 0.5,
        maxLife: 0.5,
        size: die.range(3, 6),
        color: '#d9c39a',
      });
    }
    for (const particle of state.particles) {
      particle.x += particle.vx * safe;
      particle.y += particle.vy * safe;
      particle.vy += 300 * safe;
      particle.life -= safe;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    if (state.status === STATUS.PLAY) stepCollisions(events);
    state.score = Math.floor(state.distance) * 10 + state.bonus;

    if (state.status === STATUS.PLAY && state.distance >= RUN.escapeMeters) {
      state.status = STATUS.ESCAPED;
      state.cause = `escaped to the woods after ${RUN.escapeMeters} m`;
      events.push({ type: 'escaped' });
    }
    return events;
  }

  /** A fresh run, ready to play. */
  function start() {
    const keepBest = state.best;
    const keepSeed = state.seed;
    Object.assign(state, {
      status: STATUS.PLAY,
      time: 0,
      distance: 0,
      score: 0,
      bonus: 0,
      lives: RUN.lives,
      speedMps: SPEED.base,
      stage: 0,
      stageFlash: 0,
      turkey: freshTurkey(),
      farmerGap: FARMER.startGap,
      obstacles: [],
      pickups: [],
      particles: [],
      spawnTimer: 1.1,
      dustTimer: 0,
      flash: '',
      flashTimer: 0,
      best: keepBest,
      cause: '',
    });
    state.seed = keepSeed;
  }

  /** Back to the title screen, with the farm running behind it. */
  function toTitle() {
    start();
    state.status = STATUS.TITLE;
    state.lives = RUN.lives;
  }

  return { state, step, start, toTitle, stageFor };
}
