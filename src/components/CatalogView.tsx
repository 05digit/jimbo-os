import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  RotateCw,
  Loader2,
  Check,
  Trash2,
  ArrowDownToLine,
  X,
  Sparkles,
} from 'lucide-react';
import type {
  ThunderstorePackage,
  UnifiedCatalogMod,
  InstalledMod,
} from '../types';
import { JokerFallback } from './JokerFallback';
import {
  CATEGORIES,
  type ModCategory,
  getModCategories,
  getPrimaryCategory,
  isExcludedCatalogItem,
  isNewerVersion,
} from '../utils/categories';

interface EnrichedCatalogMod extends UnifiedCatalogMod {
  categoriesList: ModCategory[];
}

interface CatalogViewProps {
  packages: ThunderstorePackage[];
  gitHubMods: UnifiedCatalogMod[];
  installedMods: InstalledMod[];
  selectedCategory: ModCategory;
  onSelectCategory: (cat: ModCategory) => void;
  onInstallPackage: (pkg: ThunderstorePackage) => Promise<void>;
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
  }) => Promise<void>;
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

  const getSourceBadge = () => {
    switch (mod.source) {
      case 'thunderstore':
        return (
          <span className="font-balatro text-[10px] bg-[#009dff]/15 text-[#009dff] border border-[#009dff]/40 px-1.5 py-0.2 rounded tracking-wider">
            THUNDERSTORE
          </span>
        );
      case 'github':
        return (
          <span className="font-balatro text-[10px] bg-[#8867a5]/20 text-[#be93e8] border border-[#8867a5]/40 px-1.5 py-0.2 rounded tracking-wider">
            GITHUB
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div
      onClick={() => onInspect(mod)}
      className="balatro-card rounded-xl p-3 flex items-center justify-between gap-3.5 transition-all cursor-pointer"
    >
      {/* 60x60 Thumbnail Icon Frame */}
      <div className="w-[60px] h-[60px] rounded-lg bg-black/40 border border-white/10 shrink-0 overflow-hidden flex items-center justify-center shadow-inner">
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

      {/* Center Metadata */}
      <div className="flex-1 min-w-0 pr-1">
        {/* Row 1: Name + Version badge + Primary Category + Source badge */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-semibold text-white text-[15px] truncate">
            {mod.name}
          </span>
          <span className="font-balatro text-xs text-white/70 bg-black/40 px-2 py-0.5 rounded border border-white/10">
            v{mod.version}
          </span>

          {/* Primary Category Tag */}
          <span
            className={`font-balatro text-[10px] ${primaryCat.badgeBg} ${primaryCat.badgeText} border ${primaryCat.badgeBorder} px-1.5 py-0.2 rounded tracking-wider flex items-center gap-1`}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: primaryCat.dotColor }}
            />
            {primaryCat.badgeLabel}
          </span>

          {getSourceBadge()}
          {mod.requiresTalisman && (
            <span className="font-balatro text-[10px] bg-[#f3b958]/10 text-[#f3b958] border border-[#f3b958]/35 px-1.5 py-0.2 rounded tracking-wider">
              TALISMAN
            </span>
          )}
        </div>

        {/* Row 2: by Author • Downloads • Rating (without % bug) */}
        <div className="flex items-center gap-2 text-xs text-white/50 mt-0.5 font-sans">
          <span>
            by <span className="text-white/70 font-medium">{mod.author}</span>
          </span>
          {mod.downloads !== undefined && mod.downloads > 0 && (
            <>
              <span className="text-white/20">•</span>
              <span className="text-white/60 font-mono">↓ {formatDownloads(mod.downloads)}</span>
            </>
          )}
          {mod.rating !== undefined && mod.rating > 0 && (
            <>
              <span className="text-white/20">•</span>
              <span className="text-[#f3b958] font-balatro tracking-wide">★ {mod.rating}</span>
            </>
          )}
        </div>

        {/* Row 3: Description */}
        <p className="text-xs text-white/60 line-clamp-2 mt-1 leading-normal font-sans">
          {mod.description}
        </p>
      </div>

      {/* Right: Tactile Action Controls */}
      <div className="shrink-0 flex items-center gap-2">
        {isInstalled ? (
          updateAvailable ? (
            /* Update Available: Gold Button */
            <div className="flex items-center gap-1.5">
              <button
                onClick={(e) => onInstall(e, mod)}
                disabled={isBusy}
                title={`Update available: v${mod.version} (installed: v${installedVersion})`}
                className="btn-tactile px-3 py-1.5 rounded-lg font-balatro [text-shadow:none] text-sm font-bold text-[#1a1204] bg-[#f3b958] hover:bg-[#e5a83a] border-b-2 border-[#9e6d1a] shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-black" />
                )}
                Update
              </button>
              <button
                onClick={(e) => onUninstall(e, mod.name)}
                disabled={isBusy}
                title="Uninstall mod"
                className="p-1.5 rounded-lg text-white/30 hover:text-[#fe5f55] hover:bg-[#fe5f55]/15 transition-colors cursor-pointer"
              >
                {isBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white/50" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </div>
          ) : (
            /* Up to Date: Installed Badge */
            <div className="flex items-center gap-1.5">
              <span className="font-balatro text-xs text-[#4bc292] bg-[#4bc292]/15 border border-[#4bc292]/40 px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-[0_2px_0_#267353]">
                <Check className="w-3.5 h-3.5" /> Installed
              </span>
              <button
                onClick={(e) => onUninstall(e, mod.name)}
                disabled={isBusy}
                title="Uninstall mod"
                className="p-1.5 rounded-lg text-white/30 hover:text-[#fe5f55] hover:bg-[#fe5f55]/15 transition-colors cursor-pointer"
              >
                {isBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white/50" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </div>
          )
        ) : (
          /* Not Installed: Install Button */
          <button
            onClick={(e) => onInstall(e, mod)}
            disabled={isBusy}
            className="btn-tactile px-3.5 py-1.5 rounded-lg font-balatro text-sm font-bold text-[#0a2016] bg-[#4bc292] hover:bg-[#43b284] border border-[#267353] shadow-[0_2px_0_#267353] active:translate-y-[1px] active:shadow-none flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0a2016]" />
            ) : (
              <ArrowDownToLine className="w-3.5 h-3.5 text-[#0a2016]" />
            )}
            Install
          </button>
        )}
      </div>
    </div>
  );
});

export const CatalogView: React.FC<CatalogViewProps> = ({
  packages,
  gitHubMods,
  installedMods,
  selectedCategory,
  onSelectCategory,
  onInstallPackage,
  onInstallFromUrl,
  onDeleteMod,
  onRefresh,
  loading,
  onInspectMod,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceTab, setSourceTab] = useState<'all' | 'thunderstore' | 'github'>('all');
  const [sortBy, setSortBy] = useState<'downloads' | 'rating' | 'updated'>('downloads');
  const [busyModId, setBusyModId] = useState<string | null>(null);
  const busyRef = useRef<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);
  const inputRef = useRef<HTMLInputElement>(null);

  // Cmd+F shortcut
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

  // Debounce search input by 120ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 120);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset pagination on filter change
  useEffect(() => {
    setVisibleCount(40);
  }, [searchQuery, sourceTab, selectedCategory, sortBy]);

  // Map of installed mod names (lowercased) to installed mod object
  const installedMap = useMemo(() => {
    const map = new Map<string, InstalledMod>();
    for (const m of installedMods) {
      map.set(m.name.toLowerCase(), m);
      map.set(m.id.toLowerCase(), m);
    }
    return map;
  }, [installedMods]);

  // Combine and deduplicate unified catalog items with category classifications
  const enrichedMods = useMemo(() => {
    const list: EnrichedCatalogMod[] = [];
    const seenNames = new Set<string>();

    // Thunderstore packages
    for (const pkg of packages) {
      if (isExcludedCatalogItem(pkg.name)) continue;
      const latest = pkg.versions[0];
      if (!latest) continue;
      const lower = pkg.name.toLowerCase();
      seenNames.add(lower);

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

    // GitHub mods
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

  // Source counts
  const thunderstoreCount = useMemo(
    () => enrichedMods.filter((m) => m.source === 'thunderstore').length,
    [enrichedMods]
  );
  const gitHubCount = useMemo(
    () => enrichedMods.filter((m) => m.source === 'github').length,
    [enrichedMods]
  );

  // Filter and Sort
  const displayedMods = useMemo(() => {
    let result = enrichedMods;

    // Filter by Source
    if (sourceTab !== 'all') {
      result = result.filter((m) => m.source === sourceTab);
    }

    // Filter by Category
    if (selectedCategory !== 'all') {
      result = result.filter((m) => m.categoriesList.includes(selectedCategory));
    }

    // Filter by Search Query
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
      if (sortBy === 'downloads') {
        return (b.downloads || 0) - (a.downloads || 0);
      }
      if (sortBy === 'rating') {
        return (b.rating || 0) - (a.rating || 0);
      }
      if (sortBy === 'updated') {
        const da = a.dateUpdated ? new Date(a.dateUpdated).getTime() : 0;
        const db = b.dateUpdated ? new Date(b.dateUpdated).getTime() : 0;
        return db - da;
      }
      return 0;
    });
  }, [enrichedMods, sourceTab, selectedCategory, searchQuery, sortBy]);

  // Progressive Chunk Rendering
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

  const visibleMods = useMemo(() => {
    return displayedMods.slice(0, visibleCount);
  }, [displayedMods, visibleCount]);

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
    <div className="flex-1 flex flex-col h-full overflow-hidden select-none">
      {/* Top Toolbar */}
      <div className="p-3.5 border-b border-white/10 bg-[#141d22]/95 flex flex-col gap-2.5 shrink-0">
        {/* Row 1: Search + Source Pills + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Search input + Source pills */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                placeholder="Search catalog... (⌘F)"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="bg-[#0e161a] border border-white/15 rounded-xl pl-8 pr-8 py-1.5 text-sm w-64 text-white placeholder-white/40 focus:outline-none focus:border-[#009dff] shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)] transition-colors"
              />
              {searchInput && (
                <button
                  onClick={() => setSearchInput('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Source Pills */}
            <div className="flex items-center gap-1.5 bg-[#0e161a] p-1 rounded-xl border border-white/10 shadow-[inset_0_1px_3px_rgba(0,0,0,0.4)]">
              {/* All */}
              <button
                onClick={() => setSourceTab('all')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  sourceTab === 'all'
                    ? 'bg-[#2b271a] border border-[#f3b958] text-[#f3b958] shadow-[0_2px_0_#9e6d1a]'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>All</span>
                <span className="font-balatro text-xs">{enrichedMods.length}</span>
              </button>

              {/* Thunderstore */}
              <button
                onClick={() => setSourceTab('thunderstore')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  sourceTab === 'thunderstore'
                    ? 'bg-[#12222e] border border-[#009dff] text-[#009dff] shadow-[0_2px_0_#005c99]'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>Thunderstore</span>
                <span className="font-balatro text-xs">{thunderstoreCount}</span>
              </button>

              {/* GitHub */}
              <button
                onClick={() => setSourceTab('github')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  sourceTab === 'github'
                    ? 'bg-[#291e33] border border-[#8867a5] text-[#be93e8] shadow-[0_2px_0_#523869]'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>GitHub</span>
                <span className="font-balatro text-xs">{gitHubCount}</span>
              </button>
            </div>
          </div>

          {/* Right: Sort Control & Refresh */}
          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-[#0e161a] border border-white/15 text-white/80 text-xs px-2.5 py-1.5 rounded-lg focus:outline-none cursor-pointer shadow-[inset_0_1px_3px_rgba(0,0,0,0.4)]"
            >
              <option value="downloads">Most Downloaded</option>
              <option value="rating">Top Rated</option>
              <option value="updated">Recently Updated</option>
            </select>

            <button
              onClick={onRefresh}
              disabled={loading}
              title="Refresh catalog"
              className="p-1.5 rounded-lg bg-[#0e161a] border border-white/15 text-white/60 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Row 2: Horizontal Category Pills Bar (Synced with Sidebar) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#2b271a] border border-[#f3b958] text-[#f3b958] shadow-[0_2px_0_#9e6d1a]'
                    : 'bg-[#0e161a] border border-white/10 text-white/60 hover:text-white'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: cat.dotColor }}
                />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Catalog Cards Grid (Progressively chunked for 120fps performance) */}
      <div className="flex-1 overflow-y-auto p-4">
        {displayedMods.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 text-white/40">
            <p className="text-base font-medium">No mods match your criteria</p>
            <p className="text-xs text-white/30 mt-1">
              Try adjusting your search query, source, or category filter
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            {visibleMods.map((mod) => {
              const installedMod =
                installedMap.get(mod.name.toLowerCase()) ||
                installedMap.get(mod.id.toLowerCase());
              const isInstalled = !!installedMod;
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

        {/* IntersectionObserver Sentinel for Progressive Chunking */}
        {visibleCount < displayedMods.length && (
          <div
            ref={sentinelRef}
            className="w-full py-4 flex items-center justify-center text-xs text-white/40"
          >
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
            Loading more mods... ({visibleCount} of {displayedMods.length})
          </div>
        )}
      </div>
    </div>
  );
};
