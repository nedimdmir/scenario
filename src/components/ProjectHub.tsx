import { useMemo, useState } from 'react';
import {
  BookOpen,
  Clapperboard,
  Copy,
  Download,
  FolderOpen,
  Languages,
  Layers,
  Lock,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { Language, ProjectSummary, ProjectType } from '../types/project';
import { LANGUAGE_OPTIONS, t } from '../i18n';
import { isTauri } from '../utils/storage';

interface Props {
  projects: ProjectSummary[];
  lang: Language;
  theme: 'dark' | 'light';
  onChangeLang: (l: Language) => void;
  onToggleTheme: () => void;
  onNewWizard: () => void;
  onLoadSample: () => void;
  onOpenProject: (summary: ProjectSummary, password?: string) => Promise<string | null>;
  onDeleteProject: (id: string) => Promise<void>;
  onDuplicateProject: (summary: ProjectSummary) => Promise<void>;
  onExportPackage: (summary: ProjectSummary) => Promise<void>;
  onImportPackage: (password?: string, filePath?: string | null) => Promise<{
    canceled: boolean;
    needsPassword: boolean;
    filePath: string | null;
    error?: string;
  }>;
}

export function ProjectHub({
  projects,
  lang,
  theme,
  onChangeLang,
  onToggleTheme,
  onNewWizard,
  onLoadSample,
  onOpenProject,
  onDeleteProject,
  onDuplicateProject,
  onExportPackage,
  onImportPackage,
}: Props) {
  const [filterType, setFilterType] = useState<'all' | ProjectType>('all');
  const [search, setSearch] = useState('');
  const [unlockModal, setUnlockModal] = useState<{
    mode: 'open' | 'import';
    summary?: ProjectSummary;
    filePath?: string | null;
  } | null>(null);
  const [pw, setPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filterType !== 'all' && p.projectType !== filterType) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.genre.toLowerCase().includes(q) ||
        p.logline.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q)
      );
    });
  }, [projects, filterType, search]);

  const handleOpenClick = async (p: ProjectSummary) => {
    if (p.isLocked) {
      setPw('');
      setPwError('');
      setUnlockModal({ mode: 'open', summary: p });
      return;
    }
    const err = await onOpenProject(p);
    if (err) setPwError(err);
  };

  const handleImportClick = async () => {
    const res = await onImportPackage();
    if (res.needsPassword) {
      setPw('');
      setPwError('');
      setUnlockModal({ mode: 'import', filePath: res.filePath });
    }
  };

  const submitUnlock = async () => {
    if (!unlockModal) return;
    setBusy(true);
    setPwError('');
    try {
      if (unlockModal.mode === 'open' && unlockModal.summary) {
        const err = await onOpenProject(unlockModal.summary, pw);
        if (err) {
          setPwError(t(lang, 'hub_wrongPassword'));
        } else {
          setUnlockModal(null);
        }
      } else if (unlockModal.mode === 'import') {
        const res = await onImportPackage(pw, unlockModal.filePath);
        if (res.error) {
          setPwError(t(lang, 'hub_wrongPassword'));
        } else {
          setUnlockModal(null);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(lang, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className="hub-shell">
      <header className="hub-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="hub-logo">
            <Clapperboard size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, letterSpacing: '0.01em' }}>{t(lang, 'appName')}</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Lock size={11} /> {t(lang, 'hub_vaultNote')} · <span style={{ color: 'var(--success)', fontWeight: 600 }}>{t(lang, 'ui_offlineReady')}</span>
            </div>
          </div>
        </div>
        <div className="toolbar-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Languages size={14} color="var(--text-muted)" />
            <select
              className="select select-compact"
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as Language)}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>{opt.flag} · {opt.label}</option>
              ))}
            </select>
          </div>
          <button className="btn btn-sm btn-icon" onClick={onToggleTheme} title={t(lang, 'action_theme')}>
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      <div className="hub-body">
        <div className="hub-hero">
          <div>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}>
              {t(lang, 'hub_title')}
            </h1>
            <p style={{ margin: '6px 0 0', color: 'var(--text-muted)', fontSize: 14.5 }}>
              {t(lang, 'hub_subtitle')}
            </p>
          </div>
          <div className="toolbar-group" style={{ gap: 10 }}>
            {isTauri() && (
              <button className="btn btn-lg" onClick={handleImportClick}>
                <FolderOpen size={16} /> {t(lang, 'hub_importPkg')}
              </button>
            )}
            <button className="btn btn-lg" onClick={onLoadSample}>
              <Sparkles size={16} /> {t(lang, 'hub_loadSample')}
            </button>
            <button className="btn btn-lg btn-primary" onClick={onNewWizard}>
              <Plus size={17} /> {t(lang, 'hub_newProject')}
            </button>
          </div>
        </div>

        <div className="hub-controls">
          <div className="toolbar-group">
            {(['all', 'screenplay', 'novel', 'hybrid'] as const).map((tp) => (
              <button
                key={tp}
                className={`btn btn-sm ${filterType === tp ? 'btn-primary' : ''}`}
                onClick={() => setFilterType(tp)}
              >
                {tp === 'all' && t(lang, 'hub_filterAll')}
                {tp === 'screenplay' && <><Clapperboard size={13} /> {t(lang, 'nav_screenplay')}</>}
                {tp === 'novel' && <><BookOpen size={13} /> {t(lang, 'nav_novel')}</>}
                {tp === 'hybrid' && <><Layers size={13} /> {t(lang, 'dash_modeHybrid')}</>}
              </button>
            ))}
          </div>
          <div style={{ position: 'relative', width: 280 }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: 10, color: 'var(--text-dim)' }} />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder={t(lang, 'action_search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="card" style={{ padding: 56, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <div className="hub-empty-icon">
              <Clapperboard size={28} />
            </div>
            <div style={{ fontSize: 15, color: 'var(--text-muted)', maxWidth: 420 }}>
              {t(lang, 'hub_empty')}
            </div>
            <div className="toolbar-group">
              <button className="btn btn-primary" onClick={onNewWizard}>
                <Plus size={15} /> {t(lang, 'hub_newProject')}
              </button>
              <button className="btn" onClick={onLoadSample}>
                <Sparkles size={15} /> {t(lang, 'hub_loadSample')}
              </button>
            </div>
          </div>
        ) : (
          <div className="hub-grid">
            {filtered.map((p) => (
              <div key={p.id} className="hub-card" onClick={() => handleOpenClick(p)}>
                <div className="hub-card-cover">
                  {p.coverImage ? (
                    <img src={p.coverImage} alt={p.title} />
                  ) : (
                    <div className="hub-card-cover-fallback">
                      {p.projectType === 'novel' ? <BookOpen size={34} /> : p.projectType === 'screenplay' ? <Clapperboard size={34} /> : <Layers size={34} />}
                    </div>
                  )}
                  <div className="hub-card-badges">
                    <span className="pill-dark">
                      {p.projectType === 'screenplay'
                        ? t(lang, 'nav_screenplay')
                        : p.projectType === 'novel'
                        ? t(lang, 'nav_novel')
                        : 'Hybrid'}
                    </span>
                    {p.isLocked && (
                      <span className="pill-lock">
                        <Lock size={11} /> {t(lang, 'hub_locked')}
                      </span>
                    )}
                  </div>
                </div>
                <div className="hub-card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 700 }}>{p.title}</h3>
                    <span style={{ fontSize: 11, color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                      {formatDate(p.updatedAt)}
                    </span>
                  </div>
                  {(p.genre || p.author) && (
                    <div style={{ fontSize: 12, color: 'var(--accent)' }}>
                      {[p.genre, p.author].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {p.logline && (
                    <p className="hub-card-logline">{p.logline}</p>
                  )}
                  <div className="hub-card-stats">
                    <span>{p.scenes} {t(lang, 'dash_scenes')}</span>
                    <span>{p.words.toLocaleString()} {t(lang, 'novel_words')}</span>
                    <span>{p.sheets} {t(lang, 'sheet_count')}</span>
                    <span>{p.shots} shots</span>
                  </div>
                  <div className="hub-card-actions" onClick={(e) => e.stopPropagation()}>
                    <button className="btn btn-sm btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => handleOpenClick(p)}>
                      {p.isLocked ? <Unlock size={13} /> : null} {t(lang, 'hub_open')}
                    </button>
                    {!p.isLocked && (
                      <button className="btn btn-sm btn-icon" title={t(lang, 'action_duplicate')} onClick={() => onDuplicateProject(p)}>
                        <Copy size={13} />
                      </button>
                    )}
                    <button className="btn btn-sm btn-icon" title={t(lang, 'hub_exportPkg')} onClick={() => onExportPackage(p)}>
                      <Download size={13} />
                    </button>
                    <button
                      className="btn btn-sm btn-icon btn-danger"
                      title={t(lang, 'action_delete')}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(p);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--danger)' }}>
                <Trash2 size={16} /> {t(lang, 'hub_deleteTitle')}
              </strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setDeleteTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>"{deleteTarget.title}"</div>
              <p style={{ margin: 0, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                {t(lang, 'hub_deleteWarning')}
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setDeleteTarget(null)}>{t(lang, 'action_cancel')}</button>
              <button
                className="btn btn-danger"
                style={{ background: 'rgba(239, 68, 68, 0.16)', borderColor: 'rgba(239, 68, 68, 0.5)' }}
                onClick={async () => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  await onDeleteProject(id);
                }}
              >
                <Trash2 size={14} /> {t(lang, 'action_delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {unlockModal && (
        <div className="modal-backdrop" onClick={() => setUnlockModal(null)}>
          <div className="modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lock size={16} color="var(--accent)" /> {t(lang, 'hub_unlockTitle')}
              </strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setUnlockModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                {unlockModal.summary ? `"${unlockModal.summary.title}" — ` : ''}
                {t(lang, 'hub_unlockDesc')}
              </p>
              <input
                className="input"
                type="password"
                autoFocus
                placeholder={t(lang, 'hub_password')}
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitUnlock()}
              />
              {pwError && (
                <div style={{ color: 'var(--danger)', fontSize: 12.5 }}>{pwError}</div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setUnlockModal(null)}>{t(lang, 'action_cancel')}</button>
              <button className="btn btn-primary" disabled={busy || !pw} onClick={submitUnlock}>
                <Unlock size={14} /> {t(lang, 'hub_open')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
