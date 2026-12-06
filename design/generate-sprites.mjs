import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tokensPath = path.join(__dirname, 'tokens.json');
const sheetsDir = path.join(__dirname, 'sheets');
fs.mkdirSync(sheetsDir, { recursive: true });

const tokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
const paletteHex = tokens.color.palette;

function hexToRgba(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    255
  ];
}

const C = {
  _: [0, 0, 0, 0],
  K: hexToRgba(paletteHex.ink.value),
  G: hexToRgba(paletteHex['cactus-green'].value),
  L: hexToRgba(paletteHex['cactus-light'].value),
  D: hexToRgba(paletteHex['dark-green'].value),
  T: hexToRgba(paletteHex.terracotta.value),
  R: hexToRgba(paletteHex['terracotta-dark'].value),
  S: hexToRgba(paletteHex.sand.value),
  A: hexToRgba(paletteHex['sand-dark'].value),
  B: hexToRgba(paletteHex['sand-light'].value),
  U: hexToRgba(paletteHex.dusk.value),
  N: hexToRgba(paletteHex['dusk-deep'].value),
  P: hexToRgba(paletteHex['phone-glow'].value),
  W: hexToRgba(paletteHex['warning-pink'].value),
  C: hexToRgba(paletteHex.cream.value),
  O: hexToRgba(paletteHex.stone.value),
  Y: hexToRgba(paletteHex.gold.value)
};

function createCanvas(width, height) {
  return new PNG({ width, height, colorType: 6 });
}

function setPixel(png, x, y, rgba) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  if (rgba[3] === 0) return;
  const idx = (png.width * y + x) * 4;
  png.data[idx] = rgba[0];
  png.data[idx + 1] = rgba[1];
  png.data[idx + 2] = rgba[2];
  png.data[idx + 3] = rgba[3];
}

function fillRect(png, x0, y0, w, h, rgba) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      setPixel(png, x, y, rgba);
    }
  }
}

function drawPot(png, ox, oy, variant = 'normal') {
  if (variant === 'tumbler') {
    fillRect(png, ox + 17, oy + 18, 2, 4, C.W);
    fillRect(png, ox + 9, oy + 22, 14, 1, C.K);
    fillRect(png, ox + 10, oy + 23, 12, 2, C.C);
    fillRect(png, ox + 9, oy + 24, 1, 6, C.K);
    fillRect(png, ox + 22, oy + 24, 1, 6, C.K);
    fillRect(png, ox + 10, oy + 25, 12, 5, C.P);
    fillRect(png, ox + 10, oy + 25, 3, 5, C.C);
    fillRect(png, ox + 19, oy + 25, 3, 5, C.U);
    fillRect(png, ox + 10, oy + 30, 12, 1, C.K);
    return;
  }

  fillRect(png, ox + 8, oy + 22, 16, 1, C.K);
  fillRect(png, ox + 8, oy + 23, 1, 2, C.K);
  fillRect(png, ox + 23, oy + 23, 1, 2, C.K);
  fillRect(png, ox + 9, oy + 23, 14, 2, C.T);
  fillRect(png, ox + 9, oy + 23, 4, 1, C.S);
  fillRect(png, ox + 20, oy + 23, 3, 2, C.R);
  fillRect(png, ox + 9, oy + 25, 14, 1, C.K);

  fillRect(png, ox + 10, oy + 26, 12, 4, C.T);
  fillRect(png, ox + 10, oy + 26, 3, 4, C.S);
  fillRect(png, ox + 18, oy + 26, 4, 4, C.R);
  fillRect(png, ox + 9, oy + 26, 1, 4, C.K);
  fillRect(png, ox + 22, oy + 26, 1, 4, C.K);
  fillRect(png, ox + 10, oy + 30, 12, 1, C.K);
}

function drawCactusTorso(png, ox, oy, leanX = 0, darkMode = false, bobY = 0) {
  const body = darkMode ? C.D : C.G;
  const hi = darkMode ? C.G : C.L;
  const sh = darkMode ? C.N : C.D;

  const topY = 7 + bobY;
  fillRect(png, ox + 12 + leanX, oy + topY, 8, 1, C.K);
  fillRect(png, ox + 11 + leanX, oy + topY + 1, 1, 1, C.K);
  fillRect(png, ox + 20 + leanX, oy + topY + 1, 1, 1, C.K);
  fillRect(png, ox + 12 + leanX, oy + topY + 1, 8, 1, hi);

  for (let row = topY + 2; row <= 21; row++) {
    const shift = row < 15 ? leanX : Math.round(leanX / 2);
    const xStart = ox + 11 + shift;
    setPixel(png, xStart - 1, oy + row, C.K);
    setPixel(png, xStart + 10, oy + row, C.K);
    for (let x = 0; x < 10; x++) {
      let col = body;
      if (x <= 1) col = hi;
      else if (x === 4 || x === 5) col = sh;
      else if (x >= 8) col = sh;
      setPixel(png, xStart + x, oy + row, col);
    }
    if (row % 3 === 0) {
      setPixel(png, xStart - 2, oy + row, C.C);
      setPixel(png, xStart + 11, oy + row, C.C);
    }
  }
}

function drawUpArms(png, ox, oy, bobY = 0) {
  fillRect(png, ox + 6, oy + 11 + bobY, 3, 1, C.K);
  fillRect(png, ox + 5, oy + 12 + bobY, 1, 5, C.K);
  fillRect(png, ox + 9, oy + 12 + bobY, 1, 3, C.K);
  fillRect(png, ox + 6, oy + 12 + bobY, 3, 4, C.G);
  fillRect(png, ox + 6, oy + 12 + bobY, 1, 4, C.L);
  fillRect(png, ox + 6, oy + 16 + bobY, 4, 2, C.G);
  fillRect(png, ox + 6, oy + 18 + bobY, 4, 1, C.K);
  fillRect(png, ox + 9, oy + 15 + bobY, 1, 1, C.K);

  fillRect(png, ox + 23, oy + 10 + bobY, 3, 1, C.K);
  fillRect(png, ox + 26, oy + 11 + bobY, 1, 5, C.K);
  fillRect(png, ox + 22, oy + 11 + bobY, 1, 3, C.K);
  fillRect(png, ox + 23, oy + 11 + bobY, 3, 4, C.G);
  fillRect(png, ox + 25, oy + 11 + bobY, 1, 4, C.D);
  fillRect(png, ox + 22, oy + 15 + bobY, 4, 2, C.G);
  fillRect(png, ox + 22, oy + 17 + bobY, 4, 1, C.K);
}

function drawCrossedArms(png, ox, oy) {
  fillRect(png, ox + 8, oy + 14, 2, 4, C.K);
  fillRect(png, ox + 22, oy + 14, 2, 4, C.K);
  fillRect(png, ox + 10, oy + 15, 12, 4, C.K);
  fillRect(png, ox + 10, oy + 16, 12, 2, C.G);
  fillRect(png, ox + 11, oy + 16, 4, 1, C.L);
  fillRect(png, ox + 16, oy + 16, 1, 2, C.D);
  fillRect(png, ox + 18, oy + 17, 4, 1, C.D);
}

function drawDroopArms(png, ox, oy, leanX = 1, darkMode = false) {
  const body = darkMode ? C.D : C.G;
  const sh = darkMode ? C.N : C.D;
  fillRect(png, ox + 8 + leanX, oy + 14, 2, 1, C.K);
  fillRect(png, ox + 7 + leanX, oy + 15, 1, 5, C.K);
  fillRect(png, ox + 8 + leanX, oy + 15, 2, 5, body);
  fillRect(png, ox + 8 + leanX, oy + 20, 2, 1, C.K);

  fillRect(png, ox + 21 + leanX, oy + 15, 3, 1, C.K);
  fillRect(png, ox + 24 + leanX, oy + 16, 1, 5, C.K);
  fillRect(png, ox + 22 + leanX, oy + 16, 2, 5, sh);
  fillRect(png, ox + 22 + leanX, oy + 21, 2, 1, C.K);
}

function drawSkull(png, x, y) {
  fillRect(png, x + 1, y, 4, 1, C.K);
  fillRect(png, x, y + 1, 1, 3, C.K);
  fillRect(png, x + 5, y + 1, 1, 3, C.K);
  fillRect(png, x + 1, y + 1, 4, 3, C.C);
  setPixel(png, x + 2, y + 2, C.K);
  setPixel(png, x + 4, y + 2, C.K);
  fillRect(png, x + 1, y + 4, 4, 1, C.K);
  setPixel(png, x + 2, y + 4, C.C);
  setPixel(png, x + 4, y + 4, C.C);
  fillRect(png, x + 1, y + 5, 4, 1, C.K);
}

function generateCactusSheet() {
  const sheet = createCanvas(128, 128);
  const meta = { frameWidth: 32, frameHeight: 32, moods: {} };

  const moods = ['locked_in', 'mid', 'cooked', 'terminally_online'];
  moods.forEach((mood, row) => {
    meta.moods[mood] = { row, frames: 4, fps: mood === 'cooked' ? 6 : 4 };
    for (let f = 0; f < 4; f++) {
      const ox = f * 32;
      const oy = row * 32;
      drawPot(sheet, ox, oy);

      if (mood === 'locked_in') {
        const bob = f === 1 ? 1 : 0;
        drawCactusTorso(sheet, ox, oy, 0, false, bob);
        drawUpArms(sheet, ox, oy, bob);
        // sunglasses
        fillRect(sheet, ox + 11, oy + 10 + bob, 10, 2, C.K);
        fillRect(sheet, ox + 12, oy + 11 + bob, 3, 1, C.U);
        fillRect(sheet, ox + 17, oy + 11 + bob, 3, 1, C.U);
        setPixel(sheet, ox + 12 + (f % 2), oy + 11 + bob, C.P);
        setPixel(sheet, ox + 17 + (f % 2), oy + 11 + bob, C.P);
        // smile
        fillRect(sheet, ox + 14, oy + 14 + bob, 4, 1, C.K);
        if (f === 3) {
          setPixel(sheet, ox + 26, oy + 6, C.Y);
          setPixel(sheet, ox + 25, oy + 7, C.Y);
          setPixel(sheet, ox + 27, oy + 7, C.Y);
          setPixel(sheet, ox + 26, oy + 8, C.Y);
        }
      } else if (mood === 'mid') {
        drawCactusTorso(sheet, ox, oy, 0, false, 0);
        drawCrossedArms(sheet, ox, oy);
        const eyeShift = f === 1 ? -1 : f === 3 ? 1 : 0;
        // raised eyebrow right
        fillRect(sheet, ox + 12, oy + 10, 3, 1, C.K);
        fillRect(sheet, ox + 17, oy + 9, 3, 1, C.K);
        if (f === 2) {
          fillRect(sheet, ox + 12, oy + 12, 3, 1, C.K);
          fillRect(sheet, ox + 17, oy + 12, 3, 1, C.K);
        } else {
          fillRect(sheet, ox + 12, oy + 11, 2, 2, C.C);
          fillRect(sheet, ox + 17, oy + 11, 2, 2, C.C);
          setPixel(sheet, ox + 13 + eyeShift, oy + 12, C.K);
          setPixel(sheet, ox + 18 + eyeShift, oy + 12, C.K);
        }
        fillRect(sheet, ox + 14, oy + 14, 4, 1, C.K);
      } else if (mood === 'cooked') {
        const lean = f % 2 === 0 ? 1 : 2;
        drawCactusTorso(sheet, ox, oy, lean, false, 1);
        drawDroopArms(sheet, ox, oy, lean, false);
        // spiral eyes alternating
        const e1 = f % 2 === 0 ? C.W : C.K;
        const e2 = f % 2 === 0 ? C.K : C.W;
        fillRect(sheet, ox + 12 + lean, oy + 11, 3, 3, C.C);
        fillRect(sheet, ox + 17 + lean, oy + 11, 3, 3, C.C);
        setPixel(sheet, ox + 13 + lean, oy + 12, e1);
        setPixel(sheet, ox + 12 + lean, oy + 11, e2);
        setPixel(sheet, ox + 18 + lean, oy + 12, e1);
        setPixel(sheet, ox + 19 + lean, oy + 11, e2);
        // wavy mouth
        setPixel(sheet, ox + 14 + lean, oy + 16, C.K);
        setPixel(sheet, ox + 15 + lean, oy + 15, C.K);
        setPixel(sheet, ox + 16 + lean, oy + 16, C.K);
        setPixel(sheet, ox + 17 + lean, oy + 15, C.K);
        // sweat drop falling
        const sy = 9 + f * 2;
        setPixel(sheet, ox + 23 + lean, oy + sy, C.P);
        setPixel(sheet, ox + 23 + lean, oy + sy + 1, C.P);
        setPixel(sheet, ox + 22 + lean, oy + sy + 1, C.C);
      } else {
        drawCactusTorso(sheet, ox, oy, 0, true, 0);
        drawDroopArms(sheet, ox, oy, 0, true);
        // cyan phone glow eyes
        fillRect(sheet, ox + 12, oy + 11, 3, 3, C.N);
        fillRect(sheet, ox + 17, oy + 11, 3, 3, C.N);
        fillRect(sheet, ox + 13, oy + 12, 2, 2, C.P);
        fillRect(sheet, ox + 18, oy + 12, 2, 2, C.P);
        if (f % 2 === 1) {
          setPixel(sheet, ox + 13, oy + 12, C.C);
          setPixel(sheet, ox + 18, oy + 12, C.C);
        }
        // glowing phone rectangle in front
        fillRect(sheet, ox + 13, oy + 17, 6, 4, C.K);
        fillRect(sheet, ox + 14, oy + 18, 4, 2, C.P);
        // floating skull
        const skullBob = f === 1 ? 0 : f === 3 ? 2 : 1;
        drawSkull(sheet, ox + 24, oy + skullBob);
      }
    }
  });

  fs.writeFileSync(path.join(sheetsDir, 'cactus.png'), PNG.sync.write(sheet));
  fs.writeFileSync(path.join(sheetsDir, 'cactus.json'), JSON.stringify(meta, null, 2));
}

function generateAccessoriesSheet() {
  const sheet = createCanvas(160, 32);
  const items = ['cowboy_hat', 'earbuds', 'flower_crown', 'tumbler_pot', 'santa_hat'];

  // 0: cowboy_hat
  {
    const ox = 0;
    fillRect(sheet, ox + 11, 3, 10, 1, C.K);
    fillRect(sheet, ox + 10, 4, 12, 3, C.A);
    fillRect(sheet, ox + 10, 4, 4, 2, C.S);
    fillRect(sheet, ox + 10, 6, 12, 1, C.T);
    fillRect(sheet, ox + 6, 7, 20, 1, C.K);
    fillRect(sheet, ox + 7, 8, 18, 1, C.S);
    fillRect(sheet, ox + 6, 8, 1, 1, C.K);
    fillRect(sheet, ox + 25, 8, 1, 1, C.K);
    fillRect(sheet, ox + 7, 9, 18, 1, C.K);
  }

  // 1: earbuds
  {
    const ox = 32;
    fillRect(sheet, ox + 9, 11, 2, 2, C.C);
    fillRect(sheet, ox + 9, 13, 1, 4, C.C);
    fillRect(sheet, ox + 21, 11, 2, 2, C.C);
    fillRect(sheet, ox + 22, 13, 1, 4, C.C);
    setPixel(sheet, ox + 10, 17, C.C);
    setPixel(sheet, ox + 21, 17, C.C);
    fillRect(sheet, ox + 11, 18, 10, 1, C.C);
  }

  // 2: flower_crown
  {
    const ox = 64;
    fillRect(sheet, ox + 11, 6, 10, 2, C.L);
    fillRect(sheet, ox + 11, 5, 2, 2, C.W);
    setPixel(sheet, ox + 12, 6, C.Y);
    fillRect(sheet, ox + 15, 4, 3, 3, C.Y);
    setPixel(sheet, ox + 16, 5, C.W);
    fillRect(sheet, ox + 19, 5, 2, 2, C.W);
    setPixel(sheet, ox + 20, 6, C.Y);
  }

  // 3: tumbler_pot
  {
    drawPot(sheet, 96, 0, 'tumbler');
  }

  // 4: santa_hat
  {
    const ox = 128;
    const hatRed = [214, 40, 40, 255];
    const hatDark = [158, 22, 28, 255];
    fillRect(sheet, ox + 12, 2, 6, 1, C.K);
    fillRect(sheet, ox + 12, 3, 6, 2, hatRed);
    fillRect(sheet, ox + 11, 4, 1, 2, C.K);
    fillRect(sheet, ox + 11, 5, 8, 2, hatRed);
    fillRect(sheet, ox + 17, 5, 2, 2, hatDark);
    fillRect(sheet, ox + 18, 3, 3, 2, hatRed);
    fillRect(sheet, ox + 20, 4, 3, 3, C.C);
    fillRect(sheet, ox + 9, 6, 12, 1, C.K);
    fillRect(sheet, ox + 9, 7, 12, 2, C.C);
    fillRect(sheet, ox + 9, 9, 12, 1, C.K);
  }

  fs.writeFileSync(path.join(sheetsDir, 'accessories.png'), PNG.sync.write(sheet));
  fs.writeFileSync(
    path.join(sheetsDir, 'accessories.json'),
    JSON.stringify({ frameWidth: 32, frameHeight: 32, items }, null, 2)
  );
}

function generateOwlSheet() {
  const sheet = createCanvas(64, 16);
  for (let f = 0; f < 4; f++) {
    const ox = f * 16;
    fillRect(sheet, ox + 4, 2, 2, 2, C.U);
    fillRect(sheet, ox + 10, 2, 2, 2, C.U);
    fillRect(sheet, ox + 5, 3, 6, 1, C.K);
    fillRect(sheet, ox + 4, 4, 8, 8, C.U);
    fillRect(sheet, ox + 5, 8, 6, 4, C.O);
    fillRect(sheet, ox + 3, 5, 1, 6, C.K);
    fillRect(sheet, ox + 12, 5, 1, 6, C.K);
    if (f === 2) {
      fillRect(sheet, ox + 5, 6, 2, 1, C.K);
      fillRect(sheet, ox + 9, 6, 2, 1, C.K);
    } else {
      fillRect(sheet, ox + 5, 5, 2, 2, C.Y);
      fillRect(sheet, ox + 9, 5, 2, 2, C.Y);
      setPixel(sheet, ox + 6, 6, C.K);
      setPixel(sheet, ox + 10, 6, C.K);
    }
    setPixel(sheet, ox + 7, 7, C.S);
    setPixel(sheet, ox + 8, 7, C.S);
    fillRect(sheet, ox + 5, 12, 2, 1, C.Y);
    fillRect(sheet, ox + 9, 12, 2, 1, C.Y);
  }
  fs.writeFileSync(path.join(sheetsDir, 'owl.png'), PNG.sync.write(sheet));
  fs.writeFileSync(
    path.join(sheetsDir, 'owl.json'),
    JSON.stringify({ frameWidth: 16, frameHeight: 16, frames: 4, fps: 3 }, null, 2)
  );
}

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

function drawDitherBand(png, y0, h, colA, colB, ratio) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = 0; x < png.width; x++) {
      const threshold = (BAYER4[y % 4][x % 4] + 0.5) / 16;
      setPixel(png, x, y, ratio > threshold ? colB : colA);
    }
  }
}

function drawCrescentMoon(png, cx, cy, rOuter = 5, shiftX = 2.6, shiftY = -1.8, rCut = 4.2) {
  for (let dy = -rOuter; dy <= rOuter; dy++) {
    for (let dx = -rOuter; dx <= rOuter; dx++) {
      const inOuter = dx * dx + dy * dy <= rOuter * rOuter;
      const inCut = (dx - shiftX) * (dx - shiftX) + (dy - shiftY) * (dy - shiftY) <= rCut * rCut;
      if (inOuter && !inCut) {
        setPixel(png, cx + dx, cy + dy, dy < 0 ? C.B : C.Y);
      }
    }
  }
}

function drawSkyOwl(png, cx, cy) {
  fillRect(png, cx - 5, cy - 1, 3, 1, C.O);
  fillRect(png, cx + 3, cy - 1, 3, 1, C.O);
  fillRect(png, cx - 3, cy, 7, 1, C.S);
  fillRect(png, cx - 2, cy - 1, 5, 3, C.U);
  fillRect(png, cx - 1, cy + 2, 3, 1, C.O);
  setPixel(png, cx - 1, cy - 2, C.O);
  setPixel(png, cx + 1, cy - 2, C.O);
  setPixel(png, cx - 1, cy, C.Y);
  setPixel(png, cx + 1, cy, C.Y);
}

function generateBackgroundsSheet() {
  const sheet = createCanvas(160, 384);
  const scenes = [
    { name: 'morning', skyTop: C.U, skyBot: C.R, mesa: C.U, dune: C.N, owl: true },
    { name: 'day', skyTop: C.U, skyBot: C.N, mesa: C.R, dune: C.U, owl: false },
    { name: 'dusk', skyTop: C.N, skyBot: C.R, mesa: C.U, dune: C.N, owl: true },
    { name: 'night', skyTop: C.N, skyBot: C.U, mesa: C.N, dune: C.U, owl: true }
  ];

  scenes.forEach((scene, idx) => {
    const oy = idx * 96;
    fillRect(sheet, 0, oy, 160, 36, scene.skyTop);
    drawDitherBand(sheet, oy + 36, 12, scene.skyTop, scene.skyBot, 0.5);
    fillRect(sheet, 0, oy + 48, 160, 28, scene.skyBot);

    const stars = [[18, 12], [44, 24], [76, 10], [104, 18], [142, 9], [95, 28], [28, 30], [64, 21]];
    for (const [sx, sy] of stars) {
      setPixel(sheet, sx, oy + sy, (sx + sy) % 3 === 0 ? C.P : C.C);
    }
    drawCrescentMoon(sheet, 128, oy + 19, 6, 2.8, -2.0, 5.0);
    if (scene.owl) {
      drawSkyOwl(sheet, 36, oy + 16);
    }

    fillRect(sheet, 12, oy + 56, 36, 16, scene.mesa);
    fillRect(sheet, 18, oy + 50, 24, 6, scene.mesa);
    fillRect(sheet, 102, oy + 58, 44, 14, scene.mesa);
    fillRect(sheet, 112, oy + 52, 22, 6, scene.mesa);

    for (let x = 0; x < 160; x++) {
      const hill = Math.round(Math.sin(x / 18) * 3) + 70;
      fillRect(sheet, x, oy + hill, 1, 96 - hill, scene.dune);
    }
    drawDitherBand(sheet, oy + 82, 6, scene.dune, C.K, 0.35);
  });

  fs.writeFileSync(path.join(sheetsDir, 'backgrounds.png'), PNG.sync.write(sheet));
  fs.writeFileSync(
    path.join(sheetsDir, 'backgrounds.json'),
    JSON.stringify({ frameWidth: 160, frameHeight: 96, scenes: scenes.map((s) => s.name) }, null, 2)
  );
}

generateCactusSheet();
generateAccessoriesSheet();
generateOwlSheet();
generateBackgroundsSheet();
generateSeasonsSheet();
generatePanoramaSheet();

function generatePanoramaSheet() {
  const w = 320;
  const h = 180;
  const img = createCanvas(w, h);

  fillRect(img, 0, 0, w, 68, C.N);
  drawDitherBand(img, 68, 18, C.N, C.U, 0.5);
  fillRect(img, 0, 86, w, 40, C.U);

  const stars = [
    [14, 14], [38, 28], [62, 11], [95, 22], [124, 16], [156, 9],
    [188, 26], [218, 13], [244, 24], [278, 15], [304, 29], [48, 46],
    [110, 40], [170, 44], [232, 39], [290, 48]
  ];
  for (const [sx, sy] of stars) {
    setPixel(img, sx, sy, (sx + sy) % 3 === 0 ? C.P : C.C);
  }
  drawCrescentMoon(img, 268, 24, 7, 3.2, -2.2, 5.8);
  drawSkyOwl(img, 76, 28);

  for (let x = 0; x < w; x++) {
    const ridge = Math.round(Math.sin(x / 28) * 8 + Math.cos(x / 13) * 4) + 98;
    fillRect(img, x, ridge, 1, h - ridge, C.U);
  }

  fillRect(img, 26, 86, 52, 34, C.R);
  fillRect(img, 36, 76, 32, 10, C.R);
  fillRect(img, 208, 82, 62, 38, C.R);
  fillRect(img, 220, 72, 36, 10, C.R);

  for (let x = 0; x < w; x++) {
    const duneY = Math.round(Math.sin(x / 36) * 7 + Math.sin(x / 19) * 3) + 124;
    fillRect(img, x, duneY, 1, h - duneY, C.T);
    fillRect(img, x, duneY, 1, 2, C.S);
  }
  drawDitherBand(img, 148, 12, C.T, C.R, 0.5);
  fillRect(img, 0, 160, w, 20, C.R);

  const cactiSpots = [
    [18, 122], [74, 130], [142, 118], [194, 126], [288, 120]
  ];
  for (const [cx, cy] of cactiSpots) {
    fillRect(img, cx, cy - 16, 4, 18, C.D);
    fillRect(img, cx - 4, cy - 12, 3, 6, C.D);
    fillRect(img, cx - 3, cy - 8, 3, 2, C.D);
    fillRect(img, cx + 5, cy - 10, 3, 5, C.D);
    fillRect(img, cx + 4, cy - 7, 3, 2, C.D);
    setPixel(img, cx + 1, cy - 17, C.G);
  }

  fillRect(img, 152, 134, 16, 12, C.K);
  fillRect(img, 154, 130, 12, 4, C.A);
  fillRect(img, 157, 138, 6, 5, C.Y);

  for (let y = 142; y < h; y++) {
    const t = (y - 142) / (h - 142);
    const rx = Math.round(240 - t * 90 + Math.sin(y / 5) * 8);
    const rw = Math.round(6 + t * 18);
    fillRect(img, rx, y, rw, 1, C.U);
    if (y % 4 === 0) {
      fillRect(img, rx + 2, y, Math.max(2, Math.floor(rw / 2)), 1, C.P);
    }
  }

  fs.writeFileSync(path.join(sheetsDir, 'panorama.png'), PNG.sync.write(img));
}

function generateSeasonsSheet() {
  const scenes = ['winter', 'spring', 'summer', 'monsoon', 'festive'];
  const sheet = createCanvas(160, 96 * scenes.length);
  const brightRed = [214, 40, 40, 255];

  // 0: winter (snowy caps, red scarf snowman, decorated tree with presents)
  {
    const oy = 0;
    fillRect(sheet, 18, oy + 49, 24, 2, C.C);
    fillRect(sheet, 12, oy + 55, 6, 2, C.C);
    fillRect(sheet, 42, oy + 55, 6, 2, C.C);
    fillRect(sheet, 112, oy + 51, 22, 2, C.C);
    fillRect(sheet, 102, oy + 57, 10, 2, C.C);
    for (let x = 0; x < 160; x++) {
      const hill = Math.round(Math.sin(x / 18) * 3) + 70;
      fillRect(sheet, x, oy + hill, 1, 3, C.C);
    }
    const tx = 116;
    fillRect(sheet, tx + 4, oy + 62, 4, 8, C.R);
    fillRect(sheet, tx, oy + 58, 12, 4, C.D);
    fillRect(sheet, tx + 1, oy + 54, 10, 4, C.G);
    fillRect(sheet, tx + 2, oy + 50, 8, 4, C.D);
    fillRect(sheet, tx + 4, oy + 46, 4, 4, C.G);
    fillRect(sheet, tx + 5, oy + 44, 2, 2, C.Y);
    setPixel(sheet, tx + 3, oy + 59, brightRed);
    setPixel(sheet, tx + 8, oy + 58, C.P);
    setPixel(sheet, tx + 4, oy + 55, C.Y);
    setPixel(sheet, tx + 7, oy + 52, brightRed);
    fillRect(sheet, 110, oy + 66, 5, 4, brightRed);
    fillRect(sheet, 112, oy + 66, 1, 4, C.Y);
    fillRect(sheet, 18, oy + 62, 8, 8, C.C);
    fillRect(sheet, 19, oy + 57, 6, 5, C.C);
    fillRect(sheet, 19, oy + 62, 6, 2, brightRed);
    fillRect(sheet, 23, oy + 64, 2, 2, brightRed);
    fillRect(sheet, 18, oy + 56, 8, 1, C.K);
    fillRect(sheet, 20, oy + 53, 4, 3, C.K);
    setPixel(sheet, 21, oy + 58, C.K);
    setPixel(sheet, 23, oy + 58, C.K);
    setPixel(sheet, 22, oy + 60, C.T);
  }

  // 1: spring (blooming grass tufts, wildflowers, and butterflies)
  {
    const oy = 96;
    const spots = [14, 26, 40, 54, 108, 122, 136, 148];
    spots.forEach((sx, idx) => {
      const sy = Math.round(Math.sin(sx / 18) * 3) + 70;
      fillRect(sheet, sx - 2, oy + sy - 2, 5, 2, C.D);
      fillRect(sheet, sx, oy + sy - 5, 1, 5, C.L);
      fillRect(sheet, sx - 1, oy + sy - 7, 3, 2, idx % 2 === 0 ? C.W : C.Y);
      setPixel(sheet, sx, oy + sy - 7, C.C);
    });
    const flies = [[28, 36, C.W], [126, 30, C.P]];
    for (const [fx, fy, wing] of flies) {
      fillRect(sheet, fx - 2, oy + fy, 2, 3, wing);
      fillRect(sheet, fx + 1, oy + fy, 2, 3, wing);
      fillRect(sheet, fx, oy + fy + 1, 1, 2, C.K);
    }
  }

  // 2: summer (glowing desert campfire, prickly blossoms, and night embers)
  {
    const oy = 192;
    const blooms = [20, 44, 114, 138];
    for (const bx of blooms) {
      const by = Math.round(Math.sin(bx / 18) * 3) + 70;
      fillRect(sheet, bx, oy + by - 4, 3, 4, C.G);
      fillRect(sheet, bx, oy + by - 6, 3, 2, C.Y);
    }
    fillRect(sheet, 24, oy + 67, 8, 3, C.R);
    fillRect(sheet, 25, oy + 63, 6, 4, C.T);
    fillRect(sheet, 27, oy + 60, 2, 4, C.Y);
    setPixel(sheet, 28, oy + 57, C.Y);
    setPixel(sheet, 128, oy + 26, C.Y);
    setPixel(sheet, 136, oy + 20, C.Y);
  }

  // 3: monsoon (storm clouds, lightning peek, wet grass, and rain puddles)
  {
    const oy = 288;
    fillRect(sheet, 14, oy + 8, 42, 8, C.O);
    fillRect(sheet, 22, oy + 4, 26, 4, C.O);
    fillRect(sheet, 82, oy + 10, 38, 8, C.U);
    fillRect(sheet, 90, oy + 6, 22, 4, C.U);
    fillRect(sheet, 100, oy + 18, 3, 5, C.Y);
    fillRect(sheet, 98, oy + 23, 3, 5, C.Y);
    fillRect(sheet, 20, oy + 78, 26, 3, C.P);
    fillRect(sheet, 110, oy + 80, 28, 3, C.P);
    for (let x = 10; x < 152; x += 24) {
      const gy = Math.round(Math.sin(x / 18) * 3) + 70;
      fillRect(sheet, x, oy + gy - 3, 2, 3, C.L);
    }
  }

  // 4: festive (string bunting lights and glowing diyas)
  {
    const oy = 384;
    const bulbCols = [C.Y, C.W, C.P, brightRed];
    for (let x = 10; x < 54; x += 11) {
      fillRect(sheet, x, oy + 28 + ((x % 22) >> 3), 3, 3, bulbCols[Math.floor(x / 11) % 4]);
    }
    for (let x = 100; x < 148; x += 11) {
      fillRect(sheet, x, oy + 28 + ((x % 22) >> 3), 3, 3, bulbCols[Math.floor(x / 11) % 4]);
    }
    const diyaX = [18, 38, 114, 136];
    for (const dx of diyaX) {
      const dy = Math.round(Math.sin(dx / 18) * 3) + 70;
      fillRect(sheet, dx, oy + dy - 2, 7, 2, C.T);
      fillRect(sheet, dx + 2, oy + dy - 5, 3, 3, C.Y);
      setPixel(sheet, dx + 3, oy + dy - 6, C.C);
    }
  }

  fs.writeFileSync(path.join(sheetsDir, 'seasons.png'), PNG.sync.write(sheet));
  fs.writeFileSync(
    path.join(sheetsDir, 'seasons.json'),
    JSON.stringify({ frameWidth: 160, frameHeight: 96, seasons: scenes }, null, 2)
  );
}
