import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const distPath = path.join(__dirname, 'dist');
if (!fs.existsSync(distPath)) {
  console.log('✗ dist/ directory not found');
  process.exit(1);
}

const files = fs.readdirSync(distPath);
console.log('✓ Build output exists');

const assetsPath = path.join(distPath, 'assets');
const jsFiles = fs.readdirSync(assetsPath).filter(f => f.endsWith('.js'));
if (jsFiles.length === 0) {
  console.log('✗ No JS files found in dist/assets');
  process.exit(1);
}

const jsFile = fs.readFileSync(path.join(assetsPath, jsFiles[0]), 'utf8');
console.log(`✓ JS bundle size: ${(jsFile.length / 1024).toFixed(1)}KB`);

if (jsFile.includes('THREE') || jsFile.includes('WebGLRenderer')) {
  console.log('✓ Three.js bundled');
}

if (jsFile.includes('SceneManager') || jsFile.includes('gameCanvas')) {
  console.log('✓ Main game code bundled');
}

console.log('\n✓ Build validation complete');
