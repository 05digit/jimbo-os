export interface InstalledMod {
  id: string; // folder name
  name: string;
  version: string;
  author: string;
  description: string;
  icon: string | null; // Base64 data URL or null
  enabled: boolean;
  path: string;
  isFramework: boolean; // Steamodded / smods
  dependencies?: string[];
  websiteUrl?: string;
  readme?: string;
}

export interface ThunderstorePackageVersion {
  name: string;
  full_name: string;
  description: string;
  icon: string;
  version_number: string;
  dependencies: string[];
  download_url: string;
  downloads: number;
  date_created: string;
  website_url: string;
  file_size: number;
}

export interface ThunderstorePackage {
  name: string;
  full_name: string;
  owner: string;
  package_url: string;
  date_created: string;
  date_updated: string;
  rating_score: number;
  is_pinned: boolean;
  is_deprecated: boolean;
  categories: string[];
  versions: ThunderstorePackageVersion[];
}

export interface UnifiedCatalogMod {
  id: string;
  name: string;
  author: string;
  description: string;
  version: string;
  icon?: string | null;
  categories: string[];
  downloadUrl: string;
  repoUrl?: string;
  downloads?: number;
  rating?: number;
  dependencies?: string[];
  source: 'thunderstore' | 'github';
  dateUpdated?: string;
  rawPackage?: ThunderstorePackage;
  requiresSteamodded?: boolean;
  requiresTalisman?: boolean;
}

export interface ModDependencyInfo {
  name: string;
  installed: boolean;
  enabled: boolean;
  version?: string;
}

export interface ModDetails {
  id: string;
  name: string;
  author: string;
  version: string;
  description: string;
  readmeHtml?: string;
  readmeMarkdown?: string;
  dependencies: ModDependencyInfo[];
  websiteUrl?: string;
  icon?: string | null;
  isInstalled: boolean;
  isEnabled: boolean;
  source: 'thunderstore' | 'github' | 'local';
  localPath?: string;
  files?: string[];
  downloads?: number;
  rating?: number;
  categories?: string[];
  requiresSteamodded?: boolean;
}

export interface CoreUpdateInfo {
  lovelyLatestVersion: string | null;
  steamoddedLatestVersion: string | null;
}

export interface CoreStatus {
  gamePath: string | null;
  gameDetected: boolean;
  modsPath: string;
  disabledModsPath: string;
  lovelyPath: string;
  lovelyInstalled: boolean;
  lovelyVersion: string | null;
  steamoddedInstalled: boolean;
  steamoddedVersion: string | null;
  steamoddedPath: string | null;
  macArch: string;
}

export interface LaunchResult {
  success: boolean;
  error?: string;
  pid?: number;
}

export interface AppUpdateInfo {
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string;
}

export interface InstallResult {
  success: boolean;
  error?: string;
  modId?: string;
  modName?: string;
  count?: number;
  failedCount?: number;
}

export interface JimboAPI {
  getCoreStatus: () => Promise<CoreStatus>;
  checkCoreUpdates: () => Promise<CoreUpdateInfo>;
  checkAppUpdate: () => Promise<AppUpdateInfo>;
  getPathForFile: (file: File) => string;
  selectGamePath: () => Promise<{ path: string | null; canceled: boolean }>;
  autoDetectGamePath: () => Promise<{ path: string | null; found: boolean }>;
  installLovely: () => Promise<InstallResult>;
  installSteamodded: () => Promise<InstallResult>;
  launchGame: (modded: boolean) => Promise<LaunchResult>;
  getInstalledMods: () => Promise<InstalledMod[]>;
  toggleMod: (modId: string, enable: boolean) => Promise<{ success: boolean; error?: string }>;
  toggleAllMods: (enable: boolean) => Promise<{ success: boolean; error?: string }>;
  deleteMod: (modId: string) => Promise<{ success: boolean; error?: string; canceled?: boolean }>;
  importLocalZip: () => Promise<InstallResult>;
  importLocalZipPath: (filePath: string) => Promise<InstallResult>;
  installCatalogMod: (pkg: ThunderstorePackage) => Promise<InstallResult>;
  installModFromUrl: (params: {
    url: string;
    name: string;
    author?: string;
    version?: string;
    description?: string;
    repoUrl?: string;
    dependencies?: string[];
    requiresSteamodded?: boolean;
    requiresTalisman?: boolean;
  }) => Promise<InstallResult>;
  openFolder: (target: 'mods' | 'disabled' | 'lovely' | 'logs' | 'game') => Promise<void>;
  openModFolder: (modId: string) => Promise<boolean>;
  openExternal: (url: string) => Promise<boolean>;
  getCatalog: (forceRefresh?: boolean) => Promise<ThunderstorePackage[]>;
  getModDetails: (params: { modId: string; source?: 'thunderstore' | 'github' | 'local'; owner?: string; name?: string }) => Promise<ModDetails>;
}

declare global {
  interface Window {
    jimboAPI: JimboAPI;
  }
}

