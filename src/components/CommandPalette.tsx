import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Clapperboard, Film, Kanban, Layers, Search, X } from 'lucide-react';
import type { Language, NavSection, Project } from '../types/project';
import { t } from '../i18n';

interface Props {
  project: Project;
  lang: Language;
  onClose: () => void;
  onNavigate: (sec: NavSection) => void;
  onOpenSheet: (sheetId: string) => void;
}

interface Item {
  id: string;
  label: string;
  sub: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({ project, lang, onClose, onNavigate, onOpenSheet }: Props) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const items = useMemo<Item[]>(() => {
    const list: Item[] = [
      { id: 'nav_screenplay', label: t(lang, 'nav_screenplay'), sub: 'View', icon: <Clapperboard size={14} />, run: () => onNavigate('screenplay') },
      { id: 'nav_novel', label: t(lang, 'nav_novel'), sub: 'View', icon: <BookOpen size={14} />, run: () => onNavigate('novel') },
      { id: 'nav_storyboard', label: t(lang, 'nav_storyboard'), sub: 'View', icon: <Film size={14} />, run: () => onNavigate('storyboard') },
      { id: 'nav_sheets', label: t(lang, 'nav_sheets'), sub: 'View', icon: <Layers size={14} />, run: () => onNavigate('sheets') },
      { id: 'nav_cd', label: t(lang, 'nav_charDesigner'), sub: 'View', icon: <Layers size={14} />, run: () => onNavigate('characterDesigner') },
      { id: 'nav_plot', label: t(lang, 'nav_plot'), sub: 'View', icon: <Kanban size={14} />, run: () => onNavigate('plot') },
      ...project.script
        .filter((b) => b.type === 'scene' && b.text.trim())
        .map((s) => ({
          id: `sc_${s.id}`,
          label: s.text,
          sub: t(lang, 'nav_screenplay'),
          icon: <Clapperboard size={14} />,
          run: () => onNavigate('screenplay'),
        })),
      ...project.chapters.map((ch) => ({
        id: `ch_${ch.id}`,
        label: ch.title,
        sub: ch.part || t(lang, 'nav_novel'),
        icon: <BookOpen size={14} />,
        run: () => onNavigate('novel'),
      })),
      ...project.sheets.map((s) => ({
        id: `sh_${s.id}`,
        label: s.name,
        sub: `${t(lang, `cat_badge_${s.category}` as const)} · ${s.subtitle}`,
        icon: <Layers size={14} />,
        run: () => onOpenSheet(s.id),
      })),
      ...project.storyboard.map((p) => ({
        id: `pan_${p.id}`,
        label: `#${p.shotNumber} ${p.title}`,
        sub: t(lang, 'nav_storyboard'),
        icon: <Film size={14} />,
        run: () => onNavigate('storyboard'),
      })),
    ];
    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 18);
    return list
      .filter((it) => it.label.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q))
      .slice(0, 20);
  }, [project, lang, query, onNavigate, onOpenSheet]);

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ alignItems: 'flex-start', paddingTop: 90 }}>
      <div className="modal-box" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
          <Search size={16} color="var(--accent)" />
          <input
            autoFocus
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: 15, color: 'var(--text)' }}
            placeholder={t(lang, 'cmd_placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={15} /></button>
        </div>
        <div style={{ maxHeight: 380, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {items.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-dim)' }}>{t(lang, 'cmd_empty')}</div>
          ) : (
            items.map((it) => (
              <button
                key={it.id}
                className="dropdown-item"
                style={{ padding: '9px 12px', justifyContent: 'space-between' }}
                onClick={() => {
                  it.run();
                  onClose();
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: 'var(--accent)' }}>{it.icon}</span>
                  <strong>{it.label}</strong>
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{it.sub}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
