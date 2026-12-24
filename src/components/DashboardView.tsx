import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clapperboard,
  Film,
  Globe,
  History,
  Kanban,
  Layers,
  Lock,
  Network,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
  User,
} from 'lucide-react';
import type { Language, NavSection, Project, ProjectSnapshot, SheetCategory } from '../types/project';
import { t } from '../i18n';
import { countWords, estimateScriptPages } from '../utils/exporters';
import { analyzeEntityUsages, getProjectGenres } from '../utils/entityTracker';
import { pickImageFile } from '../utils/storage';

interface Props {
  project: Project;
  lang: Language;
  isLocked: boolean;
  externalPath?: string | null;
  onChangeMeta: (patch: Partial<Project>) => void;
  onNavigate: (sec: NavSection) => void;
  onOpenSheet: (sheetId: string) => void;
  onSetPassword: (newPw: string | null) => Promise<void>;
  onSaveToCustomPath: () => Promise<void>;
  onClearExternalPath: () => Promise<void>;
  onExportPackage: () => Promise<void>;
  onCreateSnapshot: (name: string) => void;
  onRestoreSnapshot: (snap: ProjectSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
}

const PRESET_GENRES_TR = ['Bilim Kurgu', 'Dram', 'Gerilim', 'Fantastik', 'Komedi', 'Korku', 'Tarihi', 'Noir', 'Aksiyon', 'Gizem'];
const PRESET_GENRES_EN = ['Sci-Fi', 'Drama', 'Thriller', 'Fantasy', 'Comedy', 'Horror', 'Historical', 'Noir', 'Action', 'Mystery'];

const CAT_COLORS: Record<SheetCategory, string> = {
  world: '#a855f7',
  character: '#f5b44b',
  item: '#38bdf8',
  location: '#10b981',
  lore: '#f97316',
};

export function DashboardView({
  project,
  lang,
  isLocked,
  externalPath,
  onChangeMeta,
  onNavigate,
  onOpenSheet,
  onSetPassword,
  onSaveToCustomPath,
  onClearExternalPath,
  onExportPackage,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
}: Props) {
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [snapName, setSnapName] = useState('');
  const [customGenre, setCustomGenre] = useState('');

  const genres = getProjectGenres(project);
  const presetGenres = lang === 'tr' ? PRESET_GENRES_TR : PRESET_GENRES_EN;

  const toggleGenre = (g: string) => {
    const next = genres.includes(g) ? genres.filter((x) => x !== g) : [...genres, g];
    onChangeMeta({ genres: next, genre: next.join(', ') });
  };

  const addCustomGenre = () => {
    const clean = customGenre.trim();
    if (!clean) return;
    if (!genres.includes(clean)) {
      const next = [...genres, clean];
      onChangeMeta({ genres: next, genre: next.join(', ') });
    }
    setCustomGenre('');
  };

  const scriptPages = estimateScriptPages(project.script);
  const sceneCount = project.script.filter((b) => b.type === 'scene').length;
  const bookWords = project.chapters.reduce((sum, ch) => sum + countWords(ch.content), 0);
  const wordPct = project.wordGoal > 0 ? Math.min(100, Math.round((bookWords / project.wordGoal) * 100)) : 0;
  const boardSec = project.storyboard.reduce((sum, p) => sum + (Number(p.durationSec) || 0), 0);

  const boardedScenes = useMemo(() => {
    const refs = new Set(project.storyboard.map((p) => p.sceneRef.trim().toUpperCase()).filter(Boolean));
    const scenes = project.script.filter((b) => b.type === 'scene' && b.text.trim());
    if (scenes.length === 0) return project.storyboard.length > 0 ? 100 : 0;
    const hit = scenes.filter((s) => refs.has(s.text.trim().toUpperCase())).length;
    return Math.round((hit / scenes.length) * 100);
  }, [project.script, project.storyboard]);

  const characters = useMemo(
    () => project.sheets.filter((s) => s.category === 'character'),
    [project.sheets]
  );

  const charSpotlight = useMemo(
    () =>
      characters.slice(0, 6).map((c) => ({
        sheet: c,
        report: analyzeEntityUsages(project, c),
      })),
    [characters, project]
  );

  const quickLinks: { sec: NavSection; icon: React.ReactNode; label: string; meta: string }[] = [
    { sec: 'screenplay', icon: <Clapperboard size={18} />, label: t(lang, 'nav_screenplay'), meta: `${sceneCount} ${t(lang, 'dash_scenes')}` },
    { sec: 'novel', icon: <BookOpen size={18} />, label: t(lang, 'nav_novel'), meta: `${project.chapters.length} ${t(lang, 'dash_chapters')}` },
    { sec: 'storyboard', icon: <Film size={18} />, label: t(lang, 'nav_storyboard'), meta: `${project.storyboard.length} shots` },
    { sec: 'production', icon: <CalendarDays size={18} />, label: t(lang, 'nav_production'), meta: `${(project.shootingSchedule ?? []).length} strips` },
    { sec: 'sheets', icon: <Layers size={18} />, label: t(lang, 'nav_sheets'), meta: `${project.sheets.length} ${t(lang, 'sheet_count')}` },
    { sec: 'characterDesigner', icon: <Palette size={18} />, label: t(lang, 'nav_charDesigner'), meta: `${characters.length} cast` },
    { sec: 'graph', icon: <Network size={18} />, label: t(lang, 'nav_graph'), meta: `${project.graph.nodes.length} nodes` },
    { sec: 'worldmap', icon: <Globe size={18} />, label: t(lang, 'nav_worldmap'), meta: `${project.worldMaps.length} maps` },
    { sec: 'plot', icon: <Kanban size={18} />, label: t(lang, 'nav_plot'), meta: `${project.beats.length} beats` },
  ];

  const uploadCover = async () => {
    const img = await pickImageFile(1280);
    if (img) onChangeMeta({ coverImage: img });
  };

  const applyPassword = async () => {
    setPwError('');
    if (!newPw) return;
    if (newPw !== confirmPw) {
      setPwError(t(lang, 'hub_mismatchPassword'));
      return;
    }
    await onSetPassword(newPw);
    setNewPw('');
    setConfirmPw('');
  };

  const snapshots = project.snapshots || [];
  const primaryWriteSec: NavSection = project.type === 'novel' ? 'novel' : 'screenplay';

  return (
    <div className="scroll-area">
      <div style={{ maxWidth: 'var(--content-max)', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Elevated Hero Cover Banner */}
        <div className="dash-banner">
          {project.coverImage && <img src={project.coverImage} alt={project.title} className="dash-banner-img" />}
          <div className="dash-banner-overlay">
            <div style={{ maxWidth: 720 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                <span className="pill-dark">{project.type.toUpperCase()}</span>
                {genres.map((g) => (
                  <span key={g} className="pill-dark" style={{ color: '#fde68a' }}>{g}</span>
                ))}
                {isLocked && (
                  <span className="pill-lock"><Lock size={11} /> {t(lang, 'sec_locked')}</span>
                )}
              </div>
              <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em' }}>
                {project.title || t(lang, 'dash_title')}
              </h1>
              <p style={{ margin: '8px 0 0', color: 'rgba(255,255,255,0.82)', fontSize: 14, lineHeight: 1.55 }}>
                {project.logline || t(lang, 'dash_subtitle')}
              </p>
            </div>
            <div className="toolbar-group">
              <button className="btn btn-lg btn-primary" onClick={() => onNavigate(primaryWriteSec)}>
                {t(lang, 'dash_continueWriting')} <ArrowRight size={16} />
              </button>
              <button className="btn btn-sm" onClick={uploadCover} style={{ background: 'rgba(15,17,23,0.75)', color: '#fff', borderColor: 'rgba(255,255,255,0.22)' }}>
                <Upload size={13} /> {t(lang, 'wiz_cover')}
              </button>
              {project.coverImage && (
                <button className="btn btn-sm btn-danger" onClick={() => onChangeMeta({ coverImage: undefined })} style={{ background: 'rgba(15,17,23,0.75)', borderColor: 'rgba(239,68,68,0.45)' }}>
                  {t(lang, 'action_clearImage')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid-stats">
          <div className="stat-card">
            <div className="stat-value">{scriptPages}</div>
            <div className="stat-label">{t(lang, 'dash_statPages')}</div>
            <div className="stat-sub">~{Math.round(scriptPages)} {t(lang, 'dash_min')} · {sceneCount} {t(lang, 'dash_scenes')}</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{bookWords.toLocaleString()}</div>
            <div className="stat-label">{t(lang, 'dash_statWords')}</div>
            <div className="stat-sub">{wordPct}% {t(lang, 'dash_progress')} · ~{Math.max(1, Math.round(bookWords / 220))} {t(lang, 'novel_readTime')}</div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: `${wordPct}%` }} /></div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{boardedScenes}%</div>
            <div className="stat-label">{t(lang, 'dash_boardCoverage')}</div>
            <div className="stat-sub">{project.storyboard.length} shots · {boardSec} {t(lang, 'dash_sec')}</div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: `${boardedScenes}%`, background: 'var(--info)' }} /></div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{project.sheets.length}</div>
            <div className="stat-label">{t(lang, 'dash_statSheets')}</div>
            <div className="stat-sub">{characters.length} {t(lang, 'sheet_character')} · {project.beats.length} beats</div>
          </div>
        </div>

        {/* Cast Spotlight Strip */}
        {charSpotlight.length > 0 && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 14.5 }}>{t(lang, 'dash_castSpotlight')}</h3>
              <button className="btn btn-sm btn-ghost" onClick={() => onNavigate('characterDesigner')}>
                <Palette size={13} /> {t(lang, 'nav_charDesigner')}
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
              {charSpotlight.map(({ sheet, report }) => (
                <button
                  key={sheet.id}
                  onClick={() => onOpenSheet(sheet.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--bg-elev)',
                    border: '1px solid var(--border)',
                    textAlign: 'left',
                    transition: 'border-color 0.14s',
                  }}
                >
                  <div style={{ width: 48, height: 60, borderRadius: 8, overflow: 'hidden', border: `2px solid ${sheet.color || 'var(--accent)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-panel)' }}>
                    {sheet.image ? (
                      <img src={sheet.image} alt={sheet.name} style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'rgba(0,0,0,0.14)' }} />
                    ) : (
                      <User size={18} color="var(--text-dim)" />
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sheet.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--accent)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sheet.subtitle || '—'}</div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>{report.totalCount} {t(lang, 'usage_total')}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Story Health + Metadata */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(280px, 1fr)', gap: 16, alignItems: 'start' }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 14.5 }}>{t(lang, 'dash_meta')}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
              <div>
                <label className="field-label">{t(lang, 'dash_projectTitle')}</label>
                <input className="input" value={project.title} onChange={(e) => onChangeMeta({ title: e.target.value })} />
              </div>
              <div>
                <label className="field-label">{t(lang, 'dash_author')}</label>
                <input className="input" value={project.author} onChange={(e) => onChangeMeta({ author: e.target.value })} />
              </div>
              <div>
                <label className="field-label">{t(lang, 'dash_mode')}</label>
                <select className="select" value={project.type} onChange={(e) => onChangeMeta({ type: e.target.value as Project['type'] })}>
                  <option value="hybrid">{t(lang, 'dash_modeHybrid')}</option>
                  <option value="screenplay">{t(lang, 'dash_modeScreenplay')}</option>
                  <option value="novel">{t(lang, 'dash_modeNovel')}</option>
                </select>
              </div>
              <div>
                <label className="field-label">{t(lang, 'dash_wordGoal')}</label>
                <input className="input" type="number" min={500} step={1000} value={project.wordGoal} onChange={(e) => onChangeMeta({ wordGoal: Math.max(0, Number(e.target.value) || 0) })} />
              </div>
            </div>

            <div>
              <label className="field-label">{t(lang, 'dash_genre')} ({genres.length})</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                {presetGenres.map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`btn btn-sm ${genres.includes(g) ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ border: '1px solid var(--border)' }}
                    onClick={() => toggleGenre(g)}
                  >
                    {g}
                  </button>
                ))}
                {genres.filter((g) => !presetGenres.includes(g)).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => toggleGenre(g)}
                  >
                    {g} ×
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6, maxWidth: 320 }}>
                <input
                  className="input"
                  style={{ padding: '5px 9px', fontSize: 12.5 }}
                  placeholder={t(lang, 'genre_addPlaceholder')}
                  value={customGenre}
                  onChange={(e) => setCustomGenre(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomGenre())}
                />
                <button className="btn btn-sm" onClick={addCustomGenre}><Plus size={13} /></button>
              </div>
            </div>

            <div>
              <label className="field-label">{t(lang, 'dash_logline')}</label>
              <textarea className="textarea" rows={3} value={project.logline} onChange={(e) => onChangeMeta({ logline: e.target.value })} />
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 style={{ margin: 0, fontSize: 14.5 }}>{t(lang, 'dash_storyHealth')}</h3>
            {(['world', 'character', 'location', 'item', 'lore'] as SheetCategory[]).map((cat) => {
              const count = project.sheets.filter((s) => s.category === cat).length;
              const max = Math.max(1, project.sheets.length);
              return (
                <div key={cat}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span style={{ color: 'var(--text-muted)' }}>{t(lang, `sheet_${cat}` as const)}</span>
                    <strong>{count}</strong>
                  </div>
                  <div className="progress-bar" style={{ marginTop: 4 }}>
                    <div className="progress-fill" style={{ width: `${Math.round((count / max) * 100)}%`, background: CAT_COLORS[cat] }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Security + Snapshots */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 7 }}>
                {isLocked ? <Lock size={15} color="var(--accent)" /> : <Unlock size={15} color="var(--text-muted)" />}
                {t(lang, 'sec_title')}
              </h3>
              <span className="badge" style={{ color: isLocked ? 'var(--accent)' : 'var(--success)' }}>
                {isLocked ? t(lang, 'sec_locked') : t(lang, 'sec_unlocked')}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="input" type="password" placeholder={t(lang, 'sec_newPw')} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
              <input className="input" type="password" placeholder={t(lang, 'hub_passwordConfirm')} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
            </div>
            {pwError && <div style={{ color: 'var(--danger)', fontSize: 12 }}>{pwError}</div>}
            <div className="toolbar-group">
              <button className="btn btn-sm btn-primary" disabled={!newPw} onClick={applyPassword}>
                <Lock size={13} /> {isLocked ? t(lang, 'sec_changePassword') : t(lang, 'sec_setPassword')}
              </button>
              {isLocked && (
                <button className="btn btn-sm btn-danger" onClick={() => onSetPassword(null)}>
                  <Unlock size={13} /> {t(lang, 'sec_removePassword')}
                </button>
              )}
              <button className="btn btn-sm" style={{ marginLeft: 'auto' }} onClick={onExportPackage}>
                <Upload size={13} /> {t(lang, 'hub_transferBtn')}
              </button>
            </div>
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{t(lang, 'wiz_saveLocation')}:</span>
                <span className="badge" style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={externalPath || t(lang, 'save_defaultVault')}>
                  {externalPath ? externalPath : t(lang, 'save_defaultVault')}
                </span>
              </div>
              <div className="toolbar-group">
                <button className="btn btn-sm" onClick={onSaveToCustomPath}>
                  {t(lang, 'save_customLocation')}
                </button>
                {externalPath && (
                  <button className="btn btn-sm btn-ghost" onClick={onClearExternalPath}>
                    {t(lang, 'save_unlinkCustom')}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 7 }}>
              <History size={15} color="var(--accent)" /> {t(lang, 'snap_title')}
            </h3>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input" placeholder={t(lang, 'snap_namePlaceholder')} value={snapName} onChange={(e) => setSnapName(e.target.value)} />
              <button className="btn btn-sm btn-primary" onClick={() => { onCreateSnapshot(snapName.trim() || `Snapshot ${snapshots.length + 1}`); setSnapName(''); }}>
                {t(lang, 'snap_create')}
              </button>
            </div>
            {snapshots.length === 0 ? (
              <div style={{ color: 'var(--text-dim)', fontSize: 12.5 }}>{t(lang, 'snap_empty')}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
                {snapshots.map((sn) => (
                  <div key={sn.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: 'var(--bg-elev)', borderRadius: 7, border: '1px solid var(--border)' }}>
                    <div>
                      <strong style={{ fontSize: 12.5 }}>{sn.name}</strong>
                      <div style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>{new Date(sn.createdAt).toLocaleString(lang)}</div>
                    </div>
                    <div className="toolbar-group">
                      <button className="btn btn-sm" onClick={() => onRestoreSnapshot(sn)}>
                        <RotateCcw size={12} /> {t(lang, 'snap_restore')}
                      </button>
                      <button className="btn btn-sm btn-ghost btn-danger" onClick={() => onDeleteSnapshot(sn.id)}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <h3 style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--text-muted)' }}>{t(lang, 'dash_quickJump')}</h3>
          <div className="grid-auto">
            {quickLinks.map((q) => (
              <button key={q.sec} className="card quick-link-card" onClick={() => onNavigate(q.sec)}>
                <div className="quick-link-icon">{q.icon}</div>
                <div>
                  <div style={{ fontWeight: 600 }}>{q.label}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>{q.meta}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
