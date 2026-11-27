// Gobble Dash — every pixel is drawn in code: autumn-dusk sky, barn, windmill, corn
// rows, fences, hay bales, chickens, falling leaves, the turkey, the farmer, the oven
// and the knives. No image files, nothing fetched. Screens: title, play, paused,
// caught (game over) and escaped (win).
import { FIELD, GOAL_M, PX_PER_M, PLAYER, FARMER, FONT, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  function drawSky(time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
    // Low sun with glow.
    const sg = ctx.createRadialGradient(1060, 128, 8, 1060, 128, 150);
    sg.addColorStop(0, 'rgba(255,217,122,0.95)');
    sg.addColorStop(0.35, 'rgba(255,190,90,0.45)');
    sg.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(880, -40, 360, 340);
    ctx.fillStyle = PALETTE.sun;
    ellipse(ctx, 1060, 128, 46, 46);
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,220,180,0.5)';
    for (let i = 0; i < 6; i += 1) {
      const cx = ((i * 260 + time * 12) % (FIELD.width + 320)) - 160;
      const cy = 56 + (i % 3) * 52;
      ellipse(ctx, cx, cy, 62, 17);
      ellipse(ctx, cx + 44, cy + 6, 46, 13);
      ellipse(ctx, cx - 46, cy + 7, 40, 12);
    }
    // Birds crossing the dusk sky in loose flocks.
    ctx.strokeStyle = 'rgba(40,20,40,0.75)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i += 1) {
      const bx = ((i * 230 + time * 26) % (FIELD.width + 240)) - 120;
      const by = 84 + (i % 4) * 58 + Math.sin(time * 0.8 + i) * 6;
      const flap = Math.sin(time * 6 + i * 1.7) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by);
      ctx.quadraticCurveTo(bx - 3, by - 4 - flap, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 4 - flap, bx + 9, by);
      ctx.stroke();
    }
  }

  function drawHills(distance) {
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 32) {
      const wx = x + distance * 0.12;
      ctx.lineTo(x, FIELD.groundY - 120 - Math.sin(wx * 0.004) * 46 - Math.sin(wx * 0.0013) * 60);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    // Tree silhouettes on the far ridge.
    ctx.fillStyle = PALETTE.treeDark;
    for (let i = 0; i < 26; i += 1) {
      const wx = i * 97 + hash(i) * 40;
      const sx = wx - (distance * 0.18) % (26 * 97);
      const x = ((sx % (26 * 97)) + 26 * 97) % (26 * 97) - 60;
      const h = 34 + hash(i * 3) * 40;
      const base = FIELD.groundY - 118 - Math.sin((x + distance * 0.12) * 0.004) * 40;
      ctx.beginPath();
      ctx.moveTo(x - 13, base);
      ctx.lineTo(x, base - h);
      ctx.lineTo(x + 13, base);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 32) {
      const wx = x + distance * 0.3;
      ctx.lineTo(x, FIELD.groundY - 46 - Math.sin(wx * 0.006 + 2) * 22);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawBarnAndMill(distance) {
    // Barn every 2600 world px, windmill halfway between barns.
    for (let k = 0; k < 4; k += 1) {
      const bx = 420 + k * 2600 - distance * 0.45;
      if (bx > -320 && bx < FIELD.width + 120) drawBarn(bx, FIELD.groundY);
      const wx = 1720 + k * 2600 - distance * 0.45;
      if (wx > -200 && wx < FIELD.width + 120) drawWindmill(wx, FIELD.groundY, distance);
    }
  }

  function drawBarn(x, groundY) {
    ctx.fillStyle = PALETTE.barn;
    ctx.fillRect(x - 110, groundY - 190, 220, 190);
    ctx.beginPath();
    ctx.moveTo(x - 126, groundY - 188);
    ctx.lineTo(x, groundY - 268);
    ctx.lineTo(x + 126, groundY - 188);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.barnTrim;
    ctx.fillRect(x - 110, groundY - 192, 220, 8);
    ctx.fillRect(x - 42, groundY - 108, 84, 108);
    ctx.strokeStyle = PALETTE.barnTrim;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 42, groundY - 108);
    ctx.lineTo(x + 42, groundY);
    ctx.moveTo(x + 42, groundY - 108);
    ctx.lineTo(x - 42, groundY);
    ctx.stroke();
    ctx.fillStyle = PALETTE.barnTrim;
    ctx.fillRect(x - 30, groundY - 168, 60, 40);
    ctx.fillStyle = '#2c1e33';
    ctx.fillRect(x - 24, groundY - 162, 48, 28);
    ctx.fillStyle = PALETTE.silo;
    ctx.fillRect(x + 132, groundY - 210, 52, 210);
    ctx.beginPath();
    ctx.arc(x + 158, groundY - 210, 26, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + 132, groundY - 170 + i * 44);
      ctx.lineTo(x + 184, groundY - 170 + i * 44);
      ctx.stroke();
    }
  }

  function drawWindmill(x, groundY, distance) {
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath();
    ctx.moveTo(x - 26, groundY);
    ctx.lineTo(x - 14, groundY - 190);
    ctx.lineTo(x + 14, groundY - 190);
    ctx.lineTo(x + 26, groundY);
    ctx.closePath();
    ctx.fill();
    const a = distance * 0.0016;
    ctx.strokeStyle = '#f5ead6';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i += 1) {
      const ang = a + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(x, groundY - 200);
      ctx.lineTo(x + Math.cos(ang) * 74, groundY - 200 + Math.sin(ang) * 74);
      ctx.stroke();
    }
    ctx.fillStyle = '#2c1e33';
    ellipse(ctx, x, groundY - 200, 10, 10);
  }

  function drawCornField(distance, time) {
    // Mid-ground corn rows, parallax 0.6: dense stalks with cobs.
    ctx.fillStyle = 'rgba(77,122,46,0.55)';
    ctx.fillRect(0, FIELD.groundY - 118, FIELD.width, 118);
    for (let i = 0; i < 34; i += 1) {
      const wx = i * 52 + hash(i * 7) * 22;
      const sx = ((wx - distance * 0.6) % (34 * 52) + 34 * 52) % (34 * 52) - 40;
      const h = 62 + hash(i * 13) * 46;
      const sway = Math.sin(time * 1.4 + i) * 4;
      ctx.strokeStyle = i % 3 === 0 ? PALETTE.cornDry : PALETTE.cornGreen;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx, FIELD.groundY);
      ctx.quadraticCurveTo(sx + sway, FIELD.groundY - h * 0.6, sx + sway * 1.6, FIELD.groundY - h);
      ctx.stroke();
      ctx.fillStyle = PALETTE.cornCob;
      ellipse(ctx, sx + sway * 1.2 + 8, FIELD.groundY - h * 0.62, 6, 11);
      ctx.fillStyle = PALETTE.cornGreen;
      ellipse(ctx, sx - 10, FIELD.groundY - h * 0.45, 12, 5);
    }
  }

  function drawGround(distance, time) {
    const g = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    g.addColorStop(0, PALETTE.path);
    g.addColorStop(0.25, PALETTE.ground);
    g.addColorStop(1, '#4a2f16');
    ctx.fillStyle = g;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    // Grass strip on top of the dirt.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, FIELD.groundY - 4, FIELD.width, 12);
    for (let i = 0; i < 60; i += 1) {
      const wx = i * 38 + hash(i * 5) * 18;
      const sx = ((wx - distance) % (60 * 38) + 60 * 38) % (60 * 38) - 30;
      ctx.strokeStyle = i % 4 === 0 ? PALETTE.grassDry : PALETTE.grass;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, FIELD.groundY - 2);
      ctx.lineTo(sx + 3, FIELD.groundY - 12 - hash(i * 11) * 6);
      ctx.moveTo(sx + 6, FIELD.groundY - 2);
      ctx.lineTo(sx + 8, FIELD.groundY - 10 - hash(i * 17) * 6);
      ctx.stroke();
    }
    // Stones, pumpkins and grass tufts scattered on the path.
    for (let i = 0; i < 22; i += 1) {
      const wx = i * 127 + hash(i * 3) * 60;
      const sx = ((wx - distance * 0.95) % (22 * 127) + 22 * 127) % (22 * 127) - 40;
      if (i % 5 === 2) {
        drawPumpkin(sx, FIELD.groundY + 66, 0.7);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ellipse(ctx, sx, FIELD.groundY + 34 + (i % 3) * 18, 9 + hash(i) * 8, 4);
      }
    }
    for (let i = 0; i < 46; i += 1) {
      const wx = i * 71 + hash(i * 9) * 34;
      const sx = ((wx - distance) % (46 * 71) + 46 * 71) % (46 * 71) - 30;
      const sy = FIELD.groundY + 22 + hash(i * 4) * 72;
      if (i % 3 === 0) {
        ctx.strokeStyle = hash(i * 6) > 0.5 ? PALETTE.grassDry : '#4d7a2e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 2, sy - 7);
        ctx.moveTo(sx + 5, sy);
        ctx.lineTo(sx + 7, sy - 9);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ellipse(ctx, sx, sy, 5 + hash(i * 2) * 6, 3);
      }
    }
    // Picket fence running along the back of the path.
    ctx.fillStyle = '#e8ddc4';
    for (let i = 0; i < 40; i += 1) {
      const wx = i * 64;
      const sx = ((wx - distance * 0.85) % (40 * 64) + 40 * 64) % (40 * 64) - 40;
      ctx.fillRect(sx, FIELD.groundY - 52, 7, 52);
      ctx.beginPath();
      ctx.moveTo(sx, FIELD.groundY - 52);
      ctx.lineTo(sx + 3.5, FIELD.groundY - 60);
      ctx.lineTo(sx + 7, FIELD.groundY - 52);
      ctx.closePath();
      ctx.fill();
      if (i % 2 === 0) ctx.fillRect(sx, FIELD.groundY - 40, 64, 5);
    }
  }

  function drawPumpkin(x, y, s) {
    ctx.fillStyle = PALETTE.pumpkin;
    ellipse(ctx, x, y, 20 * s, 15 * s);
    ctx.fillStyle = '#c75a10';
    ellipse(ctx, x - 7 * s, y, 8 * s, 13 * s);
    ellipse(ctx, x + 7 * s, y, 8 * s, 13 * s);
    ctx.strokeStyle = '#4d7a2e';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(x, y - 14 * s);
    ctx.quadraticCurveTo(x + 4 * s, y - 22 * s, x + 10 * s, y - 20 * s);
    ctx.stroke();
  }

  function drawChicken(x, y, phase, flee) {
    const peck = flee > 0 ? 0 : Math.max(0, Math.sin(phase * 2)) * 8;
    const flap = flee > 0 ? Math.sin(phase * 3) * 0.5 : 0;
    ctx.fillStyle = '#f5ead6';
    ellipse(ctx, x, y - 12, 15, 12);
    ctx.fillStyle = '#e8d5b0';
    ctx.save();
    ctx.translate(x + 12, y - 26 - peck);
    ctx.rotate(flap);
    ellipse(ctx, 0, 0, 8, 7);
    ctx.restore();
    ctx.fillStyle = '#e5534b';
    ctx.beginPath();
    ctx.moveTo(x + 16, y - 34 - peck);
    ctx.lineTo(x + 20, y - 30 - peck);
    ctx.lineTo(x + 16, y - 28 - peck);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.moveTo(x + 19, y - 26 - peck);
    ctx.lineTo(x + 26, y - 24 - peck);
    ctx.lineTo(x + 19, y - 22 - peck);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c1e33';
    ellipse(ctx, x + 14, y - 28 - peck, 1.8, 1.8);
    ctx.strokeStyle = '#e8a33c';
    ctx.lineWidth = 2;
    const step = Math.sin(phase * 6) * (flee > 0 ? 6 : 2);
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 2);
    ctx.lineTo(x - 4 + step, y);
    ctx.moveTo(x + 4, y - 2);
    ctx.lineTo(x + 4 - step, y);
    ctx.stroke();
  }

  function drawTurkey(x, groundY, t, time) {
    const air = !t.onGround;
    const legSwing = air ? 0.5 : Math.sin(t.runPhase) * 0.9;
    const bob = air ? 0 : Math.abs(Math.sin(t.runPhase)) * 3;
    const bodyY = groundY - t.y - 30 - bob;
    const duck = t.duck;
    ctx.save();
    if (t.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    if (t.trip > 0) ctx.rotate(-0.18);
    // Tail fan.
    const fan = duck ? 0.5 : 1;
    for (let i = 0; i < 5; i += 1) {
      const ang = -2.2 + i * 0.55 + Math.sin(time * 3 + i) * 0.05;
      ctx.save();
      ctx.translate(x - 22, bodyY + 4);
      ctx.rotate(ang - Math.PI / 2 + 0.5);
      ctx.fillStyle = PALETTE.turkeyTail[i];
      ctx.beginPath();
      ctx.ellipse(0, -26 * fan, 9, 26 * fan, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,220,150,0.85)';
      ctx.beginPath();
      ctx.ellipse(0, -44 * fan, 3.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ellipse(ctx, x, bodyY, duck ? 34 : 30, duck ? 20 : 24);
    ctx.fillStyle = PALETTE.turkeyDark;
    ellipse(ctx, x - 6, bodyY + 8, 20, 12);
    // Wing.
    const wingFlap = air ? -0.9 + Math.sin(time * 14) * 0.35 : Math.sin(t.runPhase) * 0.12;
    ctx.save();
    ctx.translate(x - 2, bodyY - 2);
    ctx.rotate(wingFlap);
    ctx.fillStyle = '#5c3517';
    ellipse(ctx, -6, 2, 18, 9);
    ctx.restore();
    // Legs.
    ctx.strokeStyle = '#e8a33c';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const hipY = bodyY + (duck ? 16 : 20);
    ctx.beginPath();
    ctx.moveTo(x - 8, hipY);
    ctx.lineTo(x - 8 + legSwing * 12, groundY - t.y);
    ctx.moveTo(x + 8, hipY);
    ctx.lineTo(x + 8 - legSwing * 12, groundY - t.y);
    ctx.stroke();
    // Head + neck.
    const headX = x + 24;
    const headY = bodyY - (duck ? 14 : 26);
    ctx.strokeStyle = PALETTE.turkeyBody;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x + 14, bodyY - 12);
    ctx.lineTo(headX - 4, headY + 6);
    ctx.stroke();
    ctx.fillStyle = PALETTE.turkeyHead;
    ellipse(ctx, headX, headY, 11, 10);
    ctx.fillStyle = PALETTE.wattle;
    ellipse(ctx, headX + 2, headY + 10, 4, 7);
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(headX + 8, headY - 2);
    ctx.lineTo(headX + 20, headY + 2);
    ctx.lineTo(headX + 8, headY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c1e33';
    ellipse(ctx, headX + 4, headY - 3, 2, 2);
    ctx.restore();
  }

  function drawFarmer(x, groundY, f, time) {
    const swing = Math.sin(f.runPhase) * 0.8;
    const bob = Math.abs(Math.sin(f.runPhase)) * 3;
    const hipY = groundY - 52 - bob;
    // Legs (overalls).
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 8, hipY);
    ctx.lineTo(x - 8 + swing * 14, groundY);
    ctx.moveTo(x + 8, hipY);
    ctx.lineTo(x + 8 - swing * 14, groundY);
    ctx.stroke();
    // Body: red shirt + overalls bib.
    ctx.fillStyle = PALETTE.farmerShirt;
    rr(ctx, x - 22, hipY - 42, 44, 46, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerOveralls;
    ctx.fillRect(x - 16, hipY - 42, 32, 26);
    ctx.fillStyle = '#d9c9a8';
    ctx.fillRect(x - 16, hipY - 46, 6, 12);
    ctx.fillRect(x + 10, hipY - 46, 6, 12);
    // Arm + pitchfork (raised while throwing).
    const armUp = f.throwing > 0;
    ctx.strokeStyle = PALETTE.farmerShirt;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x + 14, hipY - 30);
    ctx.lineTo(x + (armUp ? 34 : 26), hipY - (armUp ? 58 : 34));
    ctx.stroke();
    const px = x + (armUp ? 34 : 26);
    const py = hipY - (armUp ? 58 : 34);
    ctx.strokeStyle = '#8a6a4a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px - 14, py + 34);
    ctx.lineTo(px + 12, py - 34);
    ctx.stroke();
    ctx.strokeStyle = '#dfe6ee';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(px + 12 + i * 6, py - 34);
      ctx.lineTo(px + 16 + i * 6, py - 48);
      ctx.stroke();
    }
    // Head + straw hat + angry brows.
    ctx.fillStyle = PALETTE.farmerSkin;
    ellipse(ctx, x + 4, hipY - 56, 14, 14);
    ctx.fillStyle = PALETTE.farmerHat;
    ellipse(ctx, x + 4, hipY - 66, 22, 6);
    ctx.fillRect(x - 8, hipY - 84, 24, 16);
    ctx.strokeStyle = '#2c1e33';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 2, hipY - 60);
    ctx.lineTo(x + 6, hipY - 57);
    ctx.moveTo(x + 12, hipY - 57);
    ctx.lineTo(x + 16, hipY - 60);
    ctx.stroke();
    ctx.fillStyle = '#2c1e33';
    ellipse(ctx, x + 2, hipY - 56, 1.8, 1.8);
    ellipse(ctx, x + 12, hipY - 56, 1.8, 1.8);
    ctx.fillStyle = '#8a6a4a';
    ctx.fillRect(x - 2, hipY - 48, 16, 5);
  }

  function drawOven(x, groundY, time) {
    const flick = 0.75 + Math.sin(time * 9) * 0.15 + Math.sin(time * 23) * 0.1;
    const glow = ctx.createRadialGradient(x + 65, groundY - 40, 6, x + 65, groundY - 40, 130);
    glow.addColorStop(0, `rgba(255,140,42,${0.5 * flick})`);
    glow.addColorStop(1, 'rgba(255,140,42,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 70, groundY - 180, 270, 200);
    ctx.fillStyle = PALETTE.ovenBrick;
    rr(ctx, x, groundY - 96, 130, 96, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 4; r += 1) {
      ctx.beginPath();
      ctx.moveTo(x, groundY - 72 + r * 24);
      ctx.lineTo(x + 130, groundY - 72 + r * 24);
      ctx.stroke();
    }
    ctx.fillStyle = '#1d0f08';
    ctx.beginPath();
    ctx.arc(x + 65, groundY - 22, 30, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const fx = x + 45 + i * 20;
      const fh = (26 + Math.sin(time * 10 + i * 2.1) * 7) * flick;
      ctx.fillStyle = PALETTE.ovenFire[i];
      ctx.beginPath();
      ctx.moveTo(fx - 9, groundY - 22);
      ctx.quadraticCurveTo(fx - 4, groundY - 22 - fh, fx, groundY - 22 - fh - 8);
      ctx.quadraticCurveTo(fx + 4, groundY - 22 - fh, fx + 9, groundY - 22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ovenBrick;
    ctx.fillRect(x + 96, groundY - 128, 20, 34);
    ctx.fillStyle = '#5c2a1a';
    ctx.fillRect(x + 92, groundY - 134, 28, 8);
  }

  function drawFenceObstacle(x, groundY) {
    ctx.fillStyle = '#d9c9a8';
    for (let i = 0; i < 3; i += 1) {
      const px = x + 4 + i * 8;
      ctx.fillRect(px, groundY - 64, 5, 64);
      ctx.beginPath();
      ctx.moveTo(px, groundY - 64);
      ctx.lineTo(px + 2.5, groundY - 70);
      ctx.lineTo(px + 5, groundY - 64);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#b8a888';
    ctx.fillRect(x - 2, groundY - 52, 30, 5);
    ctx.fillRect(x - 2, groundY - 30, 30, 5);
  }

  function drawBale(x, groundY) {
    ctx.fillStyle = '#d9a441';
    ellipse(ctx, x + 37, groundY - 33, 37, 33);
    ctx.strokeStyle = '#a87c22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x + 37, groundY - 33, 26, 23, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + 37, groundY - 33, 14, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ellipse(ctx, x + 37, groundY - 4, 34, 6);
  }

  function drawKnife(x, y, spin, stuck) {
    ctx.save();
    ctx.translate(x, y);
    if (!stuck) ctx.rotate(Math.sin(spin) * 0.9);
    else ctx.rotate(0.5);
    ctx.fillStyle = PALETTE.knife;
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.lineTo(8, -5);
    ctx.lineTo(18, 0);
    ctx.lineTo(8, 5);
    ctx.lineTo(-16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-26, -4, 11, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(-8, -3, 10, 2);
    ctx.restore();
  }

  function drawPickup(x, y, kind, time) {
    if (kind === 'corn') {
      ctx.fillStyle = PALETTE.cornCob;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(time * 3 + x) * 0.15);
      ellipse(ctx, 0, 0, 8, 15);
      ctx.fillStyle = '#4d7a2e';
      ellipse(ctx, 0, 12, 10, 5);
      ctx.restore();
      ctx.fillStyle = 'rgba(242,201,76,0.35)';
      ellipse(ctx, x, y, 14, 19);
    } else {
      drawPumpkin(x, y, 0.85);
    }
  }

  function drawParticles(state, time) {
    for (const p of state.particles) {
      const alpha = Math.max(0, Math.min(1, p.life));
      if (p.kind === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else if (p.kind === 'dust' || p.kind === 'smoke') {
        ctx.globalAlpha = Math.min(0.5, alpha * 0.5);
        ctx.fillStyle = p.color;
        ellipse(ctx, p.x, p.y, p.size, p.size * 0.7);
        ctx.globalAlpha = 1;
      } else if (p.kind === 'feather' || p.kind === 'spark') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -2, p.size, 4);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawHUD(state, screen) {
    if (screen !== SCREEN_PLAY) return;
    const meters = Math.floor(state.distance / PX_PER_M);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 16, 14, 470, 122, 12);
    ctx.fill();
    text(ctx, `SCORE ${state.score}`, 32, 46, 26, PALETTE.text);
    text(ctx, `${meters}m / ${GOAL_M}m`, 32, 76, 20, PALETTE.muted);
    const bw = 210;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, 32, 84, bw, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#7ee081';
    rr(ctx, 32, 84, Math.max(6, (bw * meters) / GOAL_M), 8, 4);
    ctx.fill();
    // Lives hearts, top right.
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, FIELD.width - 268, 14, 252, 86, 12);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const hx = FIELD.width - 240 + i * 34;
      const hy = 52;
      ctx.fillStyle = i < state.lives ? '#ff5d73' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.moveTo(hx, hy + 8);
      ctx.bezierCurveTo(hx - 12, hy - 4, hx - 5, hy - 12, hx, hy - 4);
      ctx.bezierCurveTo(hx + 5, hy - 12, hx + 12, hy - 4, hx, hy + 8);
      ctx.fill();
    }
    // Farmer proximity bar.
    text(ctx, 'FARMER', FIELD.width - 240, 78, 15, '#ff9a8a');
    const gapFrac = Math.max(0, Math.min(1, state.farmer.gap / FARMER.maxGap));
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, FIELD.width - 168, 66, 130, 10, 5);
    ctx.fill();
    ctx.fillStyle = gapFrac > 0.45 ? '#ffb13e' : '#ff4d3d';
    rr(ctx, FIELD.width - 168, 66, Math.max(6, 130 * gapFrac), 10, 5);
    ctx.fill();
    // Speed + pickups strip, inside the left panel.
    text(ctx, `CORN ${state.corn}   PUMPKIN ${state.pumpkins}   DODGED ${state.dodged}`, 32, 122, 15, PALETTE.muted);
  }

  function drawOverlay(title, lines, accent, prompt) {
    ctx.fillStyle = 'rgba(18,8,24,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, title, FIELD.width / 2, 250, 84, accent, 'center');
    let y = 310;
    for (const line of lines) {
      text(ctx, line, FIELD.width / 2, y, 24, PALETTE.text, 'center', 600);
      y += 36;
    }
    if (prompt) {
      const blink = Math.floor(performance.now() / 500) % 2 === 0;
      if (blink) text(ctx, prompt, FIELD.width / 2, y + 34, 22, '#ffd97a', 'center');
    }
  }

  function draw(world, screen, best) {
    const state = world.state;
    const time = state.time;
    const distance = state.distance;
    drawSky(time);
    drawHills(distance);
    drawBarnAndMill(distance);
    drawCornField(distance, time);
    drawGround(distance, time);
    // Chickens.
    for (const c of state.chickens) {
      const sx = world.screenX(c.x);
      if (sx > -60 && sx < FIELD.width + 60) drawChicken(sx, c.y, c.phase, c.flee);
    }
    // Pickups.
    for (const p of state.pickups) {
      if (p.taken) continue;
      const sx = world.screenX(p.x);
      if (sx > -40 && sx < FIELD.width + 40) {
        drawPickup(sx, p.y + Math.sin(time * 3 + p.bob) * 3, p.kind, time);
      }
    }
    // Obstacles.
    for (const o of state.obstacles) {
      const sx = world.screenX(o.x);
      if (sx < -260 || sx > FIELD.width + 260) continue;
      if (o.kind === 'oven') drawOven(sx, FIELD.groundY, time);
      else if (o.kind === 'fence') drawFenceObstacle(sx, FIELD.groundY);
      else drawBale(sx, FIELD.groundY);
    }
    // Knives.
    for (const k of state.knives) {
      const sx = world.screenX(k.x);
      if (sx > -60 && sx < FIELD.width + 60 && k.fade > 0) drawKnife(sx, k.y, k.spin * time, k.stuck);
    }
    // Farmer (behind the turkey, only once play has started).
    if (screen !== SCREEN_TITLE) {
      const fx = PLAYER.x - state.farmer.gap;
      if (fx > -80) drawFarmer(fx, FIELD.groundY, state.farmer, time);
    }
    // Turkey.
    drawTurkey(PLAYER.x, FIELD.groundY, state.turkey, time);
    drawParticles(state, time);
    drawHUD(state, screen);
    // Vignette.
    const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(10,4,16,0.35)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    if (screen === SCREEN_TITLE) {
      drawOverlay('GOBBLE DASH', [
        'A Thanksgiving Escape — outrun the farmer, dodge the oven',
        'and the carving knives, and reach the woods 1200 m away.',
        'ARROWS / WASD — run     SPACE / UP — jump     DOWN — duck',
        'Hold RIGHT to sprint. Corn and pumpkins slow the farmer down.',
        best > 0 ? `BEST SCORE ${best}` : 'No turkey has escaped yet. Be the first.',
      ], '#ffd97a', 'PRESS SPACE OR CLICK TO START');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['The farmer waits for no turkey.'], '#fff3d6', 'PRESS P TO KEEP RUNNING');
    } else if (screen === SCREEN_OVER) {
      const meters = Math.floor(state.distance / PX_PER_M);
      const why = state.cause === 'oven' ? 'You tripped into the oven.' : state.cause === 'knife' ? 'A carving knife found you.' : 'The farmer caught you.';
      drawOverlay('CAUGHT!', [
        why,
        `You made it ${meters}m of ${GOAL_M}m.  SCORE ${state.score}   BEST ${Math.max(best, state.score)}`,
        'Thanksgiving dinner is served… unless you run again.',
      ], '#ff6a5e', 'PRESS SPACE TO RUN AGAIN');
    } else if (screen === SCREEN_ESCAPED) {
      drawOverlay('ESCAPED!', [
        'You made it to the woods — no Thanksgiving dinner today!',
        `SCORE ${state.score}   BEST ${Math.max(best, state.score)}`,
        `Corn ${state.corn}   Pumpkins ${state.pumpkins}   Dodged ${state.dodged}`,
      ], '#7ee081', 'PRESS SPACE TO RUN AGAIN');
    }
  }

  return { draw };
}
