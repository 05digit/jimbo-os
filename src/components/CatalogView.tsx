import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Search, RotateCw, Loader2, Trash2, X, ChevronDown } from 'lucide-react';
import type { ThunderstorePackage, UnifiedCatalogMod, InstalledMod } from '../types';
import { JokerFallback } from './JokerFallback';
import {
  type ModCategory,
  formatModVersion,
  getModCategories,
  getPrimaryCategory,
  isExcludedCatalogItem,
  isNewerVersion,
} from '../utils/categories';
import { normalizeModMatchKey } from '../utils/dependencies';

interface EnrichedCatalogMod extends UnifiedCatalogMod {
  categoriesList: ModCategory[];
}

interface CatalogViewProps {
  packages: ThunderstorePackage[];
  gitHubMods: UnifiedCatalogMod[];
  installedMods: InstalledMod[];
  selectedCategory: ModCategory;
  onSelectCategory: (cat: ModCategory) => void;
  initialSearch?: string;
  onClearInitialSearch?: () => void;
  onInstallPackage: (pkg: ThunderstorePackage) => Promise<boolean | void>;
  onInstallFromUrl: (params: {
    url: string;
    name: string;
    author?: string;
    version?: string;
    description?: string;
    repoUrl?: string;
    dependencies?: string[];
    requiresSteamodded?: boolean;
    requiresTalisman?: boolean;
  }) => Promise<boolean | void>;
  onDeleteMod: (modId: string) => Promise<boolean | void>;
  onRefresh: () => Promise<void>;
  loading: boolean;
  onInspectMod: (params: {
    modId: string;
    source: 'thunderstore' | 'github';
    owner?: string;
    name?: string;
    downloadUrl?: string;
    repoUrl?: string;
    rawPackage?: ThunderstorePackage;
    dependencies?: string[];
    requiresSteamodded?: boolean;
    requiresTalisman?: boolean;
  }) => void;
}

const formatDownloads = (num?: number) => {
  if (!num) return '0';
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return num.toString();
};

interface CardProps {
  mod: EnrichedCatalogMod;
  isInstalled: boolean;
  installedVersion?: string;
  isBusy: boolean;
  onInspect: (mod: UnifiedCatalogMod) => void;
  onInstall: (e: React.MouseEvent, mod: UnifiedCatalogMod) => void;
  onUninstall: (e: React.MouseEvent, modName: string) => void;
}

const CatalogCard = React.memo<CardProps>(({
  mod,
  isInstalled,
  installedVersion,
  isBusy,
  onInspect,
  onInstall,
  onUninstall,
}) => {
  const primaryCat = getPrimaryCategory(mod.categoriesList);
  const updateAvailable = isInstalled && isNewerVersion(mod.version, installedVersion);
  const versionText = formatModVersion(mod.version);

  const isThunderstore = mod.source === 'thunderstore';
  const srcBg = isThunderstore ? '#264457' : '#40344d';
  const srcFg = isThunderstore ? '#64c4ff' : '#ccaee8';
  const srcLabel = isThunderstore ? 'Thunderstore' : 'GitHub';

  return (
    <div
      onClick={() => onInspect(mod)}
      className="bal-card px-[11px] py-[10px] flex flex-col gap-1.5 min-w-0 cursor-pointer"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <div
          className="w-[42px] h-[42px] rounded-[7px] bg-[#232b2d] shrink-0 overflow-hidden flex items-center justify-center"
          style={{ boxShadow: '0 1px 0 rgba(0,0,0,0.35)' }}
        >
          {mod.icon ? (
            <img
              src={mod.icon}
              alt={mod.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          ) : (
            <JokerFallback name={mod.name} className="w-full h-full" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="ts-dark text-[17px] leading-[1.05] text-white truncate">
              {mod.name}
            </span>

            <div className="shrink-0 flex items-center gap-[5px]">
              {isInstalled ? (
                updateAvailable ? (
                  <>
                    <button
                      type="button"
                      onClick={(e) => onInstall(e, mod)}
                      disabled={isBusy}
                      title={`Update to ${versionText} (installed: ${formatModVersion(installedVersion)})`}
                      className="bal-btn bal-btn-orange-sm h-[26px] px-[11px] text-[16px]"
                    >
                      {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Update'}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => onUninstall(e, mod.name)}
                      disabled={isBusy}
                      title="Uninstall mod"
                      className="w-[26px] h-[26px] rounded-[6px] bg-[#323e41] text-[#9eb1b4] hover:text-[#fe5f55] hover:bg-[#3e2e30] flex items-center justify-center cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="h-[26px] px-[9px] rounded-[6px] bg-[#2d4742] text-[#58d4a2] inline-flex items-center text-[16px]">
                      Installed
                    </span>
                    <button
                      type="button"
                      onClick={(e) => onUninstall(e, mod.name)}
                      disabled={isBusy}
                      title="Uninstall mod"
                      className="w-[26px] h-[26px] rounded-[6px] bg-[#323e41] text-[#9eb1b4] hover:text-[#fe5f55] hover:bg-[#3e2e30] flex items-center justify-center cursor-pointer disabled:opacity-40"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </>
                )
              ) : (
                <button
                  type="button"
                  onClick={(e) => onInstall(e, mod)}
                  disabled={isBusy}
                  className="bal-btn bal-btn-green h-[26px] px-[11px] text-[16px]"
                >
                  {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Install'}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 mt-1 text-[16px] whitespace-nowrap overflow-hidden">
            <span
              className="px-1.5 py-[1px] rounded-[4px] leading-none shrink-0"
              style={{ backgroundColor: srcBg, color: srcFg }}
            >
              {srcLabel}
            </span>
            <span className="shrink-0" style={{ color: primaryCat.dotColor }}>
              {primaryCat.badgeLabel}
            </span>
            {mod.downloads !== undefined && mod.downloads > 0 && (
              <span className="text-[#64d3a5] shrink-0">↓{formatDownloads(mod.downloads)}</span>
            )}
            {mod.rating !== undefined && mod.rating > 0 && (
              <span className="text-[#f3b958] shrink-0">★{mod.rating}</span>
            )}
          </div>
        </div>
      </div>

      <p className="text-[16px] leading-[1.1] truncate text-[#dbe3e4]">
        <span className="text-[#b8c5c8]">
          {mod.author} · {versionText} —{' '}
        </span>
        {mod.description}
      </p>
    </div>
  );
});

export const CatalogView: React.FC<CatalogViewProps> = ({
  packages,
  gitHubMods,
  installedMods,
  selectedCategory,
  initialSearch = '',
  onClearInitialSearch,
  onInstallPackage,
  onInstallFromUrl,
  onDeleteMod,
  onRefresh,
  loading,
  onInspectMod,
}) => {
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [sourceTab, setSourceTab] = useState<'all' | 'thunderstore' | 'github'>('all');
  const [sortBy, setSortBy] = useState<'downloads' | 'rating' | 'updated'>('downloads');
  const [busyModId, setBusyModId] = useState<string | null>(null);
  const busyRef = useRef<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialSearch) {
      setSearchInput(initialSearch);
      setSearchQuery(initialSearch);
      onClearInitialSearch?.();
    }
  }, [initialSearch, onClearInitialSearch]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 120);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setVisibleCount(40);
  }, [searchQuery, sourceTab, selectedCategory, sortBy]);

  const installedMap = useMemo(() => {
    const map = new Map<string, InstalledMod>();
    for (const m of installedMods) {
      map.set(m.name.toLowerCase(), m);
      map.set(m.id.toLowerCase(), m);
      const looseName = normalizeModMatchKey(m.name);
      const looseId = normalizeModMatchKey(m.id);
      if (looseName.length >= 3 && !map.has(looseName)) map.set(looseName, m);
      if (looseId.length >= 3 && !map.has(looseId)) map.set(looseId, m);
    }
    return map;
  }, [installedMods]);

  const enrichedMods = useMemo(() => {
    const list: EnrichedCatalogMod[] = [];
    const seenNames = new Set<string>();

    for (const pkg of packages) {
      if (isExcludedCatalogItem(pkg.name)) continue;
      const latest = pkg.versions[0];
      if (!latest) continue;
      seenNames.add(pkg.name.toLowerCase());

      const baseMod = {
        name: pkg.name,
        description: latest.description || pkg.name,
        categories: pkg.categories || ['Thunderstore'],
      };

      list.push({
        id: pkg.name,
        name: pkg.name,
        author: pkg.owner,
        description: latest.description || pkg.name,
        version: latest.version_number,
        icon: latest.icon || null,
        categories: pkg.categories || ['Thunderstore'],
        downloadUrl: latest.download_url,
        downloads: latest.downloads || 0,
        rating: pkg.rating_score || 0,
        source: 'thunderstore',
        dateUpdated: pkg.date_updated,
        rawPackage: pkg,
        categoriesList: getModCategories(baseMod),
      });
    }

    for (const gh of gitHubMods) {
      if (isExcludedCatalogItem(gh.name)) continue;
      const lower = gh.name.toLowerCase();
      if (!seenNames.has(lower)) {
        seenNames.add(lower);
        list.push({
          ...gh,
          categoriesList: getModCategories(gh),
        });
      }
    }

    return list;
  }, [packages, gitHubMods]);

  const thunderstoreCount = useMemo(
    () => enrichedMods.filter((m) => m.source === 'thunderstore').length,
    [enrichedMods]
  );
  const gitHubCount = useMemo(
    () => enrichedMods.filter((m) => m.source === 'github').length,
    [enrichedMods]
  );

  const displayedMods = useMemo(() => {
    let result = enrichedMods;

    if (sourceTab !== 'all') {
      result = result.filter((m) => m.source === sourceTab);
    }

    if (selectedCategory !== 'all') {
      result = result.filter((m) => m.categoriesList.includes(selectedCategory));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.author.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q)
      );
    }

    return [...result].sort((a, b) => {
      if (sortBy === 'downloads') return (b.downloads || 0) - (a.downloads || 0);
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (sortBy === 'updated') {
        const da = a.dateUpdated ? new Date(a.dateUpdated).getTime() : 0;
        const db = b.dateUpdated ? new Date(b.dateUpdated).getTime() : 0;
        return db - da;
      }
      return 0;
    });
  }, [enrichedMods, sourceTab, selectedCategory, searchQuery, sortBy]);

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + 40, displayedMods.length));
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [displayedMods.length]);

  const visibleMods = useMemo(
    () => displayedMods.slice(0, visibleCount),
    [displayedMods, visibleCount]
  );

  const handleInspect = useCallback(
    (mod: UnifiedCatalogMod) => {
      onInspectMod({
        modId: mod.id,
        source: mod.source,
        owner: mod.author,
        name: mod.name,
        downloadUrl: mod.downloadUrl,
        repoUrl: mod.repoUrl,
        rawPackage: mod.rawPackage,
        dependencies: mod.dependencies,
        requiresSteamodded: mod.requiresSteamodded,
        requiresTalisman: mod.requiresTalisman,
      });
    },
    [onInspectMod]
  );

  const handleInstall = useCallback(
    async (e: React.MouseEvent, mod: UnifiedCatalogMod) => {
      e.stopPropagation();
      if (busyRef.current) return;
      busyRef.current = mod.id;
      setBusyModId(mod.id);
      try {
        if (mod.source === 'thunderstore' && mod.rawPackage) {
          await onInstallPackage(mod.rawPackage);
        } else if (mod.downloadUrl) {
          await onInstallFromUrl({
            url: mod.downloadUrl,
            name: mod.name,
            author: mod.author,
            version: mod.version,
            description: mod.description,
            repoUrl: mod.repoUrl,
            dependencies: mod.dependencies,
            requiresSteamodded: mod.requiresSteamodded,
            requiresTalisman: mod.requiresTalisman,
          });
        }
      } finally {
        busyRef.current = null;
        setBusyModId(null);
      }
    },
    [onInstallPackage, onInstallFromUrl]
  );

  const handleUninstall = useCallback(
    async (e: React.MouseEvent, modName: string) => {
      e.stopPropagation();
      if (busyRef.current) return;
      busyRef.current = modName;
      setBusyModId(modName);
      try {
        await onDeleteMod(modName);
      } finally {
        busyRef.current = null;
        setBusyModId(null);
      }
    },
    [onDeleteMod]
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden select-none">
      {/* Single-row compact Toolbar */}
      <div className="h-[52px] px-3.5 bg-[#313b3d] flex items-center justify-between gap-2 shrink-0 titlebar-drag">
        <div className="relative flex-1 max-w-[185px] min-w-[120px] titlebar-no-drag">
          <Search className="w-3.5 h-3.5 text-[#8fa3a7] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search catalog..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="bal-input w-full h-8 pl-8 pr-7"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8fa3a7] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 titlebar-no-drag">
          <button
            type="button"
            onClick={() => setSourceTab('all')}
            className={`bal-btn h-[30px] px-[9px] text-[16px] ${
              sourceTab === 'all' ? 'bal-btn-orange-sm' : 'bal-btn-quiet'
            }`}
          >
            All {enrichedMods.length}
          </button>

          <button
            type="button"
            onClick={() => setSourceTab('thunderstore')}
            className={`bal-btn h-[30px] px-[9px] text-[16px] ${
              sourceTab === 'thunderstore' ? 'bal-btn-blue-sm' : 'bal-btn-quiet'
            }`}
          >
            Thunderstore {thunderstoreCount}
          </button>

          <button
            type="button"
            onClick={() => setSourceTab('github')}
            className={`bal-btn h-[30px] px-[9px] text-[16px] ${
              sourceTab === 'github' ? 'bal-btn-purple-sm' : 'bal-btn-quiet'
            }`}
          >
            GitHub {gitHubCount}
          </button>

          <div className="relative flex items-center">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'downloads' | 'rating' | 'updated')}
              aria-label="Sort catalog"
              className="bal-tray h-[30px] pl-2.5 pr-6 text-[16px] text-[#dce4e6] appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#009dff]"
            >
              <option value="downloads">Most Downloaded</option>
              <option value="rating">Top Rated</option>
              <option value="updated">Recently Updated</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#9eb1b4] absolute right-2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh catalog"
            aria-label="Refresh catalog"
            className="bal-btn bal-btn-quiet w-[30px] h-[30px] p-0"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Deck Well */}
      <div className="flex-1 min-h-0 px-3.5 pt-2.5 pb-1.5 flex flex-col">
        <div className="bal-tray flex-1 min-h-0 overflow-y-auto p-2.5 flex flex-col gap-2.5">
          {displayedMods.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#9eb1b4]">
              <p className="text-[19px] text-white">No mods match your filters</p>
              <p className="text-[16px] mt-1">
                Try adjusting your search query, source, or category
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {visibleMods.map((mod) => {
                const looseName = normalizeModMatchKey(mod.name);
                const looseId = normalizeModMatchKey(mod.id);
                const installedMod =
                  installedMap.get(mod.name.toLowerCase()) ||
                  installedMap.get(mod.id.toLowerCase()) ||
                  (looseName.length >= 3 ? installedMap.get(looseName) : undefined) ||
                  (looseId.length >= 3 ? installedMap.get(looseId) : undefined);
                const isInstalled = Boolean(installedMod);
                const isBusy = busyModId === mod.id || busyModId === mod.name;

                return (
                  <CatalogCard
                    key={`${mod.source}-${mod.id}`}
                    mod={mod}
                    isInstalled={isInstalled}
                    installedVersion={installedMod?.version}
                    isBusy={isBusy}
                    onInspect={handleInspect}
                    onInstall={handleInstall}
                    onUninstall={handleUninstall}
                  />
                );
              })}
            </div>
          )}

          {visibleCount < displayedMods.length && (
            <div
              ref={sentinelRef}
              className="w-full py-3 flex items-center justify-center text-[16px] text-[#9eb1b4] gap-2"
            >
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                Loading more... ({visibleCount} of {displayedMods.length})
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
