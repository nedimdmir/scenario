import type { EntityReport, EntityUsage, Project, Sheet } from '../types/project.ts';

function decodeBasicEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function escapeHtmlBasic(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isRichHtml(raw: string): boolean {
  return /<(p|div|h[1-3]|blockquote|ul|ol|li|span|font|br|strong|em|b|i|u|s|hr)[\s>/]/i.test(raw || '');
}

export function stripHtml(input: string): string {
  if (!input) return '';
  const withBreaks = String(input)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n***\n')
    .replace(/<\/(p|div|h[1-6]|blockquote|li)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return decodeBasicEntities(withBreaks)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const ALLOWED_TAGS = new Set([
  'p', 'div', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'strike',
  'span', 'font', 'h1', 'h2', 'h3', 'blockquote', 'ul', 'ol', 'li', 'hr',
]);

const ALLOWED_STYLES = new Set([
  'text-align', 'color', 'background-color', 'font-family', 'font-size',
  'font-weight', 'font-style', 'text-decoration', 'line-height',
  'padding', 'padding-left', 'margin-left', 'border-left', 'border-radius',
]);

export function sanitizeRichHtml(html: string): string {
  if (!html) return '';
  // Drop dangerous blocks completely
  let cleaned = String(html)
    .replace(/<(script|iframe|object|embed|style|svg|math)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|style|link|meta)[^>]*\/?>/gi, '');

  // Sanitize remaining tags & attributes via allowlist
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (full.startsWith('</')) return `</${tag}>`;

    const safeAttrs: string[] = [];
    // Keep safe style declarations only
    const styleMatch = rawAttrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (styleMatch) {
      const styleRaw = styleMatch[1] ?? styleMatch[2] ?? '';
      const kept = styleRaw
        .split(';')
        .map((pair) => pair.trim())
        .filter(Boolean)
        .map((pair) => {
          const idx = pair.indexOf(':');
          if (idx <= 0) return '';
          const prop = pair.slice(0, idx).trim().toLowerCase();
          const val = pair.slice(idx + 1).trim();
          if (!ALLOWED_STYLES.has(prop)) return '';
          if (/url\s*\(|expression|javascript:/i.test(val)) return '';
          return `${prop}: ${val}`;
        })
        .filter(Boolean);
      if (kept.length > 0) safeAttrs.push(`style="${escapeHtmlBasic(kept.join('; '))}"`);
    }

    // Legacy <font color="..." face="..." size="..."> support from execCommand
    if (tag === 'font') {
      const colorM = rawAttrs.match(/\bcolor\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const faceM = rawAttrs.match(/\bface\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const sizeM = rawAttrs.match(/\bsize\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      if (colorM) safeAttrs.push(`color="${escapeHtmlBasic(colorM[1] ?? colorM[2] ?? '')}"`);
      if (faceM) safeAttrs.push(`face="${escapeHtmlBasic(faceM[1] ?? faceM[2] ?? '')}"`);
      if (sizeM) safeAttrs.push(`size="${escapeHtmlBasic(sizeM[1] ?? sizeM[2] ?? '')}"`);
    }

    const alignM = rawAttrs.match(/\balign\s*=\s*(?:"(left|center|right|justify)"|'(left|center|right|justify)')/i);
    if (alignM) safeAttrs.push(`align="${(alignM[1] ?? alignM[2] ?? '').toLowerCase()}"`);

    if (tag === 'span') {
      const sheetIdM = rawAttrs.match(/\bdata-sheet-id\s*=\s*(?:"([a-zA-Z0-9_-]+)"|'([a-zA-Z0-9_-]+)')/i);
      if (sheetIdM) safeAttrs.push(`data-sheet-id="${sheetIdM[1] ?? sheetIdM[2]}"`);
    }

    if ((tag === 'p' || tag === 'div') && /\bdata-dialogue\s*=\s*(?:"true"|'true')/i.test(rawAttrs)) {
      safeAttrs.push('data-dialogue="true"');
    }

    const selfClose = tag === 'br' || tag === 'hr' ? ' /' : '';
    const attrStr = safeAttrs.length > 0 ? ' ' + safeAttrs.join(' ') : '';
    return `<${tag}${attrStr}${selfClose}>`;
  });

  return cleaned;
}

function inlineMdToHtml(s: string): string {
  return escapeHtmlBasic(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

export function markdownToRichHtml(raw: string): string {
  if (!raw || !raw.trim()) return '';
  if (isRichHtml(raw)) return sanitizeRichHtml(raw);
  return raw
    .split(/\n{2,}/)
    .map((chunk) => {
      const b = chunk.trim();
      if (!b) return '';
      if (b === '***' || b === '---') return '<p style="text-align: center">* * *</p>';
      if (b.startsWith('## ')) return `<h2>${inlineMdToHtml(b.slice(3))}</h2>`;
      if (b.startsWith('# ')) return `<h1>${inlineMdToHtml(b.slice(2))}</h1>`;
      if (b.startsWith('> ')) {
        return `<blockquote>${inlineMdToHtml(b.slice(2).replace(/\n> ?/g, ' '))}</blockquote>`;
      }
      return `<p>${inlineMdToHtml(b).replace(/\n/g, '<br />')}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

function normalizeForMatch(s: string): string {
  return s.toLocaleLowerCase('tr-TR');
}

function getEntityTokens(sheet: Sheet): string[] {
  const tokens = new Set<string>();
  const full = sheet.name.trim();
  if (full.length >= 2) tokens.add(normalizeForMatch(full));
  // Match significant secondary words (e.g. "Kaptan Deniz" -> also match "Deniz")
  const parts = full.split(/\s+/).filter((p) => p.length >= 3);
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    const first = parts[0];
    if (!['the', 'bir', 'dr.', 'mr.', 'ms.', 'st.'].includes(normalizeForMatch(first))) {
      tokens.add(normalizeForMatch(first));
    }
    tokens.add(normalizeForMatch(last));
  }
  return Array.from(tokens).sort((a, b) => b.length - a.length);
}

function extractSnippet(text: string, token: string): string {
  const lower = normalizeForMatch(text);
  const idx = lower.indexOf(token);
  if (idx < 0) return text.slice(0, 90);
  const start = Math.max(0, idx - 34);
  const end = Math.min(text.length, idx + token.length + 46);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

export function findEntityMatch(text: string, tokens: string[]): string | null {
  const lower = normalizeForMatch(text);
  for (const tok of tokens) {
    if (lower.includes(tok)) return tok;
  }
  return null;
}

const WORD_CHAR_RE = /[A-Za-z0-9ÇĞİÖŞÜçğıöşüÄÖÜäöüßÑñÉÈÀéèà]/;

function isBoundaryMatch(lower: string, idx: number, len: number): boolean {
  const before = idx > 0 ? lower[idx - 1] : '';
  const after = idx + len < lower.length ? lower[idx + len] : '';
  return !WORD_CHAR_RE.test(before) && !WORD_CHAR_RE.test(after);
}

const CAT_PRIORITY: Record<Sheet['category'], number> = {
  character: 0,
  item: 1,
  location: 2,
  world: 3,
  lore: 4,
};

export function findEntitiesInText(sheets: Sheet[], text: string): Sheet[] {
  if (!text || !text.trim()) return [];
  const lower = normalizeForMatch(text);
  const found: Sheet[] = [];
  for (const sheet of sheets) {
    const tokens = getEntityTokens(sheet);
    for (const tok of tokens) {
      let from = 0;
      let hit = false;
      while (from <= lower.length - tok.length) {
        const idx = lower.indexOf(tok, from);
        if (idx < 0) break;
        if (isBoundaryMatch(lower, idx, tok.length)) {
          hit = true;
          break;
        }
        from = idx + 1;
      }
      if (hit) {
        found.push(sheet);
        break;
      }
    }
  }
  return found.sort((a, b) => CAT_PRIORITY[a.category] - CAT_PRIORITY[b.category]);
}

export function findEntityMatchAtOffset(
  sheets: Sheet[],
  text: string,
  offset: number
): { sheet: Sheet; start: number; end: number } | null {
  if (!text || offset < 0 || offset > text.length) return null;
  const lower = normalizeForMatch(text);
  let best: { sheet: Sheet; start: number; end: number; len: number; prio: number } | null = null;
  for (const sheet of sheets) {
    const tokens = getEntityTokens(sheet);
    for (const tok of tokens) {
      let from = 0;
      while (from <= lower.length - tok.length) {
        const idx = lower.indexOf(tok, from);
        if (idx < 0) break;
        if (offset >= idx && offset <= idx + tok.length && isBoundaryMatch(lower, idx, tok.length)) {
          const prio = CAT_PRIORITY[sheet.category];
          if (!best || tok.length > best.len || (tok.length === best.len && prio < best.prio)) {
            best = { sheet, start: idx, end: idx + tok.length, len: tok.length, prio };
          }
          break;
        }
        from = idx + 1;
      }
    }
  }
  return best ? { sheet: best.sheet, start: best.start, end: best.end } : null;
}

export function findEntityAtOffset(sheets: Sheet[], text: string, offset: number): Sheet | null {
  return findEntityMatchAtOffset(sheets, text, offset)?.sheet ?? null;
}

export function analyzeEntityUsages(project: Project, sheet: Sheet): EntityReport {
  const tokens = getEntityTokens(sheet);
  if (tokens.length === 0) return { totalCount: 0, firstAppearance: null, usages: [] };
  const usages: EntityUsage[] = [];

  // 1. Screenplay blocks grouped with current scene heading
  let currentSceneHeading = 'Scene 1';
  let currentSceneIdx = 0;
  for (const b of project.script) {
    if (b.type === 'scene') {
      currentSceneIdx += 1;
      currentSceneHeading = b.text.trim() || `Scene ${currentSceneIdx}`;
    }
    const matched = findEntityMatch(b.text, tokens);
    if (matched) {
      usages.push({
        source: 'screenplay',
        targetId: b.id,
        sceneIndex: currentSceneIdx,
        title: `${currentSceneIdx}. ${currentSceneHeading}`,
        snippet: extractSnippet(b.text, matched),
      });
    }
  }

  // 2. Novel chapters (rich HTML or Markdown + POV/Location links)
  for (const ch of project.chapters) {
    const plain = stripHtml(ch.content || '');
    const matched = findEntityMatch(plain, tokens);
    if (matched) {
      usages.push({
        source: 'novel',
        targetId: ch.id,
        title: ch.title || 'Chapter',
        snippet: extractSnippet(plain.replace(/\n+/g, ' '), matched),
      });
    } else if (ch.povCharacterId === sheet.id || ch.locationId === sheet.id) {
      usages.push({
        source: 'novel',
        targetId: ch.id,
        title: ch.title || 'Chapter',
        snippet: ch.povCharacterId === sheet.id ? 'POV' : 'Location',
      });
    }
  }

  // 3. Storyboard panels
  for (const p of project.storyboard) {
    const combined = `${p.title} ${p.sceneRef} ${p.action} ${p.audio}`;
    const matched = findEntityMatch(combined, tokens);
    if (matched) {
      usages.push({
        source: 'storyboard',
        targetId: p.id,
        title: `#${p.shotNumber} ${p.title}`,
        snippet: extractSnippet(combined, matched),
      });
    }
  }

  return {
    totalCount: usages.length,
    firstAppearance: usages[0] ?? null,
    usages,
  };
}

export function findEntitySuggestions(sheets: Sheet[], query: string, limit = 8): Sheet[] {
  const q = normalizeForMatch(query.trim());
  if (!q) return sheets.slice(0, limit);
  const scored: { sheet: Sheet; score: number }[] = [];
  for (const s of sheets) {
    const name = normalizeForMatch(s.name);
    const sub = normalizeForMatch(s.subtitle || '');
    if (name.startsWith(q)) scored.push({ sheet: s, score: 3 });
    else if (name.split(/\s+/).some((w) => w.startsWith(q))) scored.push({ sheet: s, score: 2 });
    else if (name.includes(q) || sub.includes(q)) scored.push({ sheet: s, score: 1 });
  }
  scored.sort((a, b) => b.score - a.score || a.sheet.name.localeCompare(b.sheet.name));
  return scored.slice(0, limit).map((x) => x.sheet);
}

export function getProjectGenres(project: Pick<Project, 'genre' | 'genres'>): string[] {
  if (Array.isArray(project.genres) && project.genres.length > 0) {
    return project.genres.filter(Boolean);
  }
  return (project.genre || '')
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
}
