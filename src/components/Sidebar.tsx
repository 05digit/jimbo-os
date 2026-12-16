import React from 'react';
import { Folder, FolderOpen, Loader2, FolderPlus, ScrollText, RefreshCw } from 'lucide-react';
import type { CoreStatus, CoreUpdateInfo } from '../types';
import { jimboService } from '../services/api';
import { CATEGORIES, isNewerVersion, type ModCategory } from '../utils/categories';

interface SidebarProps {
  currentTab: 'installed' | 'catalog';
  onTabChange: (tab: 'installed' | 'catalog') => void;
  activeModsCount: number;
  nonFrameworkActiveCount: number;
  totalModsCount: number;
  catalogCount: number;
  coreStatus: CoreStatus | null;
  coreUpdateInfo: CoreUpdateInfo | null;
  onLaunchModded: () => void;
  onLaunchVanilla: () => void;
  onSelectGamePath: () => void;
  onInstallLovely: () => void;
  onInstallSteamodded: () => void;
  onCheckCoreUpdates: () => void;
  launchingModded: boolean;
  launchingVanilla: boolean;
  installingLovely: boolean;
  installingSteamodded: boolean;
  checkingCoreUpdates?: boolean;
  // Refined properties
  crtEnabled: boolean;
  onToggleCrt: () => void;
  selectedCategory: ModCategory;
  onSelectCategory: (cat: ModCategory) => void;
  categoryCounts: Record<ModCategory, number>;
  installedFilter: 'all' | 'active' | 'disabled' | 'core' | 'updates';
  onSelectInstalledFilter: (filter: 'all' | 'active' | 'disabled' | 'core' | 'updates') => void;
  installedFilterCounts: {
    all: number;
    active: number;
    disabled: number;
    core: number;
    updates?: number;
  };
  onToggleAll: (enable: boolean) => Promise<void>;
  onImportZip: () => Promise<void>;
  isTogglingAll?: boolean;
  isImporting?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onTabChange,
  activeModsCount,
  nonFrameworkActiveCount,
  totalModsCount,
  catalogCount,
  coreStatus,
  coreUpdateInfo,
  onLaunchModded,
  onLaunchVanilla,
  onSelectGamePath,
  onInstallLovely,
  onInstallSteamodded,
  onCheckCoreUpdates,
  launchingModded,
  launchingVanilla,
  installingLovely,
  installingSteamodded,
  checkingCoreUpdates = false,
  crtEnabled,
  onToggleCrt,
  selectedCategory,
  onSelectCategory,
  categoryCounts,
  installedFilter,
  onSelectInstalledFilter,
  installedFilterCounts,
  onToggleAll,
  onImportZip,
  isTogglingAll = false,
  isImporting = false,
}) => {
  const getGameDisplayName = (gamePath: string | null) => {
    if (!gamePath) return 'Game Not Found';
    if (gamePath.includes('Steam')) return 'Steam Balatro';
    return 'Balatro.app';
  };

  const lovelyUpdateAvailable = Boolean(
    coreStatus?.lovelyInstalled &&
      coreUpdateInfo?.lovelyLatestVersion &&
      isNewerVersion(coreUpdateInfo.lovelyLatestVersion, coreStatus.lovelyVersion || undefined)
  );
  const steamoddedUpdateAvailable = Boolean(
    coreStatus?.steamoddedInstalled &&
      coreUpdateInfo?.steamoddedLatestVersion &&
      isNewerVersion(
        coreUpdateInfo.steamoddedLatestVersion,
        coreStatus.steamoddedVersion || undefined
      )
  );

  return (
    <aside className="w-[255px] shrink-0 h-full p-3 flex flex-col gap-2.5 select-none bg-[#161f24]/95 backdrop-blur-xl border-r border-white/10 z-20">
      {/* 1. Top Safe Area + Brand Header */}
      <div className="flex flex-col shrink-0">
        {/* Dedicated Draggable Traffic-Light Spacer */}
        <div className="h-8 w-full [-webkit-app-region:drag] shrink-0" />

        {/* Brand Header */}
        <div className="px-1 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#fe5f55] border-2 border-[#0b1013] border-b-[3px] border-b-[#a82e26] flex items-center justify-center text-white text-sm font-bold shadow-md shrink-0">
              ♠
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-balatro text-2xl tracking-wider text-white">
                JIMBO <span className="text-[#fe5f55]">OS</span>
              </span>
              <span className="font-balatro text-[10px] px-1.5 py-0.5 rounded bg-[#f3b958]/20 text-[#f3b958] border border-[#f3b958]/50 tracking-wider">
                MAC
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Scoreboard Module (Vibrant TOTAL × ACTIVE Balatro HUD) */}
      <div className="bg-[#0d1316] p-2 rounded-xl border-2 border-[#26343d] shadow-inner flex items-center justify-between gap-2 shrink-0">
        {/* Left: Blue Chips TOTAL Box */}
        <div className="flex-1 bg-[#009dff] border-2 border-[#0b1013] border-b-[4px] border-b-[#005c99] rounded-xl py-1.5 px-2.5 text-white shadow-md flex flex-col items-center justify-center">
          <span className="text-[10px] font-bold tracking-wider uppercase text-white/90">
            TOTAL
          </span>
          <span className="font-balatro text-2xl text-white leading-none mt-0.5">
            {totalModsCount}
          </span>
        </div>

        {/* Center: Multiplication Operator */}
        <span className="font-balatro text-2xl text-[#fe5f55] font-bold select-none animate-pulse">
          ×
        </span>

        {/* Right: Red Mult ACTIVE Box */}
        <div className="flex-1 bg-[#fe5f55] border-2 border-[#0b1013] border-b-[4px] border-b-[#a82e26] rounded-xl py-1.5 px-2.5 text-white shadow-md flex flex-col items-center justify-center">
          <span className="text-[10px] font-bold tracking-wider uppercase text-white/90">
            ACTIVE
          </span>
          <span className="font-balatro text-2xl text-white leading-none mt-0.5">
            {activeModsCount}
          </span>
        </div>
      </div>

      {/* 3. Navigation Module (Tactile Buttons) */}
      <nav className="space-y-1.5 shrink-0">
        {/* Installed Button */}
        <button
          onClick={() => onTabChange('installed')}
          className={`w-full h-10 flex items-center justify-between px-3 rounded-xl transition-all cursor-pointer ${
            currentTab === 'installed'
              ? 'bg-[#1b2b23] border-2 border-[#4bc292] text-white shadow-[0_3px_0_#267353]'
              : 'bg-[#151d22] border border-white/10 text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <span className="font-balatro text-xl tracking-wide">Installed</span>
          <span
            className={`font-balatro text-sm px-2 py-0.5 rounded-md ${
              currentTab === 'installed'
                ? 'bg-[#4bc292]/30 text-[#4bc292] border border-[#4bc292]/50'
                : 'bg-black/40 text-white/40'
            }`}
          >
            {activeModsCount} / {totalModsCount}
          </span>
        </button>

        {/* Browse Button */}
        <button
          onClick={() => onTabChange('catalog')}
          className={`w-full h-10 flex items-center justify-between px-3 rounded-xl transition-all cursor-pointer ${
            currentTab === 'catalog'
              ? 'bg-[#2b271a] border-2 border-[#f3b958] text-white shadow-[0_3px_0_#9e6d1a]'
              : 'bg-[#151d22] border border-white/10 text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          <span className="font-balatro text-xl tracking-wide">Browse</span>
          {catalogCount > 0 && (
            <span
              className={`font-balatro text-sm px-2 py-0.5 rounded-md ${
                currentTab === 'catalog'
                  ? 'bg-[#f3b958]/30 text-[#f3b958] border border-[#f3b958]/50'
                  : 'bg-black/40 text-white/40'
              }`}
            >
              {catalogCount}
            </span>
          )}
        </button>
      </nav>

      {/* 4. Contextual Sidebar Filter HUD (Fills center void with purposeful tools) */}
      <div className="bg-[#0f1519] border-2 border-[#26343d] rounded-xl p-2.5 flex-1 flex flex-col justify-between overflow-y-auto shadow-inner">
        {currentTab === 'catalog' ? (
          /* Browse Context: Category Filter List */
          <div className="space-y-1 flex-1">
            <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider px-1">
              Categories
            </span>
            <div className="space-y-0.5">
              {CATEGORIES.map((cat) => {
                const count = categoryCounts[cat.id] ?? 0;
                const isSelected = selectedCategory === cat.id;

                return (
                  <button
                    key={cat.id}
                    onClick={() => onSelectCategory(cat.id)}
                    className={`w-full flex items-center justify-between px-2 py-1 rounded-lg text-xs transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#2b271a] border border-[#f3b958]/70 text-white font-medium shadow-sm'
                        : 'text-white/65 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0 shadow-sm"
                        style={{ backgroundColor: cat.dotColor }}
                      />
                      <span className="truncate">{cat.label}</span>
                    </div>
                    <span className="font-balatro text-xs text-white/50 shrink-0">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Installed Context: Loadout Filter List + Quick Utilities */
          <div className="flex-1 flex flex-col justify-between gap-2">
            {/* Top: Loadout Filter List */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider px-1">
                Loadout Filter
              </span>
              <div className="space-y-0.5">
                {[
                  {
                    id: 'all',
                    label: 'All Installed',
                    count: installedFilterCounts.all,
                    dot: '#ffffff',
                  },
                  {
                    id: 'active',
                    label: 'Active Only',
                    count: installedFilterCounts.active,
                    dot: '#4bc292',
                  },
                  {
                    id: 'disabled',
                    label: 'Disabled Only',
                    count: installedFilterCounts.disabled,
                    dot: '#fe5f55',
                  },
                  {
                    id: 'core',
                    label: 'Core & APIs',
                    count: installedFilterCounts.core,
                    dot: '#f3b958',
                  },
                  ...(installedFilterCounts.updates && installedFilterCounts.updates > 0
                    ? [
                        {
                          id: 'updates',
                          label: 'Updates Ready',
                          count: installedFilterCounts.updates,
                          dot: '#f3b958',
                        },
                      ]
                    : []),
                ].map((item) => {
                  const isSelected = installedFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectInstalledFilter(item.id as any)}
                      className={`w-full flex items-center justify-between px-2 py-1 rounded-lg text-xs transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#1b2b23] border border-[#4bc292]/70 text-white font-medium shadow-sm'
                          : 'text-white/65 hover:text-white hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: item.dot }}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      <span className="font-balatro text-xs text-white/50 shrink-0">
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom: Quick Utility Buttons */}
            <div className="pt-2 border-t border-white/10 space-y-1.5 shrink-0">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onToggleAll(true)}
                  disabled={isTogglingAll || activeModsCount === totalModsCount}
                  className="h-7 btn-tactile bg-[#267353] hover:bg-[#2e8562] border-b-2 border-[#194d37] text-white font-balatro text-xs rounded-lg flex items-center justify-center cursor-pointer disabled:opacity-40"
                >
                  Enable All
                </button>
                <button
                  onClick={() => onToggleAll(false)}
                  disabled={isTogglingAll || nonFrameworkActiveCount === 0}
                  className="h-7 btn-tactile bg-[#a82e26] hover:bg-[#c4382f] border-b-2 border-[#6e1c17] text-white font-balatro text-xs rounded-lg flex items-center justify-center cursor-pointer disabled:opacity-40"
                >
                  Disable All
                </button>
              </div>
              <button
                onClick={onImportZip}
                disabled={isImporting}
                className="w-full h-7 btn-tactile bg-[#009dff] hover:bg-[#1aa7ff] border-b-2 border-[#005c99] text-white font-balatro text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isImporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FolderPlus className="w-3.5 h-3.5" />
                )}
                Import .zip
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. System & Display Carton (Status + CRT Scanlines Toggle) */}
      <div className="bg-[#0f1519] border-2 border-[#26343d] rounded-xl p-2.5 space-y-1.5 shrink-0">
        {/* Game Path Row */}
        <div className="flex items-center justify-between gap-1 text-xs">
          <div
            className="flex items-center gap-1.5 min-w-0"
            title={coreStatus?.gamePath || 'Game path not set'}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 shadow-sm ${
                coreStatus?.gameDetected
                  ? 'bg-[#4bc292] shadow-[#4bc292]/50'
                  : 'bg-[#fe5f55] shadow-[#fe5f55]/50'
              }`}
            />
            <span className="truncate text-white/90 font-medium text-[11px]">
              {getGameDisplayName(coreStatus?.gamePath || null)}
            </span>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={onSelectGamePath}
              title="Change Game Location"
              className="p-1 rounded text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Folder className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => jimboService.openFolder('mods')}
              title="Open Mods Folder in Finder"
              className="p-1 rounded text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => jimboService.openFolder('logs')}
              title="Open Lovely / Balatro Logs Folder"
              className="p-1 rounded text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ScrollText className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onCheckCoreUpdates}
              disabled={checkingCoreUpdates}
              title="Check Lovely & Steamodded Updates"
              className="p-1 rounded text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingCoreUpdates ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 pt-1.5 space-y-1.5">
          {/* Lovely Status */}
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  coreStatus?.lovelyInstalled
                    ? 'bg-[#4bc292] shadow-sm shadow-[#4bc292]/50'
                    : 'bg-[#f3b958] shadow-sm shadow-[#f3b958]/50'
                }`}
              />
              <span className="text-white/80 font-medium">Lovely</span>
            </div>
            {coreStatus?.lovelyInstalled ? (
              <div className="flex items-center gap-1.5">
                <span className="font-balatro text-xs text-[#f3b958] tracking-wider">
                  {coreStatus.lovelyVersion || 'Installed'}
                </span>
                {lovelyUpdateAvailable && (
                  <button
                    onClick={onInstallLovely}
                    disabled={installingLovely}
                    title={`Update Lovely to ${coreUpdateInfo?.lovelyLatestVersion}`}
                    className="font-balatro [text-shadow:none] text-[10px] px-1.5 py-0.2 bg-[#f3b958] hover:bg-[#e5a83a] text-[#1a1204] font-bold rounded shadow-[0_1px_0_#9e6d1a] cursor-pointer disabled:opacity-50"
                  >
                    {installingLovely ? '...' : 'Update'}
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={onInstallLovely}
                disabled={installingLovely}
                className="font-balatro text-xs px-2 py-0.5 bg-[#009dff] hover:bg-[#008be0] text-white rounded shadow-[0_2px_0_#005c99] active:translate-y-[1px] cursor-pointer"
              >
                {installingLovely ? 'Installing...' : 'Install'}
              </button>
            )}
          </div>

          {/* Steamodded Status */}
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  coreStatus?.steamoddedInstalled
                    ? 'bg-[#4bc292] shadow-sm shadow-[#4bc292]/50'
                    : 'bg-[#f3b958] shadow-sm shadow-[#f3b958]/50'
                }`}
              />
              <span className="text-white/80 font-medium">Steamodded</span>
            </div>
            {coreStatus?.steamoddedInstalled ? (
              <div className="flex items-center gap-1.5">
                <span className="font-balatro text-xs text-[#f3b958] tracking-wider">
                  {coreStatus.steamoddedVersion || 'Installed'}
                </span>
                {steamoddedUpdateAvailable && (
                  <button
                    onClick={onInstallSteamodded}
                    disabled={installingSteamodded}
                    title={`Update Steamodded to ${coreUpdateInfo?.steamoddedLatestVersion}`}
                    className="font-balatro [text-shadow:none] text-[10px] px-1.5 py-0.2 bg-[#f3b958] hover:bg-[#e5a83a] text-[#1a1204] font-bold rounded shadow-[0_1px_0_#9e6d1a] cursor-pointer disabled:opacity-50"
                  >
                    {installingSteamodded ? '...' : 'Update'}
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={onInstallSteamodded}
                disabled={installingSteamodded}
                className="font-balatro text-xs px-2 py-0.5 bg-[#009dff] hover:bg-[#008be0] text-white rounded shadow-[0_2px_0_#005c99] active:translate-y-[1px] cursor-pointer"
              >
                {installingSteamodded ? 'Installing...' : 'Install'}
              </button>
            )}
          </div>

          {/* CRT Scanlines Toggle */}
          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/5">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  crtEnabled ? 'bg-[#4bc292] shadow-sm shadow-[#4bc292]/50' : 'bg-white/20'
                }`}
              />
              <span className="text-white/80 font-medium">CRT Scanlines</span>
            </div>
            <button
              onClick={onToggleCrt}
              className={`w-9 h-5 rounded-full transition-all relative p-0.5 cursor-pointer border ${
                crtEnabled ? 'bg-[#4bc292] border-[#267353]' : 'bg-[#151c20] border-white/20'
              }`}
            >
              <div
                className={`w-3.5 h-3.5 rounded-full bg-white shadow-sm transform transition-transform ${
                  crtEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 6. Launch Footer (Chunky Tactile Buttons) */}
      <div className="space-y-2 shrink-0">
        {/* Play Modded Button */}
        <button
          onClick={onLaunchModded}
          disabled={launchingModded}
          className="w-full h-12 btn-tactile bg-[#fe5f55] border-2 border-[#0b1013] border-b-[4px] border-b-[#a82e26] text-white font-balatro text-2xl tracking-wider font-bold rounded-xl flex items-center justify-center cursor-pointer shadow-md hover:brightness-105 active:translate-y-[2px] active:border-b-2 transition-all"
        >
          {launchingModded ? (
            <span className="flex items-center gap-2 text-sm font-sans font-medium text-white">
              <Loader2 className="w-4 h-4 animate-spin" /> Launching...
            </span>
          ) : (
            'Play Modded'
          )}
        </button>

        {/* Launch Vanilla Button */}
        <button
          onClick={onLaunchVanilla}
          disabled={launchingVanilla}
          className="w-full h-9 btn-tactile bg-[#009dff] border-2 border-[#0b1013] border-b-[3px] border-b-[#005c99] text-white font-balatro text-base tracking-wide font-bold rounded-lg flex items-center justify-center cursor-pointer shadow-sm hover:brightness-105 active:translate-y-[1px] active:border-b transition-all"
        >
          {launchingVanilla ? (
            <span className="flex items-center gap-1.5 text-xs text-white/90">
              <Loader2 className="w-3 h-3 animate-spin" /> Launching...
            </span>
          ) : (
            'Launch Vanilla'
          )}
        </button>
      </div>
    </aside>
  );
};
