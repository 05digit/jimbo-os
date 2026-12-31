import { app, BrowserWindow, ipcMain, dialog, shell, session } from 'electron';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';
import { execFile, execFileSync, spawn } from 'child_process';
import AdmZip from 'adm-zip';
import Store from 'electron-store';
import type {
  CoreStatus,
  CoreUpdateInfo,
  InstalledMod,
  InstallResult,
  LaunchResult,
  ThunderstorePackage,
  ModDetails,
} from '../src/types';
import allCommunityModsData from '../src/assets/all-community-mods.json';
import { normalizeModMatchKey, parseDependencyToken } from '../src/utils/dependencies';
import { parseSteamLibraryPaths, resolveBalatroLaunchConfig } from '../src/utils/launch';
import { readSteamoddedLuaHeader } from '../src/utils/modMetadata';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AppStoreSchema {
  gamePath: string;
}

const store = new Store<AppStoreSchema>({
  defaults: {
    gamePath: '',
  },
});

let mainWindow: BrowserWindow | null = null;

// Paths
const getBalatroDataDir = () => path.join(os.homedir(), 'Library', 'Application Support', 'Balatro');
const getModsDir = () => path.join(getBalatroDataDir(), 'Mods');
const getDisabledModsDir = () => path.join(getBalatroDataDir(), 'DisabledMods');
const getLovelyDir = () => path.join(getBalatroDataDir(), 'lovely');
const getLovelyDylibPath = () => path.join(getLovelyDir(), 'liblovely.dylib');

const MAX_ZIP_ENTRIES = 5000;
const MAX_ZIP_UNCOMPRESSED_BYTES = 512 * 1024 * 1024; // 512 MiB
const FETCH_TIMEOUT_MS = 25_000;

// Pre-index community GitHub mods for O(1) lookup by name or id
const communityModByKey = new Map<string, any>();
for (const entry of allCommunityModsData as any[]) {
  if (entry?.name) {
    const k = String(entry.name).toLowerCase();
    if (!communityModByKey.has(k)) communityModByKey.set(k, entry);
  }
  if (entry?.id) {
    const k = String(entry.id).toLowerCase();
    if (!communityModByKey.has(k)) communityModByKey.set(k, entry);
  }
}

// Cache base64-encoded mod icons keyed by full path + mtimeMs
const modIconCache = new Map<string, { mtimeMs: number; dataUri: string }>();

let cachedHostArm64: boolean | null = null;
function isHostArm64(): boolean {
  if (cachedHostArm64 !== null) return cachedHostArm64;
  if (process.arch === 'arm64' || Boolean((process as any).runningUnderARM64Translation)) {
    cachedHostArm64 = true;
    return true;
  }
  try {
    const res = execFileSync('sysctl', ['-n', 'hw.optional.arm64'], {
      encoding: 'utf-8',
      timeout: 1000,
    }).trim();
    cachedHostArm64 = res === '1';
    return cachedHostArm64;
  } catch {
    cachedHostArm64 = false;
    return false;
  }
}

function getMachOArchs(filePath: string): string[] {
  try {
    const out = execFileSync('lipo', ['-archs', filePath], {
      encoding: 'utf-8',
      timeout: 2000,
    });
    return out.trim().split(/\s+/).filter(Boolean);
  } catch {
    return [];
  }
}

function execFileAsync(file: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(file, args, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function mirrorLovelyToGameParent(lovelyDylib: string, gamePath: string | null) {
  if (!gamePath || !fs.existsSync(gamePath)) return;
  const parentDir = path.dirname(gamePath);
  const resolvedParent = path.resolve(parentDir);
  if (
    resolvedParent === '/Applications' ||
    resolvedParent === path.resolve(path.join(os.homedir(), 'Applications'))
  ) {
    return;
  }
  try {
    const parentDylib = path.join(parentDir, 'liblovely.dylib');
    fs.copyFileSync(lovelyDylib, parentDylib);
    removeQuarantine(parentDylib);
    fs.chmodSync(parentDylib, 0o755);
  } catch (e) {
    console.warn('Could not mirror liblovely to game parent directory:', e);
  }
}

function spawnDetachedChecked(
  executable: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv }
): Promise<LaunchResult> {
  return new Promise((resolve) => {
    let settled = false;
    const child = spawn(executable, args, {
      cwd: options.cwd,
      detached: true,
      stdio: 'ignore',
      env: options.env,
    });
    child.once('error', (err) => {
      if (settled) return;
      settled = true;
      resolve({ success: false, error: err.message || 'Failed to launch Balatro executable.' });
    });
    child.once('spawn', () => {
      if (settled) return;
      settled = true;
      child.unref();
      resolve({ success: true, pid: child.pid });
    });
  });
}

function buildSanitizedLaunchEnv(extraEnv: Record<string, string> = {}): NodeJS.ProcessEnv {
  const cleanEnv: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(cleanEnv)) {
    if (
      key.startsWith('ELECTRON_') ||
      key.startsWith('CHROME_') ||
      key.startsWith('VITE_') ||
      key === 'ORIGINAL_XDG_CURRENT_DESKTOP'
    ) {
      delete cleanEnv[key];
    }
  }
  return { ...cleanEnv, ...extraEnv };
}

function isSafeHttpUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeModFolderName(rawName: unknown, fallback: string): string {
  const safeFallback =
    String(fallback || 'Mod')
      .replace(/[\/\\\0:]/g, '_')
      .replace(/^\.+/, '')
      .trim() || 'Mod';

  if (typeof rawName !== 'string') return safeFallback;
  // Normalize Windows/Unix separators and strip path traversal tokens
  const cleaned = rawName
    .replace(/\0/g, '')
    .replace(/[\/\\:]/g, '_')
    .trim();

  if (!cleaned || cleaned === '.' || cleaned === '..' || cleaned.startsWith('..')) {
    return safeFallback;
  }
  return cleaned;
}

function resolveSafeChildPath(baseDir: string, folderName: unknown): string {
  if (typeof folderName !== 'string') {
    throw new Error('Invalid mod identifier.');
  }
  const trimmed = folderName.trim();
  if (
    !trimmed ||
    trimmed === '.' ||
    trimmed === '..' ||
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0')
  ) {
    throw new Error(`Unsafe mod path identifier rejected: "${folderName}"`);
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, trimmed);
  if (
    !resolvedTarget.startsWith(resolvedBase + path.sep) ||
    path.dirname(resolvedTarget) !== resolvedBase
  ) {
    throw new Error(`Path traversal rejected for "${folderName}"`);
  }
  return resolvedTarget;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<Response> {
  if (!isSafeHttpUrl(url)) {
    throw new Error(`Blocked unsafe URL protocol: "${url}"`);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      headers: {
        'User-Agent': 'JimboOS-Mod-Manager',
        ...(init.headers || {}),
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function clearModIconCacheForDir(dirPath: string) {
  const prefix = path.resolve(dirPath) + path.sep;
  for (const cacheKey of modIconCache.keys()) {
    if (cacheKey.startsWith(prefix)) {
      modIconCache.delete(cacheKey);
    }
  }
}

function extractBalancedDivInner(html: string, startMarkerRegex: RegExp): string | null {
  const match = startMarkerRegex.exec(html);
  if (!match) return null;
  let depth = 1;
  let idx = match.index + match[0].length;
  const contentStart = idx;
  const tagRegex = /<\/?div\b[^>]*>/gi;
  tagRegex.lastIndex = idx;
  let tag: RegExpExecArray | null;
  while ((tag = tagRegex.exec(html)) !== null) {
    if (tag[0].startsWith('</')) {
      depth--;
      if (depth === 0) {
        return html.slice(contentStart, tag.index);
      }
    } else if (!tag[0].endsWith('/>')) {
      depth++;
    }
  }
  return null;
}

function moveDirSync(src: string, dst: string) {
  clearModIconCacheForDir(src);
  clearModIconCacheForDir(dst);
  if (fs.existsSync(dst)) {
    fs.rmSync(dst, { recursive: true, force: true });
  }
  try {
    fs.renameSync(src, dst);
  } catch (err: any) {
    if (err?.code === 'EXDEV') {
      fs.cpSync(src, dst, { recursive: true });
      fs.rmSync(src, { recursive: true, force: true });
    } else {
      throw err;
    }
  }
}

function removeQuarantine(targetPath: string) {
  try {
    execFileSync('xattr', ['-cr', targetPath], { stdio: 'ignore' });
  } catch {}
}

function extractZipSafely(zip: AdmZip, targetDir: string) {
  const entries = zip.getEntries();
  if (entries.length > MAX_ZIP_ENTRIES) {
    throw new Error(`Archive contains too many entries (${entries.length} > ${MAX_ZIP_ENTRIES}).`);
  }

  const resolvedTarget = path.resolve(targetDir);
  let totalUncompressedSize = 0;

  for (const entry of entries) {
    const rawName = entry.entryName;
    if (!rawName || rawName.includes('\0') || rawName.includes('\\')) {
      throw new Error(`Unsafe archive entry rejected: ${rawName}`);
    }
    if (path.isAbsolute(rawName)) {
      throw new Error(`Absolute archive entry path rejected: ${rawName}`);
    }

    // Reject POSIX symbolic links inside archive (S_IFLNK = 0o120000)
    const unixMode = (entry.header.attr >>> 16) & 0o170000;
    if (unixMode === 0o120000) {
      throw new Error(`Symbolic link entry in archive rejected: ${rawName}`);
    }

    totalUncompressedSize += Math.max(0, Number(entry.header.size) || 0);
    if (totalUncompressedSize > MAX_ZIP_UNCOMPRESSED_BYTES) {
      throw new Error('Archive uncompressed size exceeds the 512 MiB safety limit.');
    }

    const destPath = path.resolve(resolvedTarget, rawName);
    if (!destPath.startsWith(resolvedTarget + path.sep) && destPath !== resolvedTarget) {
      throw new Error(`Potential path traversal (Zip Slip) attempt detected: ${rawName}`);
    }
  }
  zip.extractAllTo(resolvedTarget, true, false);
}

function isCorruptLovelyModFolder(dirPath: string): boolean {
  if (!fs.existsSync(dirPath)) return false;
  return (
    fs.existsSync(path.join(dirPath, 'manifest.json')) ||
    fs.existsSync(path.join(dirPath, 'liblovely.dylib')) ||
    fs.existsSync(path.join(dirPath, 'lovely.dll'))
  );
}

function cleanCorruptMods() {
  const modsDir = getModsDir();
  const corruptLovely = path.join(modsDir, 'lovely');
  if (isCorruptLovelyModFolder(corruptLovely)) {
    try {
      fs.rmSync(corruptLovely, { recursive: true, force: true });
    } catch (e) {
      console.warn('Failed to clean corrupt Mods/lovely:', e);
    }
  }
  const corruptLovelyDisabled = path.join(getDisabledModsDir(), 'lovely');
  if (isCorruptLovelyModFolder(corruptLovelyDisabled)) {
    try {
      fs.rmSync(corruptLovelyDisabled, { recursive: true, force: true });
    } catch {}
  }
}

function ensureDirectories() {
  const dirs = [getBalatroDataDir(), getModsDir(), getDisabledModsDir(), getLovelyDir()];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  cleanCorruptMods();
}

// Auto-detect Balatro.app (checks default Steam, libraryfolders.vdf secondary SSD libraries, and Applications)
function autoDetectGame(): string | null {
  const candidates: string[] = [
    path.join(os.homedir(), 'Library', 'Application Support', 'Steam', 'steamapps', 'common', 'Balatro', 'Balatro.app'),
  ];

  const vdfPath = path.join(os.homedir(), 'Library', 'Application Support', 'Steam', 'steamapps', 'libraryfolders.vdf');
  if (fs.existsSync(vdfPath)) {
    try {
      const vdfContent = fs.readFileSync(vdfPath, 'utf-8');
      for (const libRoot of parseSteamLibraryPaths(vdfContent)) {
        const candidate = path.join(libRoot, 'steamapps', 'common', 'Balatro', 'Balatro.app');
        if (!candidates.includes(candidate)) {
          candidates.push(candidate);
        }
      }
    } catch {}
  }

  candidates.push(
    path.join(os.homedir(), 'Applications', 'Balatro.app'),
    '/Applications/Balatro.app'
  );

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function getResolvedGamePath(): string | null {
  const stored = store.get('gamePath');
  if (stored && fs.existsSync(stored)) {
    return stored;
  }
  const detected = autoDetectGame();
  if (detected) {
    store.set('gamePath', detected);
    return detected;
  }
  return null;
}

// Cache for Thunderstore
let catalogCache: ThunderstorePackage[] | null = null;
let lastCatalogFetch = 0;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1040,
    height: 720,
    minWidth: 800,
    minHeight: 520,
    center: true,
    show: false,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 16 },
    backgroundColor: '#374244',
    transparent: false,
    title: 'JimboOS',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    const indexPath = path.join(__dirname, '../dist/index.html');
    if (fs.existsSync(indexPath)) {
      mainWindow.loadFile(indexPath);
    } else {
      mainWindow.loadURL('http://localhost:5173');
    }
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeHttpUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (devServerUrl && url.startsWith(devServerUrl)) {
      return;
    }
    event.preventDefault();
    if (isSafeHttpUrl(url)) {
      shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    try {
      app.setLoginItemSettings({ openAtLogin: false });
    } catch {}

    if (!process.env.VITE_DEV_SERVER_URL) {
      session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        if (details.url.startsWith('file://')) {
          callback({
            responseHeaders: {
              ...details.responseHeaders,
              'Content-Security-Policy': [
                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';",
              ],
            },
          });
        } else {
          callback({ responseHeaders: details.responseHeaders });
        }
      });
    }

    ensureDirectories();
    registerIpcHandlers();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}

// Lovely Installation Helper
async function installLovelyInternal(): Promise<InstallResult> {
  try {
    ensureDirectories();
    cleanCorruptMods();

    const res = await fetchWithTimeout('https://api.github.com/repos/ethangreen-dev/lovely-injector/releases/latest', {
      headers: { 'User-Agent': 'JimboOS-Mod-Manager' },
    });
    if (!res.ok) {
      throw new Error(`GitHub API returned status ${res.status}: ${res.statusText}`);
    }
    const release = await res.json();
    const tagName = release.tag_name || 'latest';
    const isArm = isHostArm64();
    const assetTarget = isArm ? 'lovely-aarch64-apple-darwin.tar.gz' : 'lovely-x86_64-apple-darwin.tar.gz';

    const asset =
      release.assets?.find((a: any) => a.name === assetTarget) ||
      release.assets?.find((a: any) => a.name.includes('apple-darwin') && a.name.endsWith('.tar.gz'));

    if (!asset || !asset.browser_download_url) {
      throw new Error(`Could not find compatible release asset for macOS (${isArm ? 'arm64' : 'x64'})`);
    }

    const tempTar = path.join(os.tmpdir(), `lovely-${Date.now()}.tar.gz`);
    const lovelyDir = getLovelyDir();
    try {
      const fileRes = await fetchWithTimeout(asset.browser_download_url, { redirect: 'follow' }, 60_000);
      if (!fileRes.ok) {
        throw new Error(`Failed to download Lovely release asset: ${fileRes.statusText}`);
      }
      const buffer = await fileRes.arrayBuffer();
      fs.writeFileSync(tempTar, Buffer.from(buffer));
      execFileSync('tar', ['-xzf', tempTar, '-C', lovelyDir]);
    } finally {
      fs.rmSync(tempTar, { force: true });
    }

    const dylibPath = getLovelyDylibPath();
    if (!fs.existsSync(dylibPath)) {
      throw new Error('liblovely.dylib was not found after archive extraction.');
    }

    removeQuarantine(dylibPath);
    fs.chmodSync(dylibPath, 0o755);

    fs.writeFileSync(path.join(lovelyDir, 'version.txt'), tagName);

    const gamePath = getResolvedGamePath();
    mirrorLovelyToGameParent(dylibPath, gamePath);

    return { success: true, modName: 'Lovely Injector', modId: tagName };
  } catch (err: any) {
    console.error('Failed to install Lovely:', err);
    return { success: false, error: err.message || 'Unknown error during Lovely installation.' };
  }
}

// Helper: Extract any .zip archive into Balatro Mods folder with quarantine removal
const extractZipToMods = (zipPath: string): InstallResult => {
  const zipBaseName = path.basename(zipPath, '.zip');
  ensureDirectories();
  const modsDir = getModsDir();
  const tempExtract = path.join(os.tmpdir(), `import-${Date.now()}`);
  fs.mkdirSync(tempExtract, { recursive: true });

  try {
    const zip = new AdmZip(zipPath);
    extractZipSafely(zip, tempExtract);

    const items = fs.readdirSync(tempExtract).filter((f) => !f.startsWith('.') && f !== '__MACOSX');
    let targetFolder = zipBaseName;
    let manifestName: string | null = null;

    if (items.length === 1 && fs.statSync(path.join(tempExtract, items[0])).isDirectory()) {
      const rootFolder = items[0];
      const innerPath = path.join(tempExtract, rootFolder);
      const mf = path.join(innerPath, 'manifest.json');
      if (fs.existsSync(mf)) {
        try {
          const mfObj = JSON.parse(fs.readFileSync(mf, 'utf-8'));
          if (mfObj.name) manifestName = mfObj.name;
        } catch {}
      }
      targetFolder = sanitizeModFolderName(manifestName || rootFolder, zipBaseName);
      const targetPath = resolveSafeChildPath(modsDir, targetFolder);
      moveDirSync(innerPath, targetPath);
      removeQuarantine(targetPath);
    } else {
      const mf = path.join(tempExtract, 'manifest.json');
      if (fs.existsSync(mf)) {
        try {
          const mfObj = JSON.parse(fs.readFileSync(mf, 'utf-8'));
          if (mfObj.name) manifestName = mfObj.name;
        } catch {}
      }
      targetFolder = sanitizeModFolderName(manifestName || zipBaseName, zipBaseName);
      const targetPath = resolveSafeChildPath(modsDir, targetFolder);
      moveDirSync(tempExtract, targetPath);
      removeQuarantine(targetPath);
    }

    return { success: true, modName: targetFolder, modId: targetFolder };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to extract mod zip.' };
  } finally {
    if (fs.existsSync(tempExtract)) {
      try {
        fs.rmSync(tempExtract, { recursive: true, force: true });
      } catch {}
    }
  }
};

// IPC Handler Registrations
function registerIpcHandlers() {
  // 1. Core Status
  ipcMain.handle('core:get-status', async (): Promise<CoreStatus> => {
    ensureDirectories();
    const gamePath = getResolvedGamePath();
    const lovelyDylib = getLovelyDylibPath();
    const lovelyInstalled = fs.existsSync(lovelyDylib);

    let lovelyVersion: string | null = null;
    const lovelyVerFile = path.join(getLovelyDir(), 'version.txt');
    if (fs.existsSync(lovelyVerFile)) {
      try {
        lovelyVersion = fs.readFileSync(lovelyVerFile, 'utf-8').trim();
      } catch {}
    }

    const modsDir = getModsDir();
    const disabledDir = getDisabledModsDir();
    let steamoddedInstalled = false;
    let steamoddedPath: string | null = null;
    let steamoddedVersion: string | null = null;

    const checkSmods = [
      path.join(modsDir, 'Steamodded'),
      path.join(modsDir, 'smods'),
      path.join(disabledDir, 'Steamodded'),
      path.join(disabledDir, 'smods'),
    ];

    for (const p of checkSmods) {
      if (fs.existsSync(p)) {
        steamoddedInstalled = true;
        steamoddedPath = p;
        const mf = path.join(p, 'manifest.json');
        if (fs.existsSync(mf)) {
          try {
            const data = JSON.parse(fs.readFileSync(mf, 'utf-8'));
            steamoddedVersion = data.version_number || data.version || null;
          } catch {}
        }
        if (!steamoddedVersion) {
          const luaHeader = readSteamoddedLuaHeader(p);
          if (luaHeader?.version) {
            steamoddedVersion = luaHeader.version;
          }
        }
        break;
      }
    }

    return {
      gamePath,
      gameDetected: Boolean(gamePath && fs.existsSync(gamePath)),
      modsPath: modsDir,
      disabledModsPath: disabledDir,
      lovelyPath: lovelyDylib,
      lovelyInstalled,
      lovelyVersion,
      steamoddedInstalled,
      steamoddedVersion,
      steamoddedPath,
      macArch: isHostArm64() ? 'arm64' : 'x64',
    };
  });

  // 2. Game Path selection
  ipcMain.handle('app:select-game-path', async () => {
    if (!mainWindow) return { path: null, canceled: true };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Balatro.app',
      defaultPath: '/Applications',
      properties: ['openFile'],
      filters: [{ name: 'macOS Application', extensions: ['app'] }],
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const selected = result.filePaths[0];
      if (!selected.endsWith('.app') || !fs.existsSync(selected)) {
        return { path: null, canceled: true };
      }
      store.set('gamePath', selected);

      const lovelyDylib = getLovelyDylibPath();
      if (fs.existsSync(lovelyDylib)) {
        mirrorLovelyToGameParent(lovelyDylib, selected);
      }
      return { path: selected, canceled: false };
    }
    return { path: null, canceled: true };
  });

  // 2b. Auto-detect Game Path
  ipcMain.handle('app:auto-detect-game-path', async () => {
    const detected = autoDetectGame();
    if (detected) {
      store.set('gamePath', detected);
      return { path: detected, found: true };
    }
    return { path: null, found: false };
  });

  // 3. Install Lovely Injector
  ipcMain.handle('core:install-lovely', async (): Promise<InstallResult> => {
    return installLovelyInternal();
  });

  // 3b. Check Latest Lovely & Steamodded Releases
  ipcMain.handle('core:check-updates', async (): Promise<CoreUpdateInfo> => {
    const fetchLatestTag = async (repo: string): Promise<string | null> => {
      try {
        const res = await fetchWithTimeout(
          `https://api.github.com/repos/${repo}/releases/latest`,
          {},
          10_000
        );
        if (!res.ok) return null;
        const data = await res.json();
        return typeof data?.tag_name === 'string' ? data.tag_name : null;
      } catch {
        return null;
      }
    };

    const [lovelyLatestVersion, steamoddedLatestVersion] = await Promise.all([
      fetchLatestTag('ethangreen-dev/lovely-injector'),
      fetchLatestTag('Steamodded/smods'),
    ]);

    return { lovelyLatestVersion, steamoddedLatestVersion };
  });

  // 3c. Check Latest JimboOS Release (once on startup, silent on failure)
  ipcMain.handle('app:check-update', async () => {
    const currentVersion = app.getVersion();
    const releaseUrl = 'https://github.com/05digit/jimbo-os/releases/latest';
    try {
      const res = await fetchWithTimeout(
        'https://api.github.com/repos/05digit/jimbo-os/releases/latest',
        {},
        10_000
      );
      if (!res.ok) {
        return { currentVersion, latestVersion: null, releaseUrl };
      }
      const data = await res.json();
      const latestVersion = typeof data?.tag_name === 'string' ? data.tag_name : null;
      return { currentVersion, latestVersion, releaseUrl };
    } catch {
      return { currentVersion, latestVersion: null, releaseUrl };
    }
  });

  // 4. Install / Update Steamodded
  ipcMain.handle('core:install-steamodded', async (): Promise<InstallResult> => {
    const tempZip = path.join(os.tmpdir(), `steamodded-${Date.now()}.zip`);
    const tempExtract = path.join(os.tmpdir(), `steamodded-extract-${Date.now()}`);

    try {
      ensureDirectories();
      cleanCorruptMods();

      let zipUrl = 'https://github.com/Steamodded/smods/archive/refs/heads/main.zip';
      let releaseVersion: string | null = null;

      try {
        const relRes = await fetchWithTimeout(
          'https://api.github.com/repos/Steamodded/smods/releases/latest',
          {},
          10_000
        );
        if (relRes.ok) {
          const relData = await relRes.json();
          if (typeof relData?.tag_name === 'string' && relData.tag_name) {
            releaseVersion = relData.tag_name;
          }
          if (isSafeHttpUrl(relData?.zipball_url)) {
            zipUrl = relData.zipball_url;
          }
        }
      } catch {}

      fs.mkdirSync(tempExtract, { recursive: true });
      const modsDir = getModsDir();
      const targetDir = resolveSafeChildPath(modsDir, 'Steamodded');

      const res = await fetchWithTimeout(zipUrl, { redirect: 'follow' }, 60_000);
      if (!res.ok) {
        throw new Error(`Failed to download Steamodded archive: ${res.statusText}`);
      }
      const buffer = await res.arrayBuffer();
      fs.writeFileSync(tempZip, Buffer.from(buffer));

      const zip = new AdmZip(tempZip);
      extractZipSafely(zip, tempExtract);

      const items = fs.readdirSync(tempExtract).filter((f) => !f.startsWith('.') && f !== '__MACOSX');
      if (items.length === 1 && fs.statSync(path.join(tempExtract, items[0])).isDirectory()) {
        const innerDir = path.join(tempExtract, items[0]);
        moveDirSync(innerDir, targetDir);
      } else {
        moveDirSync(tempExtract, targetDir);
      }

      removeQuarantine(targetDir);

      const manifestPath = path.join(targetDir, 'manifest.json');
      let existingMf: any = {};
      if (fs.existsSync(manifestPath)) {
        try {
          existingMf = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
        } catch {}
      }

      const manifest = {
        ...existingMf,
        name: 'Steamodded',
        version_number: releaseVersion || existingMf.version_number || existingMf.version || '1.0.0',
        description: existingMf.description || 'A Balatro Modding Framework and API.',
        author: existingMf.author || 'Steamodded',
        website_url: existingMf.website_url || 'https://github.com/Steamodded/smods',
      };
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

      return { success: true, modName: 'Steamodded', modId: releaseVersion || 'Steamodded' };
    } catch (err: any) {
      console.error('Failed to install Steamodded:', err);
      return { success: false, error: err.message || 'Unknown error during Steamodded installation.' };
    } finally {
      fs.rmSync(tempZip, { force: true });
      if (fs.existsSync(tempExtract)) {
        fs.rmSync(tempExtract, { recursive: true, force: true });
      }
    }
  });

  // 5. Launch Game (Modded or Vanilla)
  ipcMain.handle('game:launch', async (_, modded: boolean): Promise<LaunchResult> => {
    try {
      const gamePath = getResolvedGamePath();
      if (!gamePath || !fs.existsSync(gamePath)) {
        return { success: false, error: 'Balatro.app was not found. Please click "Change Location" to locate Balatro.app.' };
      }

      const launchConfig = resolveBalatroLaunchConfig(
        gamePath,
        getMachOArchs,
        process.env.DYLD_LIBRARY_PATH
      );

      for (const runningPattern of launchConfig.runningPatterns) {
        try {
          const runningPids = execFileSync('pgrep', ['-f', runningPattern], {
            encoding: 'utf-8',
            timeout: 2000,
          }).trim();
          if (runningPids.length > 0) {
            return {
              success: false,
              error: 'Balatro is already running. Close Balatro first before launching again.',
            };
          }
        } catch {
          // pgrep exits non-zero when Balatro is not running
        }
      }

      const targetArch = isHostArm64() ? 'arm64' : 'x86_64';
      const launchArch =
        launchConfig.canUseOpenArch && launchConfig.execArchs.includes(targetArch)
          ? targetArch
          : null;

      if (modded) {
        cleanCorruptMods();
        const lovelyDylib = getLovelyDylibPath();
        if (!fs.existsSync(lovelyDylib)) {
          return { success: false, error: 'Lovely Injector (liblovely.dylib) is missing. Click "Install" first.' };
        }

        if (!launchConfig.executable || !fs.existsSync(launchConfig.executable)) {
          return { success: false, error: `Executable not found inside ${gamePath}.` };
        }

        // Repair wrong-architecture liblovely.dylib (e.g., x86_64 dylib on Apple Silicon)
        const requiredArch =
          launchConfig.execArchs.length === 0 || launchConfig.execArchs.includes(targetArch)
            ? targetArch
            : launchConfig.execArchs[0];
        let dylibArchs = getMachOArchs(lovelyDylib);
        if (requiredArch === targetArch && dylibArchs.length > 0 && !dylibArchs.includes(targetArch)) {
          const repairRes = await installLovelyInternal();
          if (!repairRes.success) {
            return {
              success: false,
              error: `Lovely architecture mismatch (expected ${targetArch}, found ${dylibArchs.join('/')}) and auto-repair failed: ${repairRes.error}`,
            };
          }
          dylibArchs = getMachOArchs(lovelyDylib);
        }
        if (dylibArchs.length > 0 && !dylibArchs.includes(requiredArch)) {
          return {
            success: false,
            error: `Balatro binary (${launchConfig.execArchs.join('/')}) does not match liblovely.dylib (${dylibArchs.join('/')}).`,
          };
        }

        removeQuarantine(lovelyDylib);

        // Wrapper bundles (e.g. outer shell/emu launcher + Contents/Game/Balatro.app) strip DYLD_*
        // through their outer launcher, so execute the nested Mach-O binary directly with wrapper env & cwd.
        if (launchConfig.isWrapped) {
          return await spawnDetachedChecked(launchConfig.executable, [], {
            cwd: launchConfig.cwd,
            env: buildSanitizedLaunchEnv({
              ...launchConfig.extraEnv,
              DYLD_INSERT_LIBRARIES: lovelyDylib,
            }),
          });
        }

        // Standard bundles: prefer macOS LaunchServices (`open -n -a ... --arch ... --env ...`)
        // so Balatro runs in its own foreground app coalition & triggers Game Mode.
        const openArgs = ['-n', '-a', launchConfig.launchAppPath];
        if (launchArch) {
          openArgs.push('--arch', launchArch);
        }
        for (const [key, value] of Object.entries(launchConfig.extraEnv)) {
          openArgs.push('--env', `${key}=${value}`);
        }
        openArgs.push('--env', `DYLD_INSERT_LIBRARIES=${lovelyDylib}`);

        try {
          await execFileAsync('open', openArgs);
          return { success: true };
        } catch (openErr) {
          console.warn('LaunchServices open --env failed, falling back to sanitized spawn:', openErr);
          return await spawnDetachedChecked(launchConfig.executable, [], {
            cwd: launchConfig.cwd,
            env: buildSanitizedLaunchEnv({
              ...launchConfig.extraEnv,
              DYLD_INSERT_LIBRARIES: lovelyDylib,
            }),
          });
        }
      } else {
        const vanillaArgs = ['-a', gamePath];
        if (launchArch) {
          vanillaArgs.push('--arch', launchArch);
        }
        await execFileAsync('open', vanillaArgs);
        return { success: true };
      }
    } catch (err: any) {
      console.error('Game launch error:', err);
      return { success: false, error: err.message || 'Failed to launch game.' };
    }
  });

  // 6. List Installed Mods
  ipcMain.handle('mods:get-installed', async (): Promise<InstalledMod[]> => {
    ensureDirectories();
    const modsDir = getModsDir();
    const disabledDir = getDisabledModsDir();

    const result: InstalledMod[] = [];

    const parseModFolder = (folderName: string, basePath: string, enabled: boolean): InstalledMod | null => {
      const fullPath = path.join(basePath, folderName);
      try {
        const stat = fs.statSync(fullPath);
        if (!stat.isDirectory()) return null;
      } catch {
        return null;
      }

      let name = folderName;
      let version = '1.0.0';
      let author = 'Community';
      let description = 'Balatro mod';
      let icon: string | null = null;
      let dependencies: string[] = [];
      let websiteUrl: string | undefined = undefined;

      const isFramework = folderName.toLowerCase() === 'steamodded' || folderName.toLowerCase() === 'smods';

      const manifestPath = path.join(fullPath, 'manifest.json');
      let hasManifest = false;
      if (fs.existsSync(manifestPath)) {
        try {
          const raw = fs.readFileSync(manifestPath, 'utf-8');
          const mf = JSON.parse(raw);
          hasManifest = true;
          if (mf.name) name = mf.name;
          if (mf.version_number) version = mf.version_number;
          else if (mf.version) version = mf.version;
          if (mf.description) description = mf.description;
          if (mf.author) author = mf.author;
          if (mf.website_url) websiteUrl = mf.website_url;
          if (Array.isArray(mf.dependencies)) dependencies = mf.dependencies;
        } catch {}
      }

      // Fall back to legacy Steamodded Lua comment headers when manifest.json is missing or sparse
      if (!hasManifest || version === '1.0.0' || author === 'Community' || description === 'Balatro mod' || dependencies.length === 0) {
        const luaHeader = readSteamoddedLuaHeader(fullPath);
        if (luaHeader) {
          if (!hasManifest && luaHeader.name) name = luaHeader.name;
          if (version === '1.0.0' && luaHeader.version) version = luaHeader.version;
          if (author === 'Community' && luaHeader.author) author = luaHeader.author;
          if (description === 'Balatro mod' && luaHeader.description) description = luaHeader.description;
          if (dependencies.length === 0 && luaHeader.dependencies?.length) dependencies = luaHeader.dependencies;
        }
      }

      // Read local icon if present (with mtime cache to avoid repeated PNG base64 encoding)
      const iconCandidates = ['icon.png', 'assets/icon.png', 'assets/1x/icon.png', 'icon.jpg'];
      for (const cand of iconCandidates) {
        const iconPath = path.join(fullPath, cand);
        if (fs.existsSync(iconPath)) {
          try {
            const st = fs.statSync(iconPath);
            const cached = modIconCache.get(iconPath);
            if (cached && cached.mtimeMs === st.mtimeMs) {
              icon = cached.dataUri;
            } else {
              const buf = fs.readFileSync(iconPath);
              const mime = cand.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
              const dataUri = `data:${mime};base64,${buf.toString('base64')}`;
              modIconCache.set(iconPath, { mtimeMs: st.mtimeMs, dataUri });
              icon = dataUri;
            }
            break;
          } catch {}
        }
      }

      if (!icon) {
        const ghMatch =
          communityModByKey.get(name.toLowerCase()) ||
          communityModByKey.get(folderName.toLowerCase());
        if (ghMatch?.icon) {
          icon = ghMatch.icon;
        }
      }

      return {
        id: folderName,
        name,
        version,
        author,
        description,
        icon,
        enabled,
        path: fullPath,
        isFramework,
        dependencies,
        websiteUrl,
      };
    };

    if (fs.existsSync(modsDir)) {
      const activeFolders = fs.readdirSync(modsDir);
      for (const folder of activeFolders) {
        if (folder.startsWith('.') || folder.toLowerCase() === 'lovely' || folder === '__MACOSX') continue;
        const mod = parseModFolder(folder, modsDir, true);
        if (mod) result.push(mod);
      }
    }

    if (fs.existsSync(disabledDir)) {
      const disabledFolders = fs.readdirSync(disabledDir);
      for (const folder of disabledFolders) {
        if (folder.startsWith('.') || folder.toLowerCase() === 'lovely' || folder === '__MACOSX') continue;
        const mod = parseModFolder(folder, disabledDir, false);
        if (mod) result.push(mod);
      }
    }

    result.sort((a, b) => {
      if (a.isFramework) return -1;
      if (b.isFramework) return 1;
      return a.name.localeCompare(b.name);
    });

    return result;
  });

  // 7. Toggle Mod (Enable / Disable)
  ipcMain.handle('mods:toggle', async (_, modId: string, enable: boolean) => {
    try {
      ensureDirectories();
      const modsDir = getModsDir();
      const disabledDir = getDisabledModsDir();

      const source = enable ? resolveSafeChildPath(disabledDir, modId) : resolveSafeChildPath(modsDir, modId);
      const target = enable ? resolveSafeChildPath(modsDir, modId) : resolveSafeChildPath(disabledDir, modId);

      if (!fs.existsSync(source)) {
        return { success: false, error: `Mod folder "${modId}" not found in source directory.` };
      }

      moveDirSync(source, target);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // 8. Toggle All Mods
  ipcMain.handle('mods:toggle-all', async (_, enable: boolean) => {
    try {
      ensureDirectories();
      const modsDir = getModsDir();
      const disabledDir = getDisabledModsDir();

      const fromDir = enable ? disabledDir : modsDir;
      const toDir = enable ? modsDir : disabledDir;

      const entries = fs.readdirSync(fromDir);
      for (const entry of entries) {
        if (entry.startsWith('.') || entry.toLowerCase() === 'lovely' || entry === '__MACOSX') continue;
        if (!enable && (entry.toLowerCase() === 'steamodded' || entry.toLowerCase() === 'smods')) continue;
        const src = resolveSafeChildPath(fromDir, entry);
        const dst = resolveSafeChildPath(toDir, entry);
        if (fs.statSync(src).isDirectory()) {
          moveDirSync(src, dst);
        }
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // 9. Delete Mod
  ipcMain.handle('mods:delete', async (_, modId: string) => {
    try {
      const modsDir = getModsDir();
      const disabledDir = getDisabledModsDir();

      const p1 = resolveSafeChildPath(modsDir, modId);
      const p2 = resolveSafeChildPath(disabledDir, modId);
      const activePath = fs.existsSync(p1) ? p1 : fs.existsSync(p2) ? p2 : null;

      if (!activePath) {
        return { success: false, error: `Mod folder "${modId}" was not found.` };
      }

      let displayName = modId;
      const mfPath = path.join(activePath, 'manifest.json');
      if (fs.existsSync(mfPath)) {
        try {
          const mf = JSON.parse(fs.readFileSync(mfPath, 'utf-8'));
          if (typeof mf.name === 'string' && mf.name.trim()) {
            displayName = mf.name.trim();
          }
        } catch {}
      }

      if (mainWindow && !mainWindow.isDestroyed()) {
        const confirmRes = await dialog.showMessageBox(mainWindow, {
          type: 'warning',
          buttons: ['Cancel', 'Delete Mod'],
          defaultId: 0,
          cancelId: 0,
          title: 'Delete Mod',
          message: `Delete "${displayName}"?`,
          detail: 'This permanently removes the mod folder from disk.',
        });
        if (confirmRes.response !== 1) {
          return { success: false, canceled: true };
        }
      }

      if (fs.existsSync(p1)) {
        fs.rmSync(p1, { recursive: true, force: true });
      }
      if (fs.existsSync(p2)) {
        fs.rmSync(p2, { recursive: true, force: true });
      }
      for (const cacheKey of modIconCache.keys()) {
        if (cacheKey.startsWith(p1 + path.sep) || cacheKey.startsWith(p2 + path.sep)) {
          modIconCache.delete(cacheKey);
        }
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // 10. Import Local .zip (File Dialog with multi-select support)
  ipcMain.handle('mods:import-zip', async (): Promise<InstallResult> => {
    if (!mainWindow) return { success: false, error: 'No main window available.' };
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Balatro Mod(s) (.zip)',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Zip Archive', extensions: ['zip'] }],
    });

    if (res.canceled || res.filePaths.length === 0) {
      return { success: false, error: 'Canceled by user' };
    }

    if (res.filePaths.length === 1) {
      return extractZipToMods(res.filePaths[0]);
    }

    let importedCount = 0;
    let failedCount = 0;
    let lastModName = '';
    let lastError = '';
    for (const filePath of res.filePaths) {
      const r = extractZipToMods(filePath);
      if (r.success) {
        importedCount++;
        lastModName = r.modName || path.basename(filePath, '.zip');
      } else {
        failedCount++;
        lastError = r.error || lastError;
      }
    }

    if (importedCount === 0) {
      return { success: false, error: lastError || 'Failed to extract selected .zip files.' };
    }
    return {
      success: true,
      modName: lastModName,
      count: importedCount,
      failedCount,
    };
  });

  // 10b. Import Local .zip by absolute path (for Drag & Drop)
  ipcMain.handle('mods:import-zip-path', async (_, zipPath: string): Promise<InstallResult> => {
    if (
      typeof zipPath !== 'string' ||
      !zipPath.toLowerCase().endsWith('.zip') ||
      !fs.existsSync(zipPath) ||
      !fs.statSync(zipPath).isFile()
    ) {
      return { success: false, error: 'Valid .zip file does not exist.' };
    }
    return extractZipToMods(zipPath);
  });

  // 11. Install Mod from Thunderstore Catalog
  ipcMain.handle('mods:install-catalog', async (_, pkg: ThunderstorePackage): Promise<InstallResult> => {
    const tempZip = path.join(os.tmpdir(), `pkg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.zip`);
    const tempExtract = path.join(os.tmpdir(), `pkg-extract-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

    try {
      ensureDirectories();
      cleanCorruptMods();

      if (!pkg || typeof pkg.name !== 'string') {
        throw new Error('Invalid package metadata.');
      }

      if (pkg.name.toLowerCase() === 'lovely') {
        return installLovelyInternal();
      }

      if (pkg.name.toLowerCase() === 'r2modman') {
        return { success: false, error: 'r2modman is a Windows mod manager installer and is not needed on macOS with JimboOS.' };
      }

      const latestVer = pkg.versions?.[0];
      if (!latestVer || !isSafeHttpUrl(latestVer.download_url)) {
        throw new Error('No valid download URL available for this package version.');
      }

      const dlRes = await fetchWithTimeout(latestVer.download_url, { redirect: 'follow' }, 60_000);
      if (!dlRes.ok) {
        throw new Error(`Failed to download package: ${dlRes.statusText}`);
      }
      const buffer = await dlRes.arrayBuffer();
      fs.writeFileSync(tempZip, Buffer.from(buffer));

      fs.mkdirSync(tempExtract, { recursive: true });
      const zip = new AdmZip(tempZip);
      extractZipSafely(zip, tempExtract);

      const modsDir = getModsDir();
      const isFramework = pkg.name.toLowerCase() === 'steamodded' || pkg.name.toLowerCase() === 'smods';
      const folderName = isFramework ? 'Steamodded' : sanitizeModFolderName(pkg.name, 'Mod');
      const targetPath = resolveSafeChildPath(modsDir, folderName);

      const items = fs.readdirSync(tempExtract).filter((f) => !f.startsWith('.') && f !== '__MACOSX');
      if (items.length === 1 && fs.statSync(path.join(tempExtract, items[0])).isDirectory()) {
        const inner = path.join(tempExtract, items[0]);
        moveDirSync(inner, targetPath);
      } else {
        moveDirSync(tempExtract, targetPath);
      }

      removeQuarantine(targetPath);

      const mfPath = path.join(targetPath, 'manifest.json');
      let currentMf: any = {};
      if (fs.existsSync(mfPath)) {
        try {
          currentMf = JSON.parse(fs.readFileSync(mfPath, 'utf-8'));
        } catch {}
      }

      currentMf = {
        ...currentMf,
        name: pkg.name,
        version_number: latestVer.version_number || currentMf.version_number || currentMf.version || '1.0.0',
        description: latestVer.description || currentMf.description || pkg.name,
        author: pkg.owner || currentMf.author || 'Community',
        website_url: latestVer.website_url || pkg.package_url || currentMf.website_url,
        dependencies: Array.isArray(latestVer.dependencies) ? latestVer.dependencies : currentMf.dependencies || [],
      };
      fs.writeFileSync(mfPath, JSON.stringify(currentMf, null, 2));

      const iconPath = path.join(targetPath, 'icon.png');
      if (!fs.existsSync(iconPath) && isSafeHttpUrl(latestVer.icon)) {
        try {
          const icRes = await fetchWithTimeout(latestVer.icon, {}, 10_000);
          if (icRes.ok) {
            const icBuf = await icRes.arrayBuffer();
            fs.writeFileSync(iconPath, Buffer.from(icBuf));
          }
        } catch {}
      }

      return { success: true, modName: pkg.name, modId: folderName };
    } catch (err: any) {
      console.error('Catalog install error:', err);
      return { success: false, error: err.message || 'Failed to install mod.' };
    } finally {
      fs.rmSync(tempZip, { force: true });
      if (fs.existsSync(tempExtract)) {
        fs.rmSync(tempExtract, { recursive: true, force: true });
      }
    }
  });

  // 12. Open Folder in Finder
  ipcMain.handle('app:open-folder', async (_, target: 'mods' | 'disabled' | 'lovely' | 'logs' | 'game') => {
    let folder = getModsDir();
    if (target === 'disabled') folder = getDisabledModsDir();
    else if (target === 'lovely') folder = getLovelyDir();
    else if (target === 'logs') {
      const lovelyModsLog = path.join(getModsDir(), 'lovely', 'log');
      const dataLogs = path.join(getBalatroDataDir(), 'logs');
      const lovelyModsDir = path.join(getModsDir(), 'lovely');
      if (fs.existsSync(lovelyModsLog)) folder = lovelyModsLog;
      else if (fs.existsSync(dataLogs)) folder = dataLogs;
      else if (fs.existsSync(lovelyModsDir)) folder = lovelyModsDir;
      else folder = getLovelyDir();
    } else if (target === 'game') {
      const gp = getResolvedGamePath();
      if (gp && fs.existsSync(gp)) {
        folder = path.dirname(gp);
      }
    }
    if (fs.existsSync(folder)) {
      shell.openPath(folder);
    }
  });

  // 12a. Open Specific Installed Mod Folder in Finder
  ipcMain.handle('app:open-mod-folder', async (_, modId: string): Promise<boolean> => {
    try {
      const p1 = resolveSafeChildPath(getModsDir(), modId);
      const p2 = resolveSafeChildPath(getDisabledModsDir(), modId);
      const target = fs.existsSync(p1) ? p1 : fs.existsSync(p2) ? p2 : null;
      if (target) {
        await shell.openPath(target);
        return true;
      }
    } catch (err) {
      console.error('Failed to open mod folder:', err);
    }
    return false;
  });

  // 12b. Open External URL
  ipcMain.handle('app:open-external', async (_, url: string): Promise<boolean> => {
    if (isSafeHttpUrl(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  // 13. Fetch Thunderstore Catalog (with in-memory cache)
  ipcMain.handle('catalog:fetch', async (_, forceRefresh?: boolean): Promise<ThunderstorePackage[]> => {
    const now = Date.now();
    if (!forceRefresh && catalogCache && now - lastCatalogFetch < 5 * 60 * 1000) {
      return catalogCache;
    }

    try {
      const res = await fetchWithTimeout('https://thunderstore.io/c/balatro/api/v1/package/', {}, 20_000);
      if (!res.ok) {
        throw new Error(`Thunderstore API error: ${res.statusText}`);
      }
      const data: ThunderstorePackage[] = await res.json();
      catalogCache = data.filter((p) => !p.is_deprecated && p.name.toLowerCase() !== 'r2modman' && p.versions && p.versions.length > 0);
      lastCatalogFetch = now;
      return catalogCache;
    } catch (err) {
      console.error('Failed to fetch Thunderstore catalog:', err);
      if (catalogCache) return catalogCache;
      throw err;
    }
  });

  // 14. Install Mod from Direct URL
  ipcMain.handle(
    'mods:install-from-url',
    async (
      _,
      { url, name, author, version, description, repoUrl, dependencies, requiresSteamodded }
    ): Promise<InstallResult> => {
    const tempZip = path.join(os.tmpdir(), `urlmod-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.zip`);
    const tempExtract = path.join(os.tmpdir(), `urlextract-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

    try {
      ensureDirectories();
      cleanCorruptMods();

      if (!isSafeHttpUrl(url)) {
        throw new Error('Blocked unsafe download URL.');
      }

      const folderName = sanitizeModFolderName(name, 'Mod');
      const targetPath = resolveSafeChildPath(getModsDir(), folderName);

      const dlRes = await fetchWithTimeout(url, { redirect: 'follow' }, 60_000);
      if (!dlRes.ok) {
        throw new Error(`Failed to download mod from URL: ${dlRes.statusText}`);
      }
      const buffer = await dlRes.arrayBuffer();
      fs.writeFileSync(tempZip, Buffer.from(buffer));

      fs.mkdirSync(tempExtract, { recursive: true });
      const zip = new AdmZip(tempZip);
      extractZipSafely(zip, tempExtract);

      const items = fs.readdirSync(tempExtract).filter((f) => !f.startsWith('.') && f !== '__MACOSX');
      if (items.length === 1 && fs.statSync(path.join(tempExtract, items[0])).isDirectory()) {
        const inner = path.join(tempExtract, items[0]);
        moveDirSync(inner, targetPath);
      } else {
        moveDirSync(tempExtract, targetPath);
      }

      removeQuarantine(targetPath);

      const mfPath = path.join(targetPath, 'manifest.json');
      let currentMf: any = {};
      if (fs.existsSync(mfPath)) {
        try {
          currentMf = JSON.parse(fs.readFileSync(mfPath, 'utf-8'));
        } catch {}
      }
      const normalizedDeps = Array.isArray(dependencies)
        ? dependencies.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        : undefined;
      currentMf = {
        ...currentMf,
        name: currentMf.name || folderName,
        version_number: version || currentMf.version_number || currentMf.version || '1.0.0',
        description: currentMf.description || description || folderName,
        author: currentMf.author || currentMf.owner || author || 'Community',
        website_url: currentMf.website_url || repoUrl || url,
        dependencies:
          currentMf.dependencies ||
          (normalizedDeps !== undefined
            ? normalizedDeps
            : requiresSteamodded === false
            ? []
            : ['Steamodded']),
      };
      fs.writeFileSync(mfPath, JSON.stringify(currentMf, null, 2));

      return { success: true, modName: folderName, modId: folderName };
    } catch (err: any) {
      console.error('install-from-url error:', err);
      return { success: false, error: err.message };
    } finally {
      fs.rmSync(tempZip, { force: true });
      if (fs.existsSync(tempExtract)) {
        fs.rmSync(tempExtract, { recursive: true, force: true });
      }
    }
  });

  // 15. Get Mod Details
  ipcMain.handle('mods:get-details', async (_, { modId, source, owner, name }): Promise<ModDetails> => {
    ensureDirectories();
    const modsDir = getModsDir();
    const disabledDir = getDisabledModsDir();

    let targetDir = '';
    let isInstalled = false;
    let isEnabled = false;

    let resolvedLocalId = modId;
    const tryLocateLocal = (dir: string, enabledFlag: boolean): boolean => {
      try {
        const exact = resolveSafeChildPath(dir, modId);
        if (fs.existsSync(exact)) {
          targetDir = exact;
          isInstalled = true;
          isEnabled = enabledFlag;
          resolvedLocalId = modId;
          return true;
        }
      } catch {}

      if (!fs.existsSync(dir)) return false;
      const targetLoose = normalizeModMatchKey(name || modId);
      const idLoose = normalizeModMatchKey(modId);
      if (targetLoose.length < 3 && idLoose.length < 3) return false;
      try {
        for (const entry of fs.readdirSync(dir)) {
          if (entry.startsWith('.') || entry === '__MACOSX') continue;
          const entryLoose = normalizeModMatchKey(entry);
          if (
            (targetLoose.length >= 3 && entryLoose === targetLoose) ||
            (idLoose.length >= 3 && entryLoose === idLoose)
          ) {
            const candidate = path.join(dir, entry);
            if (fs.statSync(candidate).isDirectory()) {
              targetDir = candidate;
              isInstalled = true;
              isEnabled = enabledFlag;
              resolvedLocalId = entry;
              return true;
            }
          }
        }
      } catch {}
      return false;
    };

    if (!tryLocateLocal(modsDir, true)) {
      tryLocateLocal(disabledDir, false);
    }

    let modName = name || modId;
    let author = owner || 'Community';
    let version = '1.0.0';
    let description = '';
    let icon: string | null = null;
    let websiteUrl: string | undefined = undefined;
    let readmeText = '';
    let readmeHtml = '';
    let dependenciesRaw: string[] = [];
    let files: string[] = [];
    let downloads: number | undefined = undefined;
    let rating: number | undefined = undefined;

    if (isInstalled) {
      const mfPath = path.join(targetDir, 'manifest.json');
      let hasManifest = false;
      if (fs.existsSync(mfPath)) {
        try {
          const mf = JSON.parse(fs.readFileSync(mfPath, 'utf-8'));
          hasManifest = true;
          if (mf.name) modName = mf.name;
          if (mf.author) author = mf.author;
          else if (mf.owner) author = mf.owner;
          if (mf.version_number) version = mf.version_number;
          else if (mf.version) version = mf.version;
          if (mf.description) description = mf.description;
          if (mf.website_url) websiteUrl = mf.website_url;
          if (Array.isArray(mf.dependencies)) dependenciesRaw = mf.dependencies;
        } catch {}
      }

      if (!hasManifest || !description || author === 'Community' || version === '1.0.0' || dependenciesRaw.length === 0) {
        const luaHeader = readSteamoddedLuaHeader(targetDir);
        if (luaHeader) {
          if (!hasManifest && luaHeader.name) modName = luaHeader.name;
          if (version === '1.0.0' && luaHeader.version) version = luaHeader.version;
          if (author === 'Community' && luaHeader.author) author = luaHeader.author;
          if (!description && luaHeader.description) description = luaHeader.description;
          if (dependenciesRaw.length === 0 && luaHeader.dependencies?.length) dependenciesRaw = luaHeader.dependencies;
        }
      }

      const readmeCandidates = ['README.md', 'README.txt', 'README', 'description.md'];
      for (const cand of readmeCandidates) {
        const rp = path.join(targetDir, cand);
        if (fs.existsSync(rp)) {
          try {
            readmeText = fs.readFileSync(rp, 'utf-8');
            break;
          } catch {}
        }
      }

      const iconCandidates = ['icon.png', 'assets/icon.png', 'assets/1x/icon.png', 'icon.jpg'];
      for (const ic of iconCandidates) {
        const ip = path.join(targetDir, ic);
        if (fs.existsSync(ip)) {
          try {
            const buf = fs.readFileSync(ip);
            const mime = ic.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
            icon = `data:${mime};base64,${buf.toString('base64')}`;
            break;
          } catch {}
        }
      }

      try {
        files = fs.readdirSync(targetDir).filter((f) => !f.startsWith('.')).slice(0, 20);
      } catch {}
    }

    if (source === 'thunderstore' && catalogCache) {
      const pkg = catalogCache.find(
        (p) =>
          p.name.toLowerCase() === (name || modId).toLowerCase() &&
          (!owner || p.owner.toLowerCase() === owner.toLowerCase())
      );
      const latest = pkg?.versions?.[0];
      if (pkg && latest) {
        if (!description) description = latest.description || pkg.name;
        if (version === '1.0.0' && latest.version_number) version = latest.version_number;
        if (!websiteUrl) websiteUrl = latest.website_url || pkg.package_url;
        if (!icon && latest.icon) icon = latest.icon;
        if (dependenciesRaw.length === 0 && Array.isArray(latest.dependencies)) {
          dependenciesRaw = latest.dependencies;
        }
        downloads = latest.downloads;
        rating = pkg.rating_score;
      }
    }

    if (!readmeText && source === 'thunderstore' && owner && (name || modId)) {
      try {
        const url = `https://thunderstore.io/c/balatro/p/${encodeURIComponent(owner)}/${encodeURIComponent(name || modId)}/`;
        const res = await fetchWithTimeout(url, {}, 12_000);
        if (res.ok) {
          const html = await res.text();
          const extracted =
            extractBalancedDivInner(html, /<div class="markdown-wrapper">[\s\S]*?<div class="markdown">/i) ||
            extractBalancedDivInner(html, /<div class="markdown">/i);
          if (extracted) {
            readmeHtml = extracted;
          }
        }
      } catch (e) {
        console.warn('Failed to fetch Thunderstore readme:', e);
      }
    }

    if (!readmeText && !readmeHtml) {
      const matchGH =
        communityModByKey.get((modName || '').toLowerCase()) ||
        communityModByKey.get((modId || '').toLowerCase());
      if (matchGH) {
        if (matchGH.readmeMarkdown) readmeText = matchGH.readmeMarkdown;
        if (!description && matchGH.description) description = matchGH.description;
        if (version === '1.0.0' && matchGH.version) version = matchGH.version;
        if (!websiteUrl && matchGH.repoUrl) websiteUrl = matchGH.repoUrl;
        if (!author && matchGH.author) author = matchGH.author;
        if (!icon && matchGH.icon) icon = matchGH.icon;
      }
    }

    const activeEntries = fs.existsSync(modsDir) ? fs.readdirSync(modsDir) : [];
    const disabledEntries = fs.existsSync(disabledDir) ? fs.readdirSync(disabledDir) : [];
    const activeLowerSet = new Set(activeEntries.map((f) => f.toLowerCase()));
    const disabledLowerSet = new Set(disabledEntries.map((f) => f.toLowerCase()));
    const activeLooseSet = new Set(activeEntries.map((f) => normalizeModMatchKey(f)));
    const disabledLooseSet = new Set(disabledEntries.map((f) => normalizeModMatchKey(f)));

    const resolvedDeps = dependenciesRaw
      .map((dep) => parseDependencyToken(dep).name)
      .filter((depName) => depName && depName.toLowerCase() !== 'balatro')
      .map((cleanName) => {
        const cleanLower = cleanName.toLowerCase();
        const cleanLoose = normalizeModMatchKey(cleanName);
        const isSmods = cleanLower === 'steamodded' || cleanLower === 'smods';
        const isLovely = cleanLoose === 'lovely' || cleanLoose === 'lovelyinjector';

        let installed = false;
        let enabled = false;

        if (isLovely) {
          installed = fs.existsSync(getLovelyDylibPath());
          enabled = installed;
        } else if (isSmods) {
          const inMods = activeLowerSet.has('steamodded') || activeLowerSet.has('smods');
          const inDisabled = disabledLowerSet.has('steamodded') || disabledLowerSet.has('smods');
          installed = inMods || inDisabled;
          enabled = inMods;
        } else {
          const inMods =
            activeLowerSet.has(cleanLower) ||
            (cleanLoose.length >= 3 && activeLooseSet.has(cleanLoose));
          const inDisabled =
            disabledLowerSet.has(cleanLower) ||
            (cleanLoose.length >= 3 && disabledLooseSet.has(cleanLoose));
          installed = inMods || inDisabled;
          enabled = inMods;
        }

        return {
          name: isSmods ? 'Steamodded' : isLovely ? 'Lovely Injector' : cleanName,
          installed,
          enabled,
        };
      });

    return {
      id: resolvedLocalId,
      name: modName,
      author,
      version,
      description,
      readmeHtml: readmeHtml || undefined,
      readmeMarkdown: readmeText || undefined,
      dependencies: resolvedDeps,
      websiteUrl,
      icon,
      isInstalled,
      isEnabled,
      source: (source as any) || (isInstalled ? 'local' : 'thunderstore'),
      localPath: isInstalled ? targetDir : undefined,
      files,
      downloads,
      rating,
    };
  });
}
