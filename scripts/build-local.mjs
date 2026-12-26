#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const gasDir = path.join(rootDir, 'gas');
const distDir = path.join(rootDir, 'dist');

const indexTemplate = fs.readFileSync(path.join(gasDir, 'Index.html'), 'utf8');

const builtHtml = indexTemplate.replace(/<\?!=\s*include\(['"]([^'"]+)['"]\);\s*\?>/g, (_, name) => {
  const partialPath = path.join(gasDir, `${name}.html`);
  if (!fs.existsSync(partialPath)) {
    throw new Error(`Missing partial file: ${partialPath}`);
  }
  return fs.readFileSync(partialPath, 'utf8');
});

fs.mkdirSync(distDir, { recursive: true });
const outPath = path.join(distDir, 'local-preview.html');
fs.writeFileSync(outPath, builtHtml, 'utf8');

console.log(`Built local preview: ${outPath} (${builtHtml.length} bytes)`);
