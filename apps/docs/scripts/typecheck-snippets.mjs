// Type-checks the TypeScript snippets in the docs against the SDK source.
// Check named files and snippets with imports. Skip anonymous fragments
// that depend on variables defined elsewhere on the page.
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const docsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(docsRoot, '../..');
const contentRoot = join(docsRoot, 'src/content/docs');
const outDir = join(docsRoot, 'node_modules/.cache/snippets');
const sdkEntry = join(repoRoot, 'packages/sdk/src/index.ts');
const sdkNodeModules = join(repoRoot, 'packages/sdk/node_modules');
const tsc = join(repoRoot, 'node_modules/.bin/tsc');
const FENCE = /^```tsx?\b[^\n]*\n([\s\S]*?)^```/gm;

async function markdownFiles(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await markdownFiles(full)));
    else if (/\.mdx?$/.test(entry.name)) files.push(full);
  }
  return files;
}

// Start from an empty output folder so removed snippets are not checked.
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const snippets = [];
let skipped = 0;
for (const file of await markdownFiles(contentRoot)) {
  const source = await readFile(file, 'utf8');
  const page = relative(contentRoot, file).replace(/\W+/g, '_');
  let index = 0;
  for (const [, code] of source.matchAll(FENCE)) {
    // Preserve named files within each recipe so relative imports resolve.
    const filename = /^\/\/ ((?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.tsx?)\s*$/m.exec(code)?.[1];
    if (!filename && !/^\s*import\s/m.test(code)) {
      skipped++;
      continue;
    }
    const name = join(page, filename ?? `snippet-${++index}.ts`);
    await mkdir(dirname(join(outDir, name)), { recursive: true });
    await writeFile(join(outDir, name), code);
    snippets.push(name);
  }
}

if (snippets.length === 0) {
  console.log('No complete TypeScript snippets to check.');
  process.exit(0);
}

const tsconfig = join(outDir, 'tsconfig.json');
await writeFile(
  tsconfig,
  JSON.stringify(
    {
      compilerOptions: {
        strict: true,
        jsx: 'preserve',
        typeRoots: [join(repoRoot, 'apps/web/node_modules/@types')],
        types: ['node', 'react'],
        noEmit: true,
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        lib: ['ES2022', 'DOM'],
        skipLibCheck: true,
        paths: {
          '@sororail/sdk': [sdkEntry],
          react: [join(repoRoot, 'apps/web/node_modules/@types/react')],
          '*': [join(sdkNodeModules, '*')],
        },
      },
      files: snippets,
    },
    null,
    2
  )
);

console.log(
  `Checking ${snippets.length} snippet(s); skipped ${skipped} unnamed fragment(s) without an import.`
);
const result = spawnSync(tsc, ['-p', tsconfig], { stdio: 'inherit' });
process.exit(result.status ?? 1);
