import { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import type { Language, Sheet, SheetCategory } from '../types/project';
import { t } from '../i18n';

interface Props {
  sheets: Sheet[];
  lang: Language;
  onClose: () => void;
  onOpenSheet: (sheetId: string) => void;
}

const CAT_COLORS: Record<SheetCategory, string> = {
  world: '#a855f7',
  character: '#f5b44b',
  item: '#38bdf8',
  location: '#10b981',
  lore: '#f97316',
};

export function QuickReferenceDrawer({ sheets, lang, onClose, onOpenSheet }: Props) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | SheetCategory>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sheets.filter((s) => {
      if (cat !== 'all' && s.category !== cat) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.tags.some((tg) => tg.toLowerCase().includes(q))
      );
    });
  }, [sheets, query, cat]);

  return (
    <aside className="ref-drawer">
      <div className="pane-left-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
          <BookOpen size={15} color="var(--accent)" />
          <span>{t(lang, 'ref_title')}</span>
        </div>
        <button className="btn btn-ghost btn-icon" onClick={onClose} title={t(lang, 'action_close')}>
          <X size={15} />
        </button>
      </div>
      <div style={{ padding: 10, borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ position: 'relative' }}>
          <Search size={13} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--text-dim)' }} />
          <input
            className="input"
            style={{ paddingLeft: 28 }}
            placeholder={t(lang, 'action_search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="select" value={cat} onChange={(e) => setCat(e.target.value as 'all' | SheetCategory)}>
          <option value="all">{t(lang, 'sheet_all')}</option>
          <option value="world">{t(lang, 'sheet_world')}</option>
          <option value="character">{t(lang, 'sheet_character')}</option>
          <option value="item">{t(lang, 'sheet_item')}</option>
          <option value="location">{t(lang, 'sheet_location')}</option>
          <option value="lore">{t(lang, 'sheet_lore')}</option>
        </select>
      </div>
      <div className="pane-list" style={{ padding: 10, gap: 8 }}>
        {filtered.length === 0 ? (
          <div style={{ color: 'var(--text-dim)', padding: 12, textAlign: 'center' }}>{t(lang, 'ref_empty')}</div>
        ) : (
          filtered.map((s) => (
            <div
              key={s.id}
              onClick={() => onOpenSheet(s.id)}
              style={{
                background: 'var(--bg-panel)',
                border: '1px solid var(--border)',
                borderLeft: `3px solid ${s.color || CAT_COLORS[s.category]}`,
                borderRadius: 7,
                padding: '9px 10px',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <strong style={{ fontSize: 13 }}>{s.name}</strong>
                <span className="badge" style={{ fontSize: 9.5 }}>
                  {t(lang, `cat_badge_${s.category}` as const)}
                </span>
              </div>
              {s.subtitle && (
                <div style={{ fontSize: 11.5, color: 'var(--accent)', marginTop: 2 }}>{s.subtitle}</div>
              )}
              {s.summary && (
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--text-muted)',
                    marginTop: 5,
                    lineHeight: 1.4,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {s.summary}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
