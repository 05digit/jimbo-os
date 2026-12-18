import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jimbo-test-'));

try {
  const depsOut = path.join(tempDir, 'dependencies.mjs');
  const catsOut = path.join(tempDir, 'categories.mjs');

  await Promise.all([
    build({
      entryPoints: [path.join(rootDir, 'src/utils/dependencies.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: depsOut,
      logLevel: 'silent',
    }),
    build({
      entryPoints: [path.join(rootDir, 'src/utils/categories.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: catsOut,
      logLevel: 'silent',
    }),
  ]);

  const deps = await import(pathToFileURL(depsOut).href);
  const cats = await import(pathToFileURL(catsOut).href);

  // 1. Catalog exclusions & category tagging
  assert.equal(cats.isExcludedCatalogItem('lovely'), true);
  assert.equal(cats.isExcludedCatalogItem('Balatro Mod Manager'), true);
  assert.equal(cats.isExcludedCatalogItem('Cryptid'), false);
  assert.ok(cats.getModCategories({ name: 'JokerDisplay', description: 'UI tooltip' }).includes('qol'));
  assert.ok(cats.getModCategories({ name: 'Jimbo Pack' }).includes('jokers'));

  // 2. Semantic version comparisons (ignore commit hashes / arbitrary tags)
  assert.equal(cats.isNewerVersion('v1.0.1', '1.0.0'), true);
  assert.equal(cats.isNewerVersion('1.0.0', 'v1.0.1'), false);
  assert.equal(cats.isNewerVersion('1.0.0', '7e97cb6'), false);
  assert.equal(cats.isNewerVersion('26.1002.0', '1.0.0'), true);

  // 3. Dependency token parsing (Thunderstore + Steamodded constraint syntax)
  assert.deepEqual(deps.parseDependencyToken('Steamopollys-Steamodded-1.0.0'), {
    fullName: 'Steamopollys-Steamodded',
    name: 'Steamodded',
  });
  assert.deepEqual(deps.parseDependencyToken('Steamodded (>=1.0.0~BETA-0827c)'), {
    fullName: 'Steamodded',
    name: 'Steamodded',
  });
  assert.deepEqual(deps.parseDependencyToken('MathIsFun0-Talisman-2.2.0'), {
    fullName: 'MathIsFun0-Talisman',
    name: 'Talisman',
  });

  // 4. Installed mod dependency issue detection
  const baseCore = {
    gamePath: '/Applications/Balatro.app',
    gameDetected: true,
    modsPath: '',
    disabledModsPath: '',
    lovelyPath: '',
    lovelyInstalled: true,
    lovelyVersion: 'v0.10.0',
    steamoddedInstalled: true,
    steamoddedVersion: '1.0.0',
    steamoddedPath: '',
    macArch: 'arm64',
  };
  const installed = [
    {
      id: 'Steamodded',
      name: 'Steamodded',
      version: '1.0.0',
      author: 'SMODS',
      description: '',
      icon: null,
      enabled: true,
      path: '',
      isFramework: true,
    },
    {
      id: 'Malverk',
      name: 'Malverk',
      version: '1.1.0',
      author: 'Eremel',
      description: '',
      icon: null,
      enabled: false,
      path: '',
      isFramework: false,
    },
    {
      id: 'Cryptid',
      name: 'Cryptid',
      version: '0.5.10',
      author: 'MathIsFun0',
      description: '',
      icon: null,
      enabled: true,
      path: '',
      isFramework: false,
      dependencies: [
        'Steamodded (>=1.0.0~BETA-0827c)',
        'Talisman (>=2.2.0)',
        'Malverk',
        'Balatro (>=1.0.1)',
        'Cryptid',
      ],
    },
  ];
  assert.deepEqual(deps.getInstalledModDependencyIssues(installed[2], installed, baseCore), [
    { name: 'Talisman', status: 'missing' },
    { name: 'Malverk', status: 'disabled' },
  ]);
  assert.deepEqual(deps.getInstalledModDependencyIssues(installed[1], installed, baseCore), []);

  // 5. Exported mod list parsing
  const pasted = [
    'JimboOS Mod List (macOS arm64 | Lovely v0.10.0 | Steamodded 1.0.0)',
    '',
    'Active (4):',
    '- Cryptid v0.5.10 (by MathIsFun0)',
    '- Balatro 2048 (by Author)',
    '- Talisman 2.2.0 (https://github.com/MathIsFun0/Talisman)',
    '* Joker Display [1.8.2]',
    'Disabled (1):',
    '1. cryptid v0.5.10',
    '2) Brainstorm',
  ].join('\n');
  assert.deepEqual(deps.parseModListText(pasted), [
    'Cryptid',
    'Balatro 2048',
    'Talisman',
    'Joker Display',
    'Brainstorm',
  ]);

  // 6. Dependency plan & catalog update detection
  const tsCatalog = [
    {
      name: 'JokerDisplay',
      full_name: 'nh-JokerDisplay',
      owner: 'nh',
      date_updated: '2026-01-01',
      rating_score: 50,
      is_deprecated: false,
      categories: [],
      versions: [
        {
          version_number: '1.9.0',
          download_url: 'https://example.com/jd.zip',
          dependencies: ['Malverk-Malverk-1.1.0'],
          description: '',
          downloads: 100,
        },
      ],
    },
  ];
  const plan = deps.buildDependencyPlan({
    targetName: 'Cryptid',
    dependencies: ['nh-JokerDisplay-1.9.0'],
    catalogPackages: tsCatalog,
    gitHubMods: [],
    installedMods: installed,
    coreStatus: baseCore,
  });
  assert.deepEqual(
    plan.actions.map((a) => a.type),
    ['enable', 'thunderstore']
  );
  assert.equal(
    deps.findCatalogUpdateForMod(
      {
        id: 'JokerDisplay',
        name: 'JokerDisplay',
        version: '1.8.0',
        author: 'nh',
        description: '',
        icon: null,
        enabled: true,
        path: '',
        isFramework: false,
      },
      tsCatalog
    )?.name,
    'JokerDisplay'
  );
  assert.equal(deps.findCatalogUpdateForMod(installed[0], tsCatalog), null);

  console.log('All JimboOS unit tests passed.');
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
