import fs from 'node:fs';
import path from 'node:path';

const files = [
  'src/data/coutData.js',
  'src/data/mapData.js',
  'src/data/synergiesData.js',
  'src/data/buildablesData.js',
  'src/data/dossiersData.js',
  'src/data/climateData.js',
  'src/core/simulation.js',
  'src/render/spriteAtlas.js',
  'src/render/isometricRenderer.js',
  'src/ui/fiscalCharts.js',
  'src/main.js'
];

let out = '// Bundle autogenerado para ejecución directa en navegador (file:// o http://)\n(function () {\n';

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf-8');
  const cleaned = raw
    .replace(/^import\s+[\s\S]*?from\s+['"].*?['"];?\s*$/gm, '')
    .replace(/^export\s+(const|function|class)\s+/gm, '$1 ');
  out += `\n// --- ${file} ---\n` + cleaned + '\n';
}

out += '\n})();\n';

fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(path.join('dist', 'app.js'), out, 'utf-8');
console.log('Bundle generado correctamente en dist/app.js');
