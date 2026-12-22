import {
  BookOpen,
  Clapperboard,
  Film,
  Globe,
  Kanban,
  Layers,
  Network,
  Sparkles,
} from 'lucide-react';
import type { Language, NavSection, Project } from '../types/project';
import { t } from '../i18n';
import { countWords, estimateScriptPages } from '../utils/exporters';

interface Props {
  project: Project;
  lang: Language;
  onChangeMeta: (patch: Partial<Project>) => void;
  onNavigate: (sec: NavSection) => void;
  onNewBlank: () => void;
  onLoadSample: () => void;
}

export function DashboardView({
  project,
  lang,
  onChangeMeta,
  onNavigate,
  onNewBlank,
  onLoadSample,
}: Props) {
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
    { sec: 'graph', icon: <Network size={18} />, label: t(lang, 'nav_graph'), meta: `${project.graph.nodes.length} nodes` },
    { sec: 'worldmap', icon: <Globe size={18} />, label: t(lang, 'nav_worldmap'), meta: `${project.worldMaps.length} maps` },
    { sec: 'plot', icon: <Kanban size={18} />, label: t(lang, 'nav_plot'), meta: `${project.beats.length} beats` },
  ];

  return (
    <div className="scroll-area">
      <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 24 }}>{project.title || t(lang, 'dash_title')}</h1>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>{t(lang, 'dash_subtitle')}</p>
          </div>
          <div className="toolbar-group">
            <button className="btn" onClick={onNewBlank}>{t(lang, 'action_newBlank')}</button>
            <button className="btn btn-primary" onClick={onLoadSample}>
              <Sparkles size={14} /> {t(lang, 'action_loadSample')}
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
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${wordPct}%` }} />
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{project.sheets.length}</div>
            <div className="stat-label">{t(lang, 'dash_statSheets')}</div>
            <div className="stat-sub">
              {project.sheets.filter((s) => s.category === 'character').length} {t(lang, 'sheet_character')}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{project.storyboard.length}</div>
            <div className="stat-label">{t(lang, 'dash_statShots')}</div>
            <div className="stat-sub">{boardSec} {t(lang, 'dash_sec')}</div>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, fontSize: 14 }}>{t(lang, 'dash_meta')}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label className="field-label">{t(lang, 'dash_projectTitle')}</label>
              <input
                className="input"
                value={project.title}
                onChange={(e) => onChangeMeta({ title: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">{t(lang, 'dash_author')}</label>
              <input
                className="input"
                value={project.author}
                onChange={(e) => onChangeMeta({ author: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">{t(lang, 'dash_genre')}</label>
              <input
                className="input"
                value={project.genre}
                onChange={(e) => onChangeMeta({ genre: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">{t(lang, 'dash_mode')}</label>
              <select
                className="select"
                value={project.type}
                onChange={(e) => onChangeMeta({ type: e.target.value as Project['type'] })}
              >
                <option value="hybrid">{t(lang, 'dash_modeHybrid')}</option>
                <option value="screenplay">{t(lang, 'dash_modeScreenplay')}</option>
                <option value="novel">{t(lang, 'dash_modeNovel')}</option>
              </select>
            </div>
            <div>
              <label className="field-label">{t(lang, 'dash_wordGoal')}</label>
              <input
                className="input"
                type="number"
                min={500}
                step={1000}
                value={project.wordGoal}
                onChange={(e) => onChangeMeta({ wordGoal: Math.max(0, Number(e.target.value) || 0) })}
              />
            </div>
          </div>
          <div>
            <label className="field-label">{t(lang, 'dash_logline')}</label>
            <textarea
              className="textarea"
              rows={3}
              value={project.logline}
              onChange={(e) => onChangeMeta({ logline: e.target.value })}
            />
          </div>
        </div>

        <div>
          <h3 style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--text-muted)' }}>{t(lang, 'dash_quickJump')}</h3>
          <div className="grid-auto">
            {quickLinks.map((q) => (
              <button
                key={q.sec}
                className="card"
                onClick={() => onNavigate(q.sec)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  textAlign: 'left',
                  cursor: 'pointer',
                  border: '1px solid var(--border)',
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 9,
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {q.icon}
                </div>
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
