import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Globe, MapPin, Package, ScrollText, User } from 'lucide-react';
import type { Language, Sheet, SheetCategory } from '../types/project';
import { getSheetFields, t } from '../i18n';

const CAT_COLORS: Record<SheetCategory, string> = {
  world: '#a855f7',
  character: '#f5b44b',
  item: '#38bdf8',
  location: '#10b981',
  lore: '#f97316',
};

function CatIcon({ cat, size = 18 }: { cat: SheetCategory; size?: number }) {
  if (cat === 'world') return <Globe size={size} />;
  if (cat === 'character') return <User size={size} />;
  if (cat === 'item') return <Package size={size} />;
  if (cat === 'location') return <MapPin size={size} />;
  return <ScrollText size={size} />;
}

export interface EntityHoverState {
  sheet: Sheet;
  anchor: { x: number; y: number };
}

export function useEntityHover() {
  const [hovered, setHovered] = useState<EntityHoverState | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const showHover = useCallback((sheet: Sheet, x: number, y: number) => {
    cancelClose();
    setHovered((prev) =>
      prev && prev.sheet.id === sheet.id ? prev : { sheet, anchor: { x, y } }
    );
  }, [cancelClose]);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      setHovered(null);
      closeTimerRef.current = null;
    }, 180);
  }, [cancelClose]);

  const clearHover = useCallback(() => {
    cancelClose();
    setHovered(null);
  }, [cancelClose]);

  useEffect(() => () => cancelClose(), [cancelClose]);

  return { hovered, showHover, scheduleClose, cancelClose, clearHover };
}

interface Props {
  sheet: Sheet;
  anchor: { x: number; y: number };
  lang: Language;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onOpenSheet: (sheetId: string) => void;
}

export function EntityHoverCard({
  sheet,
  anchor,
  lang,
  onMouseEnter,
  onMouseLeave,
  onOpenSheet,
}: Props) {
  const accent = sheet.color || CAT_COLORS[sheet.category];
  const cardW = 292;
  const estH = 260;
  const left = Math.max(12, Math.min(anchor.x + 10, window.innerWidth - cardW - 12));
  const top = anchor.y + 16 + estH > window.innerHeight
    ? Math.max(12, anchor.y - estH - 12)
    : Math.max(12, anchor.y + 14);

  const fieldDefs = getSheetFields(lang, sheet.category);
  const rows: { label: string; value: string }[] = [];
  for (const f of fieldDefs) {
    const val = (sheet.fields[f.key] || '').trim();
    if (val) rows.push({ label: f.label, value: val });
    if (rows.length >= 4) break;
  }
  if (rows.length < 4) {
    for (const cf of sheet.customFields) {
      if (cf.key.trim() && cf.value.trim()) rows.push({ label: cf.key.trim(), value: cf.value.trim() });
      if (rows.length >= 4) break;
    }
  }

  return (
    <div
      className="entity-hover-card"
      style={{ left, top, borderTopColor: accent, borderTopWidth: 3 }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <div
          style={{
            width: 56,
            height: 70,
            borderRadius: 8,
            overflow: 'hidden',
            border: `1.5px solid ${accent}`,
            background: 'var(--bg-elev)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            color: accent,
          }}
        >
          {sheet.image ? (
            <img
              src={sheet.image}
              alt={sheet.name}
              style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'rgba(0,0,0,0.14)' }}
            />
          ) : (
            <CatIcon cat={sheet.category} size={22} />
          )}
        </div>
        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge" style={{ fontSize: 9.5, padding: '1px 6px', color: accent, borderColor: `${accent}55` }}>
              {t(lang, `cat_badge_${sheet.category}` as const)}
            </span>
          </div>
          <strong style={{ fontSize: 14, lineHeight: 1.25 }}>{sheet.name}</strong>
          {sheet.subtitle && (
            <span style={{ fontSize: 11.5, color: accent, fontWeight: 500 }}>{sheet.subtitle}</span>
          )}
        </div>
      </div>

      {sheet.summary && (
        <div
          style={{
            fontSize: 12,
            color: 'var(--text-muted)',
            lineHeight: 1.45,
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {sheet.summary}
        </div>
      )}

      {rows.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, borderTop: '1px solid var(--border)', paddingTop: 7 }}>
          {rows.map((r, i) => (
            <div key={i} style={{ display: 'flex', gap: 6, fontSize: 11.5, lineHeight: 1.35 }}>
              <span style={{ color: 'var(--text-dim)', flexShrink: 0 }}>{r.label}:</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.value}</span>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        className="btn btn-sm btn-primary"
        style={{ width: '100%', justifyContent: 'center', marginTop: 2 }}
        onClick={() => onOpenSheet(sheet.id)}
      >
        {t(lang, 'hover_moreInfo')} <ArrowUpRight size={13} />
      </button>
    </div>
  );
}
