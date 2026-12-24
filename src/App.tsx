import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Clapperboard,
  Download,
  Film,
  Globe,
  Kanban,
  Languages,
  Layers,
  LayoutDashboard,
  Lock,
  Moon,
  Network,
  Palette,
  PanelRight,
  Redo2,
  Save,
  Search,
  Sun,
  Timer,
  Undo2,
  Users,
} from 'lucide-react';
import type { EntityUsage, Language, NavSection, Project, ProjectSnapshot, ProjectSummary } from './types/project';
import { LANGUAGE_OPTIONS, t } from './i18n';
import { createSampleProject } from './data/sampleProject';
import {
  convertBookToScreenplay,
  exportFDX,
  exportFloorPlanSvg,
  exportFountain,
  exportGraphSvg,
  exportNovelHtml,
  exportNovelMarkdown,
  exportScreenplayHtml,
  exportShootingScheduleCsv,
  exportShootingScheduleHtml,
  exportShotListCsv,
  exportStoryboardHtml,
  generateStoryboardFromChapters,
  generateStoryboardFromScript,
  importFountain,
} from './utils/exporters';
import {
  generateBibleDocx,
  generateNovelDocx,
  generateScreenplayDocx,
} from './utils/docxExporter';
import {
  exportBinaryFile,
  exportPdfDocument,
  exportTextFile,
  hasChosenLanguage,
  importTextFile,
  loadTheme,
  loadUiLanguage,
  markLanguageChosen,
  saveTheme,
  saveUiLanguage,
  slugifyFilename,
  vaultClearExternalPath,
  vaultCreateProject,
  vaultDeleteProject,
  vaultDuplicateProject,
  vaultExportPackage,
  vaultImportPackage,
  vaultListProjects,
  vaultOpenProject,
  vaultSaveProject,
  vaultSaveToCustomPath,
  vaultSetPassword,
} from './utils/storage';
import { ProjectHub } from './components/ProjectHub';
import { NewProjectWizard } from './components/NewProjectWizard';
import { DashboardView } from './components/DashboardView';
import { ScreenplayView } from './components/ScreenplayView';
import { NovelView } from './components/NovelView';
import { StoryboardView } from './components/StoryboardView';
import { BibleSheetsView } from './components/BibleSheetsView';
import { CharacterDesignerView } from './components/CharacterDesignerView';
import { VisualGraphView } from './components/VisualGraphView';
import { WorldMapBoardView } from './components/WorldMapBoardView';
import { ProductionView } from './components/ProductionView';
import { PlotBoardView } from './components/PlotBoardView';
import { QuickReferenceDrawer } from './components/QuickReferenceDrawer';
import { CommandPalette } from './components/CommandPalette';
import { LanguageWelcomeModal } from './components/LanguageWelcomeModal';

export default function App() {
  const [view, setView] = useState<'hub' | 'workspace'>('hub');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [activePw, setActivePw] = useState<string | null>(null);
  const [activeLocked, setActiveLocked] = useState(false);
  const [activeExternalPath, setActiveExternalPath] = useState<string | null>(null);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);

  const [uiLang, setUiLang] = useState<Language>(() => (loadUiLanguage() as Language) || 'tr');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [section, setSection] = useState<NavSection>('dashboard');
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showLangWelcome, setShowLangWelcome] = useState(() => !hasChosenLanguage());
  const [jumpTarget, setJumpTarget] = useState<{ section: NavSection; targetId: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);
  const [undoStack, setUndoStack] = useState<Project[]>([]);
  const [redoStack, setRedoStack] = useState<Project[]>([]);
  const lastHistTimeRef = useRef(0);
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerSec, setTimerSec] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const lang: Language = project?.language || uiLang;

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  }, []);

  const refreshHub = useCallback(async () => {
    try {
      const list = await vaultListProjects();
      setProjects(list);
    } catch (err) {
      notify(String(err));
    }
  }, [notify]);

  useEffect(() => {
    refreshHub();
  }, [refreshHub]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveUiLanguage(uiLang);
  }, [uiLang]);

  useEffect(() => {
    document.title = project && view === 'workspace'
      ? `${project.title} — Scenario Studio`
      : 'Scenario Studio';
  }, [project, view]);

  const handleSave = useCallback(async (proj = project, pw = activePw) => {
    if (!proj) return;
    try {
      const summary = await vaultSaveProject(proj, pw);
      setDirty(false);
      setActiveLocked(summary.isLocked);
      setActiveExternalPath(summary.externalPath ?? null);
      refreshHub();
      notify(t(proj.language || uiLang, 'action_saved'));
    } catch (err) {
      notify(String(err));
    }
  }, [project, activePw, uiLang, refreshHub, notify]);

  // Debounced auto-save to encrypted vault
  useEffect(() => {
    if (view !== 'workspace' || !project || !dirty) return;
    const timer = window.setTimeout(() => {
      vaultSaveProject(project, activePw)
        .then((summary) => {
          setDirty(false);
          setActiveLocked(summary.isLocked);
        })
        .catch(() => {
          // Keep dirty flag if save fails
        });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [view, project, dirty, activePw]);

  // Global shortcuts: Ctrl+S (save), Ctrl+K (command palette)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && view === 'workspace') {
        e.preventDefault();
        handleSave();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && view === 'workspace') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, handleSave]);

  const handleSaveToCustomPath = useCallback(async () => {
    if (!project) return;
    try {
      const res = await vaultSaveToCustomPath(
        project,
        activePw,
        `${slugifyFilename(project.title)}.scnproj`
      );
      if (res.canceled || !res.summary) return;
      setDirty(false);
      setActiveLocked(res.summary.isLocked);
      setActiveExternalPath(res.summary.externalPath ?? res.filePath ?? null);
      refreshHub();
      notify(`${t(lang, 'action_saved')} — ${res.filePath}`);
    } catch (err) {
      notify(String(err));
    }
  }, [project, activePw, lang, refreshHub, notify]);

  const handleClearExternalPath = useCallback(async () => {
    if (!project) return;
    try {
      await vaultClearExternalPath(project.id);
      setActiveExternalPath(null);
      refreshHub();
      notify(t(lang, 'save_defaultVault'));
    } catch (err) {
      notify(String(err));
    }
  }, [project, lang, refreshHub, notify]);

  useEffect(() => {
    if (!exportOpen && !saveMenuOpen) return;
    const close = () => {
      setExportOpen(false);
      setSaveMenuOpen(false);
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [exportOpen, saveMenuOpen]);

  const openProjectFromHub = async (summary: ProjectSummary, password?: string): Promise<string | null> => {
    try {
      const loaded = await vaultOpenProject(summary.id, password);
      setProject(loaded);
      setActivePw(password || null);
      setActiveLocked(summary.isLocked);
      setActiveExternalPath(summary.externalPath ?? null);
      setDirty(false);
      setSelectedSheetId(null);
      setSection(loaded.type === 'screenplay' ? 'screenplay' : loaded.type === 'novel' ? 'novel' : 'dashboard');
      setView('workspace');
      return null;
    } catch (err) {
      return String(err);
    }
  };

  const createProjectFromWizard = async (p: Project, pw: string | null, chooseCustomPath?: boolean) => {
    const summary = await vaultCreateProject(p, pw);
    let extPath: string | null = summary.externalPath ?? null;
    if (chooseCustomPath) {
      try {
        const res = await vaultSaveToCustomPath(p, pw, `${slugifyFilename(p.title)}.scnproj`);
        if (!res.canceled && res.summary) {
          extPath = res.summary.externalPath ?? res.filePath ?? null;
        }
      } catch (err) {
        notify(String(err));
      }
    }
    await refreshHub();
    setProject(p);
    setActivePw(pw);
    setActiveLocked(summary.isLocked);
    setActiveExternalPath(extPath);
    setDirty(false);
    setWizardOpen(false);
    setSelectedSheetId(null);
    setSection(p.type === 'screenplay' ? 'screenplay' : p.type === 'novel' ? 'novel' : 'dashboard');
    setView('workspace');
  };

  const createSampleInVault = async () => {
    const sample = createSampleProject(uiLang);
    await createProjectFromWizard(sample, null);
  };

  const backToHub = async () => {
    if (project && dirty) {
      await vaultSaveProject(project, activePw).catch(() => {});
    }
    setView('hub');
    setProject(null);
    setActivePw(null);
    setActiveLocked(false);
    setActiveExternalPath(null);
    setDirty(false);
    setRefOpen(false);
    await refreshHub();
  };

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          notify(t(lang, 'timer_done'));
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, lang, notify]);

  const formatTimer = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const updateProject = (patch: Partial<Project>) => {
    setProject((prev) => {
      if (!prev) return prev;
      const now = Date.now();
      if (now - lastHistTimeRef.current > 900) {
        setUndoStack((st) => [...st.slice(-24), prev]);
        setRedoStack([]);
        lastHistTimeRef.current = now;
      }
      return { ...prev, ...patch, updatedAt: new Date().toISOString() };
    });
    setDirty(true);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !project) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((st) => st.slice(0, -1));
    setRedoStack((st) => [...st.slice(-24), project]);
    setProject(prev);
    setDirty(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !project) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((st) => st.slice(0, -1));
    setUndoStack((st) => [...st.slice(-24), project]);
    setProject(next);
    setDirty(true);
  };

  const handleSetPassword = async (newPw: string | null) => {
    if (!project) return;
    const summary = await vaultSetPassword(project.id, activePw, newPw);
    setActivePw(newPw);
    setActiveLocked(summary.isLocked);
    refreshHub();
    notify(t(lang, 'sec_updated'));
  };

  const handleCreateSnapshot = (name: string) => {
    if (!project) return;
    const snap: ProjectSnapshot = {
      id: `snap_${Date.now().toString(36)}`,
      name,
      createdAt: new Date().toISOString(),
      script: structuredClone(project.script),
      chapters: structuredClone(project.chapters),
      sheets: structuredClone(project.sheets),
      storyboard: structuredClone(project.storyboard),
      beats: structuredClone(project.beats),
    };
    updateProject({ snapshots: [snap, ...(project.snapshots || [])] });
    notify(t(lang, 'snap_saved'));
  };

  const handleRestoreSnapshot = (snap: ProjectSnapshot) => {
    if (!project) return;
    setConfirmAction({
      title: t(lang, 'snap_restore'),
      message: t(lang, 'action_confirmReplace'),
      onConfirm: () => {
        updateProject({
          script: structuredClone(snap.script),
          chapters: structuredClone(snap.chapters),
          sheets: structuredClone(snap.sheets),
          storyboard: structuredClone(snap.storyboard),
          beats: structuredClone(snap.beats),
        });
        notify(t(lang, 'snap_restored'));
      },
    });
  };

  const handleDeleteSnapshot = (id: string) => {
    if (!project) return;
    updateProject({ snapshots: (project.snapshots || []).filter((s) => s.id !== id) });
  };

  const handleDuplicate = async (summary: ProjectSummary) => {
    try {
      await vaultDuplicateProject(summary.id, null, `${summary.title} (Copy)`);
      await refreshHub();
    } catch (err) {
      notify(String(err));
    }
  };

  const handleImportPkg = async (password?: string, filePath?: string | null) => {
    try {
      const res = await vaultImportPackage(password, filePath);
      if (res.canceled) return { canceled: true, needsPassword: false, filePath: null };
      if (res.needsPassword) return { canceled: false, needsPassword: true, filePath: res.filePath };
      await refreshHub();
      notify(t(uiLang, 'hub_importDone'));
      if (res.summary) {
        await openProjectFromHub(res.summary, password);
      }
      return { canceled: false, needsPassword: false, filePath: res.filePath };
    } catch (err) {
      return { canceled: false, needsPassword: false, filePath: filePath || null, error: String(err) };
    }
  };

  // ---------- Hub View ----------
  if (view === 'hub' || !project) {
    return (
      <>
        <ProjectHub
          projects={projects}
          lang={uiLang}
          theme={theme}
          onChangeLang={setUiLang}
          onToggleTheme={() => setTheme((cur) => (cur === 'dark' ? 'light' : 'dark'))}
          onNewWizard={() => setWizardOpen(true)}
          onLoadSample={createSampleInVault}
          onOpenProject={openProjectFromHub}
          onDeleteProject={async (id) => {
            await vaultDeleteProject(id);
            await refreshHub();
          }}
          onDuplicateProject={handleDuplicate}
          onExportPackage={async (summary) => {
            const res = await vaultExportPackage(summary.id, `${slugifyFilename(summary.title)}.scnproj`);
            if (!res.canceled) notify(t(uiLang, 'hub_transferDone'));
          }}
          onImportPackage={handleImportPkg}
        />
        {wizardOpen && (
          <NewProjectWizard
            lang={uiLang}
            onClose={() => setWizardOpen(false)}
            onCreate={createProjectFromWizard}
          />
        )}
        {showLangWelcome && (
          <LanguageWelcomeModal
            lang={uiLang}
            onSelectLang={(nl) => setUiLang(nl)}
            onContinue={() => {
              markLanguageChosen();
              setShowLangWelcome(false);
            }}
          />
        )}
        {confirmAction && (
        <div className="modal-backdrop" onClick={() => setConfirmAction(null)}>
          <div className="modal-box" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{confirmAction.title}</strong>
            </div>
            <div className="modal-body" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
              {confirmAction.message}
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setConfirmAction(null)}>{t(lang, 'action_cancel')}</button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  fn();
                }}
              >
                {t(lang, 'action_yes')}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  // ---------- Workspace Helpers ----------
  const base = slugifyFilename(project.title);

  const exportActions = {
    pdfScreenplay: () => exportPdfDocument(exportScreenplayHtml(project), `${base}-screenplay.pdf`, false),
    pdfNovel: () => exportPdfDocument(exportNovelHtml(project), `${base}-book.pdf`, false),
    pdfStoryboard: () => exportPdfDocument(exportStoryboardHtml(project), `${base}-storyboard.pdf`, true),
    docxScreenplay: async () => {
      const bytes = await generateScreenplayDocx(project);
      await exportBinaryFile(bytes, `${base}-screenplay.docx`, 'Word Document', ['docx']);
    },
    docxNovel: async () => {
      const bytes = await generateNovelDocx(project);
      await exportBinaryFile(bytes, `${base}-book.docx`, 'Word Document', ['docx']);
    },
    docxBible: async () => {
      const bytes = await generateBibleDocx(project);
      await exportBinaryFile(bytes, `${base}-bible.docx`, 'Word Document', ['docx']);
    },
    fountain: () => exportTextFile(exportFountain(project), `${base}.fountain`, 'Fountain', ['fountain']),
    fdx: () => exportTextFile(exportFDX(project), `${base}.fdx`, 'Final Draft XML', ['fdx']),
    md: () => exportTextFile(exportNovelMarkdown(project), `${base}.md`, 'Markdown', ['md']),
    novelHtml: () => exportTextFile(exportNovelHtml(project), `${base}-book.html`, 'HTML', ['html']),
    csvShots: () => exportTextFile(exportShotListCsv(project), `${base}-shotlist.csv`, 'CSV', ['csv']),
    svgGraph: () => exportTextFile(exportGraphSvg(project), `${base}-relations.svg`, 'SVG', ['svg']),
    pdfSchedule: () => exportPdfDocument(exportShootingScheduleHtml(project), `${base}-shooting-plan.pdf`, true),
    csvSchedule: () => exportTextFile(exportShootingScheduleCsv(project), `${base}-shooting-plan.csv`, 'CSV', ['csv']),
    scnproj: async () => {
      await vaultSaveProject(project, activePw);
      const res = await vaultExportPackage(project.id, `${base}.scnproj`);
      if (!res.canceled) notify(t(lang, 'hub_transferDone'));
    },
  };

  const syncScenesToStoryboard = () => {
    const generated = generateStoryboardFromScript(project);
    const existing = new Set(project.storyboard.map((p) => p.sceneRef.trim().toUpperCase()));
    const added = generated.filter((p) => !existing.has(p.sceneRef.trim().toUpperCase()));
    if (added.length > 0) {
      updateProject({ storyboard: [...project.storyboard, ...added] });
    }
    notify(`${t(lang, 'script_syncedToast')} (+${added.length})`);
    setSection('storyboard');
  };

  const handleAutoStoryboardFromBook = () => {
    const run = () => {
      const generated = generateStoryboardFromChapters(project);
      if (generated.length > 0) {
        updateProject({ storyboard: generated });
        notify(`${t(lang, 'board_autoDone')} (${generated.length})`);
      }
      setSection('storyboard');
    };
    if (project.storyboard.length > 0) {
      setConfirmAction({
        title: t(lang, 'board_autoGenTitle'),
        message: t(lang, 'action_confirmReplace'),
        onConfirm: run,
      });
    } else {
      run();
    }
  };

  const handleImportFountain = async () => {
    const res = await importTextFile('.fountain,.txt', 'Fountain / Text', ['fountain', 'txt']);
    if (!res.canceled && res.content) {
      const blocks = importFountain(res.content);
      if (blocks.length > 0) {
        updateProject({ script: blocks });
        notify(`${t(lang, 'action_import')} (${blocks.length})`);
      }
    }
  };

  const openSheet = (sheetId: string) => {
    const target = project?.sheets.find((s) => s.id === sheetId);
    setSelectedSheetId(sheetId);
    setSection(target?.category === 'character' ? 'characters' : 'sheets');
  };

  const designCharacter = (sheetId: string) => {
    setSelectedSheetId(sheetId);
    setSection('characterDesigner');
  };

  const handleJumpToUsage = (usage: EntityUsage) => {
    setJumpTarget({ section: usage.source, targetId: usage.targetId });
    setSection(usage.source);
  };

  const handleConvertBookToScreenplay = () => {
    setConfirmAction({
      title: t(lang, 'convert_bookToScript'),
      message: t(lang, 'convert_confirmReplace'),
      onConfirm: () => {
        const blocks = convertBookToScreenplay(project);
        updateProject({ script: blocks });
        setSection('screenplay');
        notify(`${t(lang, 'convert_done')} (${blocks.length})`);
      },
    });
  };

  const navGroups: { title: string; items: { id: NavSection; icon: React.ReactNode; label: string; count?: number; dim?: boolean }[] }[] = [
    {
      title: t(lang, 'ui_navWriting'),
      items: [
        { id: 'dashboard', icon: <LayoutDashboard size={16} />, label: t(lang, 'nav_dashboard') },
        { id: 'screenplay', icon: <Clapperboard size={16} />, label: t(lang, 'nav_screenplay'), count: project.script.filter((b) => b.type === 'scene').length, dim: project.type === 'novel' },
        { id: 'novel', icon: <BookOpen size={16} />, label: t(lang, 'nav_novel'), count: project.chapters.length, dim: project.type === 'screenplay' },
      ],
    },
    {
      title: t(lang, 'ui_navWorld'),
      items: [
        { id: 'characters', icon: <Users size={16} />, label: t(lang, 'nav_characters'), count: project.sheets.filter((s) => s.category === 'character').length },
        { id: 'sheets', icon: <Layers size={16} />, label: t(lang, 'nav_sheets'), count: project.sheets.length },
        { id: 'graph', icon: <Network size={16} />, label: t(lang, 'nav_graph'), count: project.graph.nodes.length },
        { id: 'worldmap', icon: <Globe size={16} />, label: t(lang, 'nav_worldmap') },
      ],
    },
    {
      title: t(lang, 'ui_navPlan'),
      items: [
        { id: 'storyboard', icon: <Film size={16} />, label: t(lang, 'nav_storyboard'), count: project.storyboard.length },
        { id: 'production', icon: <CalendarDays size={16} />, label: t(lang, 'nav_production'), count: (project.shootingSchedule ?? []).length },
        { id: 'plot', icon: <Kanban size={16} />, label: t(lang, 'nav_plot'), count: project.beats.length },
      ],
    },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button className="btn btn-sm btn-ghost" onClick={backToHub} title={t(lang, 'hub_title')}>
            <ArrowLeft size={15} /> {t(lang, 'hub_title')}
          </button>
          <div style={{ width: 1, height: 22, background: 'var(--border)' }} />
          <input
            className="title-input"
            value={project.title}
            onChange={(e) => updateProject({ title: e.target.value })}
          />
          {activeLocked && (
            <span className="save-badge" style={{ color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Lock size={10} /> AES-256
            </span>
          )}
          <span className={`save-badge ${dirty ? 'unsaved' : ''}`}>
            {dirty ? t(lang, 'action_unsaved') : t(lang, 'action_saved')}
          </span>
        </div>

        <div className="topbar-right">
          <div className="toolbar-group" style={{ gap: 2 }}>
            <button className="btn btn-sm btn-icon btn-ghost" disabled={undoStack.length === 0} onClick={handleUndo} title={t(lang, 'ui_undo')}>
              <Undo2 size={14} />
            </button>
            <button className="btn btn-sm btn-icon btn-ghost" disabled={redoStack.length === 0} onClick={handleRedo} title={t(lang, 'ui_redo')}>
              <Redo2 size={14} />
            </button>
            {timerOpen ? (
              <div className="badge" style={{ gap: 6, padding: '3px 8px', color: timerRunning ? 'var(--accent)' : 'var(--text)' }}>
                <button style={{ border: 'none', background: 'transparent', padding: 0, color: 'inherit', fontWeight: 700, fontFamily: 'monospace' }} onClick={() => setTimerRunning((r) => !r)}>
                  {formatTimer(timerSec)}
                </button>
                <button style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--text-dim)', fontSize: 10 }} onClick={() => { setTimerRunning(false); setTimerSec(25 * 60); }}>↺</button>
                <button style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--text-dim)', fontSize: 11 }} onClick={() => setTimerOpen(false)}>×</button>
              </div>
            ) : (
              <button className="btn btn-sm btn-icon btn-ghost" onClick={() => setTimerOpen(true)} title={t(lang, 'timer_focus')}>
                <Timer size={14} />
              </button>
            )}
            <button className="btn btn-sm btn-ghost" onClick={() => setPaletteOpen(true)} title="Ctrl+K" style={{ padding: '5px 8px' }}>
              <Search size={13} />
            </button>
            <button
              className="btn btn-sm btn-icon btn-ghost"
              onClick={() => setTheme((cur) => (cur === 'dark' ? 'light' : 'dark'))}
              title={t(lang, 'action_theme')}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
          <div className="toolbar-sep" />
          <div className="dropdown" style={{ display: 'inline-flex' }} onClick={(e) => e.stopPropagation()}>
            <button
              className="btn btn-sm btn-primary"
              style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
              onClick={() => handleSave()}
            >
              <Save size={14} /> {t(lang, 'action_save')}
            </button>
            <button
              className="btn btn-sm btn-primary"
              style={{ borderTopLeftRadius: 0, borderBottomLeftRadius: 0, borderLeft: '1px solid rgba(0,0,0,0.2)', padding: '5px 6px' }}
              onClick={() => { setExportOpen(false); setSaveMenuOpen((v) => !v); }}
              title={t(lang, 'wiz_saveLocation')}
            >
              <ChevronDown size={12} />
            </button>
            {saveMenuOpen && (
              <div className="dropdown-menu">
                <button className="dropdown-item" onClick={() => { setSaveMenuOpen(false); handleSave(); }}>
                  <Save size={13} /> {t(lang, 'save_defaultVault')}
                </button>
                <button className="dropdown-item" onClick={() => { setSaveMenuOpen(false); handleSaveToCustomPath(); }}>
                  <Download size={13} /> {t(lang, 'save_customLocation')}
                </button>
                {activeExternalPath && (
                  <>
                    <div className="dropdown-sep" />
                    <div style={{ padding: '4px 10px', fontSize: 11, color: 'var(--text-dim)', wordBreak: 'break-all' }}>
                      {t(lang, 'save_linkedPath')}: {activeExternalPath.split(/[\\/]/).pop()}
                    </div>
                    <button className="dropdown-item" onClick={() => { setSaveMenuOpen(false); handleClearExternalPath(); }}>
                      {t(lang, 'save_unlinkCustom')}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="dropdown" onClick={(e) => e.stopPropagation()}>
            <button className="btn btn-sm" onClick={() => setExportOpen((v) => !v)}>
              <Download size={14} /> {t(lang, 'action_export')} <ChevronDown size={12} />
            </button>
            {exportOpen && (
              <div className="dropdown-menu">
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.pdfScreenplay(); }}>{t(lang, 'export_pdfScreenplay')}</button>
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.pdfNovel(); }}>{t(lang, 'export_pdfNovel')}</button>
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.pdfStoryboard(); }}>{t(lang, 'export_pdfStoryboard')}</button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.docxScreenplay(); }}>{t(lang, 'export_docxScreenplay')}</button>
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.docxNovel(); }}>{t(lang, 'export_docxNovel')}</button>
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.docxBible(); }}>{t(lang, 'export_docxBible')}</button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.fountain(); }}>{t(lang, 'export_fountain')}</button>
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.fdx(); }}>{t(lang, 'export_fdx')}</button>
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.md(); }}>{t(lang, 'export_markdown')}</button>
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.csvShots(); }}>{t(lang, 'export_csvShots')}</button>
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.svgGraph(); }}>{t(lang, 'export_svgGraph')}</button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setExportOpen(false); exportActions.scnproj(); }}>
                  <Lock size={13} /> {t(lang, 'export_scnproj')}
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Languages size={14} color="var(--text-muted)" />
            <select
              className="select select-compact"
              value={lang}
              onChange={(e) => {
                const nl = e.target.value as Language;
                setUiLang(nl);
                updateProject({ language: nl });
              }}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>{opt.flag}</option>
              ))}
            </select>
          </div>

          <button
            className={`btn btn-sm ${refOpen ? 'btn-primary' : ''}`}
            onClick={() => setRefOpen((v) => !v)}
          >
            <PanelRight size={14} /> {t(lang, 'action_reference')}
          </button>
        </div>
      </header>

      <div className="workspace">
        <nav className="sidebar">
          {navGroups.map((grp) => (
            <div key={grp.title} style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 10 }}>
              <div className="sidebar-section-label">{grp.title}</div>
              {grp.items.map((item) => (
                <button
                  key={item.id}
                  className={`nav-item ${section === item.id || (item.id === 'characters' && section === 'characterDesigner') ? 'active' : ''}`}
                  style={item.dim ? { opacity: 0.6 } : undefined}
                  onClick={() => setSection(item.id)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="nav-count">{item.count}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <main className="main-content">
          {section === 'dashboard' && (
            <DashboardView
              project={project}
              lang={lang}
              isLocked={activeLocked}
              externalPath={activeExternalPath}
              onChangeMeta={updateProject}
              onNavigate={setSection}
              onOpenSheet={openSheet}
              onSetPassword={handleSetPassword}
              onSaveToCustomPath={handleSaveToCustomPath}
              onClearExternalPath={handleClearExternalPath}
              onExportPackage={exportActions.scnproj}
              onCreateSnapshot={handleCreateSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
            />
          )}
          {section === 'screenplay' && (
            <ScreenplayView
              project={project}
              lang={lang}
              jumpBlockId={jumpTarget?.section === 'screenplay' ? jumpTarget.targetId : null}
              onClearJump={() => setJumpTarget(null)}
              onChangeScript={(script) => updateProject({ script })}
              onChangeMeta={updateProject}
              onNavigate={setSection}
              onOpenSheet={openSheet}
              onSyncStoryboard={syncScenesToStoryboard}
              onConvertFromBook={handleConvertBookToScreenplay}
              onImportFountain={handleImportFountain}
              onExportFountain={exportActions.fountain}
              onExportFdx={exportActions.fdx}
              onExportDocx={exportActions.docxScreenplay}
              onExportPdf={exportActions.pdfScreenplay}
            />
          )}
          {section === 'novel' && (
            <NovelView
              project={project}
              lang={lang}
              jumpChapterId={jumpTarget?.section === 'novel' ? jumpTarget.targetId : null}
              onClearJump={() => setJumpTarget(null)}
              onChangeChapters={(chapters) => updateProject({ chapters })}
              onChangeNovelStyle={(novelStyle) => updateProject({ novelStyle })}
              onOpenSheet={openSheet}
              onConvertToScreenplay={handleConvertBookToScreenplay}
              onAutoStoryboardFromBook={handleAutoStoryboardFromBook}
              onExportMarkdown={exportActions.md}
              onExportDocx={exportActions.docxNovel}
              onExportPdf={exportActions.pdfNovel}
            />
          )}
          {section === 'storyboard' && (
            <StoryboardView
              project={project}
              lang={lang}
              jumpShotId={jumpTarget?.section === 'storyboard' ? jumpTarget.targetId : null}
              onClearJump={() => setJumpTarget(null)}
              onChangeStoryboard={(storyboard) => updateProject({ storyboard })}
              onChangeAspect={(storyboardAspect) => updateProject({ storyboardAspect })}
              onSyncFromScript={syncScenesToStoryboard}
              onExportPdf={exportActions.pdfStoryboard}
              onExportCsv={exportActions.csvShots}
            />
          )}
          {section === 'sheets' && (
            <BibleSheetsView
              project={project}
              lang={lang}
              mode="all"
              selectedSheetId={selectedSheetId}
              onSelectSheet={setSelectedSheetId}
              onChangeSheets={(sheets) => updateProject({ sheets })}
              onDesignCharacter={designCharacter}
              onExportBibleDocx={exportActions.docxBible}
              onJumpToUsage={handleJumpToUsage}
            />
          )}
          {section === 'characters' && (
            <BibleSheetsView
              project={project}
              lang={lang}
              mode="characters"
              selectedSheetId={selectedSheetId}
              onSelectSheet={setSelectedSheetId}
              onChangeSheets={(sheets) => updateProject({ sheets })}
              onDesignCharacter={designCharacter}
              onExportBibleDocx={exportActions.docxBible}
              onJumpToUsage={handleJumpToUsage}
            />
          )}
          {section === 'characterDesigner' && (
            <CharacterDesignerView
              project={project}
              lang={lang}
              selectedSheetId={selectedSheetId}
              onSelectSheet={setSelectedSheetId}
              onChangeSheets={(sheets) => updateProject({ sheets })}
              onBackToCharacters={() => setSection('characters')}
              onNotify={notify}
            />
          )}
          {section === 'graph' && (
            <VisualGraphView
              project={project}
              lang={lang}
              onChangeGraph={(graph) => updateProject({ graph })}
              onOpenSheet={openSheet}
              onExportSvg={exportActions.svgGraph}
            />
          )}
          {section === 'worldmap' && (
            <WorldMapBoardView
              project={project}
              lang={lang}
              onChangeMaps={(worldMaps) => updateProject({ worldMaps })}
              onChangeMoodboard={(moodboard) => updateProject({ moodboard })}
              onOpenSheet={openSheet}
            />
          )}
          {section === 'production' && (
            <ProductionView
              project={project}
              lang={lang}
              onChangeSchedule={(shootingSchedule) => updateProject({ shootingSchedule })}
              onChangeFloorPlans={(floorPlans) => updateProject({ floorPlans })}
              onChangeBreakdowns={(sceneBreakdowns) => updateProject({ sceneBreakdowns })}
              onExportSchedulePdf={exportActions.pdfSchedule}
              onExportScheduleCsv={exportActions.csvSchedule}
              onExportFloorPlanSvg={(plan) =>
                exportTextFile(exportFloorPlanSvg(plan), `${base}-${slugifyFilename(plan.name)}.svg`, 'SVG', ['svg'])
              }
            />
          )}
          {section === 'plot' && (
            <PlotBoardView
              project={project}
              lang={lang}
              onChangeBeats={(beats) => updateProject({ beats })}
              onChangePlotlines={(plotlines) => updateProject({ plotlines })}
            />
          )}
        </main>

        {refOpen && (
          <QuickReferenceDrawer
            project={project}
            lang={lang}
            onClose={() => setRefOpen(false)}
            onOpenSheet={openSheet}
            onJumpToUsage={handleJumpToUsage}
          />
        )}
      </div>

      {paletteOpen && (
        <CommandPalette
          project={project}
          lang={lang}
          onClose={() => setPaletteOpen(false)}
          onNavigate={setSection}
          onOpenSheet={openSheet}
        />
      )}

      {confirmAction && (
        <div className="modal-backdrop" onClick={() => setConfirmAction(null)}>
          <div className="modal-box" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{confirmAction.title}</strong>
            </div>
            <div className="modal-body" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
              {confirmAction.message}
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setConfirmAction(null)}>{t(lang, 'action_cancel')}</button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  fn();
                }}
              >
                {t(lang, 'action_yes')}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
