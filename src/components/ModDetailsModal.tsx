import React, { useState, useEffect, useMemo } from 'react';
import { X, ExternalLink, Trash2, Loader2, FileText, ArrowDownToLine, FolderOpen } from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { jimboService } from '../services/api';
import type { ModDetails, ThunderstorePackage } from '../types';
import { JokerFallback } from './JokerFallback';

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
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'style'],
    ALLOW_DATA_ATTR: false,
  });

  // Enforce safe external links (https/http only + target=_blank + rel=noopener noreferrer)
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
  onClose: () => void;
  onToggleMod?: (modId: string, enable: boolean) => Promise<void>;
  onDeleteMod?: (modId: string) => Promise<boolean | void>;
  onInstallPackage?: (pkg: ThunderstorePackage) => Promise<void>;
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
  }) => Promise<void>;
  onRefresh?: () => Promise<void>;
}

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
  onClose,
  onToggleMod,
  onDeleteMod,
  onInstallPackage,
  onInstallFromUrl,
  onRefresh,
}) => {
  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState<ModDetails | null>(null);
  const [activeTab, setActiveTab] = useState<'readme' | 'dependencies' | 'files'>('readme');
  const [isInstalling, setIsInstalling] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!modId) return;

    let mounted = true;
    setLoading(true);

    const loadDetails = async () => {
      try {
        const data = await jimboService.getModDetails({
          modId,
          source,
          owner,
          name: name || modId,
        });
        if (mounted) {
          setDetails(data);
        }
      } catch (err) {
        console.error('Failed to load mod details:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadDetails();
    return () => {
      mounted = false;
    };
  }, [modId, source, owner, name]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!modId) return null;

  const handleToggle = async () => {
    if (!details || !onToggleMod) return;
    setIsToggling(true);
    try {
      await onToggleMod(details.id, !details.isEnabled);
      setDetails({ ...details, isEnabled: !details.isEnabled });
      if (onRefresh) await onRefresh();
    } finally {
      setIsToggling(false);
    }
  };

  const handleDelete = async () => {
    if (!details || !onDeleteMod) return;
    setIsDeleting(true);
    try {
      const deleted = await onDeleteMod(details.id);
      if (deleted !== false) {
        setDetails({ ...details, isInstalled: false, isEnabled: false });
        if (onRefresh) await onRefresh();
        onClose();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleInstall = async () => {
    if (!details) return;
    setIsInstalling(true);
    try {
      if (rawPackage && onInstallPackage) {
        await onInstallPackage(rawPackage);
      } else if (downloadUrl && onInstallFromUrl) {
        await onInstallFromUrl({
          url: downloadUrl,
          name: details.name || modId,
          author: details.author,
          version: details.version,
          description: details.description,
          repoUrl: repoUrl || details.websiteUrl,
          dependencies,
          requiresSteamodded,
          requiresTalisman,
        });
      } else {
        return;
      }
      setDetails({ ...details, isInstalled: true, isEnabled: true });
      if (onRefresh) await onRefresh();
    } finally {
      setIsInstalling(false);
    }
  };

  const renderedContent = useMemo(() => {
    if (details?.readmeHtml) {
      return sanitizeModHtml(details.readmeHtml);
    }
    if (details?.readmeMarkdown) {
      const parsed = marked.parse(details.readmeMarkdown, { async: false }) as string;
      return sanitizeModHtml(parsed);
    }
    if (details?.description) {
      return `<p class="text-white/80 leading-relaxed text-sm">${escapeHtml(details.description)}</p>`;
    }
    return '<p class="text-white/40 italic">No documentation provided by the author.</p>';
  }, [details]);

  const formatDownloads = (num?: number) => {
    if (!num) return '0';
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      {/* Modal Surface */}
      <div
        className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-xl bg-[#1e2529] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Section */}
        <div className="p-5 border-b border-white/[0.08] bg-[#161b1e]/90 flex items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            {/* Thumbnail */}
            <div className="w-16 h-16 rounded-lg bg-black/40 border border-white/10 shrink-0 overflow-hidden flex items-center justify-center">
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

            {/* Title & Metadata */}
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-semibold text-white tracking-tight break-words">
                  {details?.name || name || modId}
                </h2>

                {/* Source Badge */}
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-black/30 border border-white/10 text-white/70 uppercase">
                  {source}
                </span>

                {/* Status Badge */}
                {details?.isInstalled ? (
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                      details.isEnabled
                        ? 'bg-[#4bc292]/15 text-[#4bc292] border-[#4bc292]/30'
                        : 'bg-black/30 text-white/50 border-white/10'
                    }`}
                  >
                    {details.isEnabled ? 'Active' : 'Disabled'}
                  </span>
                ) : (
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-black/30 text-white/40 border border-white/10">
                    Not Installed
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 mt-1 text-xs text-white/50 font-sans">
                <span>by <strong className="text-white/80">{details?.author || owner || 'Community'}</strong></span>
                <span>•</span>
                <span className="font-mono text-[11px] text-white/70">
                  v{details?.version || '1.0.0'}
                </span>
                {details?.downloads !== undefined && details.downloads > 0 && (
                  <>
                    <span>•</span>
                    <span>↓ {formatDownloads(details.downloads)}</span>
                  </>
                )}
                {details?.rating !== undefined && details.rating > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-[#f3b958]">★ {details.rating}</span>
                  </>
                )}
              </div>

              {details?.description && (
                <p className="text-xs text-white/70 mt-2 line-clamp-2 leading-relaxed">
                  {details.description}
                </p>
              )}
            </div>
          </div>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/40 hover:text-white bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar: Sub-tabs and Actions */}
        <div className="px-5 py-2.5 border-b border-white/[0.08] bg-[#1a2024] flex flex-wrap items-center justify-between gap-3">
          {/* Navigation Sub-Tabs */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab('readme')}
              className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === 'readme'
                  ? 'bg-white/15 text-white'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              Guide
            </button>
            <button
              onClick={() => setActiveTab('dependencies')}
              className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'dependencies'
                  ? 'bg-white/15 text-white'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              Dependencies
              {details?.dependencies && details.dependencies.length > 0 && (
                <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-black/30">
                  {details.dependencies.length}
                </span>
              )}
            </button>
            {details?.isInstalled && details.files && details.files.length > 0 && (
              <button
                onClick={() => setActiveTab('files')}
                className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'files'
                    ? 'bg-white/15 text-white'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                Files
                <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-black/30">
                  {details.files.length}
                </span>
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {details?.isInstalled && (
              <button
                type="button"
                onClick={() => jimboService.openModFolder(details.id)}
                title="Open mod folder in Finder"
                className="px-3 py-1.5 text-xs rounded-lg font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-white/60" />
                <span>Open Folder</span>
              </button>
            )}

            {(details?.websiteUrl || repoUrl) && (
              <a
                href={details?.websiteUrl || repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs rounded-lg font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 flex items-center gap-1 transition-colors"
              >
                <span>External Link</span>
                <ExternalLink className="w-3 h-3 text-white/50" />
              </a>
            )}

            {details?.isInstalled ? (
              <>
                <button
                  onClick={handleToggle}
                  disabled={isToggling}
                  className={`btn-tactile px-3.5 py-1.5 text-xs rounded-lg font-balatro tracking-wide cursor-pointer ${
                    details.isEnabled
                      ? 'bg-[#26353f] hover:bg-[#314552] text-white border-[#4f687a]'
                      : 'bg-[#4bc292] hover:bg-[#43b284] text-[#0a2016] border-[#267353]'
                  }`}
                >
                  {isToggling ? 'Updating...' : details.isEnabled ? 'Disable' : 'Enable'}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="p-1.5 rounded-lg text-white/30 hover:text-[#fe5f55] hover:bg-[#fe5f55]/10 transition-colors cursor-pointer"
                  title="Delete mod"
                >
                  {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                </button>
              </>
            ) : (
              ((rawPackage && onInstallPackage) || (downloadUrl && onInstallFromUrl)) && (
                <button
                  onClick={handleInstall}
                  disabled={isInstalling}
                  className="btn-tactile px-3.5 py-1.5 text-sm rounded-lg font-balatro font-bold text-[#0a2016] bg-[#4bc292] hover:bg-[#43b284] border-[#267353] shadow-[0_2px_0_#267353] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isInstalling ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Installing...
                    </>
                  ) : (
                    <>
                      <ArrowDownToLine className="w-3.5 h-3.5" /> Install
                    </>
                  )}
                </button>
              )
            )}
          </div>
        </div>

        {/* Modal Content Body */}
        <div className="flex-1 overflow-y-auto p-6 min-h-[260px] bg-[#161b1e]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-2 text-white/50">
              <Loader2 className="w-6 h-6 animate-spin text-[#4bc292]" />
              <p className="text-xs">Loading mod details...</p>
            </div>
          ) : activeTab === 'readme' ? (
            <div className="prose prose-invert max-w-none text-white/85 text-sm leading-relaxed">
              <div
                dangerouslySetInnerHTML={{ __html: renderedContent as string }}
                className="space-y-4 [&>h1]:text-lg [&>h1]:font-semibold [&>h1]:text-white [&>h1]:border-b [&>h1]:border-white/10 [&>h1]:pb-2 [&>h2]:text-base [&>h2]:font-semibold [&>h2]:text-white/95 [&>h3]:text-sm [&>h3]:font-medium [&>p]:text-white/80 [&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5 [&>pre]:bg-black/40 [&>pre]:p-3 [&>pre]:rounded-lg [&>pre]:border [&>pre]:border-white/10 [&>code]:bg-black/30 [&>code]:px-1 [&>code]:py-0.5 [&>code]:rounded [&>code]:text-[#f3b958] [&>a]:text-[#009dff] [&>a]:underline"
              />
            </div>
          ) : activeTab === 'dependencies' ? (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider">
                Dependencies & Frameworks
              </h3>
              {details?.dependencies && details.dependencies.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {details.dependencies.map((dep, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-white/10 bg-black/25 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            dep.installed ? 'bg-[#4bc292]' : 'bg-[#fe5f55]'
                          }`}
                        />
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-white">{dep.name}</span>
                          <span className="text-[11px] text-white/40">
                            {dep.installed
                              ? dep.enabled
                                ? 'Installed & Active'
                                : 'Installed (Disabled)'
                              : 'Not installed'}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                          dep.installed && dep.enabled
                            ? 'bg-[#4bc292]/10 text-[#4bc292] border-[#4bc292]/30'
                            : dep.installed
                            ? 'bg-[#f3b958]/10 text-[#f3b958] border-[#f3b958]/30'
                            : 'bg-[#fe5f55]/10 text-[#fe5f55] border-[#fe5f55]/30'
                        }`}
                      >
                        {dep.installed && dep.enabled ? 'Active' : dep.installed ? 'Disabled' : 'Missing'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/40 py-8 text-center">
                  This mod does not declare any external dependencies.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-2">
                Package Contents
              </h3>
              <div className="p-3 rounded-lg bg-black/30 border border-white/10 font-mono text-xs text-white/70 space-y-1">
                {details?.files && details.files.length > 0 ? (
                  details.files.map((file, idx) => (
                    <div key={idx} className="flex items-center gap-2 py-0.5">
                      <FileText className="w-3.5 h-3.5 text-white/40" />
                      <span>{file}</span>
                    </div>
                  ))
                ) : (
                  <span className="text-white/40">No file listing available.</span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
