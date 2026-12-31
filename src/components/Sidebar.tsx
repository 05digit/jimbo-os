import React from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import type { AppUpdateInfo, CoreStatus, CoreUpdateInfo } from '../types';
import { jimboService } from '../services/api';
import { CATEGORIES, formatModVersion, isNewerVersion, type ModCategory } from '../utils/categories';

const SPADE_SVG = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="#ffffff"
    aria-hidden="true"
    className="block"
  >
    <path d="M12 2.2C12 2.2 4.2 8.7 4.2 13.5c0 2.5 1.9 4.3 4.3 4.3 1.2 0 2.3-.5 3-1.4-.2 1.8-.9 3.2-2.2 4.1-.3.2-.2.7.2.7h5c.4 0 .5-.5.2-.7-1.3-.9-2-2.3-2.2-4.1.7.9 1.8 1.4 3 1.4 2.4 0 4.3-1.8 4.3-4.3C19.8 8.7 12 2.2 12 2.2z" />
  </svg>
);

interface SidebarProps {
  currentTab: 'installed' | 'catalog';
  onTabChange: (tab: 'installed' | 'catalog') => void;
  activeModsCount: number;
  totalModsCount: number;
  catalogCount: number;
  coreStatus: CoreStatus | null;
  coreUpdateInfo: CoreUpdateInfo | null;
  appUpdateInfo: AppUpdateInfo | null;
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
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onTabChange,
  activeModsCount,
  totalModsCount,
  catalogCount,
  coreStatus,
  coreUpdateInfo,
  appUpdateInfo,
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
  const appUpdateAvailable = Boolean(
    appUpdateInfo?.latestVersion &&
      isNewerVersion(appUpdateInfo.latestVersion, appUpdateInfo.currentVersion)
  );

  const loadoutItems: Array<{
    id: 'all' | 'active' | 'disabled' | 'core' | 'updates';
    label: string;
    count: number;
    dot: string;
  }> = [
    { id: 'all', label: 'All Installed', count: installedFilterCounts.all, dot: '#ffffff' },
    { id: 'active', label: 'Active', count: installedFilterCounts.active, dot: '#4bc292' },
    { id: 'disabled', label: 'Disabled', count: installedFilterCounts.disabled, dot: '#fe5f55' },
    { id: 'core', label: 'Core', count: installedFilterCounts.core, dot: '#f3b958' },
    ...(installedFilterCounts.updates && installedFilterCounts.updates > 0
      ? [
          {
            id: 'updates' as const,
            label: 'Updates',
            count: installedFilterCounts.updates,
            dot: '#009dff',
          },
        ]
      : []),
  ];

  return (
    <aside className="w-[228px] shrink-0 h-full p-3 flex flex-col gap-[9px] select-none bg-[#2c3537] z-20">
      {/* macOS traffic light safe area */}
      <div className="h-[24px] w-full titlebar-drag shrink-0" />

      {/* Brand Header */}
      <div className="px-0.5 flex items-center gap-2 shrink-0">
        <div
          className="w-[26px] h-[26px] rounded-[6px] bg-[#fe5f55] flex items-center justify-center shrink-0"
          style={{ boxShadow: '0 2px 0 #b83b33' }}
        >
          {SPADE_SVG}
        </div>
        <span className="ts-dark text-[22px] leading-none text-white">
          JIMBO <span className="text-[#fe5f55]">OS</span>
        </span>
      </div>

      {/* Compact TOTAL x ACTIVE Scoreboard */}
      <div className="bal-tray p-[7px] flex items-center gap-1.5 shrink-0">
        <div
          className="flex-1 bg-[#009dff] rounded-[7px] p-1 text-center"
          style={{ boxShadow: '0 3px 0 #006bb3' }}
        >
          <div className="ts-blue text-[16px] leading-[0.95] text-white/95">TOTAL</div>
          <div className="ts-blue text-[24px] leading-none text-white">{totalModsCount}</div>
        </div>
        <span className="text-[22px] leading-none text-[#fe5f55] shrink-0">×</span>
        <div
          className="flex-1 bg-[#fe5f55] rounded-[7px] p-1 text-center"
          style={{ boxShadow: '0 3px 0 #b83b33' }}
        >
          <div className="ts-red text-[16px] leading-[0.95] text-white/95">ACTIVE</div>
          <div className="ts-red text-[24px] leading-none text-white">{activeModsCount}</div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex flex-col gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onTabChange('installed')}
          className={`bal-btn w-full h-8 px-2.5 justify-between text-[17px] ${
            currentTab === 'installed' ? 'bal-btn-green' : 'bal-btn-quiet'
          }`}
        >
          <span>Installed</span>
          <span>{totalModsCount}</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('catalog')}
          className={`bal-btn w-full h-8 px-2.5 justify-between text-[17px] ${
            currentTab === 'catalog' ? 'bal-btn-orange-sm' : 'bal-btn-quiet'
          }`}
        >
          <span>Browse</span>
          {catalogCount > 0 && <span>{catalogCount}</span>}
        </button>
      </nav>

      {/* Contextual Filter Panel (min-h-0 guarantees launch buttons never clip) */}
      <div className="bal-tray flex-1 min-h-0 overflow-y-auto p-2 flex flex-col gap-0.5">
        <div className="text-[16px] text-[#8fa3a7] px-1.5 pb-0.5">
          {currentTab === 'catalog' ? 'Categories' : 'Loadout'}
        </div>

        {currentTab === 'catalog'
          ? CATEGORIES.map((cat) => {
              const count = categoryCounts[cat.id] ?? 0;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`w-full flex items-center justify-between px-2 py-1 rounded-[6px] text-[16px] cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#fda200] text-white ts-orange'
                      : 'text-[#dce4e6] hover:bg-[#313b3d]'
                  }`}
                  style={isSelected ? { boxShadow: '0 2px 0 #b57200' } : undefined}
                >
                  <span className="flex items-center gap-[7px] min-w-0">
                    {!isSelected && (
                      <span
                        className="w-[7px] h-[7px] rounded-[2px] shrink-0"
                        style={{ backgroundColor: cat.dotColor }}
                      />
                    )}
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span className={isSelected ? 'text-white' : 'text-[#9eb1b4]'}>{count}</span>
                </button>
              );
            })
          : loadoutItems.map((item) => {
              const isSelected = installedFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectInstalledFilter(item.id)}
                  className={`w-full flex items-center justify-between px-2 py-1 rounded-[6px] text-[16px] cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#fda200] text-white ts-orange'
                      : 'text-[#dce4e6] hover:bg-[#313b3d]'
                  }`}
                  style={isSelected ? { boxShadow: '0 2px 0 #b57200' } : undefined}
                >
                  <span className="flex items-center gap-[7px] min-w-0">
                    {!isSelected && (
                      <span
                        className="w-[7px] h-[7px] rounded-[2px] shrink-0"
                        style={{ backgroundColor: item.dot }}
                      />
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className={isSelected ? 'text-white' : 'text-[#9eb1b4]'}>{item.count}</span>
                </button>
              );
            })}
      </div>

      {/* System Carton */}
      <div className="bal-tray p-[9px] flex flex-col gap-1.5 shrink-0 text-[16px]">
        <div className="flex items-center justify-between gap-1">
          <div
            className="flex items-center gap-1.5 min-w-0"
            title={coreStatus?.gamePath || 'Game path not set'}
          >
            <span
              className={`w-[7px] h-[7px] rounded-[2px] shrink-0 ${
                coreStatus?.gameDetected ? 'bg-[#4bc292]' : 'bg-[#fe5f55]'
              }`}
            />
            <span className="truncate text-white">
              {getGameDisplayName(coreStatus?.gamePath || null)}
            </span>
          </div>
          <button
            type="button"
            onClick={onCheckCoreUpdates}
            disabled={checkingCoreUpdates}
            title="Check Lovely & Steamodded updates"
            className="p-1 rounded-[5px] text-[#9eb1b4] hover:text-white hover:bg-[#374244] cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingCoreUpdates ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={onSelectGamePath}
            title="Change game location"
            className="bal-btn bal-btn-quiet h-[22px] text-[16px]"
          >
            Path
          </button>
          <button
            type="button"
            onClick={() => jimboService.openFolder('mods')}
            title="Open Mods folder in Finder"
            className="bal-btn bal-btn-quiet h-[22px] text-[16px]"
          >
            Mods
          </button>
          <button
            type="button"
            onClick={() => jimboService.openFolder('logs')}
            title="Open Lovely / Balatro logs folder"
            className="bal-btn bal-btn-quiet h-[22px] text-[16px]"
          >
            Logs
          </button>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[#9eb1b4]">Lovely</span>
          {coreStatus?.lovelyInstalled ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[#f3b958]">
                {formatModVersion(coreStatus.lovelyVersion || undefined) || 'OK'}
              </span>
              {lovelyUpdateAvailable && (
                <button
                  type="button"
                  onClick={onInstallLovely}
                  disabled={installingLovely}
                  title={`Update Lovely to ${coreUpdateInfo?.lovelyLatestVersion}`}
                  className="bal-btn bal-btn-orange-sm h-[18px] px-1.5 text-[16px] rounded-[4px]"
                >
                  {installingLovely ? '...' : 'Upd'}
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onInstallLovely}
              disabled={installingLovely}
              className="bal-btn bal-btn-blue-sm h-[20px] px-2 text-[16px]"
            >
              {installingLovely ? '...' : 'Install'}
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[#9eb1b4]">Steamodded</span>
          {coreStatus?.steamoddedInstalled ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[#f3b958] truncate">
                {formatModVersion(coreStatus.steamoddedVersion || undefined) || 'OK'}
              </span>
              {steamoddedUpdateAvailable && (
                <button
                  type="button"
                  onClick={onInstallSteamodded}
                  disabled={installingSteamodded}
                  title={`Update Steamodded to ${coreUpdateInfo?.steamoddedLatestVersion}`}
                  className="bal-btn bal-btn-orange-sm h-[18px] px-1.5 text-[16px] rounded-[4px]"
                >
                  {installingSteamodded ? '...' : 'Upd'}
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onInstallSteamodded}
              disabled={installingSteamodded}
              className="bal-btn bal-btn-blue-sm h-[20px] px-2 text-[16px]"
            >
              {installingSteamodded ? '...' : 'Install'}
            </button>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 border-t-2 border-[#303a3c]">
          <span className="text-[#dce4e6]">CRT Lines</span>
          <button
            type="button"
            onClick={onToggleCrt}
            aria-label="Toggle CRT scanlines"
            className={`bal-toggle ${crtEnabled ? 'bal-toggle-on' : 'bal-toggle-off'}`}
            style={{ width: 34, height: 18, padding: 2 }}
          >
            <div className="bal-toggle-knob" style={{ width: 14, height: 14 }} />
          </button>
        </div>

        {appUpdateAvailable && appUpdateInfo?.latestVersion && (
          <button
            type="button"
            onClick={() => jimboService.openExternal(appUpdateInfo.releaseUrl)}
            title={`Open JimboOS ${appUpdateInfo.latestVersion} release page`}
            className="bal-btn bal-btn-orange-sm w-full h-[24px] px-2 justify-between text-[16px]"
          >
            <span>JimboOS Update</span>
            <span>{formatModVersion(appUpdateInfo.latestVersion)}</span>
          </button>
        )}
      </div>

      {/* Pinned Launch Footer */}
      <div className="flex flex-col gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onLaunchModded}
          disabled={launchingModded}
          className="bal-btn bal-btn-red w-full h-[40px] text-[21px]"
        >
          {launchingModded ? (
            <span className="flex items-center gap-2 text-[17px]">
              <Loader2 className="w-4 h-4 animate-spin" /> Launching...
            </span>
          ) : (
            'Play Modded'
          )}
        </button>

        <button
          type="button"
          onClick={onLaunchVanilla}
          disabled={launchingVanilla}
          className="bal-btn bal-btn-blue w-full h-[30px] text-[17px]"
        >
          {launchingVanilla ? (
            <span className="flex items-center gap-1.5 text-[16px]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Launching...
            </span>
          ) : (
            'Launch Vanilla'
          )}
        </button>
      </div>
    </aside>
  );
};
