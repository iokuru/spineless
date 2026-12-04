import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import StyleDictionary from 'style-dictionary';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, 'generated');
fs.mkdirSync(outDir, { recursive: true });

function toCamelCase(name) {
  return name.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
}

function hexToKotlinColor(hex) {
  const clean = hex.replace('#', '').toUpperCase();
  return `Color(0xFF${clean})`;
}

StyleDictionary.registerFormat({
  name: 'spineless/css',
  format: ({ dictionary }) => {
    const lines = [':root {'];
    for (const token of dictionary.allTokens) {
      const varName = token.path.join('-');
      lines.push(`  --${varName}: ${token.$value ?? token.value};`);
    }
    lines.push('}', '');
    return lines.join('\n');
  }
});

StyleDictionary.registerFormat({
  name: 'spineless/kotlin-colors',
  format: ({ dictionary }) => {
    const lines = [
      'package app.spineless.ui.theme',
      '',
      'import androidx.compose.ui.graphics.Color',
      '',
      'object SpinelessColors {'
    ];
    for (const token of dictionary.allTokens) {
      if (token.path[0] === 'color' && token.path[1] === 'palette') {
        const name = toCamelCase(token.path[2]);
        const pascal = name.charAt(0).toUpperCase() + name.slice(1);
        lines.push(`    val ${pascal} = ${hexToKotlinColor(token.$value ?? token.value)}`);
      }
    }
    lines.push('}', '');
    return lines.join('\n');
  }
});

const sd = new StyleDictionary({
  source: [path.join(__dirname, 'tokens.json')],
  platforms: {
    css: {
      buildPath: `${outDir}${path.sep}`,
      files: [
        {
          destination: 'tokens.css',
          format: 'spineless/css'
        },
        {
          destination: 'tokens.flat.json',
          format: 'json/flat'
        }
      ]
    },
    android: {
      buildPath: `${outDir}${path.sep}`,
      files: [
        {
          destination: 'Color.kt',
          format: 'spineless/kotlin-colors'
        }
      ]
    }
  }
});

await sd.buildAllPlatforms();
