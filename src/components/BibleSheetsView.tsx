import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Clapperboard,
  FileDown,
  Film,
  Globe,
  Link2,
  MapPin,
  Package,
  Palette,
  Plus,
  ScrollText,
  Search,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { EntityUsage, Language, Project, Sheet, SheetCategory } from '../types/project';
import { getSheetFields, t } from '../i18n';
import { analyzeEntityUsages } from '../utils/entityTracker';
import { pickImageFile } from '../utils/storage';

interface Props {
  project: Project;
  lang: Language;
  mode?: 'all' | 'characters';
  selectedSheetId: string | null;
  onSelectSheet: (id: string | null) => void;
  onChangeSheets: (sheets: Sheet[]) => void;
  onDesignCharacter: (sheetId: string) => void;
  onExportBibleDocx: () => void;
  onJumpToUsage: (usage: EntityUsage) => void;
}

const CATS: SheetCategory[] = ['world', 'character', 'item', 'location', 'lore'];

const CAT_COLORS: Record<SheetCategory, string> = {
  world: '#a855f7',
  character: '#f5b44b',
  item: '#38bdf8',
  location: '#10b981',
  lore: '#f97316',
};

const SHORT_FIELDS = new Set(['role', 'age', 'type', 'rarity', 'owner', 'region', 'origin']);

function CatIcon({ cat, size = 16 }: { cat: SheetCategory; size?: number }) {
  if (cat === 'world') return <Globe size={size} />;
  if (cat === 'character') return <User size={size} />;
  if (cat === 'item') return <Package size={size} />;
  if (cat === 'location') return <MapPin size={size} />;
  return <ScrollText size={size} />;
}

export function BibleSheetsView({
  project,
  lang,
  mode = 'all',
  selectedSheetId,
  onSelectSheet,
  onChangeSheets,
  onDesignCharacter,
  onExportBibleDocx,
  onJumpToUsage,
}: Props) {
  const isCharMode = mode === 'characters';
  const [filterCat, setFilterCat] = useState<'all' | SheetCategory>(isCharMode ? 'character' : 'all');
  const [search, setSearch] = useState('');
  const [linkPick, setLinkPick] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'details' | 'links' | 'usages'>('details');
  const [inspectorWidth, setInspectorWidth] = useState(390);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);

  const resizeRef = useRef<{ startX: number; startW: number } | null>(null);

  const effectiveCat: 'all' | SheetCategory = isCharMode ? 'character' : filterCat;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return project.sheets.filter((s) => {
      if (effectiveCat !== 'all' && s.category !== effectiveCat) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.tags.some((tg) => tg.toLowerCase().includes(q)) ||
        Object.values(s.fields).some((v) => v.toLowerCase().includes(q)) ||
        s.customFields.some((cf) => cf.key.toLowerCase().includes(q) || cf.value.toLowerCase().includes(q))
      );
    });
  }, [project.sheets, effectiveCat, search]);

  const activeCandidate = project.sheets.find((s) => s.id === selectedSheetId) ?? null;
  const active = activeCandidate && (!isCharMode || activeCandidate.category === 'character') ? activeCandidate : null;

  const usageReport = useMemo(
    () => (active ? analyzeEntityUsages(project, active) : null),
    [project, active]
  );

  const updateSheet = (id: string, patch: Partial<Sheet>) => {
    onChangeSheets(project.sheets.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addSheet = (cat: SheetCategory) => {
    const s: Sheet = {
      id: `sh_${Date.now().toString(36)}`,
      category: cat,
      name: `${t(lang, `cat_badge_${cat}` as const)} ${project.sheets.length + 1}`,
      subtitle: '',
      tags: [],
      summary: '',
      fields: {},
      customFields: [],
      gallery: [],
      linkedIds: [],
      color: CAT_COLORS[cat],
    };
    onChangeSheets([...project.sheets, s]);
    onSelectSheet(s.id);
    setInspectorTab('details');
  };

  const confirmDeleteSheet = () => {
    if (!confirmDeleteId) return;
    const id = confirmDeleteId;
    onChangeSheets(
      project.sheets
        .filter((s) => s.id !== id)
        .map((s) => ({ ...s, linkedIds: s.linkedIds.filter((l) => l !== id) }))
    );
    if (selectedSheetId === id) onSelectSheet(null);
    setConfirmDeleteId(null);
  };

  const uploadCover = async () => {
    if (!active) return;
    const url = await pickImageFile(960);
    if (url) updateSheet(active.id, { image: url });
  };

  const addGalleryImg = async () => {
    if (!active) return;
    const url = await pickImageFile(1024);
    if (!url) return;
    updateSheet(active.id, {
      gallery: [...active.gallery, { id: `gal_${Date.now().toString(36)}`, image: url, caption: '' }],
    });
  };

  const replaceGalleryImg = async (galId: string) => {
    if (!active) return;
    const url = await pickImageFile(1024);
    if (!url) return;
    updateSheet(active.id, {
      gallery: active.gallery.map((g) => (g.id === galId ? { ...g, image: url } : g)),
    });
  };

  const linkSheet = (targetId: string) => {
    if (!active || !targetId || active.linkedIds.includes(targetId)) return;
    updateSheet(active.id, { linkedIds: [...active.linkedIds, targetId] });
    setLinkPick('');
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    resizeRef.current = { startX: e.clientX, startW: inspectorWidth };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    const delta = resizeRef.current.startX - e.clientX;
    const next = Math.max(290, Math.min(720, resizeRef.current.startW + delta));
    setInspectorWidth(next);
  };

  const endResize = () => {
    resizeRef.current = null;
  };

  const categoryCounts = useMemo(() => {
    const m: Record<string, number> = { all: project.sheets.length };
    for (const c of CATS) m[c] = project.sheets.filter((s) => s.category === c).length;
    return m;
  }, [project.sheets]);

  const deleteSheetObj = confirmDeleteId ? project.sheets.find((s) => s.id === confirmDeleteId) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{isCharMode ? t(lang, 'nav_characters') : t(lang, 'nav_sheets')}</h2>
          <span className="badge">{filtered.length}</span>
          <div style={{ position: 'relative', width: 220, marginLeft: 4 }}>
            <Search size={13} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--text-dim)' }} />
            <input
              className="input"
              style={{ padding: '5px 8px 5px 28px', fontSize: 12.5 }}
              placeholder={isCharMode ? t(lang, 'search_cast') : effectiveCat === 'all' ? t(lang, 'action_search') : `${t(lang, `sheet_${effectiveCat}` as const)} — ${t(lang, 'action_search')}`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="toolbar-group">
          {!isCharMode && (
            <button className="btn btn-sm btn-ghost" onClick={onExportBibleDocx}>
              <FileDown size={13} /> .docx
            </button>
          )}
          {isCharMode ? (
            <button className="btn btn-sm btn-primary" onClick={() => addSheet('character')}>
              <Plus size={13} /> {t(lang, 'wiz_addChar')}
            </button>
          ) : (
            <div className="dropdown">
              <button className="btn btn-sm btn-primary" onClick={() => setAddMenuOpen((v) => !v)}>
                <Plus size={13} /> {t(lang, 'action_add')} <ChevronDown size={12} />
              </button>
              {addMenuOpen && (
                <div className="dropdown-menu">
                  {CATS.map((c) => (
                    <button key={c} className="dropdown-item" onClick={() => { setAddMenuOpen(false); addSheet(c); }}>
                      <span style={{ color: CAT_COLORS[c], display: 'flex' }}><CatIcon cat={c} size={14} /></span>
                      {t(lang, `cat_badge_${c}` as const)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {!isCharMode && (
        <div style={{ display: 'flex', gap: 6, padding: '8px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-panel)', flexWrap: 'wrap' }}>
          <button className={`btn btn-sm ${filterCat === 'all' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilterCat('all')}>
            {t(lang, 'sheet_all')} ({categoryCounts.all})
          </button>
          {CATS.map((c) => (
            <button key={c} className={`btn btn-sm ${filterCat === c ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFilterCat(c)}>
              <CatIcon cat={c} size={13} /> {t(lang, `sheet_${c}` as const)} ({categoryCounts[c]})
            </button>
          ))}
        </div>
      )}

      <div className="split-pane">
        {/* Card Gallery (flexible main area) */}
        <div className="scroll-area" style={{ flex: 1, minWidth: 260 }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 48 }}>
              {t(lang, 'sheet_empty')}
            </div>
          ) : (
            <div className="bible-grid">
              {filtered.map((s) => {
                const accent = s.color || CAT_COLORS[s.category];
                const isSel = active?.id === s.id;
                return (
                  <div
                    key={s.id}
                    className={`bible-card ${isSel ? 'selected' : ''}`}
                    style={isSel ? { borderColor: accent } : undefined}
                    onClick={() => onSelectSheet(s.id)}
                  >
                    <div
                      className={`bible-card-media ${s.category === 'character' ? 'portrait' : ''}`}
                      style={{ background: `linear-gradient(135deg, ${accent}22, var(--bg-elev))` }}
                    >
                      {s.image ? (
                        <img
                          src={s.image}
                          alt={s.name}
                          style={s.category === 'character' ? { objectPosition: 'center top' } : undefined}
                        />
                      ) : (
                        <div style={{ color: accent, opacity: 0.78 }}>
                          <CatIcon cat={s.category} size={34} />
                        </div>
                      )}
                      {!isCharMode && (
                        <span className="bible-cat-pill" style={{ color: accent, borderColor: `${accent}55` }}>
                          {t(lang, `cat_badge_${s.category}` as const)}
                        </span>
                      )}
                    </div>
                    <div className="bible-card-body">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <strong style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</strong>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: accent, flexShrink: 0 }} />
                      </div>
                      {s.subtitle && <div style={{ fontSize: 11.5, color: accent, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.subtitle}</div>}
                      {s.summary && (
                        <div className="bible-card-summary">{s.summary}</div>
                      )}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 'auto', paddingTop: 6 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                          {s.tags.slice(0, 2).map((tg) => (
                            <span key={tg} className="badge" style={{ fontSize: 9.5, padding: '1px 6px' }}>{tg}</span>
                          ))}
                        </div>
                        {s.category === 'character' && (
                          <button
                            className="btn btn-sm btn-ghost"
                            style={{ padding: '2px 7px', fontSize: 11, color: 'var(--accent)' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDesignCharacter(s.id);
                            }}
                          >
                            <Palette size={11} /> {t(lang, 'cd_designBtn')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Draggable Resize Handle + Compact Right Inspector */}
        {active && (
          <>
            <div
              className="split-resizer"
              onPointerDown={startResize}
              onPointerMove={moveResize}
              onPointerUp={endResize}
            />
            <aside className="bible-inspector" style={{ width: inspectorWidth }}>
              {/* Compact Header */}
              <div className="bible-inspector-head">
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <div
                    className={`bible-avatar ${active.category === 'character' ? 'portrait' : ''}`}
                    style={{ borderColor: active.color || CAT_COLORS[active.category] }}
                    onClick={uploadCover}
                    title={t(lang, 'action_upload')}
                  >
                    {active.image ? (
                      <img src={active.image} alt={active.name} style={active.category === 'character' ? { objectPosition: 'center top' } : undefined} />
                    ) : (
                      <CatIcon cat={active.category} size={28} />
                    )}
                  </div>
                  {active.image && (
                    <button
                      type="button"
                      className="avatar-clear-btn"
                      title={t(lang, 'action_clearImage')}
                      onClick={() => updateSheet(active.id, { image: undefined })}
                    >
                      ×
                    </button>
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      className="input"
                      style={{ fontSize: 14.5, fontWeight: 700, padding: '4px 8px' }}
                      value={active.name}
                      onChange={(e) => updateSheet(active.id, { name: e.target.value })}
                    />
                    <input
                      type="color"
                      value={active.color || CAT_COLORS[active.category]}
                      onChange={(e) => updateSheet(active.id, { color: e.target.value })}
                      style={{ width: 28, height: 28, padding: 0, border: 'none', background: 'transparent', flexShrink: 0 }}
                    />
                  </div>
                  <input
                    className="input"
                    style={{ fontSize: 12, padding: '4px 8px' }}
                    placeholder={t(lang, 'sheet_subtitle')}
                    value={active.subtitle}
                    onChange={(e) => updateSheet(active.id, { subtitle: e.target.value })}
                  />
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <button className="btn btn-sm" style={{ padding: '3px 7px', fontSize: 11 }} onClick={uploadCover}>
                      <Upload size={11} /> {t(lang, 'action_upload')}
                    </button>
                    {active.category === 'character' && (
                      <button className="btn btn-sm btn-primary" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => onDesignCharacter(active.id)}>
                        <Palette size={11} /> {t(lang, 'cd_designBtn')}
                      </button>
                    )}
                    <button className="btn btn-sm btn-ghost btn-danger" style={{ padding: '3px 6px', marginLeft: 'auto' }} onClick={() => setConfirmDeleteId(active.id)}>
                      <Trash2 size={13} />
                    </button>
                    <button className="btn btn-sm btn-ghost" style={{ padding: '3px 6px' }} onClick={() => onSelectSheet(null)}>
                      <X size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Inspector Sub-Tabs */}
              <div className="bible-tabs">
                <button className={inspectorTab === 'details' ? 'active' : ''} onClick={() => setInspectorTab('details')}>
                  {t(lang, 'bible_tabDetails')}
                </button>
                <button className={inspectorTab === 'links' ? 'active' : ''} onClick={() => setInspectorTab('links')}>
                  {t(lang, 'bible_tabLinks')} ({active.linkedIds.length + active.gallery.length})
                </button>
                <button className={inspectorTab === 'usages' ? 'active' : ''} onClick={() => setInspectorTab('usages')}>
                  {t(lang, 'bible_tabUsages')} ({usageReport?.totalCount ?? 0})
                </button>
              </div>

              {/* Compact Tab Body */}
              <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {inspectorTab === 'details' && (
                  <>
                    <div>
                      <label className="field-label">{t(lang, 'sheet_summary')}</label>
                      <textarea className="textarea" rows={3} style={{ fontSize: 12.5, padding: '6px 9px' }} value={active.summary} onChange={(e) => updateSheet(active.id, { summary: e.target.value })} />
                    </div>
                    <div>
                      <label className="field-label">{t(lang, 'sheet_tags')}</label>
                      <input
                        className="input"
                        style={{ fontSize: 12, padding: '5px 8px' }}
                        value={active.tags.join(', ')}
                        onChange={(e) => updateSheet(active.id, { tags: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })}
                      />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {getSheetFields(lang, active.category).map((f) => {
                        const isShort = SHORT_FIELDS.has(f.key);
                        return (
                          <div key={f.key} style={{ gridColumn: isShort ? 'span 1' : 'span 2' }}>
                            <label className="field-label" style={{ fontSize: 10 }}>{f.label}</label>
                            {isShort ? (
                              <input
                                className="input"
                                style={{ fontSize: 12, padding: '5px 8px' }}
                                value={active.fields[f.key] || ''}
                                onChange={(e) => updateSheet(active.id, { fields: { ...active.fields, [f.key]: e.target.value } })}
                              />
                            ) : (
                              <textarea
                                className="textarea"
                                rows={2}
                                style={{ fontSize: 12, padding: '5px 8px' }}
                                value={active.fields[f.key] || ''}
                                onChange={(e) => updateSheet(active.id, { fields: { ...active.fields, [f.key]: e.target.value } })}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="field-label" style={{ margin: 0 }}>{t(lang, 'sheet_customFields')}</span>
                        <button className="btn btn-sm" style={{ padding: '2px 7px', fontSize: 11 }} onClick={() => updateSheet(active.id, { customFields: [...active.customFields, { id: `cf_${Date.now().toString(36)}`, key: '', value: '' }] })}>
                          {t(lang, 'sheet_addField')}
                        </button>
                      </div>
                      {active.customFields.map((cf) => (
                        <div key={cf.id} style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr auto', gap: 5 }}>
                          <input className="input" style={{ fontSize: 11.5, padding: '4px 6px' }} placeholder={t(lang, 'sheet_fieldKey')} value={cf.key} onChange={(e) => updateSheet(active.id, { customFields: active.customFields.map((x) => (x.id === cf.id ? { ...x, key: e.target.value } : x)) })} />
                          <input className="input" style={{ fontSize: 11.5, padding: '4px 6px' }} placeholder={t(lang, 'sheet_fieldVal')} value={cf.value} onChange={(e) => updateSheet(active.id, { customFields: active.customFields.map((x) => (x.id === cf.id ? { ...x, value: e.target.value } : x)) })} />
                          <button className="btn btn-sm btn-ghost btn-danger" style={{ padding: '3px 5px' }} onClick={() => updateSheet(active.id, { customFields: active.customFields.filter((x) => x.id !== cf.id) })}><X size={12} /></button>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {inspectorTab === 'links' && (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 5 }}><Link2 size={13} /> {t(lang, 'sheet_links')}</strong>
                        <select className="select select-compact" value={linkPick} onChange={(e) => linkSheet(e.target.value)}>
                          <option value="">{t(lang, 'sheet_addLink')}</option>
                          {project.sheets.filter((s) => s.id !== active.id && !active.linkedIds.includes(s.id)).map((s) => (
                            <option key={s.id} value={s.id}>[{t(lang, `cat_badge_${s.category}` as const)}] {s.name}</option>
                          ))}
                        </select>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {active.linkedIds.map((lid) => {
                          const target = project.sheets.find((x) => x.id === lid);
                          if (!target) return null;
                          return (
                            <div key={lid} className="badge" style={{ gap: 5, padding: '4px 8px' }}>
                              <button style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--text)', fontWeight: 600 }} onClick={() => onSelectSheet(target.id)}>
                                {target.name}
                              </button>
                              <button style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--text-dim)' }} onClick={() => updateSheet(active.id, { linkedIds: active.linkedIds.filter((x) => x !== lid) })}>
                                <X size={11} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 12.5 }}>{t(lang, 'sheet_gallery')}</strong>
                        <button className="btn btn-sm" onClick={addGalleryImg}>{t(lang, 'sheet_addImage')}</button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
                        {active.gallery.map((g) => (
                          <div key={g.id} style={{ background: 'var(--bg-panel)', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)' }}>
                            <div style={{ position: 'relative', height: 92 }}>
                              <img src={g.image} alt={g.caption} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              <div style={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 3 }}>
                                <button className="btn btn-icon btn-sm" style={{ padding: 3, background: 'rgba(12,14,20,0.82)', color: '#fff', border: 'none' }} title={t(lang, 'action_replaceImage')} onClick={() => replaceGalleryImg(g.id)}>
                                  <Upload size={10} />
                                </button>
                                <button className="btn btn-icon btn-sm" style={{ padding: 3, background: 'rgba(12,14,20,0.82)', color: '#f87171', border: 'none' }} title={t(lang, 'action_delete')} onClick={() => updateSheet(active.id, { gallery: active.gallery.filter((x) => x.id !== g.id) })}>
                                  <X size={10} />
                                </button>
                              </div>
                            </div>
                            <input
                              className="input"
                              style={{ borderRadius: 0, border: 'none', fontSize: 11, padding: '4px 6px' }}
                              placeholder={t(lang, 'sheet_caption')}
                              value={g.caption}
                              onChange={(e) => updateSheet(active.id, { gallery: active.gallery.map((x) => (x.id === g.id ? { ...x, caption: e.target.value } : x)) })}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {inspectorTab === 'usages' && usageReport && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {usageReport.firstAppearance && (
                      <button
                        onClick={() => onJumpToUsage(usageReport.firstAppearance!)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 11px', borderRadius: 8, background: 'var(--accent-soft)', border: '1px solid rgba(245,180,75,0.35)', textAlign: 'left', gap: 8 }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase' }}>{t(lang, 'usage_firstSeen')}</div>
                          <strong style={{ fontSize: 12.5 }}>{usageReport.firstAppearance.title}</strong>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{usageReport.firstAppearance.snippet}</div>
                        </div>
                        <ArrowUpRight size={15} color="var(--accent)" />
                      </button>
                    )}
                    {usageReport.usages.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--text-dim)', padding: '12px 0' }}>{t(lang, 'usage_none')}</div>
                    ) : (
                      usageReport.usages.map((u, i) => (
                        <button
                          key={`${u.source}_${u.targetId}_${i}`}
                          onClick={() => onJumpToUsage(u)}
                          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 9px', borderRadius: 7, background: 'var(--bg-panel)', border: '1px solid var(--border)', textAlign: 'left' }}
                        >
                          <span style={{ color: 'var(--accent)', flexShrink: 0 }}>
                            {u.source === 'screenplay' ? <Clapperboard size={13} /> : u.source === 'novel' ? <BookOpen size={13} /> : <Film size={13} />}
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: 12 }}>{u.title}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.snippet}</div>
                          </div>
                          <ArrowUpRight size={13} color="var(--text-dim)" />
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </aside>
          </>
        )}
      </div>

      {/* Explicit Delete Confirmation Modal */}
      {deleteSheetObj && (
        <div className="modal-backdrop" onClick={() => setConfirmDeleteId(null)}>
          <div className="modal-box" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong style={{ color: 'var(--danger)' }}>{t(lang, 'action_delete')}</strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setConfirmDeleteId(null)}><X size={15} /></button>
            </div>
            <div className="modal-body" style={{ color: 'var(--text-muted)' }}>
              <strong>"{deleteSheetObj.name}"</strong> — {t(lang, 'action_confirmDelete')}
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setConfirmDeleteId(null)}>{t(lang, 'action_cancel')}</button>
              <button className="btn btn-danger" style={{ background: 'rgba(239,68,68,0.16)', borderColor: 'rgba(239,68,68,0.5)' }} onClick={confirmDeleteSheet}>
                <Trash2 size={13} /> {t(lang, 'action_delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
