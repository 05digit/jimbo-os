import React, { useState, useEffect, useMemo, useRef } from 'react';
import { X, ExternalLink, Trash2, Loader2, FileText, FolderOpen, Search } from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { jimboService } from '../services/api';
import type { ModDetails, ThunderstorePackage } from '../types';
import { JokerFallback } from './JokerFallback';
import { formatModVersion } from '../utils/categories';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeModHtml(rawHtml: string): string {
  const clean = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: [
      'script',
      'style',
      'iframe',
      'object',
      'embed',
      'form',
      'input',
      'button',
      'textarea',
      'select',
    ],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'style'],
    ALLOW_DATA_ATTR: false,
  });

  const doc = new DOMParser().parseFromString(clean, 'text/html');
  doc.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href)) {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    } else {
      anchor.removeAttribute('href');
    }
  });
  return doc.body.innerHTML;
}

interface ModDetailsModalProps {
  modId: string | null;
  source?: 'thunderstore' | 'github' | 'local';
  owner?: string;
  name?: string;
  downloadUrl?: string;
  repoUrl?: string;
  rawPackage?: ThunderstorePackage;
  dependencies?: string[];
  requiresSteamodded?: boolean;
  requiresTalisman?: boolean;
  updateAvailable?: boolean;
  latestVersion?: string;
  onClose: () => void;
  onToggleMod?: (modId: string, enable: boolean) => Promise<boolean | void>;
  onDeleteMod?: (modId: string) => Promise<boolean | void>;
  onInstallPackage?: (pkg: ThunderstorePackage) => Promise<boolean | void>;
  onInstallFromUrl?: (params: {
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
  onResolveDependency?: (depName: string) => Promise<boolean>;
  onFindInBrowse?: (query: string) => void;
  onRefresh?: () => Promise<void>;
}

const formatDownloads = (num?: number) => {
  if (!num) return '0';
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return num.toString();
};

export const ModDetailsModal: React.FC<ModDetailsModalProps> = ({
  modId,
  source = 'local',
  owner,
  name,
  downloadUrl,
  repoUrl,
  rawPackage,
  dependencies,
  requiresSteamodded,
  requiresTalisman,
  updateAvailable = false,
  latestVersion,
  onClose,
  onToggleMod,
  onDeleteMod,
  onInstallPackage,
  onInstallFromUrl,
  onResolveDependency,
  onFindInBrowse,
  onRefresh,
}) => {
  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState<ModDetails | null>(null);
  const [activeTab, setActiveTab] = useState<'readme' | 'dependencies' | 'files'>('readme');
  const [isInstalling, setIsInstalling] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [busyDepName, setBusyDepName] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadDetails = async (cancelled: () => boolean) => {
    if (!modId) return;
    if (!cancelled()) setLoading(true);
    try {
      const data = await jimboService.getModDetails({
        modId,
        source,
        owner,
        name: name || modId,
      });
      if (!cancelled()) {
        setDetails(data);
      }
    } catch (err) {
      console.error('Failed to load mod details:', err);
    } finally {
      if (!cancelled()) setLoading(false);
    }
  };

  useEffect(() => {
    if (!modId) return;
    let active = true;
    setActiveTab('readme');
    loadDetails(() => !active || !mountedRef.current);
    return () => {
      active = false;
    };
  }, [modId, source, owner, name]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const renderedContent = useMemo(() => {
    if (details?.readmeHtml) {
      return sanitizeModHtml(details.readmeHtml);
    }
    if (details?.readmeMarkdown) {
      const parsed = marked.parse(details.readmeMarkdown, { async: false }) as string;
      return sanitizeModHtml(parsed);
    }
    if (details?.description) {
      return `<p>${escapeHtml(details.description)}</p>`;
    }
    return '<p class="text-[#8fa3a7]">No documentation provided by the author.</p>';
  }, [details]);

  if (!modId) return null;

  const handleToggle = async () => {
    if (!details || !onToggleMod) return;
    setIsToggling(true);
    try {
      const ok = await onToggleMod(details.id, !details.isEnabled);
      if (ok !== false && mountedRef.current) {
        setDetails((prev) => (prev ? { ...prev, isEnabled: !prev.isEnabled } : prev));
        if (onRefresh) await onRefresh();
      }
    } finally {
      if (mountedRef.current) setIsToggling(false);
    }
  };

  const handleDelete = async () => {
    if (!details || !onDeleteMod) return;
    setIsDeleting(true);
    try {
      const deleted = await onDeleteMod(details.id);
      if (deleted !== false && mountedRef.current) {
        setDetails((prev) => (prev ? { ...prev, isInstalled: false, isEnabled: false } : prev));
        if (onRefresh) await onRefresh();
        onClose();
      }
    } finally {
      if (mountedRef.current) setIsDeleting(false);
    }
  };

  const handleInstall = async () => {
    if (!details) return;
    setIsInstalling(true);
    try {
      let ok: boolean | void = false;
      if (rawPackage && onInstallPackage) {
        ok = await onInstallPackage(rawPackage);
      } else if (downloadUrl && onInstallFromUrl) {
        ok = await onInstallFromUrl({
          url: downloadUrl,
          name: details.name || modId,
          author: details.author,
          version: latestVersion || details.version,
          description: details.description,
          repoUrl: repoUrl || details.websiteUrl,
          dependencies,
          requiresSteamodded,
          requiresTalisman,
        });
      } else {
        return;
      }
      if (ok !== false && mountedRef.current) {
        await loadDetails(() => !mountedRef.current);
        if (onRefresh) await onRefresh();
      }
    } finally {
      if (mountedRef.current) setIsInstalling(false);
    }
  };

  const handleDepAction = async (depName: string) => {
    if (!onResolveDependency || busyDepName) return;
    setBusyDepName(depName);
    try {
      const resolved = await onResolveDependency(depName);
      if (resolved && mountedRef.current) {
        await loadDetails(() => !mountedRef.current);
      }
    } finally {
      if (mountedRef.current) setBusyDepName(null);
    }
  };

  const srcLabel =
    source === 'thunderstore' ? 'Thunderstore' : source === 'github' ? 'GitHub' : 'Local';
  const srcBg =
    source === 'thunderstore' ? '#264457' : source === 'github' ? '#40344d' : '#3d4c4f';
  const srcFg =
    source === 'thunderstore' ? '#64c4ff' : source === 'github' ? '#ccaee8' : '#cfd9db';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#141a1c]/80"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[740px] max-h-[84vh] flex flex-col rounded-[12px] bg-[#374244] overflow-hidden"
        style={{ boxShadow: '0 6px 0 #1c2224, 0 24px 60px rgba(0, 0, 0, 0.6)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-[18px] py-4 bg-[#2c3537] flex items-start justify-between gap-3.5 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className="w-14 h-14 rounded-[8px] bg-[#232b2d] shrink-0 overflow-hidden flex items-center justify-center"
              style={{ boxShadow: '0 2px 0 rgba(0,0,0,0.35)' }}
            >
              {details?.icon ? (
                <img
                  src={details.icon}
                  alt={details.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <JokerFallback name={name || modId} className="w-full h-full" />
              )}
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="ts-dark text-[22px] leading-none text-white break-words">
                  {details?.name || name || modId}
                </h2>
                <span
                  className="px-[7px] py-[2px] rounded-[5px] text-[16px] leading-none"
                  style={{ backgroundColor: srcBg, color: srcFg }}
                >
                  {srcLabel}
                </span>
                {details?.isInstalled ? (
                  <span
                    className={`px-[7px] py-[2px] rounded-[5px] text-[16px] leading-none ${
                      details.isEnabled
                        ? 'bg-[#2d4742] text-[#58d4a2]'
                        : 'bg-[#394346] text-[#9eb1b4]'
                    }`}
                  >
                    {details.isEnabled ? 'Active' : 'Disabled'}
                  </span>
                ) : (
                  <span className="px-[7px] py-[2px] rounded-[5px] bg-[#252d2f] text-[#9eb1b4] text-[16px] leading-none">
                    Not Installed
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 mt-1.5 text-[16px] text-[#9eb1b4] flex-wrap">
                <span>
                  by <span className="text-white">{details?.author || owner || 'Community'}</span>
                </span>
                <span>·</span>
                <span>{formatModVersion(details?.version) || '1.0.0'}</span>
                {details?.downloads !== undefined && details.downloads > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-[#64d3a5]">↓{formatDownloads(details.downloads)}</span>
                  </>
                )}
                {details?.rating !== undefined && details.rating > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-[#f3b958]">★{details.rating}</span>
                  </>
                )}
              </div>

              {details?.description && (
                <p className="text-[16px] leading-[1.15] text-[#dce4e6] mt-1.5 line-clamp-2">
                  {details.description}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="bal-btn bal-btn-quiet w-[30px] h-[30px] p-0 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs & Action Bar */}
        <div className="px-[18px] py-[9px] bg-[#313b3d] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('readme')}
              className={`bal-btn h-7 px-[11px] text-[16px] ${
                activeTab === 'readme' ? 'bal-btn-orange-sm' : 'bal-btn-quiet'
              }`}
            >
              Guide
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dependencies')}
              className={`bal-btn h-7 px-[11px] text-[16px] ${
                activeTab === 'dependencies' ? 'bal-btn-orange-sm' : 'bal-btn-quiet'
              }`}
            >
              <span>Dependencies</span>
              {details?.dependencies && details.dependencies.length > 0 && (
                <span className="opacity-85">{details.dependencies.length}</span>
              )}
            </button>
            {details?.isInstalled && details.files && details.files.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('files')}
                className={`bal-btn h-7 px-[11px] text-[16px] ${
                  activeTab === 'files' ? 'bal-btn-orange-sm' : 'bal-btn-quiet'
                }`}
              >
                <span>Files</span>
                <span className="opacity-85">{details.files.length}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {details?.isInstalled && (
              <button
                type="button"
                onClick={() => jimboService.openModFolder(details.id)}
                title="Open mod folder in Finder"
                className="bal-btn bal-btn-quiet h-7 px-2.5 text-[16px]"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Folder</span>
              </button>
            )}

            {(details?.websiteUrl || repoUrl) && (
              <a
                href={details?.websiteUrl || repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bal-btn bal-btn-quiet h-7 px-2.5 text-[16px]"
              >
                <span>Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}

            {details?.isInstalled ? (
              <>
                {updateAvailable && ((rawPackage && onInstallPackage) || (downloadUrl && onInstallFromUrl)) && (
                  <button
                    type="button"
                    onClick={handleInstall}
                    disabled={isInstalling}
                    title={latestVersion ? `Update to ${formatModVersion(latestVersion)}` : 'Update mod'}
                    className="bal-btn bal-btn-orange-sm h-7 px-3 text-[16px]"
                  >
                    {isInstalling ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      'Update'
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggle}
                  disabled={isToggling}
                  className={`bal-btn h-7 px-3 text-[16px] ${
                    details.isEnabled ? 'bal-btn-red-sm' : 'bal-btn-green'
                  }`}
                >
                  {isToggling ? '...' : details.isEnabled ? 'Disable' : 'Enable'}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  title="Delete mod"
                  aria-label="Delete mod"
                  className="bal-btn bal-btn-quiet w-7 h-7 p-0 hover:text-[#fe5f55]"
                >
                  {isDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </>
            ) : (
              ((rawPackage && onInstallPackage) || (downloadUrl && onInstallFromUrl)) && (
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={isInstalling}
                  className="bal-btn bal-btn-green h-7 px-3 text-[16px]"
                >
                  {isInstalling ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Installing...
                    </>
                  ) : (
                    'Install'
                  )}
                </button>
              )
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-[240px] overflow-y-auto p-[18px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-14 gap-2 text-[#9eb1b4]">
              <Loader2 className="w-6 h-6 animate-spin text-[#4bc292]" />
              <p className="text-[16px]">Loading mod details...</p>
            </div>
          ) : activeTab === 'readme' ? (
            <div
              dangerouslySetInnerHTML={{ __html: renderedContent as string }}
              className="text-[16px] leading-[1.2] text-[#dce4e6] space-y-3 [&>h1]:text-[21px] [&>h1]:text-white [&>h1]:pt-1 [&>h2]:text-[19px] [&>h2]:text-white [&>h3]:text-[17px] [&>h3]:text-white [&>p]:text-[#dce4e6] [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:space-y-1 [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:space-y-1 [&>pre]:bg-[#252d2f] [&>pre]:p-3 [&>pre]:rounded-[8px] [&>pre]:overflow-x-auto [&>pre]:text-[#f3b958] [&>code]:bg-[#252d2f] [&>code]:px-1.5 [&>code]:py-0.5 [&>code]:rounded-[4px] [&>code]:text-[#f3b958] [&>a]:text-[#64c4ff] [&>a]:underline [&_img]:rounded-[8px] [&_img]:max-w-full"
            />
          ) : activeTab === 'dependencies' ? (
            <div className="space-y-2.5">
              {details?.dependencies && details.dependencies.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {details.dependencies.map((dep, idx) => {
                    const isActive = dep.installed && dep.enabled;
                    const isDisabled = dep.installed && !dep.enabled;
                    const dotColor = isActive ? '#4bc292' : isDisabled ? '#fda200' : '#fe5f55';
                    const isBusy = busyDepName === dep.name;

                    return (
                      <div
                        key={idx}
                        className="bal-card px-3 py-2.5 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-[9px] h-[9px] rounded-[2px] shrink-0"
                            style={{ backgroundColor: dotColor }}
                          />
                          <div className="min-w-0">
                            <div className="text-[17px] text-white truncate">{dep.name}</div>
                            <div className="text-[16px] text-[#9eb1b4] truncate">
                              {isActive
                                ? 'Installed & active'
                                : isDisabled
                                ? 'Installed (off)'
                                : 'Missing'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isActive ? (
                            <span className="h-[24px] px-2 rounded-[5px] bg-[#2d4742] text-[#58d4a2] inline-flex items-center text-[16px]">
                              Active
                            </span>
                          ) : onResolveDependency ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDepAction(dep.name)}
                                disabled={Boolean(busyDepName)}
                                className={`bal-btn h-[24px] px-2.5 text-[16px] ${
                                  isDisabled ? 'bal-btn-orange-sm' : 'bal-btn-green'
                                }`}
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : isDisabled ? (
                                  'Enable'
                                ) : (
                                  'Install'
                                )}
                              </button>
                              {!isDisabled && onFindInBrowse && (
                                <button
                                  type="button"
                                  title={`Search "${dep.name}" in Browse`}
                                  onClick={() => {
                                    onFindInBrowse(dep.name);
                                    onClose();
                                  }}
                                  className="bal-btn bal-btn-quiet w-[24px] h-[24px] p-0"
                                >
                                  <Search className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          ) : (
                            <span
                              className="h-[24px] px-2 rounded-[5px] text-white inline-flex items-center text-[16px]"
                              style={{ backgroundColor: dotColor }}
                            >
                              {isDisabled ? 'Disabled' : 'Missing'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[16px] text-[#9eb1b4] py-10 text-center">
                  No external dependencies declared.
                </p>
              )}
            </div>
          ) : (
            <div className="bal-tray px-3 py-2.5 flex flex-col gap-1.5 text-[16px] text-[#dce4e6]">
              {details?.files && details.files.length > 0 ? (
                details.files.map((file, idx) => (
                  <div key={idx} className="flex items-center gap-2 py-0.5">
                    <FileText className="w-3.5 h-3.5 text-[#9eb1b4] shrink-0" />
                    <span className="truncate">{file}</span>
                  </div>
                ))
              ) : (
                <span className="text-[#9eb1b4]">No file listing available.</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
