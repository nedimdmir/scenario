import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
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
  selectedSheetId,
  onSelectSheet,
  onChangeSheets,
  onDesignCharacter,
  onExportBibleDocx,
  onJumpToUsage,
}: Props) {
  const [filterCat, setFilterCat] = useState<'all' | SheetCategory>('all');
  const [search, setSearch] = useState('');
  const [linkPick, setLinkPick] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return project.sheets.filter((s) => {
      if (filterCat !== 'all' && s.category !== filterCat) return false;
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
  }, [project.sheets, filterCat, search]);

  const active = project.sheets.find((s) => s.id === selectedSheetId) ?? null;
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
  };

  const deleteSheet = (id: string) => {
    if (!window.confirm(t(lang, 'action_confirmDelete'))) return;
    onChangeSheets(
      project.sheets
        .filter((s) => s.id !== id)
        .map((s) => ({ ...s, linkedIds: s.linkedIds.filter((l) => l !== id) }))
    );
    if (selectedSheetId === id) onSelectSheet(null);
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

  const linkSheet = (targetId: string) => {
    if (!active || !targetId || active.linkedIds.includes(targetId)) return;
    updateSheet(active.id, { linkedIds: [...active.linkedIds, targetId] });
    setLinkPick('');
  };

  const categoryCounts = useMemo(() => {
    const m: Record<string, number> = { all: project.sheets.length };
    for (const c of CATS) m[c] = project.sheets.filter((s) => s.category === c).length;
    return m;
  }, [project.sheets]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'nav_sheets')}</h2>
          <div style={{ position: 'relative', width: 200, marginLeft: 8 }}>
            <Search size={13} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--text-dim)' }} />
            <input
              className="input"
              style={{ padding: '5px 8px 5px 28px', fontSize: 12.5 }}
              placeholder={filterCat === 'all' ? t(lang, 'action_search') : `${t(lang, `sheet_${filterCat}` as const)} — ${t(lang, 'action_search')}`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="toolbar-group">
          <button className="btn btn-sm" onClick={onExportBibleDocx}>
            <FileDown size={13} /> .docx
          </button>
          {CATS.map((c) => (
            <button
              key={c}
              className="btn btn-sm"
              style={{ borderColor: CAT_COLORS[c] + '66' }}
              onClick={() => addSheet(c)}
            >
              <Plus size={12} color={CAT_COLORS[c]} /> {t(lang, `cat_badge_${c}` as const)}
            </button>
          ))}
        </div>
      </div>

      {/* Category tabs */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          padding: '8px 16px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-panel)',
          flexWrap: 'wrap',
        }}
      >
        <button
          className={`btn btn-sm ${filterCat === 'all' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setFilterCat('all')}
        >
          {t(lang, 'sheet_all')} ({categoryCounts.all})
        </button>
        {CATS.map((c) => (
          <button
            key={c}
            className={`btn btn-sm ${filterCat === c ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setFilterCat(c)}
          >
            <CatIcon cat={c} size={13} />
            {t(lang, `sheet_${c}` as const)} ({categoryCounts[c]})
          </button>
        ))}
      </div>

      <div className="split-pane">
        {/* Card gallery */}
        <div className="scroll-area" style={{ flex: active ? '0 0 42%' : '1', borderRight: active ? '1px solid var(--border)' : 'none' }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 40 }}>
              {t(lang, 'sheet_empty')}
            </div>
          ) : (
            <div className="sheet-grid" style={active ? { gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))' } : undefined}>
              {filtered.map((s) => (
                <div
                  key={s.id}
                  className="sheet-card"
                  style={{
                    borderColor: active?.id === s.id ? 'var(--accent)' : undefined,
                  }}
                  onClick={() => onSelectSheet(s.id)}
                >
                  <div className="sheet-card-thumb" style={{ borderBottom: `2px solid ${s.color || CAT_COLORS[s.category]}` }}>
                    {s.image ? (
                      <img src={s.image} alt={s.name} />
                    ) : (
                      <div style={{ color: s.color || CAT_COLORS[s.category], opacity: 0.7 }}>
                        <CatIcon cat={s.category} size={32} />
                      </div>
                    )}
                    <span
                      className="badge"
                      style={{
                        position: 'absolute',
                        top: 6,
                        left: 6,
                        background: 'rgba(15,17,23,0.82)',
                        color: s.color || CAT_COLORS[s.category],
                        fontSize: 10,
                      }}
                    >
                      {t(lang, `cat_badge_${s.category}` as const)}
                    </span>
                  </div>
                  <div className="sheet-card-body">
                    <strong style={{ fontSize: 13.5 }}>{s.name}</strong>
                    {s.subtitle && (
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{s.subtitle}</span>
                    )}
                    {s.tags.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 4 }}>
                        {s.tags.slice(0, 3).map((tg) => (
                          <span key={tg} className="badge" style={{ fontSize: 9.5 }}>{tg}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sheet Editor */}
        {active && (
          <div className="scroll-area" style={{ flex: 1 }}>
            <div style={{ maxWidth: 740, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="badge" style={{ color: active.color || CAT_COLORS[active.category] }}>
                  <CatIcon cat={active.category} size={12} /> {t(lang, `cat_badge_${active.category}` as const)}
                </span>
                <div className="toolbar-group">
                  {active.category === 'character' && (
                    <button className="btn btn-sm btn-primary" onClick={() => onDesignCharacter(active.id)}>
                      <Palette size={13} /> {t(lang, 'cd_designBtn')}
                    </button>
                  )}
                  <button className="btn btn-sm btn-danger" onClick={() => deleteSheet(active.id)}>
                    <Trash2 size={13} /> {t(lang, 'action_delete')}
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => onSelectSheet(null)}>
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Header with portrait/cover */}
              <div className="card" style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div style={{ width: 150, display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
                  <div
                    style={{
                      width: 150,
                      height: 150,
                      borderRadius: 10,
                      overflow: 'hidden',
                      background: 'var(--bg-elev)',
                      border: `2px solid ${active.color || CAT_COLORS[active.category]}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                    onClick={uploadCover}
                  >
                    {active.image ? (
                      <img src={active.image} alt={active.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <CatIcon cat={active.category} size={38} />
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button className="btn btn-sm" style={{ flex: 1, justifyContent: 'center' }} onClick={uploadCover}>
                      <Upload size={12} />
                    </button>
                    {active.image && (
                      <button className="btn btn-sm btn-danger" onClick={() => updateSheet(active.id, { image: undefined })}>
                        <X size={12} />
                      </button>
                    )}
                    <input
                      type="color"
                      value={active.color || CAT_COLORS[active.category]}
                      onChange={(e) => updateSheet(active.id, { color: e.target.value })}
                      style={{ width: 30, height: 28, padding: 0, border: 'none', background: 'transparent' }}
                    />
                  </div>
                </div>

                <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <label className="field-label">{t(lang, 'sheet_name')}</label>
                    <input
                      className="input"
                      style={{ fontSize: 16, fontWeight: 700 }}
                      value={active.name}
                      onChange={(e) => updateSheet(active.id, { name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'sheet_subtitle')}</label>
                    <input
                      className="input"
                      value={active.subtitle}
                      onChange={(e) => updateSheet(active.id, { subtitle: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'sheet_tags')}</label>
                    <input
                      className="input"
                      value={active.tags.join(', ')}
                      onChange={(e) =>
                        updateSheet(active.id, {
                          tags: e.target.value.split(',').map((x) => x.trim()).filter(Boolean),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'sheet_summary')}</label>
                    <textarea
                      className="textarea"
                      rows={3}
                      value={active.summary}
                      onChange={(e) => updateSheet(active.id, { summary: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Structured Fields */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 13.5 }}>{t(lang, 'sheet_details')}</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                  {getSheetFields(lang, active.category).map((f) => (
                    <div key={f.key}>
                      <label className="field-label">{f.label}</label>
                      <textarea
                        className="textarea"
                        rows={2}
                        value={active.fields[f.key] || ''}
                        onChange={(e) =>
                          updateSheet(active.id, {
                            fields: { ...active.fields, [f.key]: e.target.value },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Fields */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: 13.5 }}>{t(lang, 'sheet_customFields')}</h3>
                  <button
                    className="btn btn-sm"
                    onClick={() =>
                      updateSheet(active.id, {
                        customFields: [
                          ...active.customFields,
                          { id: `cf_${Date.now().toString(36)}`, key: '', value: '' },
                        ],
                      })
                    }
                  >
                    {t(lang, 'sheet_addField')}
                  </button>
                </div>
                {active.customFields.map((cf) => (
                  <div key={cf.id} style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: 6 }}>
                    <input
                      className="input"
                      placeholder={t(lang, 'sheet_fieldKey')}
                      value={cf.key}
                      onChange={(e) =>
                        updateSheet(active.id, {
                          customFields: active.customFields.map((x) =>
                            x.id === cf.id ? { ...x, key: e.target.value } : x
                          ),
                        })
                      }
                    />
                    <input
                      className="input"
                      placeholder={t(lang, 'sheet_fieldVal')}
                      value={cf.value}
                      onChange={(e) =>
                        updateSheet(active.id, {
                          customFields: active.customFields.map((x) =>
                            x.id === cf.id ? { ...x, value: e.target.value } : x
                          ),
                        })
                      }
                    />
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        updateSheet(active.id, {
                          customFields: active.customFields.filter((x) => x.id !== cf.id),
                        })
                      }
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Linked Sheets */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Link2 size={14} /> {t(lang, 'sheet_links')}
                  </h3>
                  <select
                    className="select select-compact"
                    value={linkPick}
                    onChange={(e) => linkSheet(e.target.value)}
                  >
                    <option value="">{t(lang, 'sheet_addLink')}</option>
                    {project.sheets
                      .filter((s) => s.id !== active.id && !active.linkedIds.includes(s.id))
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          [{t(lang, `cat_badge_${s.category}` as const)}] {s.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {active.linkedIds.map((lid) => {
                    const target = project.sheets.find((x) => x.id === lid);
                    if (!target) return null;
                    return (
                      <div key={lid} className="badge" style={{ gap: 6, padding: '4px 9px' }}>
                        <button
                          style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--text)', fontWeight: 600 }}
                          onClick={() => onSelectSheet(target.id)}
                        >
                          {target.name}
                        </button>
                        <button
                          style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--text-dim)' }}
                          onClick={() =>
                            updateSheet(active.id, { linkedIds: active.linkedIds.filter((x) => x !== lid) })
                          }
                        >
                          <X size={11} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Entity Appearances & Usage Tracker */}
              {usageReport && (
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <h3 style={{ margin: 0, fontSize: 13.5 }}>{t(lang, 'usage_title')}</h3>
                    <span className="badge" style={{ color: 'var(--accent)' }}>
                      {usageReport.totalCount} {t(lang, 'usage_total')}
                    </span>
                  </div>
                  {usageReport.firstAppearance && (
                    <button
                      onClick={() => onJumpToUsage(usageReport.firstAppearance!)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: 8,
                        background: 'var(--accent-soft)',
                        border: '1px solid rgba(245,180,75,0.35)',
                        textAlign: 'left',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase' }}>
                          {t(lang, 'usage_firstSeen')}
                        </div>
                        <strong style={{ fontSize: 13 }}>{usageReport.firstAppearance.title}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{usageReport.firstAppearance.snippet}</div>
                      </div>
                      <span className="btn btn-sm btn-primary"><ArrowUpRight size={13} /> {t(lang, 'usage_jump')}</span>
                    </button>
                  )}
                  {usageReport.usages.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--text-dim)' }}>{t(lang, 'usage_none')}</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                      {usageReport.usages.map((u, i) => (
                        <button
                          key={`${u.source}_${u.targetId}_${i}`}
                          onClick={() => onJumpToUsage(u)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            padding: '7px 10px',
                            borderRadius: 7,
                            background: 'var(--bg-elev)',
                            border: '1px solid var(--border)',
                            textAlign: 'left',
                          }}
                        >
                          <span style={{ color: 'var(--accent)', flexShrink: 0 }}>
                            {u.source === 'screenplay' ? <Clapperboard size={14} /> : u.source === 'novel' ? <BookOpen size={14} /> : <Film size={14} />}
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: 12 }}>{u.title}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.snippet}</div>
                          </div>
                          <ArrowUpRight size={13} color="var(--text-dim)" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Gallery */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: 13.5 }}>{t(lang, 'sheet_gallery')}</h3>
                  <button className="btn btn-sm" onClick={addGalleryImg}>
                    {t(lang, 'sheet_addImage')}
                  </button>
                </div>
                {active.gallery.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                    {active.gallery.map((g) => (
                      <div key={g.id} style={{ background: 'var(--bg-elev)', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)' }}>
                        <div style={{ position: 'relative', height: 110 }}>
                          <img src={g.image} alt={g.caption} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <button
                            className="btn btn-icon btn-sm"
                            style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(15,17,23,0.8)', color: '#fff' }}
                            onClick={() =>
                              updateSheet(active.id, { gallery: active.gallery.filter((x) => x.id !== g.id) })
                            }
                          >
                            <X size={12} />
                          </button>
                        </div>
                        <input
                          className="input"
                          style={{ borderRadius: 0, border: 'none', fontSize: 11.5, padding: '5px 7px' }}
                          placeholder={t(lang, 'sheet_caption')}
                          value={g.caption}
                          onChange={(e) =>
                            updateSheet(active.id, {
                              gallery: active.gallery.map((x) =>
                                x.id === g.id ? { ...x, caption: e.target.value } : x
                              ),
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
