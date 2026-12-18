import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Search,
  Trash2,
  FolderPlus,
  Loader2,
  X,
  Sparkles,
  ClipboardCopy,
  ClipboardPaste,
  AlertTriangle,
} from 'lucide-react';
import type { CoreStatus, InstalledMod, ThunderstorePackage } from '../types';
import { JokerFallback } from './JokerFallback';
import {
  findCatalogUpdateForMod,
  getInstalledModDependencyIssues,
  parseModListText,
  type InstalledDependencyIssue,
} from '../utils/dependencies';

export type InstalledFilter = 'all' | 'active' | 'disabled' | 'core' | 'updates';

interface InstalledCardProps {
  mod: InstalledMod;
  isBusy: boolean;
  isUpdatingAll: boolean;
  updatePkg?: ThunderstorePackage;
  depIssues: InstalledDependencyIssue[];
  onInspect: (modId: string) => void;
  onUpdate: (e: React.MouseEvent, modId: string, pkg: ThunderstorePackage) => void;
  onToggle: (e: React.MouseEvent, modId: string, currentEnabled: boolean) => void;
  onDelete: (e: React.MouseEvent, modId: string) => void;
  onFixDeps: (e: React.MouseEvent, mod: InstalledMod) => void;
}

const EMPTY_DEP_ISSUES: InstalledDependencyIssue[] = [];

const InstalledCard = React.memo<InstalledCardProps>(({
  mod,
  isBusy,
  isUpdatingAll,
  updatePkg,
  depIssues,
  onInspect,
  onUpdate,
  onToggle,
  onDelete,
  onFixDeps,
}) => {
  const depSummary =
    depIssues.length === 1
      ? `${depIssues[0].status === 'disabled' ? 'Disabled' : 'Missing'}: ${depIssues[0].name}`
      : depIssues.length > 1
      ? `${depIssues.length} missing deps`
      : '';
  const depTooltip = depIssues.map((d) => `${d.name} (${d.status})`).join(', ');
  const cardClass = mod.isFramework
    ? 'balatro-card-core'
    : mod.enabled
    ? 'balatro-card'
    : 'balatro-card-disabled';

  return (
    <div
      onClick={() => onInspect(mod.id)}
      className={`rounded-xl p-3 flex items-center justify-between gap-3.5 transition-all cursor-pointer ${cardClass}`}
    >
      {/* Left: 60x60 Thumbnail Icon */}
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

      {/* Center: Metadata */}
      <div className="flex-1 min-w-0 pr-1">
        {/* Row 1: Name + Version + CORE / Dependency tags */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-white text-[15px] truncate">{mod.name}</span>
          <span className="font-balatro text-xs text-white/70 bg-black/40 px-2 py-0.5 rounded border border-white/10">
            v{mod.version}
          </span>
          {mod.isFramework && (
            <span className="font-balatro text-xs bg-[#f3b958]/20 text-[#f3b958] border border-[#f3b958]/40 px-2 py-0.5 rounded font-bold tracking-wider">
              CORE
            </span>
          )}
          {depIssues.length > 0 && (
            <button
              type="button"
              onClick={(e) => onFixDeps(e, mod)}
              disabled={isBusy}
              title={`Click to resolve missing dependencies: ${depTooltip}`}
              className="font-balatro text-[11px] bg-[#f3b958]/20 hover:bg-[#f3b958]/35 text-[#f3b958] border border-[#f3b958]/50 px-2 py-0.5 rounded flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
            >
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>{depSummary}</span>
            </button>
          )}
        </div>

        {/* Row 2: by Author */}
        <div className="text-xs text-white/50 mt-0.5">
          by <span className="text-white/70 font-medium">{mod.author}</span>
        </div>

        {/* Row 3: Description */}
        <p className="text-xs text-white/60 line-clamp-2 mt-1 leading-normal font-sans">
          {mod.description}
        </p>
      </div>

      {/* Right: Controls (Update if available + Tactile Toggle Switch + Delete) */}
      <div className="flex items-center gap-2.5 shrink-0">
        {updatePkg && (
          <button
            onClick={(e) => onUpdate(e, mod.id, updatePkg)}
            disabled={isBusy || isUpdatingAll}
            title={`Update to v${updatePkg.versions[0]?.version_number}`}
            className="btn-tactile px-2.5 py-1 rounded-lg font-balatro [text-shadow:none] text-xs font-bold text-[#1a1204] bg-[#f3b958] hover:bg-[#e5a83a] border-b-2 border-[#9e6d1a] flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            {isBusy ? (
              <Loader2 className="w-3 h-3 animate-spin text-black" />
            ) : (
              <Sparkles className="w-3 h-3 text-black" />
            )}
            Update
          </button>
        )}

        {/* Chunky Tactile Toggle Switch (w-12 h-7) */}
        <button
          onClick={(e) => onToggle(e, mod.id, mod.enabled)}
          disabled={isBusy}
          title={mod.enabled ? 'Click to disable mod' : 'Click to enable mod'}
          className={`w-12 h-7 rounded-lg transition-all relative p-0.5 cursor-pointer disabled:opacity-50 border-2 ${
            mod.enabled
              ? 'bg-[#4bc292] border-[#267353] shadow-[0_2px_0_#267353]'
              : 'bg-[#151c20] border-white/15 shadow-[0_2px_0_rgba(0,0,0,0.5)]'
          }`}
        >
          <div
            className={`w-5 h-5 rounded-md bg-white shadow-md transform transition-transform ${
              mod.enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>

        {/* Delete Button */}
        <button
          onClick={(e) => onDelete(e, mod.id)}
          disabled={isBusy}
          title="Delete mod"
          className="p-1.5 rounded-lg text-white/30 hover:text-[#fe5f55] hover:bg-[#fe5f55]/15 transition-colors cursor-pointer disabled:opacity-40"
        >
          {isBusy ? (
            <Loader2 className="w-4 h-4 animate-spin text-white/50" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
});

interface InstalledViewProps {
  mods: InstalledMod[];
  coreStatus: CoreStatus | null;
  catalogPackages: ThunderstorePackage[];
  filterState: InstalledFilter;
  onFilterStateChange: (state: InstalledFilter) => void;
  onToggleMod: (modId: string, enable: boolean) => Promise<void>;
  onToggleAll: (enable: boolean) => Promise<void>;
  onDeleteMod: (modId: string) => Promise<boolean | void>;
  onUpdateMod: (pkg: ThunderstorePackage) => Promise<void>;
  onUpdateAll: (pkgs: ThunderstorePackage[]) => Promise<void>;
  onFixDependencies: (mod: InstalledMod) => Promise<void>;
  onImportZip: () => Promise<void>;
  onCopyModList: () => Promise<void>;
  onImportModList: (modNames: string[]) => Promise<void>;
  onInspectMod: (modId: string) => void;
  isTogglingAll?: boolean;
  isUpdatingAll?: boolean;
  isImporting?: boolean;
  isImportingList?: boolean;
}

export const InstalledView: React.FC<InstalledViewProps> = ({
  mods,
  coreStatus,
  catalogPackages,
  filterState,
  onFilterStateChange,
  onToggleMod,
  onToggleAll,
  onDeleteMod,
  onUpdateMod,
  onUpdateAll,
  onFixDependencies,
  onImportZip,
  onCopyModList,
  onImportModList,
  onInspectMod,
  isTogglingAll = false,
  isUpdatingAll = false,
  isImporting = false,
  isImportingList = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [busyModId, setBusyModId] = useState<string | null>(null);
  const busyRef = useRef<string | null>(null);
  const [showImportListModal, setShowImportListModal] = useState(false);
  const [importListText, setImportListText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Cmd+F shortcut to focus search input & Escape to close Import List modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (e.key === 'Escape' && showImportListModal && !isImportingList) {
        setShowImportListModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showImportListModal, isImportingList]);

  // Detect available Thunderstore updates for installed mods
  const updatableMap = useMemo(() => {
    const map = new Map<string, ThunderstorePackage>();
    if (!catalogPackages.length) return map;
    for (const mod of mods) {
      const updatePkg = findCatalogUpdateForMod(mod, catalogPackages);
      if (updatePkg) {
        map.set(mod.id, updatePkg);
      }
    }
    return map;
  }, [mods, catalogPackages]);

  const updatablePackages = useMemo(() => {
    const seen = new Set<string>();
    const pkgs: ThunderstorePackage[] = [];
    for (const pkg of updatableMap.values()) {
      const key = pkg.full_name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        pkgs.push(pkg);
      }
    }
    return pkgs;
  }, [updatableMap]);

  // Reset updates filter cleanly when all updates are finished
  useEffect(() => {
    if (filterState === 'updates' && updatablePackages.length === 0) {
      onFilterStateChange('all');
    }
  }, [filterState, updatablePackages.length, onFilterStateChange]);

  // Filtered mods list
  const filteredMods = useMemo(() => {
    return mods.filter((mod) => {
      if (filterState === 'active' && !mod.enabled) return false;
      if (filterState === 'disabled' && mod.enabled) return false;
      if (filterState === 'core' && !mod.isFramework) return false;
      if (filterState === 'updates' && !updatableMap.has(mod.id)) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        mod.name.toLowerCase().includes(q) ||
        mod.author.toLowerCase().includes(q) ||
        mod.description.toLowerCase().includes(q) ||
        mod.id.toLowerCase().includes(q)
      );
    });
  }, [mods, filterState, searchQuery, updatableMap]);

  const activeCount = useMemo(() => mods.filter((m) => m.enabled).length, [mods]);
  const disabledCount = mods.length - activeCount;
  const coreCount = useMemo(() => mods.filter((m) => m.isFramework).length, [mods]);
  const nonFrameworkActiveCount = useMemo(
    () => mods.filter((m) => m.enabled && !m.isFramework).length,
    [mods]
  );

  const parsedImportNames = useMemo(() => parseModListText(importListText), [importListText]);

  const depIssuesMap = useMemo(() => {
    const map = new Map<string, InstalledDependencyIssue[]>();
    for (const mod of mods) {
      const issues = getInstalledModDependencyIssues(mod, mods, coreStatus);
      if (issues.length > 0) {
        map.set(mod.id, issues);
      }
    }
    return map;
  }, [mods, coreStatus]);

  const handleUpdate = useCallback(
    async (e: React.MouseEvent, modId: string, pkg: ThunderstorePackage) => {
      e.stopPropagation();
      if (busyRef.current || isUpdatingAll) return;
      busyRef.current = modId;
      setBusyModId(modId);
      try {
        await onUpdateMod(pkg);
      } finally {
        busyRef.current = null;
        setBusyModId(null);
      }
    },
    [isUpdatingAll, onUpdateMod]
  );

  const handleToggle = useCallback(
    async (e: React.MouseEvent, modId: string, currentEnabled: boolean) => {
      e.stopPropagation();
      if (busyRef.current) return;
      busyRef.current = modId;
      setBusyModId(modId);
      try {
        await onToggleMod(modId, !currentEnabled);
      } finally {
        busyRef.current = null;
        setBusyModId(null);
      }
    },
    [onToggleMod]
  );

  const handleDelete = useCallback(
    async (e: React.MouseEvent, modId: string) => {
      e.stopPropagation();
      if (busyRef.current) return;
      busyRef.current = modId;
      setBusyModId(modId);
      try {
        await onDeleteMod(modId);
      } finally {
        busyRef.current = null;
        setBusyModId(null);
      }
    },
    [onDeleteMod]
  );

  const handleFixDeps = useCallback(
    async (e: React.MouseEvent, mod: InstalledMod) => {
      e.stopPropagation();
      if (busyRef.current) return;
      busyRef.current = mod.id;
      setBusyModId(mod.id);
      try {
        await onFixDependencies(mod);
      } finally {
        busyRef.current = null;
        setBusyModId(null);
      }
    },
    [onFixDependencies]
  );

  const handleSubmitImportList = async () => {
    if (parsedImportNames.length === 0 || isImportingList) return;
    await onImportModList(parsedImportNames);
    setImportListText('');
    setShowImportListModal(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden select-none">
      {/* Top Toolbar */}
      <div className="p-3.5 border-b border-white/10 bg-[#141d22]/95 flex flex-wrap items-center justify-between gap-3 shrink-0">
        {/* Left: Search input + Color-coded Filter pills */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Search installed mods... (⌘F)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-[#0e161a] border border-white/15 rounded-xl pl-8 pr-8 py-1.5 text-sm w-64 text-white placeholder-white/40 focus:outline-none focus:border-[#4bc292] shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)] transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Color-Coded Filter Pills */}
          <div className="flex items-center gap-1.5 bg-[#0e161a] p-1 rounded-xl border border-white/10 shadow-[inset_0_1px_3px_rgba(0,0,0,0.4)]">
            {/* All (Gold) */}
            <button
              onClick={() => onFilterStateChange('all')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                filterState === 'all'
                  ? 'bg-[#2b271a] border border-[#f3b958] text-[#f3b958] shadow-[0_2px_0_#9e6d1a]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <span>All</span>
              <span className="font-balatro text-xs">{mods.length}</span>
            </button>

            {/* Active (Chips Blue) */}
            <button
              onClick={() => onFilterStateChange('active')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                filterState === 'active'
                  ? 'bg-[#12222e] border border-[#009dff] text-[#009dff] shadow-[0_2px_0_#005c99]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <span>Active</span>
              <span className="font-balatro text-xs">{activeCount}</span>
            </button>

            {/* Disabled (Red) */}
            <button
              onClick={() => onFilterStateChange('disabled')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                filterState === 'disabled'
                  ? 'bg-[#2b1818] border border-[#fe5f55] text-[#fe5f55] shadow-[0_2px_0_#a82e26]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <span>Disabled</span>
              <span className="font-balatro text-xs">{disabledCount}</span>
            </button>

            {/* Core & APIs (Gold) */}
            <button
              onClick={() => onFilterStateChange('core')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                filterState === 'core'
                  ? 'bg-[#2b271a] border border-[#f3b958] text-[#f3b958] shadow-[0_2px_0_#9e6d1a]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <span>Core</span>
              <span className="font-balatro text-xs">{coreCount}</span>
            </button>

            {/* Updates Available (Gold, shown when updates exist) */}
            {updatablePackages.length > 0 && (
              <button
                onClick={() => onFilterStateChange('updates')}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  filterState === 'updates'
                    ? 'bg-[#2b271a] border border-[#f3b958] text-[#f3b958] shadow-[0_2px_0_#9e6d1a]'
                    : 'text-[#f3b958]/75 hover:text-[#f3b958]'
                }`}
              >
                <span>Updates</span>
                <span className="font-balatro text-xs">{updatablePackages.length}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Tactile Utility buttons with high-contrast text */}
        <div className="flex items-center gap-2">
          {updatablePackages.length > 0 && (
            <button
              onClick={() => onUpdateAll(updatablePackages)}
              disabled={isUpdatingAll}
              title={`Update all ${updatablePackages.length} outdated mods`}
              className="h-8 px-3 rounded-lg btn-tactile bg-[#f3b958] hover:bg-[#e5a83a] border-b-2 border-[#9e6d1a] text-[#1a1204] font-balatro [text-shadow:none] text-base font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition-all"
            >
              {isUpdatingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-black" />
              )}
              Update All ({updatablePackages.length})
            </button>
          )}

          {/* Enable All (Green with crisp white text) */}
          <button
            onClick={() => onToggleAll(true)}
            disabled={isTogglingAll || activeCount === mods.length}
            className="h-8 px-3 rounded-lg btn-tactile bg-[#267353] hover:bg-[#2e8562] border-b-2 border-[#194d37] text-white font-balatro text-base flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition-all"
          >
            Enable All
          </button>

          {/* Disable All (Red with crisp white text) */}
          <button
            onClick={() => onToggleAll(false)}
            disabled={isTogglingAll || nonFrameworkActiveCount === 0}
            className="h-8 px-3 rounded-lg btn-tactile bg-[#a82e26] hover:bg-[#c4382f] border-b-2 border-[#6e1c17] text-white font-balatro text-base flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition-all"
          >
            Disable All
          </button>

          {/* Import .zip (Blue with crisp white text) */}
          <button
            onClick={onImportZip}
            disabled={isImporting}
            className="h-8 px-3 rounded-lg btn-tactile bg-[#009dff] hover:bg-[#1aa7ff] border-b-2 border-[#005c99] text-white font-balatro text-base flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition-all"
          >
            {isImporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FolderPlus className="w-3.5 h-3.5" />
            )}
            Import .zip
          </button>

          {/* Copy Mod List */}
          <button
            onClick={onCopyModList}
            disabled={mods.length === 0}
            title="Copy active mod list to clipboard (great for sharing or bug reports)"
            className="h-8 w-8 rounded-lg bg-[#0e161a] border border-white/15 text-white/60 hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
          </button>

          {/* Import Mod List */}
          <button
            onClick={() => setShowImportListModal(true)}
            disabled={isImportingList}
            title="Import & install a pasted mod list"
            className="h-8 w-8 rounded-lg bg-[#0e161a] border border-white/15 text-white/60 hover:text-[#4bc292] hover:border-[#4bc292]/40 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
          >
            {isImportingList ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4bc292]" />
            ) : (
              <ClipboardPaste className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Mod Cards List / Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {filteredMods.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 text-white/40">
            <p className="text-base font-medium">No installed mods found</p>
            <p className="text-xs text-white/30 mt-1">
              {searchQuery
                ? 'Try a different search query'
                : 'Browse the catalog or import a .zip to get started'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            {filteredMods.map((mod) => (
              <InstalledCard
                key={mod.id}
                mod={mod}
                isBusy={busyModId === mod.id}
                isUpdatingAll={isUpdatingAll}
                updatePkg={updatableMap.get(mod.id)}
                depIssues={depIssuesMap.get(mod.id) || EMPTY_DEP_ISSUES}
                onInspect={onInspectMod}
                onUpdate={handleUpdate}
                onToggle={handleToggle}
                onDelete={handleDelete}
                onFixDeps={handleFixDeps}
              />
            ))}
          </div>
        )}
      </div>

      {/* Import Mod List Dialog */}
      {showImportListModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => !isImportingList && setShowImportListModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#182126] border-2 border-[#32434f] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 bg-[#131a1e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardPaste className="w-4 h-4 text-[#4bc292]" />
                <h3 className="font-balatro text-lg text-white tracking-wide">
                  Import Mod List
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowImportListModal(false)}
                disabled={isImportingList}
                className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-xs text-white/60 leading-relaxed">
                Paste a <span className="text-white/85 font-medium">JimboOS Mod List</span> or one mod name per line. Matching mods will be installed from the catalog (or enabled if disabled locally).
              </p>
              <textarea
                value={importListText}
                onChange={(e) => setImportListText(e.target.value)}
                placeholder={'JimboOS Mod List...\n- Cryptid v0.5.10\n- Talisman v2.2.0\n- JokerDisplay'}
                rows={7}
                autoFocus
                className="w-full rounded-xl bg-[#0e161a] border border-white/15 p-3 text-xs font-mono text-white placeholder-white/30 focus:outline-none focus:border-[#4bc292] resize-none"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-white/50">
                  <span className="font-balatro text-sm text-[#4bc292]">
                    {parsedImportNames.length}
                  </span>{' '}
                  mod{parsedImportNames.length === 1 ? '' : 's'} detected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowImportListModal(false)}
                    disabled={isImportingList}
                    className="px-3 py-1.5 rounded-lg text-xs text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitImportList}
                    disabled={parsedImportNames.length === 0 || isImportingList}
                    className="btn-tactile px-4 py-1.5 rounded-lg bg-[#4bc292] hover:bg-[#43b284] border-b-2 border-[#267353] text-[#0a2016] font-balatro [text-shadow:none] text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    {isImportingList && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {isImportingList ? 'Installing...' : 'Install Listed Mods'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
