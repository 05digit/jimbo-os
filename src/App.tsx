import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { InstalledView, type InstalledFilter } from './components/InstalledView';
import { CatalogView } from './components/CatalogView';
import { ModDetailsModal } from './components/ModDetailsModal';
import { useToast } from './components/Toast';
import { jimboService } from './services/api';
import type {
  CoreStatus,
  CoreUpdateInfo,
  InstalledMod,
  ThunderstorePackage,
  UnifiedCatalogMod,
} from './types';
import { FolderDown } from 'lucide-react';
import { getModCategories, isExcludedCatalogItem, isNewerVersion, type ModCategory } from './utils/categories';
import {
  buildDependencyPlan,
  findCatalogUpdateForMod,
  type DependencyPlan,
} from './utils/dependencies';

export const AppContent: React.FC = () => {
  const { addToast } = useToast();
  const [currentTab, setCurrentTab] = useState<'installed' | 'catalog'>('installed');
  const [coreStatus, setCoreStatus] = useState<CoreStatus | null>(null);
  const [coreUpdateInfo, setCoreUpdateInfo] = useState<CoreUpdateInfo | null>(null);
  const [checkingCoreUpdates, setCheckingCoreUpdates] = useState(false);
  const [installedMods, setInstalledMods] = useState<InstalledMod[]>([]);
  const [catalogPackages, setCatalogPackages] = useState<ThunderstorePackage[]>([]);
  const [gitHubMods, setGitHubMods] = useState<UnifiedCatalogMod[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // CRT scanlines toggle state
  const [crtEnabled, setCrtEnabled] = useState<boolean>(() => {
    return localStorage.getItem('jimbo_crt_enabled') !== 'false';
  });

  const handleToggleCrt = () => {
    setCrtEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('jimbo_crt_enabled', String(next));
      return next;
    });
  };

  // Shared category and loadout filter states
  const [selectedCategory, setSelectedCategory] = useState<ModCategory>('all');
  const [installedFilter, setInstalledFilter] = useState<InstalledFilter>('all');
  const [isTogglingAll, setIsTogglingAll] = useState(false);
  const [isUpdatingAll, setIsUpdatingAll] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isImportingList, setIsImportingList] = useState(false);

  // Mod Details modal
  const [inspectingMod, setInspectingMod] = useState<{
    modId: string;
    source: 'thunderstore' | 'github' | 'local';
    owner?: string;
    name?: string;
    downloadUrl?: string;
    repoUrl?: string;
    rawPackage?: ThunderstorePackage;
    dependencies?: string[];
    requiresSteamodded?: boolean;
    requiresTalisman?: boolean;
  } | null>(null);

  // Launch & core install busy states
  const [launchingModded, setLaunchingModded] = useState(false);
  const [launchingVanilla, setLaunchingVanilla] = useState(false);
  const [installingLovely, setInstallingLovely] = useState(false);
  const [installingSteamodded, setInstallingSteamodded] = useState(false);

  // Refresh Core Status & Installed Mods (Runs once on mount or upon explicit user action)
  const refreshCoreAndMods = useCallback(async () => {
    try {
      const [status, mods] = await Promise.all([
        jimboService.getCoreStatus(),
        jimboService.getInstalledMods(),
      ]);
      setCoreStatus(status);
      setInstalledMods(mods);
    } catch (err: any) {
      console.error('Error refreshing state:', err);
    }
  }, []);

  // Fetch Catalog packages & GitHub list (Runs once on mount or when user clicks refresh)
  const fetchCatalog = useCallback(async (force = false) => {
    setCatalogLoading(true);
    try {
      const [pkgs, ghMods] = await Promise.all([
        jimboService.getCatalog(force),
        jimboService.getGitHubMods(),
      ]);
      setCatalogPackages(pkgs);
      setGitHubMods(ghMods);
    } catch (err: any) {
      addToast('error', 'Failed to fetch catalog', err.message || 'Check network connection');
    } finally {
      setCatalogLoading(false);
    }
  }, [addToast]);

  // Check Lovely & Steamodded updates from GitHub releases
  const checkCoreUpdates = useCallback(async (notify = false) => {
    setCheckingCoreUpdates(true);
    try {
      const info = await jimboService.checkCoreUpdates();
      setCoreUpdateInfo(info);
      if (notify) {
        const status = await jimboService.getCoreStatus();
        const lovelyOutdated = Boolean(
          status.lovelyInstalled &&
            info.lovelyLatestVersion &&
            isNewerVersion(info.lovelyLatestVersion, status.lovelyVersion || undefined)
        );
        const smodsOutdated = Boolean(
          status.steamoddedInstalled &&
            info.steamoddedLatestVersion &&
            isNewerVersion(info.steamoddedLatestVersion, status.steamoddedVersion || undefined)
        );
        if (lovelyOutdated || smodsOutdated) {
          const items = [
            lovelyOutdated ? `Lovely (${info.lovelyLatestVersion})` : null,
            smodsOutdated ? `Steamodded (${info.steamoddedLatestVersion})` : null,
          ].filter(Boolean);
          addToast('info', 'Core Update Available', `${items.join(' & ')} can be updated from the sidebar.`);
        } else {
          addToast('success', 'Core Up to Date', 'Lovely & Steamodded are on the latest releases.');
        }
      }
    } catch {
      if (notify) addToast('warning', 'Update Check Failed', 'Could not reach GitHub releases.');
    } finally {
      setCheckingCoreUpdates(false);
    }
  }, [addToast]);

  // Initial load - ONLY ONCE on mount, NO polling intervals
  useEffect(() => {
    refreshCoreAndMods();
    fetchCatalog();
    checkCoreUpdates(false);
  }, [refreshCoreAndMods, fetchCatalog, checkCoreUpdates]);

  // Global keyboard shortcuts (Cmd+1 Installed, Cmd+2 Browse, Cmd+R Refresh)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey && !e.shiftKey && !e.altKey) {
        if (e.key === '1') {
          e.preventDefault();
          setCurrentTab('installed');
        } else if (e.key === '2') {
          e.preventDefault();
          setCurrentTab('catalog');
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          Promise.all([refreshCoreAndMods(), fetchCatalog(true), checkCoreUpdates(true)]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [refreshCoreAndMods, fetchCatalog, checkCoreUpdates]);

  // Handle Game Location Change
  const handleSelectGamePath = async () => {
    try {
      const res = await jimboService.selectGamePath();
      if (!res.canceled && res.path) {
        addToast('success', 'Game Location Updated', res.path);
        await refreshCoreAndMods();
      }
    } catch (err: any) {
      addToast('error', 'Error selecting game path', err.message);
    }
  };

  // Handle Lovely Installation
  const handleInstallLovely = async () => {
    setInstallingLovely(true);
    try {
      const res = await jimboService.installLovely();
      if (res.success) {
        addToast('success', 'Lovely Injector Installed', 'liblovely.dylib is ready.');
        await refreshCoreAndMods();
      } else {
        addToast('error', 'Lovely Installation Failed', res.error);
      }
    } catch (err: any) {
      addToast('error', 'Lovely Error', err.message);
    } finally {
      setInstallingLovely(false);
    }
  };

  // Handle Steamodded Installation
  const handleInstallSteamodded = async () => {
    setInstallingSteamodded(true);
    try {
      const res = await jimboService.installSteamodded();
      if (res.success) {
        addToast('success', 'Steamodded Installed', 'SMODS framework ready in Mods folder.');
        await refreshCoreAndMods();
      } else {
        addToast('error', 'Steamodded Installation Failed', res.error);
      }
    } catch (err: any) {
      addToast('error', 'Steamodded Error', err.message);
    } finally {
      setInstallingSteamodded(false);
    }
  };

  // Launch Modded
  const handleLaunchModded = async () => {
    setLaunchingModded(true);
    try {
      const res = await jimboService.launchGame(true);
      if (res.success) {
        addToast('success', 'Launching Balatro (Modded)', 'Injection active with DYLD_INSERT_LIBRARIES.');
      } else {
        addToast('error', 'Failed to launch Balatro', res.error);
      }
    } catch (err: any) {
      addToast('error', 'Launch Error', err.message);
    } finally {
      setTimeout(() => setLaunchingModded(false), 2000);
    }
  };

  // Launch Vanilla
  const handleLaunchVanilla = async () => {
    setLaunchingVanilla(true);
    try {
      const res = await jimboService.launchGame(false);
      if (res.success) {
        addToast('info', 'Launching Balatro (Vanilla)', 'Launched without mod injection.');
      } else {
        addToast('error', 'Failed to launch Balatro', res.error);
      }
    } catch (err: any) {
      addToast('error', 'Launch Error', err.message);
    } finally {
      setTimeout(() => setLaunchingVanilla(false), 2000);
    }
  };

  // Mod Toggles
  const handleToggleMod = async (modId: string, enable: boolean) => {
    try {
      const res = await jimboService.toggleMod(modId, enable);
      if (res.success) {
        addToast(
          'info',
          enable ? 'Mod Enabled' : 'Mod Disabled',
          `"${modId}" is now ${enable ? 'active' : 'disabled'}.`
        );
        await refreshCoreAndMods();
      } else {
        addToast('error', 'Failed to toggle mod', res.error);
      }
    } catch (err: any) {
      addToast('error', 'Toggle Error', err.message);
    }
  };

  const handleToggleAll = async (enable: boolean) => {
    if (isTogglingAll) return;
    setIsTogglingAll(true);
    try {
      const res = await jimboService.toggleAllMods(enable);
      if (res.success) {
        addToast('info', enable ? 'All Mods Enabled' : 'All Mods Disabled');
        await refreshCoreAndMods();
      } else {
        addToast('error', 'Failed to toggle mods', res.error);
      }
    } catch (err: any) {
      addToast('error', 'Toggle Error', err.message);
    } finally {
      setIsTogglingAll(false);
    }
  };

  // Mod Deletion (native confirmation happens inside IPC handler)
  const handleDeleteMod = async (modId: string): Promise<boolean> => {
    try {
      const res = await jimboService.deleteMod(modId);
      if (res.success) {
        addToast('info', 'Mod Deleted', `Removed "${modId}".`);
        await refreshCoreAndMods();
        return true;
      }
      if (!res.canceled) {
        addToast('error', 'Failed to delete mod', res.error);
      }
      return false;
    } catch (err: any) {
      addToast('error', 'Delete Error', err.message);
      return false;
    }
  };

  // Import local zip via File Dialog
  const handleImportZip = async () => {
    if (isImporting) return;
    setIsImporting(true);
    try {
      const res = await jimboService.importLocalZip();
      if (res.success) {
        addToast('success', 'Mod Imported', `Extracted "${res.modName}" into Mods folder.`);
        await refreshCoreAndMods();
      } else if (res.error && res.error !== 'Canceled by user') {
        addToast('error', 'Import Failed', res.error);
      }
    } catch (err: any) {
      addToast('error', 'Import Error', err.message);
    } finally {
      setIsImporting(false);
    }
  };

  // Execute dependency resolution actions prior to installing target mod
  const executeDependencyPlan = useCallback(
    async (plan: DependencyPlan): Promise<{ installedLabels: string[]; failedLabels: string[] }> => {
      const installedLabels: string[] = [];
      const failedLabels: string[] = [];

      for (const action of plan.actions) {
        try {
          if (action.type === 'lovely') {
            const res = await jimboService.installLovely();
            if (res.success) installedLabels.push(action.label);
            else failedLabels.push(action.label);
          } else if (action.type === 'steamodded') {
            const res = await jimboService.installSteamodded();
            if (res.success) installedLabels.push(action.label);
            else failedLabels.push(action.label);
          } else if (action.type === 'enable') {
            const res = await jimboService.toggleMod(action.modId, true);
            if (res.success) installedLabels.push(`${action.label} (enabled)`);
            else failedLabels.push(action.label);
          } else if (action.type === 'thunderstore') {
            const res = await jimboService.installCatalogMod(action.pkg);
            if (res.success) installedLabels.push(action.label);
            else failedLabels.push(action.label);
          } else if (action.type === 'url') {
            const res = await jimboService.installModFromUrl({
              url: action.mod.downloadUrl,
              name: action.mod.name,
              author: action.mod.author,
              version: action.mod.version,
              description: action.mod.description,
              repoUrl: action.mod.repoUrl,
            });
            if (res.success) installedLabels.push(action.label);
            else failedLabels.push(action.label);
          }
        } catch {
          failedLabels.push(action.label);
        }
      }

      return { installedLabels, failedLabels };
    },
    []
  );

  // Install / Update from Thunderstore (with automatic dependency resolution)
  const handleInstallPackage = async (pkg: ThunderstorePackage, silent = false) => {
    try {
      const latestVer = pkg.versions?.[0];
      const plan = buildDependencyPlan({
        targetName: pkg.name,
        dependencies: latestVer?.dependencies || [],
        catalogPackages,
        gitHubMods,
        installedMods,
        coreStatus,
      });

      const { installedLabels, failedLabels } = await executeDependencyPlan(plan);
      const res = await jimboService.installCatalogMod(pkg);

      if (res.success) {
        if (!silent) {
          const depSuffix =
            installedLabels.length > 0 ? ` (+ deps: ${installedLabels.join(', ')})` : '';
          addToast('success', 'Mod Installed', `"${pkg.name}" is ready.${depSuffix}`);
        }
        if (failedLabels.length > 0 || plan.missingExternal.length > 0) {
          const missingAll = [...failedLabels, ...plan.missingExternal];
          addToast(
            'warning',
            'Unresolved Dependencies',
            `Could not auto-install: ${missingAll.join(', ')}`
          );
        }
        await refreshCoreAndMods();
      } else if (!silent) {
        addToast('error', 'Install Failed', res.error);
      }
    } catch (err: any) {
      if (!silent) {
        addToast('error', 'Install Error', err.message);
      }
    }
  };

  // Batch update all outdated Thunderstore mods
  const handleUpdateAll = async (pkgs: ThunderstorePackage[]) => {
    if (isUpdatingAll || pkgs.length === 0) return;
    setIsUpdatingAll(true);
    let updatedCount = 0;
    let failedCount = 0;
    try {
      for (const pkg of pkgs) {
        try {
          const res = await jimboService.installCatalogMod(pkg);
          if (res.success) updatedCount++;
          else failedCount++;
        } catch {
          failedCount++;
        }
      }
      await refreshCoreAndMods();
      if (failedCount === 0) {
        addToast('success', 'All Mods Updated', `Updated ${updatedCount} mod(s) to latest versions.`);
      } else {
        addToast('warning', 'Partial Update Complete', `Updated ${updatedCount}, failed ${failedCount}.`);
      }
    } finally {
      setIsUpdatingAll(false);
    }
  };

  // Copy active mod list to clipboard
  const handleCopyModList = async () => {
    try {
      const active = installedMods.filter((m) => m.enabled);
      const disabled = installedMods.filter((m) => !m.enabled);
      const header = `JimboOS Mod List (macOS ${coreStatus?.macArch || ''} | Lovely ${coreStatus?.lovelyVersion || 'none'} | Steamodded ${coreStatus?.steamoddedVersion || 'none'})`;
      const activeLines = active.map((m) => `- ${m.name} v${m.version} (by ${m.author})`);
      const sections = [header, '', `Active (${active.length}):`, ...activeLines];
      if (disabled.length > 0) {
        sections.push('', `Disabled (${disabled.length}):`, ...disabled.map((m) => `- ${m.name} v${m.version}`));
      }
      await navigator.clipboard.writeText(sections.join('\n'));
      addToast('success', 'Mod List Copied', `${active.length} active mods copied to clipboard.`);
    } catch (err: any) {
      addToast('error', 'Copy Failed', err?.message || 'Could not access clipboard.');
    }
  };

  // Auto-resolve missing or disabled dependencies for an installed mod
  const handleFixDependencies = async (mod: InstalledMod) => {
    try {
      const plan = buildDependencyPlan({
        targetName: mod.name,
        dependencies: mod.dependencies || [],
        catalogPackages,
        gitHubMods,
        installedMods,
        coreStatus,
      });

      if (plan.actions.length === 0) {
        if (plan.missingExternal.length > 0) {
          addToast(
            'warning',
            'Manual Dependencies Needed',
            `Could not find in catalog: ${plan.missingExternal.join(', ')}`
          );
        } else {
          await refreshCoreAndMods();
          addToast('info', 'Dependencies Verified', `All dependencies for "${mod.name}" are active.`);
        }
        return;
      }

      const { installedLabels, failedLabels } = await executeDependencyPlan(plan);
      await refreshCoreAndMods();

      if (installedLabels.length > 0) {
        addToast(
          'success',
          'Dependencies Resolved',
          `Resolved for "${mod.name}": ${installedLabels.join(', ')}`
        );
      }
      if (failedLabels.length > 0 || plan.missingExternal.length > 0) {
        const missingAll = [...failedLabels, ...plan.missingExternal];
        addToast(
          'warning',
          'Unresolved Dependencies',
          `Could not auto-install: ${missingAll.join(', ')}`
        );
      }
    } catch (err: any) {
      addToast('error', 'Dependency Resolution Error', err.message);
    }
  };

  // Batch import & install a pasted mod list
  const handleImportModList = async (modNames: string[]) => {
    if (isImportingList || modNames.length === 0) return;
    setIsImportingList(true);

    const normalizeLoose = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

    let currentMods = installedMods;
    let currentCore = coreStatus;
    let installedCount = 0;
    let enabledCount = 0;
    let alreadyActiveCount = 0;
    const notFound: string[] = [];

    try {
      for (const rawName of modNames) {
        const exactLower = rawName.toLowerCase();
        const loose = normalizeLoose(rawName);

        const localMatch =
          currentMods.find(
            (m) => m.name.toLowerCase() === exactLower || m.id.toLowerCase() === exactLower
          ) ||
          currentMods.find(
            (m) => normalizeLoose(m.name) === loose || normalizeLoose(m.id) === loose
          );

        if (localMatch) {
          if (localMatch.enabled) {
            alreadyActiveCount++;
          } else {
            const toggleRes = await jimboService.toggleMod(localMatch.id, true);
            if (toggleRes.success) {
              enabledCount++;
              currentMods = await jimboService.getInstalledMods();
            } else {
              notFound.push(rawName);
            }
          }
          continue;
        }

        if (exactLower === 'steamodded' || exactLower === 'smods') {
          const res = await jimboService.installSteamodded();
          if (res.success) {
            installedCount++;
            [currentCore, currentMods] = await Promise.all([
              jimboService.getCoreStatus(),
              jimboService.getInstalledMods(),
            ]);
          } else {
            notFound.push(rawName);
          }
          continue;
        }

        if (exactLower === 'lovely' || exactLower === 'lovelyinjector') {
          const res = await jimboService.installLovely();
          if (res.success) {
            installedCount++;
            currentCore = await jimboService.getCoreStatus();
          } else {
            notFound.push(rawName);
          }
          continue;
        }

        const tsPkg =
          catalogPackages.find((p) => p.name.toLowerCase() === exactLower) ||
          catalogPackages.find((p) => normalizeLoose(p.name) === loose);

        if (tsPkg) {
          const plan = buildDependencyPlan({
            targetName: tsPkg.name,
            dependencies: tsPkg.versions?.[0]?.dependencies || [],
            catalogPackages,
            gitHubMods,
            installedMods: currentMods,
            coreStatus: currentCore,
          });
          await executeDependencyPlan(plan);
          const res = await jimboService.installCatalogMod(tsPkg);
          if (res.success) {
            installedCount++;
            [currentCore, currentMods] = await Promise.all([
              jimboService.getCoreStatus(),
              jimboService.getInstalledMods(),
            ]);
          } else {
            notFound.push(rawName);
          }
          continue;
        }

        const ghMod =
          gitHubMods.find(
            (g) => g.name.toLowerCase() === exactLower || g.id.toLowerCase() === exactLower
          ) ||
          gitHubMods.find(
            (g) => normalizeLoose(g.name) === loose || normalizeLoose(g.id) === loose
          );

        if (ghMod && ghMod.downloadUrl) {
          const plan = buildDependencyPlan({
            targetName: ghMod.name,
            dependencies: ghMod.dependencies,
            requiresSteamodded: ghMod.requiresSteamodded,
            requiresTalisman: ghMod.requiresTalisman,
            catalogPackages,
            gitHubMods,
            installedMods: currentMods,
            coreStatus: currentCore,
          });
          await executeDependencyPlan(plan);
          const res = await jimboService.installModFromUrl({
            url: ghMod.downloadUrl,
            name: ghMod.name,
            author: ghMod.author,
            version: ghMod.version,
            description: ghMod.description,
            repoUrl: ghMod.repoUrl,
          });
          if (res.success) {
            installedCount++;
            [currentCore, currentMods] = await Promise.all([
              jimboService.getCoreStatus(),
              jimboService.getInstalledMods(),
            ]);
          } else {
            notFound.push(rawName);
          }
          continue;
        }

        notFound.push(rawName);
      }

      await refreshCoreAndMods();

      const parts: string[] = [];
      if (installedCount > 0) parts.push(`${installedCount} installed`);
      if (enabledCount > 0) parts.push(`${enabledCount} enabled`);
      if (alreadyActiveCount > 0) parts.push(`${alreadyActiveCount} already active`);

      if (parts.length > 0) {
        addToast('success', 'Mod List Imported', parts.join(', ') + '.');
      }
      if (notFound.length > 0) {
        addToast(
          'warning',
          `${notFound.length} Mod${notFound.length === 1 ? '' : 's'} Not Found`,
          `Not matched in catalog: ${notFound.slice(0, 6).join(', ')}${notFound.length > 6 ? '...' : ''}`
        );
      }
    } finally {
      setIsImportingList(false);
    }
  };

  // Install from URL (GitHub zip with automatic dependency resolution)
  const handleInstallFromUrl = async (params: {
    url: string;
    name: string;
    author?: string;
    version?: string;
    description?: string;
    repoUrl?: string;
    dependencies?: string[];
    requiresSteamodded?: boolean;
    requiresTalisman?: boolean;
  }) => {
    try {
      const plan = buildDependencyPlan({
        targetName: params.name,
        dependencies: params.dependencies,
        requiresSteamodded: params.requiresSteamodded,
        requiresTalisman: params.requiresTalisman,
        catalogPackages,
        gitHubMods,
        installedMods,
        coreStatus,
      });

      const { installedLabels, failedLabels } = await executeDependencyPlan(plan);
      const res = await jimboService.installModFromUrl(params);

      if (res.success) {
        const depSuffix =
          installedLabels.length > 0 ? ` (+ deps: ${installedLabels.join(', ')})` : '';
        addToast('success', 'Mod Installed', `"${params.name}" has been installed.${depSuffix}`);
        if (failedLabels.length > 0 || plan.missingExternal.length > 0) {
          const missingAll = [...failedLabels, ...plan.missingExternal];
          addToast(
            'warning',
            'Unresolved Dependencies',
            `Could not auto-install: ${missingAll.join(', ')}`
          );
        }
        await refreshCoreAndMods();
      } else {
        addToast('error', 'Installation Failed', res.error);
      }
    } catch (err: any) {
      addToast('error', 'Install Error', err.message);
    }
  };

  // Drag and Drop .zip archive handler
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);

    const files = e.dataTransfer.files;
    if (files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.name.toLowerCase().endsWith('.zip')) {
        addToast('warning', 'Invalid File', 'Only .zip archives can be imported.');
        continue;
      }

      const filePath = (file as any).path;
      if (!filePath) {
        addToast('error', 'Drop Error', 'Could not access file path.');
        continue;
      }

      try {
        const res = await jimboService.importLocalZipPath(filePath);
        if (res.success) {
          addToast('success', 'Mod Installed', `Extracted "${res.modName}" into Mods folder.`);
          await refreshCoreAndMods();
        } else {
          addToast('error', 'Import Failed', res.error);
        }
      } catch (err: any) {
        addToast('error', 'Drop Import Error', err.message);
      }
    }
  };

  const activeModsCount = installedMods.filter((m) => m.enabled).length;
  const nonFrameworkActiveCount = installedMods.filter((m) => m.enabled && !m.isFramework).length;

  const { totalCatalogCount, categoryCounts } = useMemo(() => {
    const counts: Record<ModCategory, number> = {
      all: 0,
      jokers: 0,
      content: 0,
      qol: 0,
      decks: 0,
      visual: 0,
      api: 0,
    };

    const seen = new Set<string>();
    const addMod = (item: { name: string; description?: string; categories?: string[] }) => {
      if (isExcludedCatalogItem(item.name)) return;
      const lower = item.name.toLowerCase();
      if (seen.has(lower)) return;
      seen.add(lower);
      counts.all++;
      const cats = getModCategories(item);
      for (const c of cats) {
        counts[c]++;
      }
    };

    catalogPackages.forEach((p) => {
      const latest = p.versions[0];
      if (!latest) return;
      addMod({
        name: p.name,
        description: latest.description,
        categories: p.categories,
      });
    });
    gitHubMods.forEach(addMod);

    return {
      totalCatalogCount: seen.size,
      categoryCounts: counts,
    };
  }, [catalogPackages, gitHubMods]);

  const installedFilterCounts = useMemo(() => {
    const active = installedMods.filter((m) => m.enabled).length;
    const disabled = installedMods.length - active;
    const core = installedMods.filter((m) => m.isFramework).length;
    let updates = 0;
    if (catalogPackages.length > 0) {
      for (const mod of installedMods) {
        if (findCatalogUpdateForMod(mod, catalogPackages)) {
          updates++;
        }
      }
    }
    return {
      all: installedMods.length,
      active,
      disabled,
      core,
      updates,
    };
  }, [installedMods, catalogPackages]);

  return (
    <div
      className="relative w-screen h-screen flex overflow-hidden select-none balatro-backdrop"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Subtle CRT Scanline Overlay (Toggleable) */}
      {crtEnabled && (
        <div className="crt-overlay absolute inset-0 pointer-events-none z-30" />
      )}

      {/* Drag & Drop Mod Overlay */}
      {isDraggingFile && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-8 bg-[#161b1e]/90 backdrop-blur-md pointer-events-none">
          <div className="w-full max-w-md p-8 rounded-2xl border-2 border-dashed border-[#4bc292]/60 bg-[#4bc292]/5 flex flex-col items-center text-center shadow-xl">
            <div className="w-12 h-12 rounded-xl bg-[#4bc292]/20 border border-[#4bc292]/30 flex items-center justify-center text-[#4bc292] mb-3">
              <FolderDown className="w-6 h-6" />
            </div>
            <h2 className="text-base font-semibold text-white mb-1">
              Drop .zip to Install Mod
            </h2>
            <p className="text-xs text-white/50 max-w-xs leading-relaxed">
              JimboOS will extract the mod into your Balatro Mods directory and remove Gatekeeper quarantine flags.
            </p>
          </div>
        </div>
      )}

      {/* Sidebar (255px Fixed Left Panel) */}
      <Sidebar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        activeModsCount={activeModsCount}
        nonFrameworkActiveCount={nonFrameworkActiveCount}
        totalModsCount={installedMods.length}
        catalogCount={totalCatalogCount}
        coreStatus={coreStatus}
        coreUpdateInfo={coreUpdateInfo}
        onLaunchModded={handleLaunchModded}
        onLaunchVanilla={handleLaunchVanilla}
        onSelectGamePath={handleSelectGamePath}
        onInstallLovely={handleInstallLovely}
        onInstallSteamodded={handleInstallSteamodded}
        onCheckCoreUpdates={() => checkCoreUpdates(true)}
        launchingModded={launchingModded}
        launchingVanilla={launchingVanilla}
        installingLovely={installingLovely}
        installingSteamodded={installingSteamodded}
        checkingCoreUpdates={checkingCoreUpdates}
        crtEnabled={crtEnabled}
        onToggleCrt={handleToggleCrt}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        categoryCounts={categoryCounts}
        installedFilter={installedFilter}
        onSelectInstalledFilter={setInstalledFilter}
        installedFilterCounts={installedFilterCounts}
        onToggleAll={handleToggleAll}
        onImportZip={handleImportZip}
        isTogglingAll={isTogglingAll}
        isImporting={isImporting}
      />

      {/* Main Content Area */}
      <main className="flex-1 h-screen overflow-hidden flex flex-col bg-transparent z-10">
        {/* Titlebar drag area (macOS window drag support) */}
        <div className="h-7 w-full titlebar-drag shrink-0 flex items-center justify-end px-4">
          <button
            type="button"
            onClick={() => jimboService.openExternal('https://www.05dig.it')}
            title="Visit 05dig.it"
            className="titlebar-no-drag text-[11px] font-medium text-white/30 hover:text-white/70 hover:underline tracking-wide transition-colors cursor-pointer"
          >
            By @05digit
          </button>
        </div>

        {currentTab === 'installed' ? (
          <InstalledView
            mods={installedMods}
            coreStatus={coreStatus}
            catalogPackages={catalogPackages}
            filterState={installedFilter}
            onFilterStateChange={setInstalledFilter}
            onToggleMod={handleToggleMod}
            onToggleAll={handleToggleAll}
            onDeleteMod={handleDeleteMod}
            onUpdateMod={(pkg) => handleInstallPackage(pkg)}
            onUpdateAll={handleUpdateAll}
            onFixDependencies={handleFixDependencies}
            onImportZip={handleImportZip}
            onCopyModList={handleCopyModList}
            onImportModList={handleImportModList}
            onInspectMod={(modId) =>
              setInspectingMod({ modId, source: 'local', name: modId })
            }
            isTogglingAll={isTogglingAll}
            isUpdatingAll={isUpdatingAll}
            isImporting={isImporting}
            isImportingList={isImportingList}
          />
        ) : (
          <CatalogView
            packages={catalogPackages}
            gitHubMods={gitHubMods}
            installedMods={installedMods}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onInstallPackage={(pkg) => handleInstallPackage(pkg)}
            onInstallFromUrl={handleInstallFromUrl}
            onDeleteMod={handleDeleteMod}
            onRefresh={async () => {
              await Promise.all([fetchCatalog(true), checkCoreUpdates(false)]);
            }}
            loading={catalogLoading}
            onInspectMod={(params) => setInspectingMod(params)}
          />
        )}
      </main>

      {/* Mod Details Modal */}
      {inspectingMod && (
        <ModDetailsModal
          modId={inspectingMod.modId}
          source={inspectingMod.source}
          owner={inspectingMod.owner}
          name={inspectingMod.name}
          downloadUrl={inspectingMod.downloadUrl}
          repoUrl={inspectingMod.repoUrl}
          rawPackage={inspectingMod.rawPackage}
          dependencies={inspectingMod.dependencies}
          requiresSteamodded={inspectingMod.requiresSteamodded}
          requiresTalisman={inspectingMod.requiresTalisman}
          onClose={() => setInspectingMod(null)}
          onToggleMod={handleToggleMod}
          onDeleteMod={handleDeleteMod}
          onInstallPackage={(pkg) => handleInstallPackage(pkg)}
          onInstallFromUrl={handleInstallFromUrl}
          onRefresh={refreshCoreAndMods}
        />
      )}
    </div>
  );
};
