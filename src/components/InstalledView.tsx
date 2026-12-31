import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Search,
  FolderPlus,
  Loader2,
  X,
  ClipboardCopy,
  ClipboardPaste,
  ChevronDown,
} from 'lucide-react';
import type { CoreStatus, InstalledMod, ThunderstorePackage } from '../types';
import { JokerFallback } from './JokerFallback';
import { formatModVersion } from '../utils/categories';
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
  fullWidth?: boolean;
  onInspect: (modId: string) => void;
  onUpdate: (e: React.MouseEvent, modId: string, pkg: ThunderstorePackage) => void;
  onToggle: (e: React.MouseEvent, modId: string, currentEnabled: boolean) => void;
  onFixDeps: (e: React.MouseEvent, mod: InstalledMod) => void;
}

const EMPTY_DEP_ISSUES: InstalledDependencyIssue[] = [];

const InstalledCard = React.memo<InstalledCardProps>(({
  mod,
  isBusy,
  isUpdatingAll,
  updatePkg,
  depIssues,
  fullWidth = false,
  onInspect,
  onUpdate,
  onToggle,
  onFixDeps,
}) => {
  const versionText = formatModVersion(mod.version);
  const depSummary =
    depIssues.length === 1
      ? `! ${depIssues[0].name}`
      : depIssues.length > 1
      ? `! ${depIssues.length} deps`
      : '';
  const depTooltip = depIssues.map((d) => `${d.name} (${d.status})`).join(', ');
  const cardClass = mod.isFramework
    ? 'bal-card-core'
    : mod.enabled
    ? 'bal-card'
    : 'bal-card-off';

  if (fullWidth) {
    return (
      <div
        onClick={() => onInspect(mod.id)}
        className={`px-3 py-2.5 flex items-center gap-2.5 cursor-pointer ${cardClass}`}
      >
        <div
          className={`w-10 h-10 rounded-[7px] bg-[#232b2d] shrink-0 overflow-hidden flex items-center justify-center ${
            mod.enabled ? '' : 'opacity-45'
          }`}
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
          <div className="flex items-baseline gap-2 min-w-0">
            <span
              className={`text-[19px] leading-none truncate ${
                mod.enabled ? 'text-white ts-dark' : 'text-[#96a8ab]'
              }`}
            >
              {mod.name}
            </span>
            {mod.isFramework && <span className="text-[16px] text-[#f3b958] shrink-0">CORE</span>}
            <span
              className={`text-[16px] truncate ${
                mod.enabled ? 'text-[#b8c5c8]' : 'text-[#738588]'
              }`}
            >
              by {mod.author} · {versionText}
            </span>
          </div>
          <p
            className={`text-[16px] leading-[1.1] truncate mt-[3px] ${
              mod.enabled ? 'text-[#dbe3e4]' : 'text-[#7c8d90]'
            }`}
          >
            {mod.description}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {updatePkg && (
            <button
              type="button"
              onClick={(e) => onUpdate(e, mod.id, updatePkg)}
              disabled={isBusy || isUpdatingAll}
              title={`Update to ${formatModVersion(updatePkg.versions[0]?.version_number)}`}
              className="bal-btn bal-btn-orange-sm h-[26px] px-3 text-[16px]"
            >
              {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Update'}
            </button>
          )}
          <button
            type="button"
            onClick={(e) => onToggle(e, mod.id, mod.enabled)}
            disabled={isBusy}
            title={mod.enabled ? 'Disable mod' : 'Enable mod'}
            className={`bal-toggle ${mod.enabled ? 'bal-toggle-on' : 'bal-toggle-off'}`}
          >
            <div className="bal-toggle-knob" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onInspect(mod.id)}
      className={`px-[11px] py-[10px] flex flex-col gap-1.5 min-w-0 cursor-pointer ${cardClass}`}
    >
      <div className="flex items-start gap-[9px] min-w-0">
        <div
          className={`w-[38px] h-[38px] rounded-[7px] bg-[#232b2d] shrink-0 overflow-hidden flex items-center justify-center ${
            mod.enabled ? '' : 'opacity-45'
          }`}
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
            <span
              className={`text-[17px] leading-[1.05] truncate ${
                mod.enabled ? 'text-white ts-dark' : 'text-[#96a8ab]'
              }`}
            >
              {mod.name}
            </span>
            <button
              type="button"
              onClick={(e) => onToggle(e, mod.id, mod.enabled)}
              disabled={isBusy}
              title={mod.enabled ? 'Disable mod' : 'Enable mod'}
              className={`bal-toggle ${mod.enabled ? 'bal-toggle-on' : 'bal-toggle-off'}`}
            >
              <div className="bal-toggle-knob" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 mt-1">
            <span
              className={`text-[16px] truncate ${
                mod.enabled ? 'text-[#b8c5c8]' : 'text-[#738588]'
              }`}
            >
              {mod.author} · {versionText}
            </span>

            {updatePkg ? (
              <button
                type="button"
                onClick={(e) => onUpdate(e, mod.id, updatePkg)}
                disabled={isBusy || isUpdatingAll}
                title={`Update to ${formatModVersion(updatePkg.versions[0]?.version_number)}`}
                className="bal-btn bal-btn-orange-sm h-[20px] px-1.5 text-[16px] rounded-[4px] shrink-0"
              >
                {isBusy ? '...' : 'Update'}
              </button>
            ) : depIssues.length > 0 ? (
              <button
                type="button"
                onClick={(e) => onFixDeps(e, mod)}
                disabled={isBusy}
                title={`Click to resolve: ${depTooltip}`}
                className="bal-btn bal-btn-red-sm h-[20px] px-1.5 text-[16px] rounded-[4px] shrink-0"
              >
                {isBusy ? '...' : depSummary}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <p
        className={`text-[16px] leading-[1.1] truncate ${
          mod.enabled ? 'text-[#dbe3e4]' : 'text-[#7c8d90]'
        }`}
      >
        {mod.description}
      </p>
    </div>
  );
});

interface InstalledViewProps {
  mods: InstalledMod[];
  coreStatus: CoreStatus | null;
  catalogPackages: ThunderstorePackage[];
  filterState: InstalledFilter;
  onFilterStateChange: (state: InstalledFilter) => void;
  onToggleMod: (modId: string, enable: boolean) => Promise<boolean | void>;
  onToggleAll: (enable: boolean) => Promise<void>;
  onUpdateMod: (pkg: ThunderstorePackage) => Promise<boolean | void>;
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
  const [showListMenu, setShowListMenu] = useState(false);
  const [showImportListModal, setShowImportListModal] = useState(false);
  const [importListText, setImportListText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const listMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (e.key === 'Escape') {
        if (showListMenu) setShowListMenu(false);
        else if (showImportListModal && !isImportingList) setShowImportListModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showListMenu, showImportListModal, isImportingList]);

  useEffect(() => {
    if (!showListMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (listMenuRef.current && !listMenuRef.current.contains(e.target as Node)) {
        setShowListMenu(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [showListMenu]);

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

  useEffect(() => {
    if (filterState === 'updates' && updatablePackages.length === 0) {
      onFilterStateChange('all');
    }
  }, [filterState, updatablePackages.length, onFilterStateChange]);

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

  const coreMods = useMemo(() => filteredMods.filter((m) => m.isFramework), [filteredMods]);
  const regularMods = useMemo(() => filteredMods.filter((m) => !m.isFramework), [filteredMods]);

  const activeCount = useMemo(() => mods.filter((m) => m.enabled).length, [mods]);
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
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden select-none">
      {/* Single-row compact Toolbar */}
      <div className="h-[52px] px-3.5 bg-[#313b3d] flex items-center justify-between gap-2 shrink-0 titlebar-drag">
        <div className="relative flex-1 max-w-[240px] min-w-[140px] titlebar-no-drag">
          <Search className="w-3.5 h-3.5 text-[#8fa3a7] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search mods..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bal-input w-full h-8 pl-8 pr-7"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8fa3a7] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 titlebar-no-drag">
          {updatablePackages.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdateAll(updatablePackages)}
              disabled={isUpdatingAll}
              title={`Update all ${updatablePackages.length} outdated mods`}
              className="bal-btn bal-btn-orange-sm h-[30px] px-2.5 text-[16px]"
            >
              {isUpdatingAll && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Update ({updatablePackages.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleAll(true)}
            disabled={isTogglingAll || activeCount === mods.length}
            className="bal-btn bal-btn-green h-[30px] px-[11px] text-[16px]"
          >
            Enable All
          </button>

          <button
            type="button"
            onClick={() => onToggleAll(false)}
            disabled={isTogglingAll || nonFrameworkActiveCount === 0}
            className="bal-btn bal-btn-red-sm h-[30px] px-[11px] text-[16px]"
          >
            Disable All
          </button>

          <button
            type="button"
            onClick={onImportZip}
            disabled={isImporting}
            className="bal-btn bal-btn-blue-sm h-[30px] px-[11px] text-[16px]"
          >
            {isImporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FolderPlus className="w-3.5 h-3.5" />
            )}
            <span>+ .zip</span>
          </button>

          {/* List Dropdown (Copy / Import Mod List) */}
          <div className="relative" ref={listMenuRef}>
            <button
              type="button"
              onClick={() => setShowListMenu((prev) => !prev)}
              disabled={isImportingList}
              className="bal-btn bal-btn-purple-sm h-[30px] px-2.5 text-[16px]"
            >
              {isImportingList ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <span>List</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>

            {showListMenu && (
              <div
                className="absolute right-0 top-[36px] z-30 w-44 rounded-[8px] bg-[#2c3537] p-1.5 flex flex-col gap-1"
                style={{ boxShadow: '0 4px 0 #1c2224, 0 12px 24px rgba(0,0,0,0.45)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowListMenu(false);
                    onCopyModList();
                  }}
                  disabled={mods.length === 0}
                  className="bal-btn bal-btn-quiet w-full h-8 px-2.5 justify-start text-[16px]"
                >
                  <ClipboardCopy className="w-3.5 h-3.5 text-[#b8c5c8]" />
                  <span>Copy Mod List</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowListMenu(false);
                    setShowImportListModal(true);
                  }}
                  className="bal-btn bal-btn-quiet w-full h-8 px-2.5 justify-start text-[16px]"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-[#4bc292]" />
                  <span>Import Mod List</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Deck Well */}
      <div className="flex-1 min-h-0 px-3.5 pt-2.5 pb-1.5 flex flex-col">
        <div className="bal-tray flex-1 min-h-0 overflow-y-auto p-2.5 flex flex-col gap-2.5">
          {filteredMods.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#9eb1b4]">
              <p className="text-[19px] text-white">No installed mods found</p>
              <p className="text-[16px] mt-1">
                {searchQuery
                  ? 'Try a different search query'
                  : 'Browse the catalog or drop a .zip archive to get started'}
              </p>
            </div>
          ) : (
            <>
              {coreMods.map((mod) => (
                <InstalledCard
                  key={mod.id}
                  mod={mod}
                  fullWidth
                  isBusy={busyModId === mod.id}
                  isUpdatingAll={isUpdatingAll}
                  updatePkg={updatableMap.get(mod.id)}
                  depIssues={depIssuesMap.get(mod.id) || EMPTY_DEP_ISSUES}
                  onInspect={onInspectMod}
                  onUpdate={handleUpdate}
                  onToggle={handleToggle}
                  onFixDeps={handleFixDeps}
                />
              ))}

              {regularMods.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  {regularMods.map((mod) => (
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
                      onFixDeps={handleFixDeps}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Import Mod List Modal (Flat Balatro Native) */}
      {showImportListModal && (
        <div
          className="fixed inset-0 z-50 bg-[#141a1c]/80 flex items-center justify-center p-6"
          onClick={() => !isImportingList && setShowImportListModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-[12px] bg-[#374244] overflow-hidden"
            style={{ boxShadow: '0 6px 0 #1c2224, 0 24px 60px rgba(0, 0, 0, 0.6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#2c3537] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardPaste className="w-4 h-4 text-[#4bc292]" />
                <h3 className="ts-dark text-[20px] leading-none text-white">Import Mod List</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowImportListModal(false)}
                disabled={isImportingList}
                aria-label="Close modal"
                className="bal-btn bal-btn-quiet w-7 h-7 p-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex flex-col gap-3">
              <p className="text-[16px] leading-[1.15] text-[#dce4e6]">
                Paste a JimboOS Mod List or one mod name per line. Matching mods will be installed from the catalog (or enabled locally).
              </p>
              <textarea
                value={importListText}
                onChange={(e) => setImportListText(e.target.value)}
                placeholder={'JimboOS Mod List...\n- Cryptid 0.5.10\n- Talisman 2.2.0\n- JokerDisplay'}
                rows={7}
                autoFocus
                className="bal-input w-full p-3 text-[16px] leading-[1.2] resize-none"
              />
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[16px] text-[#b8c5c8]">
                  <span className="text-[#4bc292]">{parsedImportNames.length}</span> mod
                  {parsedImportNames.length === 1 ? '' : 's'} detected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowImportListModal(false)}
                    disabled={isImportingList}
                    className="bal-btn bal-btn-quiet h-[30px] px-3 text-[16px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitImportList}
                    disabled={parsedImportNames.length === 0 || isImportingList}
                    className="bal-btn bal-btn-green h-[30px] px-3.5 text-[16px]"
                  >
                    {isImportingList && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isImportingList ? 'Installing...' : 'Install Listed Mods'}</span>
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
