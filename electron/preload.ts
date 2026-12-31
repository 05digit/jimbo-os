import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { JimboAPI, ThunderstorePackage } from '../src/types';

const api: JimboAPI = {
  getCoreStatus: () => ipcRenderer.invoke('core:get-status'),
  checkCoreUpdates: () => ipcRenderer.invoke('core:check-updates'),
  checkAppUpdate: () => ipcRenderer.invoke('app:check-update'),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  selectGamePath: () => ipcRenderer.invoke('app:select-game-path'),
  autoDetectGamePath: () => ipcRenderer.invoke('app:auto-detect-game-path'),
  installLovely: () => ipcRenderer.invoke('core:install-lovely'),
  installSteamodded: () => ipcRenderer.invoke('core:install-steamodded'),
  launchGame: (modded: boolean) => ipcRenderer.invoke('game:launch', modded),
  getInstalledMods: () => ipcRenderer.invoke('mods:get-installed'),
  toggleMod: (modId: string, enable: boolean) => ipcRenderer.invoke('mods:toggle', modId, enable),
  toggleAllMods: (enable: boolean) => ipcRenderer.invoke('mods:toggle-all', enable),
  deleteMod: (modId: string) => ipcRenderer.invoke('mods:delete', modId),
  importLocalZip: () => ipcRenderer.invoke('mods:import-zip'),
  importLocalZipPath: (filePath: string) => ipcRenderer.invoke('mods:import-zip-path', filePath),
  installCatalogMod: (pkg: ThunderstorePackage) => ipcRenderer.invoke('mods:install-catalog', pkg),
  installModFromUrl: (params) => ipcRenderer.invoke('mods:install-from-url', params),
  openFolder: (target: 'mods' | 'disabled' | 'lovely' | 'logs' | 'game') => ipcRenderer.invoke('app:open-folder', target),
  openModFolder: (modId: string) => ipcRenderer.invoke('app:open-mod-folder', modId),
  openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),
  getCatalog: (forceRefresh?: boolean) => ipcRenderer.invoke('catalog:fetch', forceRefresh),
  getModDetails: (params) => ipcRenderer.invoke('mods:get-details', params),
};

contextBridge.exposeInMainWorld('jimboAPI', api);
