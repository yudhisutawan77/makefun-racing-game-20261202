// Everything the eye sees: the sunset coast, the circuit, the cars and
// the HUD. One canvas, one camera that follows the player — except on
// the title screen, where the whole track is the poster.

import { CAR, RACE, TRACK, VIEW, WORLD } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE } from './world.js';
import { formatTime, ordinal } from './ai.js';

const SUNSET = ['#2b1a4d', '#7a2d5e', '#c94f43', '#ff9a3d'];
const SEA = '#1d4e6b';
const SAND = '#e8c98a';
const GRASS = '#4d8a3f';
const ASPHALT = '#3a3f4a';
const EDGE = '#f2f2f2';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = { x: WORLD.width / 2, y: WORLD.height / 2, zoom: 0.42 };
  }

  draw(world, input) {
    const ctx = this.ctx;
    const { width, height } = VIEW;
    ctx.clearRect(0, 0, width, height);
    this.frameCamera(world);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);
    this.drawCoast(ctx, world);
    this.drawTrack(ctx, world);
    this.drawSkids(ctx, world);
    this.drawSmoke(ctx, world);
    for (const car of world.cars) this.drawCar(ctx, car);
    ctx.restore();
    this.drawHud(ctx, world, input);
  }

  frameCamera(world) {
    const player = world.player;
    if (world.screen === SCREEN_TITLE) {
      this.camera = { x: 1430, y: 960, zoom: 0.42 };
      return;
    }
    if (world.screen === SCREEN_RESULTS) {
      this.camera.x += (player.x - this.camera.x) * 0.04;
      this.camera.y += (player.y - this.camera.y) * 0.04;
      this.camera.zoom += (0.62 - this.camera.zoom) * 0.04;
      return;
    }
    // Chase cam: ahead of the nose, eased, zoomed out a touch at speed.
    const look = 90 + Math.abs(player.speed) * 0.12;
    const tx = player.x + Math.cos(player.angle) * look;
    const ty = player.y + Math.sin(player.angle) * look;
    this.camera.x += (tx - this.camera.x) * 0.08;
    this.camera.y += (ty - this.camera.y) * 0.08;
    const zoom = 0.92 - Math.min(0.22, Math.abs(player.speed) / 2600);
    this.camera.zoom += (zoom - this.camera.zoom) * 0.05;
  }

  drawCoast(ctx, world) {
    // Sea, then the island, then the grass infield.
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    g.addColorStop(0, '#274b7a');
    g.addColorStop(1, SEA);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.fillStyle = SAND;
    roundedBlob(ctx, 130, 130, WORLD.width - 260, WORLD.height - 260, 260);
    ctx.fill();
    ctx.fillStyle = GRASS;
    roundedBlob(ctx, 210, 210, WORLD.width - 420, WORLD.height - 420, 220);
    ctx.fill();
    // The volcano in the infield: the shape you remember the track by.
    const vx = 1420;
    const vy = 950;
    const vg = ctx.createRadialGradient(vx, vy, 20, vx, vy, 330);
    vg.addColorStop(0, '#ff5a2a');
    vg.addColorStop(0.35, '#8a3b2a');
    vg.addColorStop(1, '#5c2a1e');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.arc(vx, vy, 300, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(vx, vy, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a2a';
    ctx.beginPath();
    ctx.arc(vx, vy, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('MT EMBER', vx, vy - 330);
    // Palm clusters for scale: a trunk and a round crown each.
    for (const [px, py] of [[620, 780], [2250, 620], [560, 1180], [2320, 1150]]) {
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 6, py - 26);
      ctx.stroke();
      ctx.fillStyle = '#2f7a33';
      ctx.beginPath();
      ctx.arc(px + 6, py - 34, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTrack(ctx, world) {
    const track = world.track;
    const pts = track.line.points;
    const n = track.count;
    // Asphalt ribbon.
    ctx.beginPath();
    for (let s = 0; s <= n; s += 1) {
      const p = pts[s % n];
      if (s === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = ASPHALT;
    ctx.lineWidth = TRACK.halfWidth * 2;
    ctx.stroke();
    // White edge lines.
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let s = 0; s <= n; s += 1) {
        const i = s % n;
        const p = pts[i];
        const nor = track.line.normals[i];
        const x = p[0] + nor[0] * side * (TRACK.halfWidth - 7);
        const y = p[1] + nor[1] * side * (TRACK.halfWidth - 7);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    // Red/white curbs on the corners, centre dashes on the straights.
    for (let s = 0; s < n; s += 8) {
      const p = pts[s];
      const nor = track.line.normals[s];
      const tan = track.line.tangents[s];
      if (track.isCorner(s)) {
        for (const side of [-1, 1]) {
          ctx.fillStyle = (Math.floor(s / 8) % 2 === 0) ? '#e23b3b' : '#f5f5f5';
          const cx = p[0] + nor[0] * side * (TRACK.halfWidth + 4);
          const cy = p[1] + nor[1] * side * (TRACK.halfWidth + 4);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(Math.atan2(tan[1], tan[0]));
          ctx.fillRect(-14, -8, 28, 16);
          ctx.restore();
        }
      } else if (s % 32 === 0) {
        ctx.fillStyle = '#d8d8d8';
        ctx.save();
        ctx.translate(p[0], p[1]);
        ctx.rotate(Math.atan2(tan[1], tan[0]));
        ctx.fillRect(-16, -3, 32, 6);
        ctx.restore();
      }
    }
    // Boost pads: cyan chevrons on the straights.
    for (const [a, b] of TRACK.boostZones) {
      for (let s = a; s <= b; s += 12) {
        const p = pts[s];
        const tan = track.line.tangents[s];
        ctx.save();
        ctx.translate(p[0], p[1]);
        ctx.rotate(Math.atan2(tan[1], tan[0]));
        ctx.fillStyle = '#19e3ff';
        ctx.beginPath();
        ctx.moveTo(-18, -34);
        ctx.lineTo(10, 0);
        ctx.lineTo(-18, 34);
        ctx.lineTo(-4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    // The finish line: a checkered band across the start straight.
    const fp = pts[TRACK.startSample];
    const ft = track.line.tangents[TRACK.startSample];
    const fn = track.line.normals[TRACK.startSample];
    ctx.save();
    ctx.translate(fp[0], fp[1]);
    ctx.rotate(Math.atan2(ft[1], ft[0]));
    const rows = 2;
    const cols = 11;
    const cell = (TRACK.halfWidth * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(-14 + r * 14, -TRACK.halfWidth + c * cell, 14, cell);
      }
    }
    ctx.restore();
  }

  drawSkids(ctx, world) {
    ctx.save();
    ctx.strokeStyle = 'rgba(20,20,24,0.55)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const s of world.skids) {
      ctx.globalAlpha = s.life * 0.6;
      ctx.beginPath();
      ctx.moveTo(s.x - Math.cos(s.angle) * 12, s.y - Math.sin(s.angle) * 12);
      ctx.lineTo(s.x + Math.cos(s.angle) * 12, s.y + Math.sin(s.angle) * 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSmoke(ctx, world) {
    ctx.save();
    for (const p of world.smoke) {
      ctx.globalAlpha = p.life * 0.4;
      ctx.fillStyle = '#e8e4da';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawCar(ctx, car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, -CAR.length / 2 + 3, -CAR.width / 2 + 4, CAR.length, CAR.width, 8);
    ctx.fill();
    // Body: a long nose, a cockpit, a rear wing — one silhouette per car.
    ctx.fillStyle = car.def.dark;
    roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 8);
    ctx.fill();
    ctx.fillStyle = car.def.color;
    roundRect(ctx, -CAR.length / 2 + 3, -CAR.width / 2 + 3, CAR.length - 6, CAR.width - 6, 7);
    ctx.fill();
    // Nose stripe and cockpit.
    ctx.fillStyle = '#fff';
    ctx.fillRect(8, -2, CAR.length / 2 - 10, 4);
    ctx.fillStyle = '#18202e';
    roundRect(ctx, -6, -8, 16, 16, 5);
    ctx.fill();
    // Rear wing.
    ctx.fillStyle = car.def.dark;
    ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 3, 6, CAR.width + 6);
    // Wheels.
    ctx.fillStyle = '#111';
    for (const [wx, wy] of [[14, -13], [14, 9], [-14, -13], [-14, 9]]) {
      ctx.fillRect(wx, wy, 10, 5);
    }
    // Number on the roof, readable from above.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), 2, 0);
    ctx.restore();
    // Boost flame.
    if (car.onBoost) {
      ctx.save();
      ctx.translate(car.x - Math.cos(car.angle) * 28, car.y - Math.sin(car.angle) * 28);
      ctx.rotate(car.angle);
      ctx.fillStyle = '#19e3ff';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(-18 - Math.random() * 8, 0);
      ctx.lineTo(0, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawHud(ctx, world, input) {
    const { width, height } = VIEW;
    const player = world.player;
    if (world.screen === SCREEN_TITLE) {
      this.drawTitle(ctx, world);
      return;
    }
    // Top bar: a sunset strip so the HUD reads over any ground.
    const g = ctx.createLinearGradient(0, 0, width, 0);
    SUNSET.forEach((c, i) => g.addColorStop(i / (SUNSET.length - 1), c));
    ctx.fillStyle = 'rgba(20,12,40,0.72)';
    ctx.fillRect(0, 0, width, 74);
    ctx.fillStyle = g;
    ctx.fillRect(0, 74, width, 4);

    // LAP — big, top left.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd21f';
    ctx.font = 'bold 34px Arial';
    ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 20, 46);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px Arial';
    ctx.fillText(`TIME ${formatTime(world.raceTime)}`, 22, 68);
    ctx.fillText(`BEST ${formatTime(player.bestLap)}`, 190, 68);

    // Position — big, next to the lap.
    const place = world.playerPlace();
    ctx.fillStyle = place === 1 ? '#ffd21f' : '#fff';
    ctx.font = 'bold 34px Arial';
    ctx.fillText(ordinal(place), 330, 46);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px Arial';
    ctx.fillText('POSITION', 332, 68);

    // Speed — big, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 52px Arial';
    ctx.fillText(String(player.kmh()), width - 90, 56);
    ctx.font = 'bold 16px Arial';
    ctx.fillStyle = '#ffd21f';
    ctx.fillText('km/h', width - 20, 56);
    ctx.fillStyle = '#cfd6e4';
    ctx.font = 'bold 14px Arial';
    ctx.fillText(player.offTrack ? 'OFF TRACK — SLOW!' : player.drifting ? 'DRIFT!' : player.onBoost ? 'BOOST!' : '', width - 20, 74);

    // Race progress bar, top centre, with a dot per car.
    const barX = 560;
    const barW = 300;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(barX, 30, barW, 8);
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(barX, 30, barW * Math.min(1, player.progress / (RACE.laps * world.track.count)), 8);
    for (const car of world.cars) {
      const frac = Math.min(1, Math.max(0, car.progress / (RACE.laps * world.track.count)));
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(barX + frac * barW, 34, car.isPlayer ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('RACE PROGRESS', barX + barW / 2, 20);

    // Wrong way warning.
    if (player.wrongWay && world.screen === SCREEN_RACE) {
      ctx.fillStyle = '#ff3b30';
      ctx.font = 'bold 30px Arial';
      ctx.fillText('WRONG WAY — TURN AROUND', width / 2, 150);
    }

    // Flash messages (LAP 2/3, FINAL LAP).
    if (world.message && world.raceTime < world.messageUntil) {
      ctx.fillStyle = '#ffd21f';
      ctx.font = 'bold 40px Arial';
      ctx.fillText(world.message, width / 2, 190);
    }

    this.drawMinimap(ctx, world);
    this.drawControlsHint(ctx, world);

    if (world.screen === SCREEN_COUNTDOWN) this.drawCountdown(ctx, world);
    if (world.screen === SCREEN_RESULTS) this.drawResults(ctx, world);
  }

  drawMinimap(ctx, world) {
    const { width, height } = VIEW;
    const mw = 210;
    const mh = 150;
    const mx = width - mw - 16;
    const my = height - mh - 16;
    ctx.fillStyle = 'rgba(12,10,28,0.78)';
    roundRect(ctx, mx, my, mw, mh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    const track = world.track;
    ctx.strokeStyle = '#9aa3b2';
    ctx.lineWidth = 5;
    ctx.beginPath();
    track.line.points.forEach(([x, y], i) => {
      const px = mx + x * sx;
      const py = my + y * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    // Volcano dot.
    ctx.fillStyle = '#ff5a2a';
    ctx.beginPath();
    ctx.arc(mx + 1420 * sx, my + 950 * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const car of world.cars) {
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(mx + car.x * sx, my + car.y * sy, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('EMBER COAST', mx + 8, my + 14);
  }

  drawControlsHint(ctx, world) {
    const { height } = VIEW;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / Arrows — drive    SPACE — drift    R — restart    M — mute', 16, height - 14);
  }

  drawCountdown(ctx, world) {
    const { width, height } = VIEW;
    const n = Math.ceil(world.countdown);
    ctx.textAlign = 'center';
    // Start lights.
    const cy = height / 2 - 60;
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < n ? '#ff3b30' : '#3a3f4a';
      ctx.beginPath();
      ctx.arc(width / 2 - 70 + i * 70, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 110px Arial';
    ctx.fillText(n > 0 ? String(n) : 'GO!', width / 2, cy + 130);
    ctx.font = 'bold 20px Arial';
    ctx.fillStyle = '#ffd21f';
    ctx.fillText('EMBER COAST GRAND PRIX — 3 LAPS', width / 2, cy + 170);
  }

  drawTitle(ctx, world) {
    const { width, height } = VIEW;
    ctx.fillStyle = 'rgba(16,10,36,0.55)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd21f';
    ctx.font = 'bold 64px Arial';
    ctx.fillText('EMBER COAST', width / 2, 190);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 64px Arial';
    ctx.fillText('GRAND PRIX', width / 2, 260);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 22px Arial';
    ctx.fillText('3 laps around the volcano · drift the hairpin · ride the boost pads', width / 2, 305);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px Arial';
    ctx.fillText('CLICK OR PRESS ENTER TO RACE', width / 2, 420);
    ctx.font = '18px Arial';
    ctx.fillStyle = '#cfd6e4';
    ctx.fillText('WASD / Arrow keys to drive · SPACE to drift · R to restart · M to mute', width / 2, 460);
    ctx.fillText('Beat Marina, Volt and Keiko — first across the line after 3 laps wins.', width / 2, 490);
    // The grid, labelled under the title.
    ctx.font = 'bold 15px Arial';
    ctx.fillStyle = '#fff';
    ctx.fillText('YOU  #7  orange  ·  MARINA #12  ·  VOLT #23  ·  KEIKO #88', width / 2, height - 30);
  }

  drawResults(ctx, world) {
    const { width, height } = VIEW;
    ctx.fillStyle = 'rgba(12,8,28,0.82)';
    ctx.fillRect(0, 0, width, height);
    const rows = world.results();
    const me = rows.find((r) => r.isPlayer);
    ctx.textAlign = 'center';
    ctx.fillStyle = me.place === 1 ? '#ffd21f' : '#fff';
    ctx.font = 'bold 72px Arial';
    ctx.fillText(me.place === 1 ? 'YOU WIN!' : `FINISH — ${ordinal(me.place)}`, width / 2, 170);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Arial';
    ctx.fillText(`Your time ${formatTime(me.time)}  ·  Best lap ${formatTime(me.bestLap)}`, width / 2, 210);
    // Results table.
    const tableY = 260;
    ctx.font = 'bold 24px Arial';
    rows.forEach((r, i) => {
      const y = tableY + i * 46;
      ctx.textAlign = 'left';
      ctx.fillStyle = r.color;
      ctx.fillText(`${ordinal(r.place)}`, width / 2 - 260, y);
      ctx.fillStyle = r.isPlayer ? '#ffd21f' : '#fff';
      ctx.fillText(r.name, width / 2 - 190, y);
      ctx.textAlign = 'right';
      ctx.fillText(r.time !== null ? formatTime(r.time) : 'DNF', width / 2 + 260, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cfd6e4';
      ctx.font = '18px Arial';
      ctx.fillText(`best ${formatTime(r.bestLap)}`, width / 2 + 280 > width - 40 ? width - 40 : width / 2 + 280, y);
      ctx.font = 'bold 24px Arial';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd21f';
    ctx.font = 'bold 26px Arial';
    ctx.fillText('Press R or click to race again', width / 2, tableY + rows.length * 46 + 40);
  }
}

function roundedBlob(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
