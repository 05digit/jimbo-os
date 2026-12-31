import fs from 'fs';
import path from 'path';

export interface BalatroLaunchConfig {
  /** True when Balatro.app is a wrapper bundle (e.g., outer launcher script + Contents/Game/Balatro.app). */
  isWrapped: boolean;
  /** The .app bundle path passed to `open -a` when using LaunchServices. */
  launchAppPath: string;
  /** Absolute path to the actual `love` / game Mach-O binary. */
  executable: string;
  /** Working directory for direct spawn launch. */
  cwd: string;
  /** Mach-O architecture slices supported by `executable`. */
  execArchs: string[];
  /** Whether passing `--arch <arch>` to `open -a <launchAppPath>` matches its CFBundleExecutable. */
  canUseOpenArch: boolean;
  /** Extra environment variables required by wrapper/nested bundles. */
  extraEnv: Record<string, string>;
  /** Escaped process path patterns for `pgrep -f` duplicate-launch checks. */
  runningPatterns: string[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extracts Steam library root paths from Valve's `libraryfolders.vdf` file.
 */
export function parseSteamLibraryPaths(vdfContent: string): string[] {
  const paths: string[] = [];
  const seen = new Set<string>();
  const regex = /"path"\s+"([^"]+)"/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(vdfContent)) !== null) {
    const raw = match[1].replace(/\\\\/g, '\\').trim();
    if (!raw || seen.has(raw)) continue;
    seen.add(raw);
    paths.push(raw);
  }
  return paths;
}

function readBundleExecutableName(appPath: string): string | null {
  const plistPath = path.join(appPath, 'Contents', 'Info.plist');
  if (!fs.existsSync(plistPath)) return null;
  try {
    const raw = fs.readFileSync(plistPath, 'utf-8');
    const match = raw.match(/<key>\s*CFBundleExecutable\s*<\/key>\s*<string>\s*([^<]+?)\s*<\/string>/i);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

function isScriptFile(filePath: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(2);
      const bytesRead = fs.readSync(fd, buf, 0, 2, 0);
      return bytesRead === 2 && buf[0] === 0x23 && buf[1] === 0x21; // '#!'
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return false;
  }
}

function findGameBinaryInDir(
  macOsDir: string,
  getMachOArchs: (filePath: string) => string[]
): { executable: string; archs: string[] } | null {
  if (!fs.existsSync(macOsDir)) return null;

  let entries: string[] = [];
  try {
    entries = fs.readdirSync(macOsDir);
  } catch {
    return null;
  }

  const ordered = [
    'love',
    'Balatro',
    ...entries.filter(
      (f) =>
        f !== 'love' &&
        f !== 'Balatro' &&
        !f.startsWith('.') &&
        !/\.(txt|plist|dylib|cfg|ini|json|log)$/i.test(f)
    ),
  ];

  const seen = new Set<string>();
  const validCandidates: Array<{ path: string; archs: string[] }> = [];

  for (const name of ordered) {
    if (!entries.includes(name) || seen.has(name)) continue;
    seen.add(name);
    const full = path.join(macOsDir, name);
    try {
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      const archs = getMachOArchs(full);
      if (archs.length > 0) {
        return { executable: full, archs };
      }
      if (name === 'love' || name === 'Balatro') {
        validCandidates.push({ path: full, archs });
      }
    } catch {}
  }

  if (validCandidates.length > 0) {
    return { executable: validCandidates[0].path, archs: validCandidates[0].archs };
  }
  return null;
}

function findNestedGameApp(gamePath: string): string | null {
  const nestedGameDir = path.join(gamePath, 'Contents', 'Game');
  if (!fs.existsSync(nestedGameDir)) return null;

  try {
    const stat = fs.statSync(nestedGameDir);
    if (!stat.isDirectory()) return null;

    const preferred = path.join(nestedGameDir, 'Balatro.app');
    if (fs.existsSync(preferred) && fs.existsSync(path.join(preferred, 'Contents', 'MacOS'))) {
      return preferred;
    }

    const entries = fs.readdirSync(nestedGameDir);
    for (const entry of entries) {
      if (!entry.endsWith('.app')) continue;
      const candidate = path.join(nestedGameDir, entry);
      if (fs.existsSync(path.join(candidate, 'Contents', 'MacOS'))) {
        return candidate;
      }
    }
  } catch {}
  return null;
}

function readSteamAppId(dirs: string[]): string | null {
  for (const dir of dirs) {
    const appIdFile = path.join(dir, 'steam_appid.txt');
    if (!fs.existsSync(appIdFile)) continue;
    try {
      const appId = fs.readFileSync(appIdFile, 'utf-8').trim();
      if (appId) return appId;
    } catch {}
  }
  return null;
}

function buildWrapperEnv(
  gamePath: string,
  outerMacOsDir: string,
  targetMacOsDir: string,
  existingDyldLibraryPath?: string
): Record<string, string> {
  const extraEnv: Record<string, string> = {};

  const appId = readSteamAppId([outerMacOsDir, targetMacOsDir]);
  if (appId) {
    extraEnv.SteamAppId = appId;
    extraEnv.SteamGameId = appId;
  }

  const configDir = path.join(gamePath, 'Contents', 'Config');
  if (fs.existsSync(configDir)) {
    try {
      if (fs.statSync(configDir).isDirectory()) {
        extraEnv.STEAMEMU_SETTINGS_DIR = configDir;
      }
    } catch {}
  }

  if (fs.existsSync(outerMacOsDir)) {
    extraEnv.DYLD_LIBRARY_PATH = existingDyldLibraryPath
      ? `${outerMacOsDir}:${existingDyldLibraryPath}`
      : outerMacOsDir;
  }

  return extraEnv;
}

/**
 * Resolves how to launch a standard or wrapped macOS Balatro.app bundle.
 * Wrapper bundles (e.g. outer shell/emu launcher + Contents/Game/Balatro.app/Contents/MacOS/love)
 * strip DYLD_* when launched via their outer launcher, so modded mode spawns the real Mach-O binary
 * directly with the outer MacOS cwd and wrapper environment variables intact.
 */
export function resolveBalatroLaunchConfig(
  gamePath: string,
  getMachOArchs: (filePath: string) => string[],
  existingDyldLibraryPath?: string
): BalatroLaunchConfig {
  const outerMacOsDir = path.join(gamePath, 'Contents', 'MacOS');
  const nestedAppPath = findNestedGameApp(gamePath);

  if (nestedAppPath) {
    const nestedMacOsDir = path.join(nestedAppPath, 'Contents', 'MacOS');
    const nestedBinary = findGameBinaryInDir(nestedMacOsDir, getMachOArchs);
    const executable = nestedBinary?.executable || path.join(nestedMacOsDir, 'love');
    const execArchs = nestedBinary?.archs || [];
    const cwd = fs.existsSync(outerMacOsDir) ? outerMacOsDir : path.dirname(nestedAppPath);

    return {
      isWrapped: true,
      launchAppPath: nestedAppPath,
      executable,
      cwd,
      execArchs,
      canUseOpenArch: false,
      extraEnv: buildWrapperEnv(gamePath, outerMacOsDir, nestedMacOsDir, existingDyldLibraryPath),
      runningPatterns: [
        escapeRegex(path.join(nestedAppPath, 'Contents', 'MacOS') + path.sep),
        escapeRegex(path.join(gamePath, 'Contents', 'MacOS') + path.sep),
      ],
    };
  }

  const directBinary = findGameBinaryInDir(outerMacOsDir, getMachOArchs);
  const executable = directBinary?.executable || path.join(outerMacOsDir, 'love');
  const execArchs = directBinary?.archs || [];

  // Detect wrapper bundles where Info.plist CFBundleExecutable is a launcher script (which strips DYLD_*)
  // sitting alongside the real Mach-O `love` binary inside the same Contents/MacOS folder.
  const bundleExecName = readBundleExecutableName(gamePath);
  const bundleExecPath = bundleExecName ? path.join(outerMacOsDir, bundleExecName) : null;
  const bundleExecIsWrapperScript = Boolean(
    bundleExecPath &&
      fs.existsSync(bundleExecPath) &&
      (isScriptFile(bundleExecPath) || (execArchs.length > 0 && path.basename(executable) !== bundleExecName))
  );

  if (bundleExecIsWrapperScript) {
    return {
      isWrapped: true,
      launchAppPath: gamePath,
      executable,
      cwd: outerMacOsDir,
      execArchs,
      canUseOpenArch: false,
      extraEnv: buildWrapperEnv(gamePath, outerMacOsDir, outerMacOsDir, existingDyldLibraryPath),
      runningPatterns: [
        escapeRegex(path.join(path.basename(gamePath), 'Contents', 'MacOS') + path.sep),
      ],
    };
  }

  return {
    isWrapped: false,
    launchAppPath: gamePath,
    executable,
    cwd: path.dirname(gamePath),
    execArchs,
    canUseOpenArch: true,
    extraEnv: {},
    runningPatterns: [
      escapeRegex(path.join(path.basename(gamePath), 'Contents', 'MacOS') + path.sep),
    ],
  };
}
