import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('design system outputs', () => {
  it('defines at most sixteen palette colors', () => {
    const tokens = JSON.parse(fs.readFileSync(path.join(__dirname, 'tokens.json'), 'utf8'));
    const count = Object.keys(tokens.color.palette).length;
    expect(count).toBeGreaterThanOrEqual(8);
    expect(count).toBeLessThanOrEqual(16);
  });

  it('generates css and kotlin tokens', () => {
    const css = fs.readFileSync(path.join(__dirname, 'generated', 'tokens.css'), 'utf8');
    const kt = fs.readFileSync(path.join(__dirname, 'generated', 'Color.kt'), 'utf8');
    expect(css).toContain('--color-palette-cactus-green: #3E8E41;');
    expect(kt).toContain('val CactusGreen = Color(0xFF3E8E41)');
  });

  it('generates valid sprite sheets with expected dimensions', () => {
    const cactus = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'sheets', 'cactus.png')));
    expect(cactus.width).toBe(128);
    expect(cactus.height).toBe(128);

    const accessories = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'sheets', 'accessories.png')));
    expect(accessories.width).toBe(160);
    expect(accessories.height).toBe(32);

    const seasons = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'sheets', 'seasons.png')));
    expect(seasons.width).toBe(160);
    expect(seasons.height).toBe(480);

    const owl = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'sheets', 'owl.png')));
    expect(owl.width).toBe(64);
    expect(owl.height).toBe(16);

    const backgrounds = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'sheets', 'backgrounds.png')));
    expect(backgrounds.width).toBe(160);
    expect(backgrounds.height).toBe(384);

    const panorama = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'sheets', 'panorama.png')));
    expect(panorama.width).toBe(320);
    expect(panorama.height).toBe(180);
  });
});
