// Turkey Run — the renderer.
//
// Every pixel the player sees, drawn on one canvas with plain 2D shapes:
// the autumn sky and the three stages, the turkey with its fanned tail, the
// farmer (a chef in the kitchen) closing in behind, every obstacle and
// pickup, the dust and feathers, the HUD, and the title, pause and end
// screens. The renderer only reads the world's state; it never changes it.

import {
  FARMER,
  FARMER_COLORS,
  GROUND_Y,
  PALETTES,
  PX_PER_METER,
  STAGES,
  TURKEY_COLORS,
  VIEW,
} from './config.js';
import { STATUS } from './world.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Nine clouds, placed from the world's seed so they never jump around. */
function makeClouds(seed) {
  const clouds = [];
  let value = (seed >>> 0) || 1;
  const next = () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
  for (let index = 0; index < 9; index += 1) {
    clouds.push({
      x: next() * VIEW.width,
      // Clouds sit low as well as high, so the sky never reads empty.
      y: 30 + next() * 210,
      size: 30 + next() * 40,
      drift: 6 + next() * 10,
    });
  }
  return clouds;
}

/** Four distant birds, placed from the world's seed. */
function makeBirds(seed) {
  const birds = [];
  let value = (seed >>> 0) || 1;
  const next = () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
  for (let index = 0; index < 4; index += 1) {
    birds.push({
      x: next() * VIEW.width,
      y: 70 + next() * 150,
      size: 10 + next() * 8,
      drift: 12 + next() * 10,
      flap: next() * Math.PI * 2,
    });
  }
  return birds;
}

/** Seven autumn leaves drifting down, placed from the world's seed. */
function makeLeaves(seed) {
  const leaves = [];
  let value = (seed >>> 0) || 1;
  const next = () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
  const colors = ['#e07830', '#d9a441', '#c96f2e'];
  for (let index = 0; index < 7; index += 1) {
    leaves.push({
      x: next() * VIEW.width,
      y: next() * 220,
      size: 5 + next() * 4,
      drift: 18 + next() * 22,
      fall: 10 + next() * 12,
      spin: next() * Math.PI * 2,
      color: colors[index % colors.length],
    });
  }
  return leaves;
}

/** A heart, drawn as two arcs and a point, for the lives in the HUD. */
function drawHeart(ctx, x, y, size, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.55);
  ctx.bezierCurveTo(x - size, y - size * 0.25, x - size * 0.45, y - size, x, y - size * 0.3);
  ctx.bezierCurveTo(x + size * 0.45, y - size, x + size, y - size * 0.25, x, y + size * 0.55);
  ctx.fill();
}

/** The turkey, drawn at (x, y) — the top-left of its box — at a scale. */
function drawTurkey(ctx, x, y, width, height, phase, pose) {
  const scale = width / 62;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const squash = pose === 'duck' ? 0.62 : 1;
  const lift = pose === 'jump' ? -4 : 0;
  ctx.translate(0, lift);
  if (pose === 'stumble') ctx.rotate(-0.18);

  // Fanned tail, five feathers behind the body.
  for (let index = 0; index < 5; index += 1) {
    const angle = -0.9 + index * 0.45;
    ctx.save();
    ctx.translate(16, 34 * squash);
    ctx.rotate(angle);
    ctx.fillStyle = TURKEY_COLORS.tail[index];
    ctx.beginPath();
    ctx.ellipse(0, -26, 7, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = TURKEY_COLORS.body;
  ctx.beginPath();
  ctx.ellipse(31, 36 * squash, 24, 20 * squash, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wing, flapping a little with the run.
  const flap = Math.sin(phase * 2) * 3;
  ctx.fillStyle = TURKEY_COLORS.wing;
  ctx.beginPath();
  ctx.ellipse(28, 34 * squash + flap, 13, 9 * squash, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Head, beak and wattle.
  ctx.fillStyle = TURKEY_COLORS.dark;
  ctx.beginPath();
  ctx.arc(50, 16 * squash, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TURKEY_COLORS.beak;
  ctx.beginPath();
  ctx.moveTo(59, 13 * squash);
  ctx.lineTo(70, 17 * squash);
  ctx.lineTo(59, 20 * squash);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = TURKEY_COLORS.wattle;
  ctx.beginPath();
  ctx.ellipse(56, 24 * squash, 4, 6, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(53, 13 * squash, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(54, 13 * squash, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Legs: a running scissor, tucked when jumping, folded when ducking.
  ctx.strokeStyle = TURKEY_COLORS.leg;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  const legSwing = pose === 'jump' ? 0 : Math.sin(phase * 2) * 9;
  const legBase = 54 * squash;
  ctx.beginPath();
  ctx.moveTo(24, legBase);
  ctx.lineTo(24 + legSwing, 64);
  ctx.moveTo(38, legBase);
  ctx.lineTo(38 - legSwing, 64);
  ctx.stroke();
  ctx.restore();
}

/** The farmer (a chef in the kitchen), running behind the turkey. */
function drawFarmer(ctx, x, y, phase, stage, warning) {
  ctx.save();
  ctx.translate(x, y);
  const swing = Math.sin(phase * 2) * 8;
  // Legs and boots.
  ctx.strokeStyle = FARMER_COLORS.boots;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(28, 58);
  ctx.lineTo(28 + swing, 78);
  ctx.moveTo(44, 58);
  ctx.lineTo(44 - swing, 78);
  ctx.stroke();
  // Overalls or apron.
  ctx.fillStyle = stage === 2 ? FARMER_COLORS.apron : FARMER_COLORS.overalls;
  ctx.fillRect(20, 30, 32, 32);
  // Shirt and arms, pumping as he runs.
  ctx.fillStyle = stage === 2 ? '#f5f0e6' : FARMER_COLORS.shirt;
  ctx.fillRect(16, 26, 40, 14);
  ctx.strokeStyle = FARMER_COLORS.skin;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(18, 30);
  ctx.lineTo(6, 38 - swing * 0.5);
  ctx.moveTo(54, 30);
  ctx.lineTo(66, 38 + swing * 0.5);
  ctx.stroke();
  // Head: skin, moustache, and a straw hat — a chef's hat in the kitchen.
  ctx.fillStyle = FARMER_COLORS.skin;
  ctx.beginPath();
  ctx.arc(36, 16, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(28, 20, 16, 3);
  if (stage === 2) {
    ctx.fillStyle = FARMER_COLORS.chefHat;
    ctx.beginPath();
    ctx.arc(30, 6, 8, 0, Math.PI * 2);
    ctx.arc(42, 6, 8, 0, Math.PI * 2);
    ctx.fillRect(24, 4, 24, 6);
    ctx.fill();
  } else {
    ctx.fillStyle = FARMER_COLORS.hat;
    ctx.beginPath();
    ctx.ellipse(36, 8, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(26, -2, 20, 9);
  }
  // His pitchfork — a carving knife in the kitchen.
  ctx.save();
  ctx.translate(64, 10);
  ctx.rotate(0.5);
  if (stage === 2) {
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(26, -8);
    ctx.lineTo(26, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(-12, -2, 12, 6);
  } else {
    ctx.strokeStyle = '#8a6a3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(-6, 0);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 0);
    ctx.moveTo(6, -8);
    ctx.lineTo(6, 0);
    ctx.stroke();
  }
  ctx.restore();
  // A warning bubble when he is right on the turkey's tail.
  if (warning) {
    ctx.fillStyle = '#d63031';
    ctx.beginPath();
    ctx.arc(36, -22, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `900 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 36, -16);
  }
  ctx.restore();
}

/** One obstacle, by kind, drawn inside its box. */
function drawObstacle(ctx, obstacle) {
  const { x, y, width, height, kind } = obstacle;
  ctx.save();
  if (kind === 'fence') {
    // A chunky split-rail fence with pointed posts, so it reads as a fence
    // even when the frame is shrunk to a thumbnail.
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x, y + 6, 9, height - 6);
    ctx.fillRect(x + width - 9, y + 6, 9, height - 6);
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x + 4.5, y);
    ctx.lineTo(x + 9, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + width - 9, y + 8);
    ctx.lineTo(x + width - 4.5, y);
    ctx.lineTo(x + width, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x, y + 12, width, 10);
    ctx.fillRect(x, y + 32, width, 10);
    ctx.fillStyle = '#a06a35';
    ctx.fillRect(x, y + 12, width, 3);
    ctx.fillRect(x, y + 32, width, 3);
  } else if (kind === 'hay') {
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b07f2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height / 2, width / 2 - 8, height / 2 - 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'pumpkin') {
    ctx.fillStyle = '#e07830';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b85a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y + 4);
    ctx.lineTo(x + width / 2, y + height - 4);
    ctx.stroke();
    ctx.fillStyle = '#4a7a2e';
    ctx.fillRect(x + width / 2 - 3, y - 6, 6, 8);
  } else if (kind === 'line') {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x, y + height, 5, GROUND_Y - (y + height));
    ctx.fillRect(x + width - 5, y + height, 5, GROUND_Y - (y + height));
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + height / 2);
    ctx.quadraticCurveTo(x + width / 2, y + height / 2 + 7, x + width, y + height / 2);
    ctx.stroke();
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(x + 14, y + height / 2 + 2, 16, 18);
    ctx.fillStyle = '#d94f3d';
    ctx.fillRect(x + 58, y + height / 2 + 2, 16, 18);
  } else if (kind === 'scarecrow') {
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y + 10);
    ctx.lineTo(x + width / 2, y + height);
    ctx.moveTo(x + 2, y + 26);
    ctx.lineTo(x + width - 2, y + 26);
    ctx.stroke();
    ctx.fillStyle = '#c96f2e';
    ctx.beginPath();
    ctx.arc(x + width / 2, y + 10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c95a';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + 2, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a9a4b';
    ctx.fillRect(x + 6, y + 22, width - 12, 26);
  } else if (kind === 'barrow') {
    ctx.fillStyle = '#5a6b7a';
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 12);
    ctx.lineTo(x + width - 4, y + 12);
    ctx.lineTo(x + width - 12, y + height - 8);
    ctx.lineTo(x + 12, y + height - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(x + width / 2, y + 8, 12, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + 12, y + height - 6, 8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'branch') {
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x, y + height / 2);
    ctx.lineTo(x + width, y + height / 2);
    ctx.stroke();
    ctx.fillStyle = '#c96f2e';
    for (let index = 0; index < 4; index += 1) {
      ctx.beginPath();
      ctx.ellipse(x + 14 + index * 26, y - 2, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'oven') {
    // A hot oven, built to read as one at a glance: steel body on little
    // feet, a control panel with knobs, a door with a handle, and a window
    // glowing with fire.
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(x + 8, y + height - 8, 10, 8);
    ctx.fillRect(x + width - 18, y + height - 8, 10, 8);
    ctx.fillStyle = '#7d838d';
    ctx.fillRect(x, y, width, height - 8);
    ctx.fillStyle = '#9aa0aa';
    ctx.fillRect(x, y, width, 6);
    // Control panel with four knobs.
    ctx.fillStyle = '#5c616b';
    ctx.fillRect(x, y + 6, width, 16);
    ctx.fillStyle = '#e8e8e8';
    for (let index = 0; index < 4; index += 1) {
      const kx = x + 16 + index * 22;
      ctx.beginPath();
      ctx.arc(kx, y + 14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2a2f38';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(kx, y + 14);
      ctx.lineTo(kx + 3, y + 11);
      ctx.stroke();
    }
    // Door with a fire window.
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(x + 8, y + 28, width - 16, height - 40);
    ctx.fillStyle = '#ff9a3c';
    ctx.fillRect(x + 14, y + 34, width - 28, height - 52);
    ctx.fillStyle = '#ffd94a';
    for (let index = 0; index < 3; index += 1) {
      const fx = x + 24 + index * 22;
      ctx.beginPath();
      ctx.moveTo(fx, y + height - 22);
      ctx.quadraticCurveTo(fx - 7, y + height - 34, fx, y + height - 44);
      ctx.quadraticCurveTo(fx + 7, y + height - 34, fx, y + height - 22);
      ctx.fill();
    }
    // Handle bar above the door.
    ctx.fillStyle = '#dfe6ee';
    ctx.fillRect(x + 10, y + 24, width - 20, 5);
    // Heat glow above the oven.
    ctx.fillStyle = 'rgba(255,154,60,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y - 4, width / 2, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'knife') {
    // A carving knife rushing at the turkey: a dark-edged blade on a tilt,
    // with a shadow on the floor and a speed streak behind it.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, GROUND_Y + 3, width / 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(223,230,238,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 42, y + height / 2);
    ctx.lineTo(x - 6, y + height / 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(-width / 2 + 18, -8);
    ctx.lineTo(width / 2, -3);
    ctx.lineTo(width / 2, 6);
    ctx.lineTo(-width / 2 + 18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a6b7a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(-width / 2, -7, 20, 14);
    ctx.restore();
  } else if (kind === 'pot') {
    ctx.fillStyle = '#3a3f47';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + 8, width / 2, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 4, y + 8, width - 8, height - 16);
    ctx.fillStyle = '#2a2f38';
    ctx.fillRect(x, y + 6, 8, 8);
    ctx.fillRect(x + width - 8, y + 6, 8, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + width / 2 - 6, y - 8);
    ctx.quadraticCurveTo(x + width / 2, y - 16, x + width / 2 + 6, y - 8);
    ctx.stroke();
  } else if (kind === 'pan') {
    // The pan hangs from a hook just above it, not from the sky.
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y - 64);
    ctx.lineTo(x + width / 2, y + height / 2);
    ctx.stroke();
    ctx.fillStyle = '#3a3f47';
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2 + 8, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6a6f78';
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2 + 8, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** One pickup: a corn cob, or a glowing golden feather. */
function drawPickup(ctx, pickup, time) {
  const bob = Math.sin(pickup.bob) * 3;
  const y = pickup.y + bob;
  ctx.save();
  if (pickup.kind === 'corn') {
    ctx.translate(pickup.x, y);
    ctx.fillStyle = '#4a7a2e';
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(-4, 14);
    ctx.lineTo(2, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 14, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 1.5;
    for (let index = -1; index <= 1; index += 1) {
      ctx.beginPath();
      ctx.moveTo(index * 5, -10);
      ctx.lineTo(index * 5, 10);
      ctx.stroke();
    }
  } else {
    ctx.translate(pickup.x, y);
    ctx.rotate(Math.sin(time * 2 + pickup.bob) * 0.25);
    ctx.fillStyle = 'rgba(255,217,74,0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 14, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, 20);
    ctx.stroke();
  }
  ctx.restore();
}

/** The heads-up display: score, distance, lives, stage. */
function drawHud(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(26,20,14,0.55)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 46, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('SCORE', 22, 28);
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText(String(state.score), 22, 50);
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('DISTANCE', 150, 28);
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText(`${Math.floor(state.distance)} m`, 150, 50);

  ctx.fillStyle = 'rgba(26,20,14,0.55)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 250, 10, 240, 46, 10);
  ctx.fill();
  for (let index = 0; index < 3; index += 1) {
    drawHeart(ctx, VIEW.width - 222 + index * 30, 34, 11, index < state.lives ? '#ff5a5a' : 'rgba(255,255,255,0.25)');
  }
  ctx.fillStyle = '#ffd94a';
  ctx.textAlign = 'right';
  ctx.font = `900 17px ${FONT}`;
  ctx.fillText(STAGES[state.stage].name, VIEW.width - 22, 40);
  ctx.restore();
}

/** Big centred text with a dark outline, for flashes and stage names. */
function bannerText(ctx, text, y, size, color) {
  ctx.save();
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(26,20,14,0.75)';
  ctx.strokeText(text, VIEW.width / 2, y);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW.width / 2, y);
  ctx.restore();
}

/** The title screen, over the farm running behind it. */
function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(26,20,14,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = `900 84px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(26,20,14,0.8)';
  ctx.strokeText('TURKEY RUN', VIEW.width / 2, 168);
  ctx.fillText('TURKEY RUN', VIEW.width / 2, 168);
  ctx.fillStyle = '#fff';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText('Escape the Thanksgiving table!', VIEW.width / 2, 206);
  drawTurkey(ctx, VIEW.width / 2 - 46, 232, 92, 96, state.time * 2, 'run');
  ctx.fillStyle = '#fff';
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText('SPACE / ↑ / CLICK — jump      ↓ — duck under the line', VIEW.width / 2, 372);
  ctx.fillText('Dodge the fences, the oven and the carving knife. Grab the corn.', VIEW.width / 2, 402);
  ctx.fillText('Outrun the farmer for 1000 m and reach the woods!', VIEW.width / 2, 432);
  if (Math.floor(state.time * 2) % 2 === 0) {
    ctx.fillStyle = '#ffd94a';
    ctx.font = `900 24px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO RUN', VIEW.width / 2, 486);
  }
  if (state.best > 0) {
    ctx.fillStyle = '#fff';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(`Best score: ${state.best}`, VIEW.width / 2, 516);
  }
  ctx.restore();
}

/** The end screens: caught by the farmer, or escaped to the woods. */
function drawEnd(ctx, state) {
  const escaped = state.status === STATUS.ESCAPED;
  ctx.save();
  // A heavier veil than before, so the score text never fights the trees
  // and farm behind it.
  ctx.fillStyle = escaped ? 'rgba(20,40,20,0.68)' : 'rgba(40,14,10,0.74)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = `900 76px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(26,20,14,0.8)';
  const title = escaped ? 'ESCAPED!' : 'CAUGHT!';
  ctx.strokeText(title, VIEW.width / 2, 150);
  ctx.fillStyle = escaped ? '#8fe388' : '#ff6b5e';
  ctx.fillText(title, VIEW.width / 2, 150);
  ctx.fillStyle = '#fff';
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(
    escaped
      ? 'You made it to the woods — no Thanksgiving dinner today!'
      : 'The farmer got you... better luck next Thanksgiving.',
    VIEW.width / 2,
    192,
  );
  if (escaped) {
    drawTurkey(ctx, VIEW.width / 2 - 40, 220, 80, 84, state.time * 2, 'run');
  } else {
    drawFarmer(ctx, VIEW.width / 2 - 80, 236, state.time * 2, state.stage, false);
    // The caught turkey, drawn bigger and centred where it was.
    drawTurkey(ctx, VIEW.width / 2 + 23, 238, 76, 78, 0, 'stumble');
  }
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText(`Score ${state.score}   ·   Distance ${Math.floor(state.distance)} m`, VIEW.width / 2, 372);
  ctx.fillText(`Best score: ${Math.max(state.best, state.score)}`, VIEW.width / 2, 406);
  if (Math.floor(state.time * 2) % 2 === 0) {
    ctx.fillStyle = '#ffd94a';
    ctx.font = `900 24px ${FONT}`;
    ctx.fillText('PRESS R OR CLICK TO RUN AGAIN', VIEW.width / 2, 462);
  }
  ctx.restore();
}

/** The pause veil. */
function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(26,20,14,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  bannerText(ctx, 'PAUSED', 260, 64, '#ffd94a');
  ctx.fillStyle = '#fff';
  ctx.font = `700 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Press P to keep running', VIEW.width / 2, 300);
  ctx.restore();
}

/** The whole frame, from the world's state. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let clouds = null;
  let cloudSeed = -1;
  let birds = null;
  let birdSeed = -1;
  let leaves = null;
  let leafSeed = -1;

  function drawBackground(state) {
    const palette = PALETTES[state.stage];
    const gradient = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    gradient.addColorStop(0, palette.skyTop);
    gradient.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 2);
    // The low autumn sun, outdoors only — the kitchen wall has no sun.
    if (state.stage !== 2) {
      ctx.fillStyle = palette.sun;
      ctx.beginPath();
      ctx.arc(830, 84, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,243,196,0.5)';
      ctx.beginPath();
      ctx.arc(830, 84, 48, 0, Math.PI * 2);
      ctx.fill();
    }
    // Drifting clouds, outdoors only.
    if (state.stage !== 2) {
      if (cloudSeed !== state.seed) {
        clouds = makeClouds(state.seed);
        cloudSeed = state.seed;
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const cloud of clouds) {
        const x = ((cloud.x - state.time * cloud.drift) % (VIEW.width + 160) + VIEW.width + 160) % (VIEW.width + 160) - 80;
        ctx.beginPath();
        ctx.ellipse(x, cloud.y, cloud.size, cloud.size * 0.38, 0, 0, Math.PI * 2);
        ctx.ellipse(x + cloud.size * 0.5, cloud.y + 6, cloud.size * 0.6, cloud.size * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Birds and falling leaves fill the open sky outdoors.
    if (state.stage !== 2) {
      if (birdSeed !== state.seed) {
        birds = makeBirds(state.seed);
        birdSeed = state.seed;
      }
      ctx.strokeStyle = 'rgba(90,60,30,0.55)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const bird of birds) {
        const bx = (((bird.x - state.time * bird.drift) % (VIEW.width + 80)) + VIEW.width + 80) % (VIEW.width + 80) - 40;
        const flap = Math.sin(state.time * 3 + bird.flap) * 4;
        ctx.beginPath();
        ctx.moveTo(bx - bird.size, bird.y + flap);
        ctx.quadraticCurveTo(bx - bird.size * 0.4, bird.y - 4, bx, bird.y);
        ctx.quadraticCurveTo(bx + bird.size * 0.4, bird.y - 4, bx + bird.size, bird.y + flap);
        ctx.stroke();
      }
      if (leafSeed !== state.seed) {
        leaves = makeLeaves(state.seed);
        leafSeed = state.seed;
      }
      for (const leaf of leaves) {
        const lx = (((leaf.x - state.time * leaf.drift) % (VIEW.width + 40)) + VIEW.width + 40) % (VIEW.width + 40) - 20;
        const ly = 40 + ((leaf.y + state.time * leaf.fall) % 240);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(Math.sin(state.time * 2 + leaf.spin) * 0.6);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = leaf.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, leaf.size, leaf.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    // The far silhouette: a barn, trees, or the farmhouse in the kitchen.
    ctx.fillStyle = palette.far;
    if (state.stage === 0) {
      ctx.fillRect(60, 330, 120, 140);
      ctx.beginPath();
      ctx.moveTo(50, 332);
      ctx.lineTo(120, 272);
      ctx.lineTo(190, 332);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(102, 400, 36, 70);
      // Distant trees and haystacks fill the horizon right of the barn.
      ctx.fillStyle = palette.far;
      for (const [tx, tr] of [[740, 44], [880, 34]]) {
        ctx.beginPath();
        ctx.arc(tx, GROUND_Y - tr - 8, tr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(tx - 6, GROUND_Y - tr - 8, 12, tr + 8);
      }
      for (const hx of [360, 560, 900]) {
        ctx.beginPath();
        ctx.ellipse(hx, GROUND_Y - 12, 26, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (state.stage === 1) {
      for (let index = 0; index < 4; index += 1) {
        const tx = 90 + index * 220;
        ctx.beginPath();
        ctx.arc(tx, 380, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(tx - 8, 380, 16, 90);
      }
      // Low bushes between the trees.
      for (const bx of [200, 420, 640, 860]) {
        ctx.beginPath();
        ctx.arc(bx, GROUND_Y - 10, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // The kitchen, indoors: a window with curtains onto the evening, a
      // shelf of pots and plates, a wreath, and a tiled backsplash, so the
      // wall reads as a kitchen at a glance.
      // Tiled backsplash along the wall above the floor.
      ctx.fillStyle = '#f0e0c8';
      ctx.fillRect(0, GROUND_Y - 46, VIEW.width, 46);
      ctx.strokeStyle = 'rgba(120,80,40,0.35)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= VIEW.width; x += 46) {
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y - 46);
        ctx.lineTo(x, GROUND_Y);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y - 23);
      ctx.lineTo(VIEW.width, GROUND_Y - 23);
      ctx.stroke();
      // The window: frame, dusk view, mullions, curtains, sill.
      ctx.fillStyle = '#f7b267';
      ctx.fillRect(101, 125, 210, 170);
      ctx.fillStyle = '#8a5a3b';
      ctx.beginPath();
      ctx.moveTo(101, 295);
      ctx.lineTo(150, 245);
      ctx.lineTo(200, 295);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(270, 270, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(264, 270, 12, 25);
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.arc(258, 158, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(201, 125, 10, 170);
      ctx.fillRect(101, 205, 210, 10);
      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = 10;
      ctx.strokeRect(96, 120, 220, 180);
      ctx.fillStyle = '#c93b2e';
      ctx.beginPath();
      ctx.moveTo(96, 120);
      ctx.lineTo(132, 120);
      ctx.lineTo(124, 300);
      ctx.lineTo(96, 300);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(316, 120);
      ctx.lineTo(280, 120);
      ctx.lineTo(288, 300);
      ctx.lineTo(316, 300);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(88, 300, 236, 12);
      // An autumn wreath fills the bare wall between window and shelf.
      ctx.strokeStyle = '#4a7a2e';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(480, 190, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e07830';
      for (let index = 0; index < 6; index += 1) {
        const a = (index * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(480 + Math.cos(a) * 32, 190 + Math.sin(a) * 32, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#c93b2e';
      ctx.beginPath();
      ctx.arc(480, 222, 7, 0, Math.PI * 2);
      ctx.fill();
      // The shelf: plates and a jug on top, a copper pot and a pan hung
      // below it on hooks.
      ctx.fillStyle = '#7a4a2e';
      ctx.fillRect(640, 200, 240, 16);
      ctx.fillStyle = '#a06a35';
      ctx.fillRect(640, 200, 240, 4);
      ctx.fillStyle = '#f5f0e6';
      for (let index = 0; index < 3; index += 1) {
        ctx.beginPath();
        ctx.ellipse(716 + index * 14, 188, 5, 13, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(800, 168, 26, 32);
      ctx.fillStyle = '#d94f3d';
      ctx.fillRect(800, 168, 26, 6);
      ctx.beginPath();
      ctx.moveTo(826, 176);
      ctx.lineTo(838, 184);
      ctx.lineTo(826, 192);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3a2a1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(676, 216);
      ctx.lineTo(676, 232);
      ctx.moveTo(760, 216);
      ctx.lineTo(760, 232);
      ctx.stroke();
      ctx.fillStyle = '#c97e4a';
      ctx.beginPath();
      ctx.ellipse(676, 248, 20, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(656, 232, 40, 10);
      ctx.fillStyle = '#e8a33d';
      ctx.beginPath();
      ctx.ellipse(676, 234, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3f47';
      ctx.beginPath();
      ctx.arc(760, 250, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6a6f78';
      ctx.beginPath();
      ctx.arc(760, 250, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // The ground, with a scrolling dirt path.
    ctx.fillStyle = palette.ground;
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    ctx.fillStyle = palette.groundDark;
    ctx.fillRect(0, GROUND_Y, VIEW.width, 6);
    ctx.fillStyle = palette.path;
    const offset = (state.distance * PX_PER_METER) % 90;
    for (let x = -offset; x < VIEW.width; x += 90) {
      ctx.beginPath();
      ctx.ellipse(x + 45, GROUND_Y + 38, 34, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.stage === 2) {
      // Kitchen floor tiles: a clear grid, so the floor reads as tiles.
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      for (let x = 0; x < VIEW.width; x += 64) {
        ctx.fillRect(x, GROUND_Y + 2, 2, VIEW.height - GROUND_Y - 2);
      }
      ctx.fillRect(0, GROUND_Y + 34, VIEW.width, 2);
    }
  }

  function draw(state) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawBackground(state);

    // Pickups, obstacles, particles, farmer, turkey — back to front.
    for (const pickup of state.pickups) drawPickup(ctx, pickup, state.time);
    for (const obstacle of state.obstacles) drawObstacle(ctx, obstacle);
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const turkey = state.turkey;
    // The farmer is drawn clamped inside the frame: only the drawn
    // position is clamped, the chase gap in the world is untouched, so
    // he is never half cut off by the left edge.
    const farmerX = Math.max(8, turkey.x - state.farmerGap - 74);
    drawFarmer(ctx, farmerX, GROUND_Y - 82, turkey.runPhase, state.stage, state.farmerGap < FARMER.warningGap);

    // The turkey flashes while it is invulnerable after a hit.
    const flashing = turkey.invulnerableTimer > 0 && Math.floor(state.time * 12) % 2 === 0;
    if (!flashing) {
      const pose = turkey.stumbleTimer > 0 ? 'stumble' : !turkey.grounded ? 'jump' : turkey.ducking ? 'duck' : 'run';
      // The turkey is drawn 1.45x bigger than its hitbox, anchored on the
      // box's bottom-centre so its feet stay where the physics puts them.
      const turkeyScale = 1.45;
      const drawnWidth = turkey.width * turkeyScale;
      const drawnHeight = 64 * turkeyScale;
      const drawnX = turkey.x + turkey.width / 2 - drawnWidth / 2;
      const drawnY = turkey.y + turkey.height - drawnHeight;
      drawTurkey(ctx, drawnX, drawnY, drawnWidth, drawnHeight, turkey.runPhase, pose);
    }

    if (state.status === STATUS.PLAY || state.status === STATUS.PAUSED) drawHud(ctx, state);
    if (state.flashTimer > 0 && state.flash) {
      ctx.globalAlpha = Math.min(1, state.flashTimer);
      bannerText(ctx, state.flash, 150, 44, '#ffd94a');
      ctx.globalAlpha = 1;
    }
    if (state.stageFlash > 0) {
      ctx.globalAlpha = Math.min(1, state.stageFlash);
      bannerText(ctx, STAGES[state.stage].name, 240, 54, '#fff');
      ctx.globalAlpha = 1;
    }
    if (state.status === STATUS.TITLE) drawTitle(ctx, state);
    if (state.status === STATUS.OVER || state.status === STATUS.ESCAPED) drawEnd(ctx, state);
    if (state.status === STATUS.PAUSED) drawPaused(ctx);
  }

  return { draw };
}
