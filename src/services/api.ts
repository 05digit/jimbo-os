import type {
  AppUpdateInfo,
  CoreStatus,
  CoreUpdateInfo,
  InstalledMod,
  InstallResult,
  LaunchResult,
  ThunderstorePackage,
  ModDetails,
  UnifiedCatalogMod,
} from '../types';
import allCommunityModsData from '../assets/all-community-mods.json';

const mockCoreStatus: CoreStatus = {
  gamePath: '/Applications/Balatro.app',
  gameDetected: true,
  modsPath: '~/Library/Application Support/Balatro/Mods',
  disabledModsPath: '~/Library/Application Support/Balatro/DisabledMods',
  lovelyPath: '~/Library/Application Support/Balatro/lovely/liblovely.dylib',
  lovelyInstalled: true,
  lovelyVersion: 'v0.10.0',
  steamoddedInstalled: true,
  steamoddedVersion: '1.0.0',
  steamoddedPath: '~/Library/Application Support/Balatro/Mods/Steamodded',
  macArch: 'arm64',
};

const mockInstalledMods: InstalledMod[] = [
  {
    id: 'Steamodded',
    name: 'Steamodded',
    version: '1.0.0',
    author: 'Steamodded Team',
    description: 'A Balatro Modding Framework and API providing hooks, custom cards, blinds, and deck loaders.',
    icon: null,
    enabled: true,
    path: '/mock/Mods/Steamodded',
    isFramework: true,
  },
  {
    id: 'Foresight',
    name: 'Foresight',
    version: '1.0.0',
    author: 'Wickedlizerd',
    description: 'Seed finder, run forecast, save states and undo. Stack filters for tags, bosses, vouchers, legendaries.',
    icon: null,
    enabled: true,
    path: '/mock/Mods/Foresight',
    isFramework: false,
  },
  {
    id: 'JokerDisplay',
    name: 'JokerDisplay',
    version: '1.8.2',
    author: 'nh6574',
    description: 'Displays Joker values, probabilities, and card synergies directly on card hover.',
    icon: null,
    enabled: true,
    path: '/mock/Mods/JokerDisplay',
    isFramework: false,
  },
  {
    id: 'MoreSpeed',
    name: 'MoreSpeed',
    version: '1.0.0',
    author: 'Skye',
    description: 'Configurable game speed multiplier up to 16x and beyond.',
    icon: null,
    enabled: true,
    path: '/mock/Mods/MoreSpeed',
    isFramework: false,
  },
];

export const jimboService = {
  async getCoreStatus(): Promise<CoreStatus> {
    if (window.jimboAPI?.getCoreStatus) {
      return await window.jimboAPI.getCoreStatus();
    }
    return mockCoreStatus;
  },

  async checkCoreUpdates(): Promise<CoreUpdateInfo> {
    if (window.jimboAPI?.checkCoreUpdates) {
      return await window.jimboAPI.checkCoreUpdates();
    }
    return { lovelyLatestVersion: null, steamoddedLatestVersion: null };
  },

  async checkAppUpdate(): Promise<AppUpdateInfo> {
    if (window.jimboAPI?.checkAppUpdate) {
      return await window.jimboAPI.checkAppUpdate();
    }
    return {
      currentVersion: '1.1.0',
      latestVersion: null,
      releaseUrl: 'https://github.com/05digit/jimbo-os/releases/latest',
    };
  },

  getPathForFile(file: File): string {
    if (window.jimboAPI?.getPathForFile) {
      try {
        return window.jimboAPI.getPathForFile(file);
      } catch {
        return '';
      }
    }
    return (file as any).path || '';
  },

  async selectGamePath(): Promise<{ path: string | null; canceled: boolean }> {
    if (window.jimboAPI?.selectGamePath) {
      return await window.jimboAPI.selectGamePath();
    }
    return { path: '/Applications/Balatro.app', canceled: false };
  },

  async autoDetectGamePath(): Promise<{ path: string | null; found: boolean }> {
    if (window.jimboAPI?.autoDetectGamePath) {
      return await window.jimboAPI.autoDetectGamePath();
    }
    return { path: '/Applications/Balatro.app', found: true };
  },

  async installLovely(): Promise<InstallResult> {
    if (window.jimboAPI?.installLovely) {
      return await window.jimboAPI.installLovely();
    }
    return { success: true, modName: 'Lovely Injector', modId: 'v0.10.0' };
  },

  async installSteamodded(): Promise<InstallResult> {
    if (window.jimboAPI?.installSteamodded) {
      return await window.jimboAPI.installSteamodded();
    }
    return { success: true, modName: 'Steamodded', modId: 'Steamodded' };
  },

  async launchGame(modded: boolean): Promise<LaunchResult> {
    if (window.jimboAPI?.launchGame) {
      return await window.jimboAPI.launchGame(modded);
    }
    return { success: true, pid: 12345 };
  },

  async getInstalledMods(): Promise<InstalledMod[]> {
    if (window.jimboAPI?.getInstalledMods) {
      return await window.jimboAPI.getInstalledMods();
    }
    return mockInstalledMods;
  },

  async toggleMod(modId: string, enable: boolean): Promise<{ success: boolean; error?: string }> {
    if (window.jimboAPI?.toggleMod) {
      return await window.jimboAPI.toggleMod(modId, enable);
    }
    const mod = mockInstalledMods.find((m) => m.id === modId);
    if (mod) mod.enabled = enable;
    return { success: true };
  },

  async toggleAllMods(enable: boolean): Promise<{ success: boolean; error?: string }> {
    if (window.jimboAPI?.toggleAllMods) {
      return await window.jimboAPI.toggleAllMods(enable);
    }
    mockInstalledMods.forEach((m) => {
      m.enabled = enable;
    });
    return { success: true };
  },

  async deleteMod(modId: string): Promise<{ success: boolean; error?: string; canceled?: boolean }> {
    if (window.jimboAPI?.deleteMod) {
      return await window.jimboAPI.deleteMod(modId);
    }
    if (!window.confirm(`Delete "${modId}"? This cannot be undone.`)) {
      return { success: false, canceled: true };
    }
    const idx = mockInstalledMods.findIndex((m) => m.id === modId);
    if (idx !== -1) mockInstalledMods.splice(idx, 1);
    return { success: true };
  },

  async importLocalZip(): Promise<InstallResult> {
    if (window.jimboAPI?.importLocalZip) {
      return await window.jimboAPI.importLocalZip();
    }
    return { success: true, modName: 'ImportedMod', modId: 'ImportedMod' };
  },

  async importLocalZipPath(filePath: string): Promise<InstallResult> {
    if (window.jimboAPI?.importLocalZipPath) {
      return await window.jimboAPI.importLocalZipPath(filePath);
    }
    return { success: true, modName: 'ImportedMod', modId: 'ImportedMod' };
  },

  async installCatalogMod(pkg: ThunderstorePackage): Promise<InstallResult> {
    if (window.jimboAPI?.installCatalogMod) {
      return await window.jimboAPI.installCatalogMod(pkg);
    }
    return { success: true, modName: pkg.name, modId: pkg.name };
  },

  async installModFromUrl(params: {
    url: string;
    name: string;
    author?: string;
    version?: string;
    description?: string;
    repoUrl?: string;
    dependencies?: string[];
    requiresSteamodded?: boolean;
    requiresTalisman?: boolean;
  }): Promise<InstallResult> {
    if (window.jimboAPI?.installModFromUrl) {
      return await window.jimboAPI.installModFromUrl(params);
    }
    return { success: true, modName: params.name, modId: params.name };
  },

  async openFolder(target: 'mods' | 'disabled' | 'lovely' | 'logs' | 'game'): Promise<void> {
    if (window.jimboAPI?.openFolder) {
      await window.jimboAPI.openFolder(target);
    }
  },

  async openModFolder(modId: string): Promise<boolean> {
    if (window.jimboAPI?.openModFolder) {
      return await window.jimboAPI.openModFolder(modId);
    }
    return false;
  },

  async openExternal(url: string): Promise<boolean> {
    if (window.jimboAPI?.openExternal) {
      return await window.jimboAPI.openExternal(url);
    }
    if (url.startsWith('https://') || url.startsWith('http://')) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return true;
    }
    return false;
  },

  async getCatalog(forceRefresh?: boolean): Promise<ThunderstorePackage[]> {
    if (window.jimboAPI?.getCatalog) {
      return await window.jimboAPI.getCatalog(forceRefresh);
    }
    return [];
  },

  async getGitHubMods(): Promise<UnifiedCatalogMod[]> {
    try {
      const mods = (allCommunityModsData as any[]) || [];
      return mods.map((m: any) => ({
        id: m.id || m.name,
        name: m.name,
        author: m.author || 'Community',
        description: m.description || 'Balatro community mod on GitHub.',
        version: m.version || '1.0.0',
        icon: m.icon || null,
        categories: m.categories || ['Community'],
        downloadUrl: m.downloadUrl || '',
        repoUrl: m.repoUrl,
        dependencies: m.dependencies || ['Steamodded'],
        source: 'github' as const,
        requiresSteamodded: m.requiresSteamodded ?? true,
        requiresTalisman: Boolean(m.requiresTalisman),
      }));
    } catch {
      return [];
    }
  },

  async getModDetails(params: {
    modId: string;
    source?: 'thunderstore' | 'github' | 'local';
    owner?: string;
    name?: string;
  }): Promise<ModDetails> {
    if (window.jimboAPI?.getModDetails) {
      return await window.jimboAPI.getModDetails(params);
    }

    return {
      id: params.modId,
      name: params.name || params.modId,
      author: params.owner || 'Community',
      version: '1.0.0',
      description: 'A Balatro mod with custom synergies and cards.',
      readmeMarkdown: `# ${params.name || params.modId}\n\nDetailed mod documentation and instructions.`,
      dependencies: [{ name: 'Steamodded', installed: true, enabled: true }],
      isInstalled: true,
      isEnabled: true,
      source: params.source || 'local',
      files: ['main.lua', 'manifest.json', 'README.md'],
    };
  },
};
