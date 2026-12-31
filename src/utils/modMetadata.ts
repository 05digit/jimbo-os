import fs from 'fs';
import path from 'path';

export interface ParsedLuaHeader {
  name?: string;
  author?: string;
  description?: string;
  version?: string;
  dependencies?: string[];
}

function parseBracketList(raw: string): string[] {
  const trimmed = raw.trim().replace(/^\[/, '').replace(/\]$/, '').trim();
  if (!trimmed) return [];
  return trimmed
    .split(',')
    .map((item) => item.trim().replace(/^['"]|['"]$/g, '').trim())
    .filter(Boolean);
}

/**
 * Parses a legacy Steamodded Lua comment header (e.g. `--- STEAMODDED HEADER`).
 */
export function parseSteamoddedLuaHeaderText(content: string): ParsedLuaHeader | null {
  if (!/---\s*STEAMODDED HEADER\b/i.test(content)) {
    return null;
  }

  const header: ParsedLuaHeader = {};
  const lines = content.split(/\r?\n/).slice(0, 40);

  for (const line of lines) {
    const match = line.match(/^---\s*([A-Z_]+)\s*:\s*(.+)$/);
    if (!match) continue;
    const key = match[1].toUpperCase();
    const val = match[2].trim();
    if (!val) continue;

    if (key === 'MOD_NAME' && !header.name) {
      header.name = val;
    } else if (key === 'MOD_AUTHOR' && !header.author) {
      const authors = parseBracketList(val);
      if (authors.length > 0) header.author = authors.join(', ');
    } else if (key === 'MOD_DESCRIPTION' && !header.description) {
      header.description = val;
    } else if (key === 'VERSION' && !header.version) {
      header.version = val;
    } else if (key === 'DEPENDENCIES' && !header.dependencies) {
      header.dependencies = parseBracketList(val);
    }
  }

  return Object.keys(header).length > 0 ? header : null;
}

/**
 * Reads top-level .lua files in a mod directory (first 4 KB each) looking for a legacy Steamodded header.
 */
export function readSteamoddedLuaHeader(modDir: string): ParsedLuaHeader | null {
  if (!fs.existsSync(modDir)) return null;
  let entries: string[] = [];
  try {
    entries = fs.readdirSync(modDir);
  } catch {
    return null;
  }

  const luaFiles = entries.filter((f) => f.toLowerCase().endsWith('.lua')).slice(0, 12);
  const buf = Buffer.alloc(4096);

  for (const fileName of luaFiles) {
    const full = path.join(modDir, fileName);
    let fd: number | null = null;
    try {
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      fd = fs.openSync(full, 'r');
      const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
      if (bytesRead <= 0) continue;
      const snippet = buf.toString('utf-8', 0, bytesRead);
      const parsed = parseSteamoddedLuaHeaderText(snippet);
      if (parsed) return parsed;
    } catch {
      continue;
    } finally {
      if (fd !== null) {
        try {
          fs.closeSync(fd);
        } catch {}
      }
    }
  }

  return null;
}
