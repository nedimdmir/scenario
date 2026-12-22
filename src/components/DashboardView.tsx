import { useState } from 'react';
import {
  BookOpen,
  Clapperboard,
  Film,
  Globe,
  History,
  Kanban,
  Layers,
  Lock,
  Network,
  Palette,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type { Language, NavSection, Project, ProjectSnapshot } from '../types/project';
import { t } from '../i18n';
import { countWords, estimateScriptPages } from '../utils/exporters';
import { pickImageFile } from '../utils/storage';

interface Props {
  project: Project;
  lang: Language;
  isLocked: boolean;
  onChangeMeta: (patch: Partial<Project>) => void;
  onNavigate: (sec: NavSection) => void;
  onSetPassword: (newPw: string | null) => Promise<void>;
  onCreateSnapshot: (name: string) => void;
  onRestoreSnapshot: (snap: ProjectSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
}

export function DashboardView({
  project,
  lang,
  isLocked,
  onChangeMeta,
  onNavigate,
  onSetPassword,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
}: Props) {
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [snapName, setSnapName] = useState('');

  const scriptPages = estimateScriptPages(project.script);
  const sceneCount = project.script.filter((b) => b.type === 'scene').length;
  const bookWords = project.chapters.reduce((sum, ch) => sum + countWords(ch.content), 0);
  const wordPct = project.wordGoal > 0 ? Math.min(100, Math.round((bookWords / project.wordGoal) * 100)) : 0;
  const boardSec = project.storyboard.reduce((sum, p) => sum + (Number(p.durationSec) || 0), 0);

  const quickLinks: { sec: NavSection; icon: React.ReactNode; label: string; meta: string }[] = [
    { sec: 'screenplay', icon: <Clapperboard size={18} />, label: t(lang, 'nav_screenplay'), meta: `${sceneCount} ${t(lang, 'dash_scenes')}` },
    { sec: 'novel', icon: <BookOpen size={18} />, label: t(lang, 'nav_novel'), meta: `${project.chapters.length} ${t(lang, 'dash_chapters')}` },
    { sec: 'storyboard', icon: <Film size={18} />, label: t(lang, 'nav_storyboard'), meta: `${project.storyboard.length} shots` },
    { sec: 'sheets', icon: <Layers size={18} />, label: t(lang, 'nav_sheets'), meta: `${project.sheets.length} ${t(lang, 'sheet_count')}` },
    { sec: 'characterDesigner', icon: <Palette size={18} />, label: t(lang, 'nav_charDesigner'), meta: `${project.sheets.filter((s) => s.category === 'character').length} cast` },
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

  return (
    <div className="scroll-area">
      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Cover banner */}
        <div className="dash-banner">
          {project.coverImage && <img src={project.coverImage} alt={project.title} className="dash-banner-img" />}
          <div className="dash-banner-overlay">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span className="pill-dark">{project.type.toUpperCase()}</span>
                {isLocked && (
                  <span className="pill-lock"><Lock size={11} /> {t(lang, 'sec_locked')}</span>
                )}
              </div>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: '#fff' }}>
                {project.title || t(lang, 'dash_title')}
              </h1>
              <p style={{ margin: '6px 0 0', color: 'rgba(255,255,255,0.78)', maxWidth: 680 }}>
                {project.logline || t(lang, 'dash_subtitle')}
              </p>
            </div>
            <button className="btn btn-sm" onClick={uploadCover} style={{ background: 'rgba(15,17,23,0.75)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}>
              <Upload size={13} /> {t(lang, 'wiz_cover')}
            </button>
          </div>
        </div>

        <div className="grid-stats">
          <div className="stat-card">
            <div className="stat-value">{scriptPages}</div>
            <div className="stat-label">{t(lang, 'dash_statPages')}</div>
            <div className="stat-sub">~{Math.round(scriptPages)} {t(lang, 'dash_min')} · {sceneCount} {t(lang, 'dash_scenes')}</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{bookWords.toLocaleString()}</div>
            <div className="stat-label">{t(lang, 'dash_statWords')}</div>
            <div className="stat-sub">{wordPct}% {t(lang, 'dash_progress')} ({project.wordGoal.toLocaleString()})</div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: `${wordPct}%` }} /></div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{project.sheets.length}</div>
            <div className="stat-label">{t(lang, 'dash_statSheets')}</div>
            <div className="stat-sub">{project.sheets.filter((s) => s.category === 'character').length} {t(lang, 'sheet_character')}</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{project.storyboard.length}</div>
            <div className="stat-label">{t(lang, 'dash_statShots')}</div>
            <div className="stat-sub">{boardSec} {t(lang, 'dash_sec')}</div>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, fontSize: 14.5 }}>{t(lang, 'dash_meta')}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label className="field-label">{t(lang, 'dash_projectTitle')}</label>
              <input className="input" value={project.title} onChange={(e) => onChangeMeta({ title: e.target.value })} />
            </div>
            <div>
              <label className="field-label">{t(lang, 'dash_author')}</label>
              <input className="input" value={project.author} onChange={(e) => onChangeMeta({ author: e.target.value })} />
            </div>
            <div>
              <label className="field-label">{t(lang, 'dash_genre')}</label>
              <input className="input" value={project.genre} onChange={(e) => onChangeMeta({ genre: e.target.value })} />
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
            <label className="field-label">{t(lang, 'dash_logline')}</label>
            <textarea className="textarea" rows={3} value={project.logline} onChange={(e) => onChangeMeta({ logline: e.target.value })} />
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
              <input
                className="input"
                type="password"
                placeholder={t(lang, 'sec_newPw')}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
              />
              <input
                className="input"
                type="password"
                placeholder={t(lang, 'hub_passwordConfirm')}
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
              />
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
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 7 }}>
              <History size={15} color="var(--accent)" /> {t(lang, 'snap_title')}
            </h3>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                placeholder={t(lang, 'snap_namePlaceholder')}
                value={snapName}
                onChange={(e) => setSnapName(e.target.value)}
              />
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  onCreateSnapshot(snapName.trim() || `Snapshot ${snapshots.length + 1}`);
                  setSnapName('');
                }}
              >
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
              <button
                key={q.sec}
                className="card quick-link-card"
                onClick={() => onNavigate(q.sec)}
              >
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
