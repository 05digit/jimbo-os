import type {
  CoreStatus,
  InstalledMod,
  ThunderstorePackage,
  UnifiedCatalogMod,
} from '../types';
import { isNewerVersion } from './categories';

export type DependencyAction =
  | { type: 'lovely'; label: string }
  | { type: 'steamodded'; label: string }
  | { type: 'enable'; modId: string; label: string }
  | { type: 'thunderstore'; pkg: ThunderstorePackage; label: string }
  | { type: 'url'; mod: UnifiedCatalogMod; label: string };

export interface DependencyPlan {
  actions: DependencyAction[];
  missingExternal: string[];
}

export function normalizeModMatchKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function parseDependencyToken(depStr: string): {
  fullName: string;
  name: string;
} {
  const cleaned = depStr
    .trim()
    .replace(/\s*\([^)]*\)\s*/g, '')
    .replace(/\s*(>=|<=|==|!=|>|<|~=).*$/g, '')
    .replace(/-\d+(\.\d+)*.*$/, '')
    .trim();
  const parts = cleaned.split('-');
  const name = parts.length >= 2 ? parts.slice(1).join('-') : cleaned;
  return {
    fullName: cleaned,
    name: name.trim(),
  };
}

function findInstalledModByToken(
  installedMods: InstalledMod[],
  depName: string
): InstalledMod | undefined {
  const lower = depName.toLowerCase();
  const exact = installedMods.find(
    (m) => m.id.toLowerCase() === lower || m.name.toLowerCase() === lower
  );
  if (exact) return exact;

  const loose = normalizeModMatchKey(depName);
  if (loose.length < 3) return undefined;
  return installedMods.find(
    (m) =>
      normalizeModMatchKey(m.id) === loose ||
      normalizeModMatchKey(m.name) === loose
  );
}

export function buildDependencyPlan(params: {
  targetName: string;
  dependencies?: string[];
  requiresSteamodded?: boolean;
  requiresTalisman?: boolean;
  catalogPackages: ThunderstorePackage[];
  gitHubMods: UnifiedCatalogMod[];
  installedMods: InstalledMod[];
  coreStatus: CoreStatus | null;
}): DependencyPlan {
  const {
    targetName,
    dependencies = [],
    requiresSteamodded = false,
    requiresTalisman = false,
    catalogPackages,
    gitHubMods,
    installedMods,
    coreStatus,
  } = params;

  const actions: DependencyAction[] = [];
  const missingExternal: string[] = [];
  const queuedKeys = new Set<string>();
  const visiting = new Set<string>([targetName.toLowerCase()]);

  const enqueueUnique = (key: string, action: DependencyAction) => {
    if (queuedKeys.has(key)) return;
    queuedKeys.add(key);
    actions.push(action);
  };

  const resolveSingle = (depToken: string) => {
    const parsed = parseDependencyToken(depToken);
    const depLower = parsed.name.toLowerCase();
    if (!depLower || depLower === 'balatro' || visiting.has(depLower)) return;
    visiting.add(depLower);

    // 1. Lovely injector
    const depLoose = normalizeModMatchKey(parsed.name);
    if (depLoose === 'lovely' || depLoose === 'lovelyinjector') {
      if (!coreStatus?.lovelyInstalled) {
        enqueueUnique('core:lovely', { type: 'lovely', label: 'Lovely Injector' });
      }
      return;
    }

    // 2. Steamodded framework
    if (depLower === 'steamodded' || depLower === 'smods') {
      const localSmods = installedMods.find((m) => m.isFramework);
      if (localSmods) {
        if (!localSmods.enabled) {
          enqueueUnique(`enable:${localSmods.id.toLowerCase()}`, {
            type: 'enable',
            modId: localSmods.id,
            label: localSmods.name,
          });
        }
      } else if (!coreStatus?.steamoddedInstalled) {
        enqueueUnique('core:steamodded', { type: 'steamodded', label: 'Steamodded' });
      }
      return;
    }

    // 3. Already installed locally?
    const localMatch = findInstalledModByToken(installedMods, parsed.name);
    if (localMatch) {
      if (!localMatch.enabled) {
        enqueueUnique(`enable:${localMatch.id.toLowerCase()}`, {
          type: 'enable',
          modId: localMatch.id,
          label: localMatch.name,
        });
      }
      return;
    }

    // 4. Thunderstore package match (prefer exact full_name match first)
    const tsMatch =
      catalogPackages.find(
        (p) => p.full_name.toLowerCase() === parsed.fullName.toLowerCase()
      ) || catalogPackages.find((p) => p.name.toLowerCase() === depLower);

    if (tsMatch) {
      const nestedDeps = tsMatch.versions?.[0]?.dependencies || [];
      for (const nd of nestedDeps) {
        resolveSingle(nd);
      }
      enqueueUnique(`ts:${tsMatch.full_name.toLowerCase()}`, {
        type: 'thunderstore',
        pkg: tsMatch,
        label: tsMatch.name,
      });
      return;
    }

    // 5. GitHub community catalog match (e.g. Talisman)
    const ghMatch = gitHubMods.find(
      (g) => g.name.toLowerCase() === depLower || g.id.toLowerCase() === depLower
    );
    if (ghMatch && ghMatch.downloadUrl) {
      if (ghMatch.requiresSteamodded) resolveSingle('Steamodded');
      if (ghMatch.requiresTalisman) resolveSingle('Talisman');
      for (const gd of ghMatch.dependencies || []) {
        resolveSingle(gd);
      }
      enqueueUnique(`gh:${ghMatch.id.toLowerCase()}`, {
        type: 'url',
        mod: ghMatch,
        label: ghMatch.name,
      });
      return;
    }

    // 6. Unresolved external dependency
    if (!missingExternal.includes(parsed.name)) {
      missingExternal.push(parsed.name);
    }
  };

  // Every modded Balatro setup needs Lovely + Steamodded unless installing Steamodded itself
  if (targetName.toLowerCase() !== 'steamodded' && targetName.toLowerCase() !== 'smods') {
    if (!coreStatus?.lovelyInstalled) {
      resolveSingle('Lovely');
    }
    if (requiresSteamodded) {
      resolveSingle('Steamodded');
    }
  }

  if (requiresTalisman) {
    resolveSingle('Talisman');
  }

  for (const dep of dependencies) {
    resolveSingle(dep);
  }

  return { actions, missingExternal };
}

/**
 * Find matching Thunderstore update for a locally installed non-framework mod.
 */
export function findCatalogUpdateForMod(
  mod: InstalledMod,
  packages: ThunderstorePackage[]
): ThunderstorePackage | null {
  if (mod.isFramework) return null;

  let pkg: ThunderstorePackage | undefined;

  if (mod.websiteUrl) {
    const m = mod.websiteUrl.match(/thunderstore\.io\/c\/balatro\/p\/([^/]+)\/([^/]+)/i);
    if (m) {
      const fullName = `${m[1]}-${m[2]}`.toLowerCase();
      pkg = packages.find((p) => p.full_name.toLowerCase() === fullName);
    }
  }

  if (!pkg) {
    const nameLower = mod.name.toLowerCase();
    const idLower = mod.id.toLowerCase();
    pkg = packages.find(
      (p) => p.name.toLowerCase() === nameLower || p.name.toLowerCase() === idLower
    );

    if (!pkg) {
      const nameLoose = normalizeModMatchKey(mod.name);
      const idLoose = normalizeModMatchKey(mod.id);
      if (nameLoose.length >= 3 || idLoose.length >= 3) {
        pkg = packages.find((p) => {
          const pkgLoose = normalizeModMatchKey(p.name);
          return (
            (nameLoose.length >= 3 && pkgLoose === nameLoose) ||
            (idLoose.length >= 3 && pkgLoose === idLoose)
          );
        });
      }
    }
  }

  if (!pkg) return null;
  const latestVer = pkg.versions?.[0]?.version_number;
  if (!latestVer) return null;

  return isNewerVersion(latestVer, mod.version) ? pkg : null;
}

export interface InstalledDependencyIssue {
  name: string;
  status: 'missing' | 'disabled';
}

/**
 * Inspects an active non-framework mod's declared dependencies and reports
 * any missing or disabled dependencies relative to the current Mods state.
 */
export function getInstalledModDependencyIssues(
  mod: InstalledMod,
  installedMods: InstalledMod[],
  coreStatus: CoreStatus | null
): InstalledDependencyIssue[] {
  if (mod.isFramework || !mod.enabled || !mod.dependencies || mod.dependencies.length === 0) {
    return [];
  }

  const issues: InstalledDependencyIssue[] = [];
  const seen = new Set<string>();
  const modIdLower = mod.id.toLowerCase();
  const modNameLower = mod.name.toLowerCase();

  for (const rawDep of mod.dependencies) {
    const { name } = parseDependencyToken(rawDep);
    const depLower = name.toLowerCase();
    if (
      !depLower ||
      depLower === 'balatro' ||
      depLower === modIdLower ||
      depLower === modNameLower ||
      seen.has(depLower)
    ) {
      continue;
    }
    seen.add(depLower);

    const depLoose = normalizeModMatchKey(name);
    if (depLoose === 'lovely' || depLoose === 'lovelyinjector') {
      if (!coreStatus?.lovelyInstalled) {
        issues.push({ name: 'Lovely', status: 'missing' });
      }
      continue;
    }

    if (depLower === 'steamodded' || depLower === 'smods') {
      const localSmods = installedMods.find((m) => m.isFramework);
      if (localSmods) {
        if (!localSmods.enabled) {
          issues.push({ name: 'Steamodded', status: 'disabled' });
        }
      } else if (!coreStatus?.steamoddedInstalled) {
        issues.push({ name: 'Steamodded', status: 'missing' });
      }
      continue;
    }

    const localMatch = findInstalledModByToken(installedMods, name);
    if (localMatch) {
      if (!localMatch.enabled) {
        issues.push({ name: localMatch.name, status: 'disabled' });
      }
    } else {
      issues.push({ name, status: 'missing' });
    }
  }

  return issues;
}

/**
 * Parses a pasted JimboOS Mod List or newline-separated mod list into clean
 * deduplicated mod names suitable for catalog resolution and installation.
 */
export function parseModListText(rawText: string): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const rawLine of rawText.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Skip section headers emitted by Copy Mod List
    if (
      /^(JimboOS|Balatro)\s+Mod\s+List\b/i.test(trimmed) ||
      /^(Active|Disabled|Enabled|Inactive|Mods)\s*(\(\d+\))?\s*:?$/i.test(trimmed) ||
      /^(Steamodded|Lovely)\s+v?\S+.*$/i.test(trimmed) ||
      /^=+$/.test(trimmed) ||
      /^-+$/.test(trimmed)
    ) {
      continue;
    }

    // Strip bullet/numbering prefixes, trailing URL/author annotations, and trailing version numbers
    let candidate = trimmed
      .replace(/^[-*•]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
      .replace(/\s*\(https?:\/\/[^)]+\)\s*$/i, '')
      .replace(/\s+https?:\/\/\S+\s*$/i, '')
      .replace(/\s*\(by\s+[^)]+\)\s*$/i, '')
      .replace(/\s+\[?v?\d+\.\d+[^\]]*\]?\s*$/i, '')
      .replace(/\s+v\d+\S*\s*$/i, '')
      .trim();

    if (!candidate) continue;
    const key = candidate.toLowerCase();
    if (key === 'none' || key === 'n/a' || seen.has(key)) continue;

    seen.add(key);
    result.push(candidate);
  }

  return result;
}
