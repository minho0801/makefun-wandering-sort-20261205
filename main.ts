import { copyFileSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const base = import.meta.dirname;
const KiB = 1024;
const MiB = KiB * KiB;
const limits = {
  text_max_bytes: 160 * KiB,
  screenshots: { max: 4, max_bytes: 256 * KiB },
  game_max_bytes: 48 * MiB,
  game_max_files: 993,
  game_path_max_bytes: 1000,
};

type Part = { path: string; directory: boolean };

function entriesUnderGame(root: string): Part[] {
  const result: Part[] = [];
  let bytes = 0;
  function visit(parent: string): void {
    for (const name of readdirSync(join(root,parent)).sort()) {
      const path = parent ? `${parent}/${name}` : name;
      const stat = lstatSync(join(root,path));
      const directory = stat.isDirectory();
      if (!directory && !stat.isFile()) throw new Error(`Not a plain game asset: ${path}`);
      if (Buffer.byteLength(path) > limits.game_path_max_bytes) throw new Error(`Game path exceeds byte cap: ${path}`);
      result.push({ path, directory });
      bytes += directory ? 0 : stat.size;
      if (result.length > limits.game_max_files || bytes > limits.game_max_bytes) throw new Error('Game tree exceeds the dossier caps.');
      if (directory) visit(path);
    }
  }
  if (!lstatSync(root).isDirectory()) throw new Error('Expected a plain game/ directory.');
  const page = lstatSync(join(root,'index.html'));
  if (!page.isFile() || page.size > MiB) throw new Error('Expected game/index.html as a regular file up to 1 MiB.');
  visit('');
  return result;
}

function checkCaptureList(root: string): string[] {
  const plan: unknown = JSON.parse(readFileSync(join(base,'shots.json'),'utf8'));
  if (!Array.isArray(plan) || plan.length < 3 || plan.length > 4) throw new Error('shots.json must list three or four captures.');
  const names = plan.map(row => {
    if (!row || typeof row.name !== 'string' || !/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(row.name) || !/\.(jpe?g|png)$/i.test(row.name)) {
      throw new Error('Invalid screenshot filename in shots.json.');
    }
    return row.name as string;
  });
  if (new Set(names).size !== names.length) throw new Error('Screenshot names must be distinct.');
  if (!lstatSync(root).isDirectory()) throw new Error('Expected a plain screenshots/ directory.');
  const actual = readdirSync(root).sort();
  names.sort();
  if (actual.length !== names.length || names.some((name,index) => actual[index] !== name)) {
    throw new Error('screenshots/ must contain exactly the captures named in shots.json.');
  }
  for (const name of names) {
    const image = lstatSync(join(root,name));
    if (!image.isFile() || image.size === 0 || image.size > limits.screenshots.max_bytes) {
      throw new Error(`Expected a nonempty regular screenshot up to 256 KiB: ${name}`);
    }
  }
  return names;
}

function deliverEdition(): void {
  const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const game = join(base,'game');
  const captures = join(base,'screenshots');
  const assets = entriesUnderGame(game);
  const names = checkCaptureList(captures);
  if (!lstatSync(output).isDirectory() || readdirSync(output).length !== 0) {
    throw new Error('Create and select an empty output directory.');
  }
  const gameOut = join(output,'game');
  const capturesOut = join(output,'screenshots');
  mkdirSync(gameOut);
  mkdirSync(capturesOut);
  for (const item of assets) {
    const destination = join(gameOut,item.path);
    if (item.directory) mkdirSync(destination);
    else copyFileSync(join(game,item.path),destination);
  }
  for (const name of names) copyFileSync(join(captures,name),join(capturesOut,name));
  const dossier = buildDossier(output,limits);
  if (dossier.byteLength > 1536 * KiB) throw new Error('Dossier exceeds 1.5 MiB.');
  writeFileSync(join(output,'dossier.json'),dossier,{ flag:'wx' });
}

try {
  deliverEdition();
} catch (problem) {
  console.error('The Wandering Sort could not be packaged:', problem instanceof Error ? problem.message : problem);
  process.exitCode = 1;
}
