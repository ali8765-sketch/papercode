// Inlines CSS and scripts into one self-contained file: dist/papercode.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
let html = readFileSync(join(src, 'index.html'), 'utf8');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) =>
  '<style>\n' + readFileSync(join(src, href), 'utf8') + '\n</style>');

html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
  const code = readFileSync(join(src, file), 'utf8');
  if (/<\/script/i.test(code)) throw new Error('script contains </script: ' + file);
  const notice = file.includes('vendor/') ? '/* js-aruco2 (MIT), Copyright (c) 2020 Damiano Falcioni, (c) 2011 Juan Mellado; see vendor/LICENSE-js-aruco2.txt */\n' : '';
  return '<script>\n' + notice + code + '\n</script>';
});

if (/(src|href)="(?!#)[^"]*\.(js|css)"/.test(html)) throw new Error('unresolved external reference');
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'papercode.html'), html);
console.log('dist/papercode.html', (html.length / 1024).toFixed(1) + ' KB');
