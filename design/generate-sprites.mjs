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
  const sheet = createCanvas(288, 32);
  const items = [
    'cowboy_hat',
    'earbuds',
    'flower_crown',
    'tumbler_pot',
    'santa_hat',
    'rain_umbrella',
    'sun_hat',
    'knit_beanie',
    'party_crown'
  ];
  const brightRed = [214, 40, 40, 255];
  const darkRed = [158, 22, 28, 255];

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
    fillRect(sheet, ox + 10, 6, 12, 2, C.K);
    fillRect(sheet, ox + 11, 6, 10, 2, C.L);
    fillRect(sheet, ox + 10, 4, 4, 4, C.K);
    fillRect(sheet, ox + 11, 5, 2, 2, C.W);
    setPixel(sheet, ox + 12, 6, C.Y);
    fillRect(sheet, ox + 14, 3, 5, 4, C.K);
    fillRect(sheet, ox + 15, 4, 3, 3, C.Y);
    setPixel(sheet, ox + 16, 5, C.W);
    fillRect(sheet, ox + 18, 4, 4, 4, C.K);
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
    fillRect(sheet, ox + 12, 2, 6, 1, C.K);
    fillRect(sheet, ox + 12, 3, 6, 2, brightRed);
    fillRect(sheet, ox + 11, 4, 1, 2, C.K);
    fillRect(sheet, ox + 11, 5, 8, 2, brightRed);
    fillRect(sheet, ox + 17, 5, 2, 2, darkRed);
    fillRect(sheet, ox + 18, 3, 3, 2, brightRed);
    fillRect(sheet, ox + 20, 4, 3, 3, C.C);
    fillRect(sheet, ox + 9, 6, 12, 1, C.K);
    fillRect(sheet, ox + 9, 7, 12, 2, C.C);
    fillRect(sheet, ox + 9, 9, 12, 1, C.K);
  }

  // 5: rain_umbrella (overhead colorful canopy held at right side)
  {
    const ox = 160;
    // top finial tip
    fillRect(sheet, ox + 15, 0, 2, 2, C.K);
    setPixel(sheet, ox + 15, 0, C.Y);
    // canopy outline & arched dome (x=4..27, y=1..6)
    fillRect(sheet, ox + 10, 1, 12, 1, C.K);
    fillRect(sheet, ox + 7, 2, 18, 1, C.K);
    fillRect(sheet, ox + 5, 3, 22, 3, C.K);
    // alternating bright panels inside canopy
    fillRect(sheet, ox + 11, 2, 3, 3, brightRed);
    fillRect(sheet, ox + 14, 2, 4, 3, C.Y);
    fillRect(sheet, ox + 18, 2, 3, 3, C.P);
    fillRect(sheet, ox + 6, 3, 5, 2, C.P);
    fillRect(sheet, ox + 21, 3, 5, 2, brightRed);
    fillRect(sheet, ox + 8, 2, 3, 2, C.P);
    fillRect(sheet, ox + 21, 2, 3, 2, brightRed);
    // scalloped bottom trim
    for (let sx = 6; sx < 26; sx += 5) {
      fillRect(sheet, ox + sx, 5, 4, 1, C.K);
    }
    // shaft down right shoulder with curved amber J-handle
    fillRect(sheet, ox + 23, 5, 2, 12, C.K);
    fillRect(sheet, ox + 24, 6, 1, 10, C.S);
    fillRect(sheet, ox + 21, 15, 4, 3, C.K);
    fillRect(sheet, ox + 22, 16, 2, 1, C.T);
  }

  // 6: sun_hat (wide woven summer straw sun hat with coral ribbon)
  {
    const ox = 192;
    fillRect(sheet, ox + 10, 2, 12, 1, C.K);
    fillRect(sheet, ox + 9, 3, 14, 4, C.K);
    fillRect(sheet, ox + 10, 3, 12, 3, C.Y);
    fillRect(sheet, ox + 10, 3, 4, 2, C.B);
    fillRect(sheet, ox + 10, 5, 12, 1, brightRed);
    setPixel(sheet, ox + 19, 5, C.P);
    // extra wide sun brim
    fillRect(sheet, ox + 4, 6, 24, 3, C.K);
    fillRect(sheet, ox + 5, 7, 22, 1, C.Y);
    fillRect(sheet, ox + 6, 7, 6, 1, C.B);
    fillRect(sheet, ox + 3, 8, 3, 1, C.K);
    fillRect(sheet, ox + 26, 8, 3, 1, C.K);
  }

  // 7: knit_beanie (cozy indigo-cyan ribbed beanie with pom)
  {
    const ox = 224;
    fillRect(sheet, ox + 14, 1, 4, 3, C.K);
    fillRect(sheet, ox + 15, 2, 2, 1, C.C);
    fillRect(sheet, ox + 10, 3, 12, 4, C.K);
    fillRect(sheet, ox + 11, 4, 10, 3, C.U);
    fillRect(sheet, ox + 11, 5, 10, 1, C.W);
    fillRect(sheet, ox + 9, 6, 14, 4, C.K);
    fillRect(sheet, ox + 10, 7, 12, 2, C.P);
    setPixel(sheet, ox + 12, 7, C.C);
    setPixel(sheet, ox + 16, 7, C.C);
    setPixel(sheet, ox + 20, 7, C.C);
  }

  // 8: party_crown (gold spiked royal festive crown with gems)
  {
    const ox = 256;
    fillRect(sheet, ox + 9, 3, 3, 2, C.K);
    fillRect(sheet, ox + 14, 2, 4, 3, C.K);
    fillRect(sheet, ox + 20, 3, 3, 2, C.K);
    fillRect(sheet, ox + 9, 4, 14, 5, C.K);
    setPixel(sheet, ox + 10, 4, C.Y);
    fillRect(sheet, ox + 15, 3, 2, 2, C.Y);
    setPixel(sheet, ox + 21, 4, C.Y);
    fillRect(sheet, ox + 10, 5, 12, 3, C.Y);
    fillRect(sheet, ox + 10, 5, 3, 2, C.B);
    setPixel(sheet, ox + 12, 6, brightRed);
    setPixel(sheet, ox + 16, 6, C.P);
    setPixel(sheet, ox + 19, 6, brightRed);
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

function drawPixelSun(png, cx, cy, r = 6, withRays = true) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= r * r) {
        setPixel(png, cx + dx, cy + dy, d2 <= (r - 2) * (r - 2) ? C.B : C.Y);
      }
    }
  }
  if (withRays) {
    fillRect(png, cx - 1, cy - r - 3, 2, 2, C.Y);
    fillRect(png, cx - 1, cy + r + 2, 2, 2, C.Y);
    fillRect(png, cx - r - 3, cy - 1, 2, 2, C.Y);
    fillRect(png, cx + r + 2, cy - 1, 2, 2, C.Y);
    setPixel(png, cx - r - 1, cy - r - 1, C.B);
    setPixel(png, cx + r + 1, cy - r - 1, C.B);
    setPixel(png, cx - r - 1, cy + r + 1, C.B);
    setPixel(png, cx + r + 1, cy + r + 1, C.B);
  }
}

function drawSkyCloud(png, cx, cy, w, tint = C.C, topTint = C.C) {
  fillRect(png, cx, cy, w, 6, C.K);
  fillRect(png, cx + 4, cy - 3, w - 8, 3, C.K);
  fillRect(png, cx + 1, cy + 1, w - 2, 4, tint);
  fillRect(png, cx + 5, cy - 2, w - 10, 4, topTint);
}

function drawDayBird(png, cx, cy) {
  fillRect(png, cx - 3, cy - 1, 2, 1, C.K);
  fillRect(png, cx + 2, cy - 1, 2, 1, C.K);
  fillRect(png, cx - 1, cy, 3, 1, C.K);
  setPixel(png, cx, cy, C.C);
}

function generateBackgroundsSheet() {
  const sheet = createCanvas(160, 384);
  const scenes = [
    { name: 'morning', skyTop: C.U, skyBot: C.T, mesa: C.R, dune: C.A },
    { name: 'day', skyTop: [52, 88, 152, 255], skyBot: [92, 134, 186, 255], mesa: C.R, dune: C.T },
    { name: 'dusk', skyTop: C.N, skyBot: C.R, mesa: C.U, dune: C.N },
    { name: 'night', skyTop: C.N, skyBot: C.U, mesa: C.N, dune: C.U }
  ];

  scenes.forEach((scene, idx) => {
    const oy = idx * 96;
    fillRect(sheet, 0, oy, 160, 36, scene.skyTop);
    drawDitherBand(sheet, oy + 36, 12, scene.skyTop, scene.skyBot, 0.5);
    fillRect(sheet, 0, oy + 48, 160, 28, scene.skyBot);

    if (scene.name === 'night') {
      const stars = [[18, 12], [44, 24], [76, 10], [104, 18], [142, 9], [95, 28], [28, 30], [64, 21]];
      for (const [sx, sy] of stars) {
        setPixel(sheet, sx, oy + sy, (sx + sy) % 3 === 0 ? C.P : C.C);
      }
      drawCrescentMoon(sheet, 128, oy + 19, 6, 2.8, -2.0, 5.0);
      drawSkyOwl(sheet, 36, oy + 16);
    } else if (scene.name === 'morning') {
      drawSkyCloud(sheet, 18, oy + 16, 24, C.B);
      drawDayBird(sheet, 62, oy + 24);
      drawPixelSun(sheet, 128, oy + 22, 5, true);
    } else if (scene.name === 'day') {
      drawSkyCloud(sheet, 14, oy + 14, 28, C.C);
      drawSkyCloud(sheet, 68, oy + 10, 22, C.B);
      drawDayBird(sheet, 54, oy + 26);
      drawPixelSun(sheet, 128, oy + 18, 6, true);
    } else if (scene.name === 'dusk') {
      drawSkyCloud(sheet, 20, oy + 16, 24, C.U, C.O);
      drawSkyCloud(sheet, 96, oy + 14, 26, C.U, C.O);
      setPixel(sheet, 52, oy + 11, C.B);
      setPixel(sheet, 84, oy + 8, C.C);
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
  const darkRed = [158, 22, 28, 255];

  // 0: winter (snowy mesa caps, outlined snowman with red scarf, present & star pine tree)
  {
    const oy = 0;
    fillRect(sheet, 18, oy + 49, 24, 2, C.C);
    fillRect(sheet, 12, oy + 55, 6, 2, C.C);
    fillRect(sheet, 42, oy + 55, 6, 2, C.C);
    fillRect(sheet, 112, oy + 51, 22, 2, C.C);
    fillRect(sheet, 102, oy + 57, 10, 2, C.C);
    for (let x = 0; x < 160; x++) {
      const hill = Math.round(Math.sin(x / 18) * 3) + 70;
      fillRect(sheet, x, oy + hill, 1, 4, C.C);
      setPixel(sheet, x, oy + hill + 4, C.B);
    }
    const tx = 116;
    fillRect(sheet, tx + 4, oy + 62, 4, 8, C.R);
    fillRect(sheet, tx + 3, oy + 62, 1, 8, C.K);
    fillRect(sheet, tx + 8, oy + 62, 1, 8, C.K);
    fillRect(sheet, tx - 1, oy + 58, 14, 4, C.K);
    fillRect(sheet, tx, oy + 58, 12, 3, C.D);
    fillRect(sheet, tx, oy + 54, 12, 4, C.K);
    fillRect(sheet, tx + 1, oy + 54, 10, 3, C.G);
    fillRect(sheet, tx + 1, oy + 50, 10, 4, C.K);
    fillRect(sheet, tx + 2, oy + 50, 8, 3, C.D);
    fillRect(sheet, tx + 3, oy + 46, 6, 4, C.K);
    fillRect(sheet, tx + 4, oy + 46, 4, 3, C.G);
    fillRect(sheet, tx + 5, oy + 43, 2, 3, C.Y);
    setPixel(sheet, tx + 3, oy + 59, brightRed);
    setPixel(sheet, tx + 8, oy + 59, C.P);
    setPixel(sheet, tx + 4, oy + 55, C.Y);
    setPixel(sheet, tx + 7, oy + 51, brightRed);
    fillRect(sheet, 108, oy + 65, 7, 5, C.K);
    fillRect(sheet, 109, oy + 66, 5, 3, brightRed);
    fillRect(sheet, 111, oy + 65, 1, 5, C.Y);
    // outlined snowman
    fillRect(sheet, 19, oy + 61, 10, 9, C.K);
    fillRect(sheet, 20, oy + 62, 8, 7, C.C);
    fillRect(sheet, 20, oy + 55, 8, 6, C.K);
    fillRect(sheet, 21, oy + 56, 6, 5, C.C);
    fillRect(sheet, 21, oy + 61, 6, 2, brightRed);
    fillRect(sheet, 25, oy + 63, 2, 3, darkRed);
    fillRect(sheet, 19, oy + 54, 10, 2, C.K);
    fillRect(sheet, 21, oy + 51, 6, 3, C.K);
    setPixel(sheet, 22, oy + 57, C.K);
    setPixel(sheet, 25, oy + 57, C.K);
    fillRect(sheet, 23, oy + 59, 2, 1, C.T);
  }

  // 1: spring (outlined pixel tulips, grassy hill tufts, and butterflies)
  {
    const oy = 96;
    const spots = [16, 32, 48, 110, 126, 142];
    spots.forEach((sx, idx) => {
      const sy = Math.round(Math.sin(sx / 18) * 3) + 70;
      const bloom = idx % 2 === 0 ? C.W : C.Y;
      fillRect(sheet, sx - 2, oy + sy - 2, 7, 3, C.D);
      fillRect(sheet, sx, oy + sy - 8, 3, 7, C.K);
      fillRect(sheet, sx + 1, oy + sy - 7, 1, 6, C.L);
      fillRect(sheet, sx - 2, oy + sy - 6, 2, 2, C.G);
      fillRect(sheet, sx + 3, oy + sy - 6, 2, 2, C.G);
      fillRect(sheet, sx - 2, oy + sy - 13, 7, 6, C.K);
      fillRect(sheet, sx - 1, oy + sy - 12, 5, 4, bloom);
      setPixel(sheet, sx + 1, oy + sy - 12, C.C);
      setPixel(sheet, sx + 1, oy + sy - 10, C.B);
    });
    const flies = [[34, 34, C.W], [124, 30, C.P]];
    for (const [fx, fy, wing] of flies) {
      fillRect(sheet, fx - 4, oy + fy - 1, 9, 6, C.K);
      fillRect(sheet, fx - 3, oy + fy, 3, 4, wing);
      fillRect(sheet, fx + 1, oy + fy, 3, 4, wing);
      fillRect(sheet, fx, oy + fy, 1, 4, C.K);
      setPixel(sheet, fx - 1, oy + fy - 2, C.C);
      setPixel(sheet, fx + 1, oy + fy - 2, C.C);
    }
  }

  // 2: summer (sun-warmed desert mesa shimmer, blooming saguaros & campfire under bright day sky)
  {
    const oy = 192;
    drawDitherBand(sheet, oy + 46, 6, [92, 134, 186, 255], C.T, 0.45);
    fillRect(sheet, 12, oy + 56, 36, 16, C.R);
    fillRect(sheet, 18, oy + 50, 24, 6, C.R);
    fillRect(sheet, 102, oy + 58, 44, 14, C.R);
    fillRect(sheet, 112, oy + 52, 22, 6, C.R);
    for (let x = 0; x < 160; x++) {
      const hill = Math.round(Math.sin(x / 18) * 3) + 70;
      fillRect(sheet, x, oy + hill, 1, 96 - hill, C.T);
      fillRect(sheet, x, oy + hill, 1, 2, C.S);
    }
    drawDitherBand(sheet, oy + 82, 6, C.T, C.R, 0.4);
    const sideCacti = [18, 134];
    for (const cx of sideCacti) {
      fillRect(sheet, cx, oy + 54, 6, 16, C.K);
      fillRect(sheet, cx + 1, oy + 55, 4, 15, C.G);
      fillRect(sheet, cx - 3, oy + 58, 4, 5, C.K);
      fillRect(sheet, cx - 2, oy + 59, 3, 3, C.G);
      fillRect(sheet, cx + 2, oy + 52, 2, 2, C.Y);
    }
    fillRect(sheet, 36, oy + 65, 12, 6, C.K);
    fillRect(sheet, 37, oy + 67, 10, 3, C.A);
    fillRect(sheet, 39, oy + 61, 6, 6, brightRed);
    fillRect(sheet, 40, oy + 58, 4, 5, C.Y);
    setPixel(sheet, 42, oy + 55, C.C);
  }

  // 3: monsoon (three storm clouds, lightning bolt, splash puddles, wet reeds)
  {
    const oy = 288;
    const drawCloud = (cx, cy, w) => {
      fillRect(sheet, cx, cy, w, 10, C.K);
      fillRect(sheet, cx + 6, cy - 4, w - 12, 4, C.K);
      fillRect(sheet, cx + 1, cy + 1, w - 2, 8, C.O);
      fillRect(sheet, cx + 7, cy - 3, w - 14, 5, C.U);
      fillRect(sheet, cx + 2, cy + 6, w - 4, 3, C.U);
    };
    drawCloud(8, oy + 20, 38);
    drawCloud(58, oy + 12, 34);
    drawCloud(112, oy + 18, 38);
    fillRect(sheet, 72, oy + 22, 5, 5, C.K);
    fillRect(sheet, 70, oy + 27, 5, 6, C.K);
    fillRect(sheet, 73, oy + 22, 3, 5, C.Y);
    fillRect(sheet, 71, oy + 27, 3, 5, C.C);
    const puddles = [[18, oy + 78, 28], [112, oy + 79, 30]];
    for (const [px, py, pw] of puddles) {
      fillRect(sheet, px, py, pw, 5, C.K);
      fillRect(sheet, px + 1, py + 1, pw - 2, 3, C.P);
      fillRect(sheet, px + 4, py + 2, Math.floor(pw / 2), 1, C.C);
    }
    for (let x = 14; x < 148; x += 26) {
      const gy = Math.round(Math.sin(x / 18) * 3) + 70;
      fillRect(sheet, x, oy + gy - 5, 4, 5, C.K);
      fillRect(sheet, x + 1, oy + gy - 4, 2, 4, C.L);
    }
  }

  // 4: festive (curved string wire with glowing bulbs, sky lanterns, and outlined diyas)
  {
    const oy = 384;
    const bulbCols = [C.Y, C.W, C.P, brightRed];
    for (let x = 8; x <= 54; x++) {
      const wy = oy + 26 + Math.round(Math.sin((x - 8) / 14) * 4);
      setPixel(sheet, x, wy, C.K);
      if ((x - 8) % 11 === 0) {
        fillRect(sheet, x - 1, wy + 1, 4, 4, C.K);
        fillRect(sheet, x, wy + 2, 2, 2, bulbCols[Math.floor(x / 11) % 4]);
      }
    }
    for (let x = 104; x <= 152; x++) {
      const wy = oy + 26 + Math.round(Math.sin((x - 104) / 14) * 4);
      setPixel(sheet, x, wy, C.K);
      if ((x - 104) % 11 === 0) {
        fillRect(sheet, x - 1, wy + 1, 4, 4, C.K);
        fillRect(sheet, x, wy + 2, 2, 2, bulbCols[Math.floor(x / 11) % 4]);
      }
    }
    const lanterns = [[20, oy + 38], [138, oy + 40]];
    for (const [lx, ly] of lanterns) {
      fillRect(sheet, lx, ly, 9, 11, C.K);
      fillRect(sheet, lx + 1, ly + 1, 7, 9, C.T);
      fillRect(sheet, lx + 2, ly + 3, 5, 5, C.Y);
      fillRect(sheet, lx + 3, ly + 4, 3, 3, C.C);
    }
    const diyaX = [16, 38, 112, 134];
    for (const dx of diyaX) {
      const dy = Math.round(Math.sin(dx / 18) * 3) + 70;
      fillRect(sheet, dx - 1, oy + dy - 3, 10, 5, C.K);
      fillRect(sheet, dx, oy + dy - 2, 8, 3, C.T);
      fillRect(sheet, dx + 2, oy + dy - 8, 4, 5, C.K);
      fillRect(sheet, dx + 3, oy + dy - 7, 2, 4, C.Y);
      setPixel(sheet, dx + 3, oy + dy - 7, C.C);
    }
  }

  fs.writeFileSync(path.join(sheetsDir, 'seasons.png'), PNG.sync.write(sheet));
  fs.writeFileSync(
    path.join(sheetsDir, 'seasons.json'),
    JSON.stringify({ frameWidth: 160, frameHeight: 96, seasons: scenes }, null, 2)
  );
}
