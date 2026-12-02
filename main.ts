// Ember Coast Grand Prix — the hand-in program (Node 22, standard
// library only). It copies this repository's game/ and screenshots/ to
// the grader's output directory and writes /output/dossier.json with the
// vendored make.fun library, exactly as the kit's gate expects.
//
// Run it the way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

// Resolve the output directory: ENTRY_OUT, then MAKEFUN_OUTPUT_DIR,
// then the grader's /output, then the working directory as a last resort.
function resolveOutputDir(): string {
  const entryOut = process.env.ENTRY_OUT;
  if (entryOut) return entryOut;
  const makefunOut = process.env.MAKEFUN_OUTPUT_DIR;
  if (makefunOut) return makefunOut;
  return '/output';
}

const out = resolveOutputDir();
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier bytes;
// the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or
// 48 MiB of game files in all).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path
  // with the cap it is over, and exit 1. The grader keeps a run's output
  // from you, so a local run (above) is where you read this first.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: every reason buildDossier could refuse, listed ----

import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line
 * each, where buildDossier itself stops at the first: a cap with the path
 * over it and what was measured, or another rule a file breaks. It reads
 * only directory listings and each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const treeDir = join(dir, root);
  const maxFiles = (caps as unknown as Record<string, number | undefined>)[`${root}_max_files`] ?? Infinity;
  const maxBytes = (caps as unknown as Record<string, number | undefined>)[`${root}_max_bytes`] ?? Infinity;
  const maxPath = (caps as unknown as Record<string, number | undefined>)[`${root}_path_max_bytes`] ?? 1000;

  let entries = 0;
  let totalBytes = 0;
  let indexBytes: number | null = null;
  const stack: string[] = [''];
  // Walk the whole tree, counting entries and bytes, flagging long paths
  // and anything that is not a plain file or directory.
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const abs = rel === '' ? treeDir : join(treeDir, rel);
    let names: string[];
    try {
      names = readdirSync(abs, { withFileTypes: true }).map((e) => e.name);
    } catch {
      found.push(`dossier: ${root}/${rel} cannot be read`);
      continue;
    }
    for (const name of names) {
      const path = rel === '' ? name : `${rel}/${name}`;
      if (Buffer.byteLength(path) > maxPath) {
        found.push(`dossier cap: ${root}/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(maxPath)})`);
      }
      entries += 1;
      const st = lstatSync(join(treeDir, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) {
        totalBytes += st.size;
        if (path === 'index.html') indexBytes = st.size;
      } else {
        found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }
    }
  }
  if (indexBytes === null) found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
  else if (indexBytes > 1048576) found.push(`dossier cap: ${root}/index.html is ${n(indexBytes)} bytes (max 1,048,576)`);
  if (entries > maxFiles) found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxFiles)})`);
  if (totalBytes > maxBytes) found.push(`dossier cap: ${root}/'s files come to ${n(totalBytes)} bytes (max ${n(maxBytes)})`);

  // screenshots/: plain files whose names do not start with '.', in order.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? 4, 4);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? 262144, 262144);
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(shotsDir, name);
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses. */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below
    // still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
