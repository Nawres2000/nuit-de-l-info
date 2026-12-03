// Zero-dependency build: copies the ESM source to dist/ and generates an IIFE
// bundle exposing window.LithaCoffee for <script> tag usage.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'src/litha-coffee-loader.js'), 'utf8');
mkdirSync(path.join(root, 'dist'), { recursive: true });
writeFileSync(path.join(root, 'dist/litha-coffee-loader.js'), src);

const exported = [...src.matchAll(/^export (?:const|function|class|async function) (\w+)/gm)].map((m) => m[1]);
const body = src.replace(/^export (?=const|function|class|async function)/gm, '');
const iife = `(function (global) {\n'use strict';\n${body}\nglobal.LithaCoffee = { ${exported.join(', ')} };\n})(typeof window !== 'undefined' ? window : globalThis);\n`;
writeFileSync(path.join(root, 'dist/litha-coffee-loader.iife.js'), iife);
console.log(`Built dist/ (exports: ${exported.join(', ')})`);
