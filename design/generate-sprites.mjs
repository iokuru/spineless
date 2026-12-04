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
  const sheet = createCanvas(128, 32);
  const items = ['cowboy_hat', 'earbuds', 'flower_crown', 'tumbler_pot'];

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
    for (let x = 0; x < 160; x++) {
      const threshold = (BAYER4[y % 4][x % 4] + 0.5) / 16;
      setPixel(png, x, y, ratio > threshold ? colB : colA);
    }
  }
}

function generateBackgroundsSheet() {
  const sheet = createCanvas(160, 384);
  const scenes = [
    { name: 'morning', skyTop: C.B, skyBot: C.S, mesa: C.T, dune: C.A, night: false },
    { name: 'day', skyTop: C.C, skyBot: C.B, mesa: C.A, dune: C.S, night: false },
    { name: 'dusk', skyTop: C.U, skyBot: C.T, mesa: C.R, dune: C.U, night: false },
    { name: 'night', skyTop: C.N, skyBot: C.U, mesa: C.N, dune: C.U, night: true }
  ];

  scenes.forEach((scene, idx) => {
    const oy = idx * 96;
    fillRect(sheet, 0, oy, 160, 36, scene.skyTop);
    drawDitherBand(sheet, oy + 36, 12, scene.skyTop, scene.skyBot, 0.5);
    fillRect(sheet, 0, oy + 48, 160, 28, scene.skyBot);

    if (scene.night) {
      const stars = [[18, 12], [44, 24], [76, 10], [112, 18], [138, 9], [95, 28], [28, 30]];
      for (const [sx, sy] of stars) {
        setPixel(sheet, sx, oy + sy, C.C);
      }
      fillRect(sheet, 126, oy + 14, 8, 8, C.S);
      fillRect(sheet, 129, oy + 14, 5, 6, scene.skyTop);
    } else {
      fillRect(sheet, 122, oy + 16, 12, 12, C.Y);
      fillRect(sheet, 124, oy + 18, 8, 8, C.B);
    }

    // distant mesas
    fillRect(sheet, 12, oy + 56, 36, 16, scene.mesa);
    fillRect(sheet, 18, oy + 50, 24, 6, scene.mesa);
    fillRect(sheet, 102, oy + 58, 44, 14, scene.mesa);
    fillRect(sheet, 112, oy + 52, 22, 6, scene.mesa);

    // dunes foreground
    for (let x = 0; x < 160; x++) {
      const hill = Math.round(Math.sin(x / 18) * 3) + 70;
      fillRect(sheet, x, oy + hill, 1, 96 - hill, scene.dune);
    }
    drawDitherBand(sheet, oy + 82, 6, scene.dune, C.K, 0.25);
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
