import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
for (const folder of ['src', 'public', 'scripts', 'tests']) {
  for (const file of await readdir(new URL(`../${folder}/`, import.meta.url))) {
    if (!/\.(mjs|js)$/.test(file)) continue;
    const result = spawnSync(process.execPath, ['--check', fileURLToPath(new URL(`../${folder}/${file}`, import.meta.url))], { stdio: 'inherit', windowsHide: true });
    if (result.status !== 0) process.exit(result.status || 1);
  }
}
console.log('모든 JavaScript 구문 검사 통과');
