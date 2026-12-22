import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  FileDown,
  Heading2,
  Italic,
  Maximize2,
  Minimize2,
  Minus,
  Quote,
  Trash2,
} from 'lucide-react';
import type { Chapter, ChapterStatus, Language, Project } from '../types/project';
import { t } from '../i18n';
import { countWords } from '../utils/exporters';

interface Props {
  project: Project;
  lang: Language;
  onChangeChapters: (chapters: Chapter[]) => void;
  onExportMarkdown: () => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
}

export function NovelView({
  project,
  lang,
  onChangeChapters,
  onExportMarkdown,
  onExportDocx,
  onExportPdf,
}: Props) {
  const [activeId, setActiveId] = useState<string>(project.chapters[0]?.id ?? '');
  const [focusMode, setFocusMode] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const active = project.chapters.find((c) => c.id === activeId) ?? project.chapters[0];
  const characters = useMemo(() => project.sheets.filter((s) => s.category === 'character'), [project.sheets]);
  const locations = useMemo(() => project.sheets.filter((s) => s.category === 'location'), [project.sheets]);

  const totalWords = project.chapters.reduce((s, c) => s + countWords(c.content), 0);
  const chapterWords = active ? countWords(active.content) : 0;
  const pct = project.wordGoal > 0 ? Math.min(100, Math.round((totalWords / project.wordGoal) * 100)) : 0;

  const updateChapter = (id: string, patch: Partial<Chapter>) => {
    onChangeChapters(project.chapters.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const addChapter = () => {
    const ch: Chapter = {
      id: `ch_${Date.now().toString(36)}`,
      part: active?.part || (lang === 'tr' ? 'Kısım I' : 'Part I'),
      title: `${lang === 'tr' ? 'Bölüm' : 'Chapter'} ${project.chapters.length + 1}`,
      synopsis: '',
      content: '',
      status: 'draft',
      notes: '',
    };
    onChangeChapters([...project.chapters, ch]);
    setActiveId(ch.id);
  };

  const moveChapter = (id: string, dir: -1 | 1) => {
    const idx = project.chapters.findIndex((c) => c.id === id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= project.chapters.length) return;
    const copy = [...project.chapters];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    onChangeChapters(copy);
  };

  const deleteChapter = (id: string) => {
    if (project.chapters.length <= 1) return;
    const remaining = project.chapters.filter((c) => c.id !== id);
    onChangeChapters(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? '');
  };

  const insertFormat = (before: string, after = '') => {
    const el = editorRef.current;
    if (!el || !active) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = active.content.slice(start, end);
    const next =
      active.content.slice(0, start) + before + selected + after + active.content.slice(end);
    updateChapter(active.id, { content: next });
    setTimeout(() => {
      el.focus();
      el.selectionStart = start + before.length;
      el.selectionEnd = start + before.length + selected.length;
    }, 10);
  };

  // Group chapters by Part
  const grouped = useMemo(() => {
    const map = new Map<string, Chapter[]>();
    for (const ch of project.chapters) {
      const k = ch.part || '—';
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(ch);
    }
    return Array.from(map.entries());
  }, [project.chapters]);

  const editorBody = active && (
    <div className={focusMode ? 'focus-overlay' : 'novel-editor-wrap'}>
      <div
        className="novel-paper"
        style={focusMode ? { padding: '24px 16px', overflowY: 'auto', maxWidth: 820 } : undefined}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div className="toolbar-group">
            <button className="btn btn-sm" onClick={() => insertFormat('**', '**')} title={t(lang, 'novel_fmtBold')}>
              <Bold size={13} />
            </button>
            <button className="btn btn-sm" onClick={() => insertFormat('*', '*')} title={t(lang, 'novel_fmtItalic')}>
              <Italic size={13} />
            </button>
            <button className="btn btn-sm" onClick={() => insertFormat('\n## ', '\n')} title={t(lang, 'novel_fmtHeading')}>
              <Heading2 size={13} />
            </button>
            <button className="btn btn-sm" onClick={() => insertFormat('\n> ', '\n')} title={t(lang, 'novel_fmtQuote')}>
              <Quote size={13} />
            </button>
            <button className="btn btn-sm" onClick={() => insertFormat('\n\n***\n\n')} title={t(lang, 'novel_fmtBreak')}>
              <Minus size={13} /> ***
            </button>
          </div>
          <div className="toolbar-group">
            <span className="badge">
              {chapterWords.toLocaleString()} {t(lang, 'novel_words')} · ~{Math.max(1, Math.round(chapterWords / 220))} {t(lang, 'novel_readTime')}
            </span>
            <button className="btn btn-sm" onClick={() => setFocusMode((v) => !v)}>
              {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {focusMode ? t(lang, 'novel_exitFocus') : t(lang, 'novel_focusMode')}
            </button>
          </div>
        </div>

        {!focusMode && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
              <div>
                <label className="field-label">{t(lang, 'novel_chapterTitle')}</label>
                <input
                  className="input"
                  value={active.title}
                  onChange={(e) => updateChapter(active.id, { title: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">{t(lang, 'novel_part')}</label>
                <input
                  className="input"
                  value={active.part}
                  onChange={(e) => updateChapter(active.id, { part: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">{t(lang, 'novel_status')}</label>
                <select
                  className="select"
                  value={active.status}
                  onChange={(e) => updateChapter(active.id, { status: e.target.value as ChapterStatus })}
                >
                  <option value="draft">{t(lang, 'novel_statusDraft')}</option>
                  <option value="revised">{t(lang, 'novel_statusRevised')}</option>
                  <option value="final">{t(lang, 'novel_statusFinal')}</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: 8 }}>
              <div>
                <label className="field-label">{t(lang, 'novel_pov')}</label>
                <select
                  className="select"
                  value={active.povCharacterId || ''}
                  onChange={(e) => updateChapter(active.id, { povCharacterId: e.target.value || undefined })}
                >
                  <option value="">{t(lang, 'action_none')}</option>
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">{t(lang, 'novel_location')}</label>
                <select
                  className="select"
                  value={active.locationId || ''}
                  onChange={(e) => updateChapter(active.id, { locationId: e.target.value || undefined })}
                >
                  <option value="">{t(lang, 'action_none')}</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">{t(lang, 'novel_synopsis')}</label>
                <input
                  className="input"
                  value={active.synopsis}
                  onChange={(e) => updateChapter(active.id, { synopsis: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        <textarea
          ref={editorRef}
          className="novel-textarea"
          value={active.content}
          placeholder={t(lang, 'novel_editorPlaceholder')}
          onChange={(e) => updateChapter(active.id, { content: e.target.value })}
        />

        {!focusMode && (
          <div>
            <label className="field-label">{t(lang, 'novel_notes')}</label>
            <textarea
              className="textarea"
              rows={2}
              value={active.notes}
              onChange={(e) => updateChapter(active.id, { notes: e.target.value })}
            />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'nav_novel')}</h2>
          <span className="badge">
            {totalWords.toLocaleString()} / {project.wordGoal.toLocaleString()} {t(lang, 'novel_words')} ({pct}%)
          </span>
        </div>
        <div className="toolbar-group">
          <button className="btn btn-sm" onClick={onExportMarkdown}>
            <FileDown size={13} /> .md
          </button>
          <button className="btn btn-sm" onClick={onExportDocx}>
            <FileDown size={13} /> .docx
          </button>
          <button className="btn btn-sm btn-primary" onClick={onExportPdf}>
            <FileDown size={13} /> PDF
          </button>
        </div>
      </div>

      <div className="split-pane">
        <aside className="pane-left">
          <div className="pane-left-header">
            <strong style={{ fontSize: 12.5 }}>{t(lang, 'novel_binder')}</strong>
            <button className="btn btn-sm btn-primary" onClick={addChapter}>
              {t(lang, 'novel_addChapter')}
            </button>
          </div>
          <div className="pane-list">
            {grouped.map(([part, chapters]) => (
              <div key={part} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-dim)', padding: '6px 8px 3px' }}>
                  {part}
                </div>
                {chapters.map((ch) => (
                  <div
                    key={ch.id}
                    className={`list-row ${active?.id === ch.id ? 'active' : ''}`}
                    onClick={() => setActiveId(ch.id)}
                    style={{ flexDirection: 'column', alignItems: 'stretch', gap: 3 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`status-dot status-${ch.status}`} />
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 500 }}>
                        {ch.title || 'Untitled'}
                      </span>
                      <span style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>
                        {countWords(ch.content)}
                      </span>
                    </div>
                    {active?.id === ch.id && (
                      <div style={{ display: 'flex', gap: 3, justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-ghost btn-icon"
                          onClick={(e) => { e.stopPropagation(); moveChapter(ch.id, -1); }}
                          title={t(lang, 'action_moveUp')}
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          className="btn btn-ghost btn-icon"
                          onClick={(e) => { e.stopPropagation(); moveChapter(ch.id, 1); }}
                          title={t(lang, 'action_moveDown')}
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          className="btn btn-ghost btn-icon btn-danger"
                          onClick={(e) => { e.stopPropagation(); deleteChapter(ch.id); }}
                          title={t(lang, 'action_delete')}
                          disabled={project.chapters.length <= 1}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div style={{ padding: 10, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>{t(lang, 'dash_progress')}</span>
              <span>{pct}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </aside>

        {editorBody}
      </div>
    </div>
  );
}
