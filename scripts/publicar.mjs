// Copia o site pronto de dist/ para docs/, a pasta que o GitHub Pages publica.
import fs from 'node:fs';
fs.rmSync('docs', { recursive: true, force: true }); fs.cpSync('dist', 'docs', { recursive: true }); fs.writeFileSync('docs/.nojekyll', '');
console.log('Site copiado para docs/.');
