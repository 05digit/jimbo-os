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
  const launchOut = path.join(tempDir, 'launch.mjs');
  const metaOut = path.join(tempDir, 'modMetadata.mjs');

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
    build({
      entryPoints: [path.join(rootDir, 'src/utils/launch.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: launchOut,
      logLevel: 'silent',
    }),
    build({
      entryPoints: [path.join(rootDir, 'src/utils/modMetadata.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: metaOut,
      logLevel: 'silent',
    }),
  ]);

  const deps = await import(pathToFileURL(depsOut).href);
  const cats = await import(pathToFileURL(catsOut).href);
  const launch = await import(pathToFileURL(launchOut).href);
  const meta = await import(pathToFileURL(metaOut).href);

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
  assert.equal(cats.formatModVersion('v8b98475'), '8b98475');
  assert.equal(cats.formatModVersion('v1.2.3'), '1.2.3');
  assert.equal(cats.formatModVersion('26.1002.0'), '26.1002.0');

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
  assert.deepEqual(deps.parseDependencyToken('Talisman ~= 2.1.0'), {
    fullName: 'Talisman',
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

  // 7. Standard vs wrapped Balatro.app launch resolution
  const mockGetArchs = (filePath) => (filePath.endsWith('love') ? ['x86_64', 'arm64'] : []);

  const stdApp = path.join(tempDir, 'StdBalatro.app');
  fs.mkdirSync(path.join(stdApp, 'Contents', 'MacOS'), { recursive: true });
  fs.writeFileSync(
    path.join(stdApp, 'Contents', 'Info.plist'),
    '<dict><key>CFBundleExecutable</key><string>love</string></dict>'
  );
  fs.writeFileSync(path.join(stdApp, 'Contents', 'MacOS', 'love'), '');
  fs.writeFileSync(path.join(stdApp, 'Contents', 'MacOS', 'steam_appid.txt'), '2379780');

  const stdCfg = launch.resolveBalatroLaunchConfig(stdApp, mockGetArchs);
  assert.equal(stdCfg.isWrapped, false);
  assert.equal(stdCfg.canUseOpenArch, true);
  assert.equal(stdCfg.executable, path.join(stdApp, 'Contents', 'MacOS', 'love'));
  assert.deepEqual(stdCfg.execArchs, ['x86_64', 'arm64']);
  assert.deepEqual(stdCfg.extraEnv, {});

  // Wrapped bundle with Contents/Game/Balatro.app + Contents/Config + steam_appid.txt
  const wrappedApp = path.join(tempDir, 'WrappedBalatro.app');
  const outerMacOs = path.join(wrappedApp, 'Contents', 'MacOS');
  const wrapperConfig = path.join(wrappedApp, 'Contents', 'Config');
  const nestedMacOs = path.join(wrappedApp, 'Contents', 'Game', 'Balatro.app', 'Contents', 'MacOS');
  fs.mkdirSync(outerMacOs, { recursive: true });
  fs.mkdirSync(wrapperConfig, { recursive: true });
  fs.mkdirSync(nestedMacOs, { recursive: true });
  fs.writeFileSync(path.join(outerMacOs, 'steam_appid.txt'), '2379780\n');
  fs.writeFileSync(path.join(outerMacOs, 'wrapper'), '#!/bin/sh\necho hi\n');
  fs.writeFileSync(path.join(nestedMacOs, 'love'), '');

  const wrappedCfg = launch.resolveBalatroLaunchConfig(wrappedApp, mockGetArchs, '/usr/local/lib');
  assert.equal(wrappedCfg.isWrapped, true);
  assert.equal(wrappedCfg.canUseOpenArch, false);
  assert.equal(wrappedCfg.executable, path.join(nestedMacOs, 'love'));
  assert.equal(wrappedCfg.cwd, outerMacOs);
  assert.deepEqual(wrappedCfg.extraEnv, {
    SteamAppId: '2379780',
    SteamGameId: '2379780',
    STEAMEMU_SETTINGS_DIR: wrapperConfig,
    DYLD_LIBRARY_PATH: `${outerMacOs}:/usr/local/lib`,
  });

  // Outer shell script CFBundleExecutable alongside direct Mach-O `love`
  const scriptApp = path.join(tempDir, 'ScriptBalatro.app');
  const scriptMacOs = path.join(scriptApp, 'Contents', 'MacOS');
  fs.mkdirSync(scriptMacOs, { recursive: true });
  fs.writeFileSync(
    path.join(scriptApp, 'Contents', 'Info.plist'),
    '<dict><key>CFBundleExecutable</key><string>run.sh</string></dict>'
  );
  fs.writeFileSync(path.join(scriptMacOs, 'run.sh'), '#!/bin/bash\nexec ./love\n');
  fs.writeFileSync(path.join(scriptMacOs, 'love'), '');

  const scriptCfg = launch.resolveBalatroLaunchConfig(scriptApp, mockGetArchs);
  assert.equal(scriptCfg.isWrapped, true);
  assert.equal(scriptCfg.executable, path.join(scriptMacOs, 'love'));
  assert.equal(scriptCfg.cwd, scriptMacOs);

  // 8. Steam libraryfolders.vdf secondary SSD parsing
  const vdf = `
    "libraryfolders"
    {
      "0" { "path" "/Users/test/Library/Application Support/Steam" }
      "1" { "path" "/Volumes/GamesSSD/SteamLibrary" }
      "2" { "path" "/Volumes/GamesSSD/SteamLibrary" }
    }
  `;
  assert.deepEqual(launch.parseSteamLibraryPaths(vdf), [
    '/Users/test/Library/Application Support/Steam',
    '/Volumes/GamesSSD/SteamLibrary',
  ]);

  // 9. Legacy Steamodded Lua header parsing
  const legacyDir = path.join(tempDir, 'MoreSpeed');
  fs.mkdirSync(legacyDir, { recursive: true });
  fs.writeFileSync(
    path.join(legacyDir, 'MoreSpeed.lua'),
    [
      '--- STEAMODDED HEADER',
      '--- MOD_NAME: More Speeds',
      '--- MOD_AUTHOR: [Alice, Bob]',
      '--- MOD_DESCRIPTION: Adds faster speed multipliers.',
      '--- VERSION: 1.4.2',
      '--- DEPENDENCIES: [Talisman>=2.0.0]',
      '',
      'print("hello")',
    ].join('\n')
  );
  assert.deepEqual(meta.readSteamoddedLuaHeader(legacyDir), {
    name: 'More Speeds',
    author: 'Alice, Bob',
    description: 'Adds faster speed multipliers.',
    version: '1.4.2',
    dependencies: ['Talisman>=2.0.0'],
  });
  assert.equal(meta.parseSteamoddedLuaHeaderText('print("no header")'), null);

  // 10. Loose catalog matching (underscores/spaces)
  assert.equal(deps.normalizeModMatchKey('Deck_Creator'), 'deckcreator');
  assert.equal(
    deps.findCatalogUpdateForMod(
      {
        id: 'Joker_Display',
        name: 'Joker Display',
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

  // 11. Loose dependency matching (Deck_Creator <-> DeckCreator)
  const looseInstalled = [
    {
      id: 'Deck_Creator',
      name: 'Deck_Creator',
      version: '1.2.2',
      author: 'DC',
      description: '',
      icon: null,
      enabled: true,
      path: '',
      isFramework: false,
    },
    {
      id: 'DependentMod',
      name: 'DependentMod',
      version: '1.0.0',
      author: 'Author',
      description: '',
      icon: null,
      enabled: true,
      path: '',
      isFramework: false,
      dependencies: ['DeckCreator'],
    },
  ];
  assert.deepEqual(
    deps.getInstalledModDependencyIssues(looseInstalled[1], looseInstalled, baseCore),
    []
  );
  assert.deepEqual(
    deps.buildDependencyPlan({
      targetName: 'DependentMod',
      dependencies: ['DeckCreator'],
      catalogPackages: [],
      gitHubMods: [],
      installedMods: looseInstalled,
      coreStatus: baseCore,
    }).missingExternal,
    []
  );

  // 12. "Lovely Injector" display name resolves cleanly to core Lovely action
  assert.deepEqual(
    deps
      .buildDependencyPlan({
        targetName: 'SomeMod',
        dependencies: ['Lovely Injector'],
        catalogPackages: [],
        gitHubMods: [],
        installedMods: [],
        coreStatus: { ...baseCore, lovelyInstalled: false },
      })
      .actions.map((a) => a.type),
    ['lovely']
  );

  console.log('All JimboOS unit tests passed.');
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
