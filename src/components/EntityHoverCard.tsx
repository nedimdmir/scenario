import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Globe, MapPin, Package, ScrollText, User } from 'lucide-react';
import type { Language, Sheet, SheetCategory } from '../types/project';
import { getSheetFields, t } from '../i18n';

const CAT_COLORS: Record<SheetCategory, string> = {
  world: '#a855f7',
  character: '#dfa03f',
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

export interface AnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface EntityHoverState {
  sheet: Sheet;
  anchor: AnchorRect;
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

  const showHover = useCallback((sheet: Sheet, rect: AnchorRect) => {
    cancelClose();
    const nextAnchor: AnchorRect = {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    };
    setHovered((prev) => {
      if (
        prev &&
        prev.sheet.id === sheet.id &&
        Math.abs(prev.anchor.left - nextAnchor.left) <= 4 &&
        Math.abs(prev.anchor.top - nextAnchor.top) <= 4
      ) {
        return prev;
      }
      return { sheet, anchor: nextAnchor };
    });
  }, [cancelClose]);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      setHovered(null);
      closeTimerRef.current = null;
    }, 170);
  }, [cancelClose]);

  const clearHover = useCallback(() => {
    cancelClose();
    setHovered(null);
  }, [cancelClose]);

  useEffect(() => {
    if (!hovered) return;
    const dismiss = () => clearHover();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clearHover();
    };
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('keydown', onKey);
    };
  }, [hovered, clearHover]);

  useEffect(() => () => cancelClose(), [cancelClose]);

  return { hovered, showHover, scheduleClose, cancelClose, clearHover };
}

interface Props {
  sheet: Sheet;
  anchor: AnchorRect;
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
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({
    left: Math.max(12, anchor.left),
    top: Math.max(12, anchor.bottom + 8),
  });

  useLayoutEffect(() => {
    const el = cardRef.current;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const cardW = el ? el.getBoundingClientRect().width : 292;
    const cardH = el ? el.getBoundingClientRect().height : 220;
    let top = anchor.bottom + 8;
    if (top + cardH > vh - 12) {
      top = anchor.top - cardH - 8;
    }
    top = Math.max(12, Math.min(top, vh - cardH - 12));
    const left = Math.max(12, Math.min(anchor.left, vw - cardW - 12));
    setPos({ left: Math.round(left), top: Math.round(top) });
  }, [anchor, sheet.id]);

  const accent = sheet.color || CAT_COLORS[sheet.category];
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

  return createPortal(
    <div
      ref={cardRef}
      className="entity-hover-card"
      style={{ left: pos.left, top: pos.top, borderTopColor: accent, borderTopWidth: 3 }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <div
          style={{
            width: 52,
            height: 65,
            borderRadius: 6,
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
            <CatIcon cat={sheet.category} size={20} />
          )}
        </div>
        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge" style={{ fontSize: 9.5, padding: '1px 6px', color: accent, borderColor: `${accent}55` }}>
              {t(lang, `cat_badge_${sheet.category}` as const)}
            </span>
          </div>
          <strong style={{ fontSize: 13.5, lineHeight: 1.25 }}>{sheet.name}</strong>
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
    </div>,
    document.body
  );
}
