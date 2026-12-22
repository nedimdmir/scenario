import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Clapperboard,
  Download,
  FilePlus,
  Film,
  FolderOpen,
  Globe,
  Kanban,
  Languages,
  Layers,
  LayoutDashboard,
  Moon,
  Network,
  PanelRight,
  Save,
  Sun,
} from 'lucide-react';
import type { Language, NavSection, Project } from './types/project';
import { LANGUAGE_OPTIONS, t } from './i18n';
import { createBlankProject, createSampleProject } from './data/sampleProject';
import {
  exportFDX,
  exportFountain,
  exportGraphSvg,
  exportNovelHtml,
  exportNovelMarkdown,
  exportScreenplayHtml,
  exportShotListCsv,
  exportStoryboardHtml,
  importFountain,
} from './utils/exporters';
import {
  exportPdfDocument,
  exportTextFile,
  importTextFile,
  loadAutosave,
  loadTheme,
  openProjectFile,
  saveAutosave,
  saveProjectFile,
  saveTheme,
  slugifyFilename,
} from './utils/storage';
import { DashboardView } from './components/DashboardView';
import { ScreenplayView } from './components/ScreenplayView';
import { NovelView } from './components/NovelView';
import { StoryboardView } from './components/StoryboardView';
import { BibleSheetsView } from './components/BibleSheetsView';
import { VisualGraphView } from './components/VisualGraphView';
import { WorldMapBoardView } from './components/WorldMapBoardView';
import { PlotBoardView } from './components/PlotBoardView';
import { QuickReferenceDrawer } from './components/QuickReferenceDrawer';

export default function App() {
  const [project, setProject] = useState<Project>(() => loadAutosave() ?? createSampleProject('tr'));
  const [section, setSection] = useState<NavSection>('dashboard');
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [refOpen, setRefOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState<'new' | 'export' | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const lang: Language = project.language || 'tr';

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.title = `${project.title || 'Scenario Studio'} — Scenario Studio`;
  }, [project.title]);

  // Debounced autosave to localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveAutosave(project);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Ctrl+S / Cmd+S shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave(e.shiftKey);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Close menus on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen]);

  const updateProject = (patch: Partial<Project>) => {
    setProject((prev) => ({
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));
    setDirty(true);
  };

  const handleSave = async (saveAs = false) => {
    try {
      const res = await saveProjectFile(project, filePath, saveAs);
      if (!res.canceled) {
        setFilePath(res.filePath);
        setDirty(false);
        notify(t(lang, 'action_saved'));
      }
    } catch (err) {
      notify(String(err));
    }
  };

  const handleOpen = async () => {
    try {
      const res = await openProjectFile();
      if (!res.canceled && res.project) {
        setProject(res.project);
        setFilePath(res.filePath);
        setDirty(false);
        setSelectedSheetId(null);
      }
    } catch (err) {
      notify(String(err));
    }
  };

  const handleNewBlank = () => {
    if (dirty && !window.confirm(t(lang, 'action_confirmReplace'))) return;
    setProject(createBlankProject(lang));
    setFilePath(null);
    setDirty(false);
    setSelectedSheetId(null);
    setSection('dashboard');
  };

  const handleLoadSample = () => {
    if (dirty && !window.confirm(t(lang, 'action_confirmReplace'))) return;
    setProject(createSampleProject(lang));
    setFilePath(null);
    setDirty(false);
    setSelectedSheetId(null);
    setSection('dashboard');
  };

  const syncScenesToStoryboard = () => {
    const existing = new Set(project.storyboard.map((p) => p.sceneRef.trim().toUpperCase()));
    const scenes = project.script.filter((b) => b.type === 'scene' && b.text.trim());
    const added = scenes
      .filter((s) => !existing.has(s.text.trim().toUpperCase()))
      .map((s, idx) => ({
        id: `pan_sync_${Date.now().toString(36)}_${idx}`,
        shotNumber: `${project.storyboard.length + idx + 1}A`,
        sceneRef: s.text.trim(),
        title: s.text.trim(),
        aspectRatio: project.storyboardAspect,
        framing: 'WS',
        angle: 'EYE',
        movement: 'STATIC',
        lens: '35mm',
        durationSec: 4,
        action: '',
        audio: '',
        notes: '',
      }));
    if (added.length > 0) {
      updateProject({ storyboard: [...project.storyboard, ...added] });
    }
    notify(`${t(lang, 'script_syncedToast')} (+${added.length})`);
    setSection('storyboard');
  };

  const handleImportFountain = async () => {
    const res = await importTextFile('.fountain,.txt', [
      { name: 'Fountain / Text', extensions: ['fountain', 'txt'] },
    ]);
    if (!res.canceled && res.content) {
      const blocks = importFountain(res.content);
      if (blocks.length > 0) {
        updateProject({ script: blocks });
        notify(`${t(lang, 'action_import')} (${blocks.length})`);
      }
    }
  };

  const openSheet = (sheetId: string) => {
    setSelectedSheetId(sheetId);
    setSection('sheets');
  };

  const base = slugifyFilename(project.title);

  const exportActions = {
    pdfScreenplay: () => exportPdfDocument(exportScreenplayHtml(project), `${base}-screenplay.pdf`, false),
    pdfNovel: () => exportPdfDocument(exportNovelHtml(project), `${base}-book.pdf`, false),
    pdfStoryboard: () => exportPdfDocument(exportStoryboardHtml(project), `${base}-storyboard.pdf`, true),
    fountain: () => exportTextFile(exportFountain(project), `${base}.fountain`, [{ name: 'Fountain', extensions: ['fountain'] }]),
    fdx: () => exportTextFile(exportFDX(project), `${base}.fdx`, [{ name: 'Final Draft XML', extensions: ['fdx'] }]),
    md: () => exportTextFile(exportNovelMarkdown(project), `${base}.md`, [{ name: 'Markdown', extensions: ['md'] }]),
    novelHtml: () => exportTextFile(exportNovelHtml(project), `${base}-book.html`, [{ name: 'HTML', extensions: ['html'] }]),
    csvShots: () => exportTextFile(exportShotListCsv(project), `${base}-shotlist.csv`, [{ name: 'CSV', extensions: ['csv'] }]),
    svgGraph: () => exportTextFile(exportGraphSvg(project), `${base}-relations.svg`, [{ name: 'SVG', extensions: ['svg'] }]),
  };

  const navItems: { id: NavSection; icon: React.ReactNode; label: string; count?: number }[] = [
    { id: 'dashboard', icon: <LayoutDashboard size={17} />, label: t(lang, 'nav_dashboard') },
    { id: 'screenplay', icon: <Clapperboard size={17} />, label: t(lang, 'nav_screenplay'), count: project.script.filter((b) => b.type === 'scene').length },
    { id: 'novel', icon: <BookOpen size={17} />, label: t(lang, 'nav_novel'), count: project.chapters.length },
    { id: 'storyboard', icon: <Film size={17} />, label: t(lang, 'nav_storyboard'), count: project.storyboard.length },
    { id: 'sheets', icon: <Layers size={17} />, label: t(lang, 'nav_sheets'), count: project.sheets.length },
    { id: 'graph', icon: <Network size={17} />, label: t(lang, 'nav_graph'), count: project.graph.nodes.length },
    { id: 'worldmap', icon: <Globe size={17} />, label: t(lang, 'nav_worldmap') },
    { id: 'plot', icon: <Kanban size={17} />, label: t(lang, 'nav_plot'), count: project.beats.length },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">
            <Clapperboard size={18} />
            <span>{t(lang, 'appName')}</span>
          </div>
          <input
            className="title-input"
            value={project.title}
            onChange={(e) => updateProject({ title: e.target.value })}
          />
          <span className={`save-badge ${dirty ? 'unsaved' : ''}`}>
            {dirty ? t(lang, 'action_unsaved') : t(lang, 'action_saved')}
          </span>
        </div>

        <div className="topbar-right">
          {/* New Project Dropdown */}
          <div className="dropdown" onClick={(e) => e.stopPropagation()}>
            <button
              className="btn btn-sm"
              onClick={() => setMenuOpen((m) => (m === 'new' ? null : 'new'))}
            >
              <FilePlus size={14} /> {t(lang, 'action_new')} <ChevronDown size={12} />
            </button>
            {menuOpen === 'new' && (
              <div className="dropdown-menu">
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); handleNewBlank(); }}>
                  {t(lang, 'action_newBlank')}
                </button>
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); handleLoadSample(); }}>
                  {t(lang, 'action_loadSample')}
                </button>
              </div>
            )}
          </div>

          <button className="btn btn-sm" onClick={handleOpen}>
            <FolderOpen size={14} /> {t(lang, 'action_open')}
          </button>
          <button className="btn btn-sm btn-primary" onClick={() => handleSave(false)}>
            <Save size={14} /> {t(lang, 'action_save')}
          </button>

          {/* Export Dropdown */}
          <div className="dropdown" onClick={(e) => e.stopPropagation()}>
            <button
              className="btn btn-sm"
              onClick={() => setMenuOpen((m) => (m === 'export' ? null : 'export'))}
            >
              <Download size={14} /> {t(lang, 'action_export')} <ChevronDown size={12} />
            </button>
            {menuOpen === 'export' && (
              <div className="dropdown-menu">
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.pdfScreenplay(); }}>
                  {t(lang, 'export_pdfScreenplay')}
                </button>
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.pdfNovel(); }}>
                  {t(lang, 'export_pdfNovel')}
                </button>
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.pdfStoryboard(); }}>
                  {t(lang, 'export_pdfStoryboard')}
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.fountain(); }}>
                  {t(lang, 'export_fountain')}
                </button>
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.fdx(); }}>
                  {t(lang, 'export_fdx')}
                </button>
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.md(); }}>
                  {t(lang, 'export_markdown')}
                </button>
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.novelHtml(); }}>
                  {t(lang, 'export_novelHtml')}
                </button>
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.csvShots(); }}>
                  {t(lang, 'export_csvShots')}
                </button>
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); exportActions.svgGraph(); }}>
                  {t(lang, 'export_svgGraph')}
                </button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setMenuOpen(null); handleSave(true); }}>
                  {t(lang, 'action_saveAs')} (.scenario.json)
                </button>
              </div>
            )}
          </div>

          {/* Language Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Languages size={14} color="var(--text-muted)" />
            <select
              className="select select-compact"
              value={lang}
              onChange={(e) => updateProject({ language: e.target.value as Language })}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.flag} · {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            className="btn btn-sm btn-icon"
            onClick={() => setTheme((cur) => (cur === 'dark' ? 'light' : 'dark'))}
            title={t(lang, 'action_theme')}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <button
            className={`btn btn-sm ${refOpen ? 'btn-primary' : ''}`}
            onClick={() => setRefOpen((v) => !v)}
            title={t(lang, 'action_reference')}
          >
            <PanelRight size={14} /> {t(lang, 'action_reference')}
          </button>
        </div>
      </header>

      <div className="workspace">
        <nav className="sidebar">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${section === item.id ? 'active' : ''}`}
              onClick={() => setSection(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="nav-count">{item.count}</span>
              )}
            </button>
          ))}
        </nav>

        <main className="main-content">
          {section === 'dashboard' && (
            <DashboardView
              project={project}
              lang={lang}
              onChangeMeta={updateProject}
              onNavigate={setSection}
              onNewBlank={handleNewBlank}
              onLoadSample={handleLoadSample}
            />
          )}
          {section === 'screenplay' && (
            <ScreenplayView
              project={project}
              lang={lang}
              onChangeScript={(script) => updateProject({ script })}
              onSyncStoryboard={syncScenesToStoryboard}
              onImportFountain={handleImportFountain}
              onExportFountain={exportActions.fountain}
              onExportFdx={exportActions.fdx}
              onExportPdf={exportActions.pdfScreenplay}
            />
          )}
          {section === 'novel' && (
            <NovelView
              project={project}
              lang={lang}
              onChangeChapters={(chapters) => updateProject({ chapters })}
              onExportMarkdown={exportActions.md}
              onExportPdf={exportActions.pdfNovel}
            />
          )}
          {section === 'storyboard' && (
            <StoryboardView
              project={project}
              lang={lang}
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
              selectedSheetId={selectedSheetId}
              onSelectSheet={setSelectedSheetId}
              onChangeSheets={(sheets) => updateProject({ sheets })}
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
            sheets={project.sheets}
            lang={lang}
            onClose={() => setRefOpen(false)}
            onOpenSheet={(id) => {
              openSheet(id);
            }}
          />
        )}
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
