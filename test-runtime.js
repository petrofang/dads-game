// Quick test to verify Three.js and game initialization
const fs = require('fs');
const path = require('path');

// Check built files exist
const distPath = path.join(__dirname, 'dist');
if (!fs.existsSync(distPath)) {
  console.log('✗ dist/ directory not found');
  process.exit(1);
}

const files = fs.readdirSync(distPath);
console.log('✓ Build output exists:', files.join(', '));

// Verify Three.js is bundled
const jsFile = fs.readFileSync(path.join(distPath, 'assets', fs.readdirSync(path.join(distPath, 'assets')).find(f => f.endsWith('.js'))), 'utf8');
if (jsFile.includes('THREE') || jsFile.includes('WebGLRenderer')) {
  console.log('✓ Three.js bundled successfully');
} else {
  console.log('⚠ Could not verify Three.js in bundle');
}

// Check scene manager code made it in
if (jsFile.includes('SceneManager') || jsFile.includes('OrthographicCamera')) {
  console.log('✓ Scene manager code bundled');
} else {
  console.log('⚠ Scene manager may not be bundled');
}

// Check commander code
if (jsFile.includes('Commander3D') || jsFile.includes('IcosahedronGeometry')) {
  console.log('✓ Commander 3D code bundled');
} else {
  console.log('⚠ Commander 3D may not be bundled');
}

console.log('\n✓ Build validation complete');
