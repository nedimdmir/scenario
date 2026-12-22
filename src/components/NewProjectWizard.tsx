import { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Layers,
  Lock,
  Plus,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { BeatCard, Language, Project, ProjectType, Sheet } from '../types/project';
import { t } from '../i18n';
import { STORY_TEMPLATES } from '../data/sampleProject';
import { characterSvgToDataUrl, defaultCharacterDesign } from '../utils/characterSvg';
import { pickImageFile } from '../utils/storage';

interface StarterChar {
  id: string;
  name: string;
  role: string;
  bio: string;
  image?: string;
}

interface Props {
  lang: Language;
  onClose: () => void;
  onCreate: (project: Project, password: string | null, chooseCustomPath?: boolean) => Promise<void>;
}

const GENRE_CHIPS_TR = ['Bilim Kurgu', 'Dram', 'Gerilim', 'Fantastik', 'Komedi', 'Korku', 'Tarihi', 'Noir'];
const GENRE_CHIPS_EN = ['Sci-Fi', 'Drama', 'Thriller', 'Fantasy', 'Comedy', 'Horror', 'Historical', 'Noir'];

export function NewProjectWizard({ lang, onClose, onCreate }: Props) {
  const isTr = lang === 'tr';
  const [step, setStep] = useState(1);
  const [projectType, setProjectType] = useState<ProjectType>('hybrid');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [customGenre, setCustomGenre] = useState('');
  const [logline, setLogline] = useState('');
  const [wordGoal, setWordGoal] = useState(50000);
  const [coverImage, setCoverImage] = useState<string | undefined>(undefined);
  const [templateId, setTemplateId] = useState('three_act');

  const [worldName, setWorldName] = useState('');
  const [worldEra, setWorldEra] = useState('');
  const [worldRules, setWorldRules] = useState('');
  const [locationName, setLocationName] = useState('');
  const [itemName, setItemName] = useState('');
  const [characters, setCharacters] = useState<StarterChar[]>([
    { id: 'c1', name: '', role: isTr ? 'Baş Karakter' : 'Protagonist', bio: '' },
  ]);

  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [saveMode, setSaveMode] = useState<'default' | 'custom'>('default');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const genreChips = isTr ? GENRE_CHIPS_TR : GENRE_CHIPS_EN;

  const toggleGenre = (g: string) => {
    setSelectedGenres((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  };

  const addCustomGenre = () => {
    const clean = customGenre.trim();
    if (!clean) return;
    if (!selectedGenres.includes(clean)) setSelectedGenres((prev) => [...prev, clean]);
    setCustomGenre('');
  };

  const uploadCover = async () => {
    const img = await pickImageFile(1280);
    if (img) setCoverImage(img);
  };

  const uploadCharImg = async (id: string) => {
    const img = await pickImageFile(720);
    if (img) setCharacters((prev) => prev.map((c) => (c.id === id ? { ...c, image: img } : c)));
  };

  const addChar = () => {
    setCharacters((prev) => [
      ...prev,
      { id: `c_${Date.now().toString(36)}`, name: '', role: '', bio: '' },
    ]);
  };

  const finish = async () => {
    setError('');
    if (password && password !== passwordConfirm) {
      setError(t(lang, 'hub_mismatchPassword'));
      return;
    }
    setCreating(true);
    try {
      const sheets: Sheet[] = [];
      const ts = Date.now().toString(36);
      const validWorld = worldName.trim();
      let worldId: string | undefined;

      if (validWorld || worldEra.trim() || worldRules.trim()) {
        worldId = `sh_world_${ts}`;
        sheets.push({
          id: worldId,
          category: 'world',
          name: validWorld || (isTr ? 'Ana Dünya' : 'Main World'),
          subtitle: worldEra.trim(),
          tags: selectedGenres.map((x) => x.toLowerCase()),
          summary: worldRules.trim(),
          fields: {
            history: worldEra.trim(),
            rules: worldRules.trim(),
          },
          customFields: [],
          gallery: [],
          linkedIds: [],
          color: '#a855f7',
        });
      }

      const validChars = characters.filter((c) => c.name.trim());
      const charSheets: Sheet[] = validChars.map((c, idx) => {
        const design = defaultCharacterDesign(isTr);
        const autoImg = c.image || characterSvgToDataUrl(design);
        return {
          id: `sh_char_${ts}_${idx}`,
          category: 'character',
          name: c.name.trim(),
          subtitle: c.role.trim(),
          image: autoImg,
          tags: [],
          summary: c.bio.trim(),
          fields: { role: c.role.trim() },
          customFields: [],
          gallery: [],
          linkedIds: worldId ? [worldId] : [],
          color: idx === 0 ? '#f5b44b' : idx === 1 ? '#ef4444' : '#38bdf8',
          design,
        };
      });
      sheets.push(...charSheets);

      if (locationName.trim()) {
        sheets.push({
          id: `sh_loc_${ts}`,
          category: 'location',
          name: locationName.trim(),
          subtitle: '',
          tags: [],
          summary: '',
          fields: {},
          customFields: [],
          gallery: [],
          linkedIds: worldId ? [worldId] : [],
          color: '#10b981',
        });
      }

      if (itemName.trim()) {
        sheets.push({
          id: `sh_item_${ts}`,
          category: 'item',
          name: itemName.trim(),
          subtitle: '',
          tags: [],
          summary: '',
          fields: {},
          customFields: [],
          gallery: [],
          linkedIds: charSheets[0] ? [charSheets[0].id] : [],
          color: '#38bdf8',
        });
      }

      // Build initial relationship graph from starter sheets
      const nodes = sheets
        .filter((s) => s.category !== 'world')
        .map((s, idx, arr) => {
          const a = (idx / Math.max(1, arr.length)) * Math.PI * 2 - Math.PI / 2;
          return {
            id: `gn_${s.id}`,
            sheetId: s.id,
            label: s.name,
            category: s.category,
            x: Math.round(440 + Math.cos(a) * 190),
            y: Math.round(260 + Math.sin(a) * 150),
            color: s.color,
            image: s.image,
          };
        });

      const tpl = STORY_TEMPLATES.find((x) => x.id === templateId);
      const beats: BeatCard[] = tpl
        ? tpl.beats(isTr).map((b, i) => ({
            ...b,
            id: `bt_${ts}_${i}`,
            plotlineId: 'pl_main',
            status: 'draft',
          }))
        : [];

      const firstLoc = locationName.trim() || (isTr ? 'MEKAN' : 'LOCATION');
      const project: Project = {
        schemaVersion: 2,
        id: `proj_${Date.now()}`,
        title: title.trim() || (isTr ? 'Adsız Proje' : 'Untitled Project'),
        author: author.trim(),
        genre: selectedGenres.join(', '),
        genres: selectedGenres,
        logline: logline.trim(),
        type: projectType,
        language: lang,
        wordGoal: Math.max(1000, Number(wordGoal) || 50000),
        coverImage,
        updatedAt: new Date().toISOString(),
        script: [
          { id: `blk_1_${ts}`, type: 'scene', text: `${t(lang, 'slug_int')} ${firstLoc.toUpperCase()} - ${t(lang, 'slug_day')}` },
          {
            id: `blk_2_${ts}`,
            type: 'action',
            text: logline.trim() || (isTr ? 'İlk sahnenizi buraya yazın...' : 'Write your opening scene here...'),
          },
          ...(charSheets[0]
            ? [
                { id: `blk_3_${ts}`, type: 'character' as const, text: charSheets[0].name.toUpperCase() },
                { id: `blk_4_${ts}`, type: 'dialogue' as const, text: '...' },
              ]
            : []),
        ],
        chapters: [
          {
            id: `ch_1_${ts}`,
            part: isTr ? 'Kısım I' : 'Part I',
            title: isTr ? 'Bölüm 1' : 'Chapter 1',
            synopsis: logline.trim(),
            content: '',
            status: 'draft',
            povCharacterId: charSheets[0]?.id,
            notes: '',
          },
        ],
        sheets,
        storyboard: [],
        storyboardAspect: '16:9',
        graph: { nodes, edges: [] },
        worldMaps: [
          {
            id: `map_1_${ts}`,
            name: validWorld || (isTr ? 'Ana Harita' : 'Main Map'),
            pins: locationName.trim()
              ? [{ id: `pin_1_${ts}`, xPct: 50, yPct: 48, label: locationName.trim(), description: '', color: '#10b981' }]
              : [],
          },
        ],
        moodboard: [],
        plotlines: [
          { id: 'pl_main', name: isTr ? 'Ana Olay Örgüsü' : 'Main Plot', color: '#f5b44b' },
          { id: 'pl_sub', name: isTr ? 'Yan Hikaye' : 'Subplot', color: '#38bdf8' },
        ],
        beats,
        snapshots: [],
      };

      await onCreate(project, password || null, saveMode === 'custom');
    } catch (err) {
      setError(String(err));
      setCreating(false);
    }
  };

  const steps = [
    { n: 1, label: t(lang, 'wiz_step1') },
    { n: 2, label: t(lang, 'wiz_step2') },
    { n: 3, label: t(lang, 'wiz_step3') },
    { n: 4, label: t(lang, 'wiz_step4') },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 860 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <strong style={{ fontSize: 16 }}>{t(lang, 'wiz_title')}</strong>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        {/* Stepper */}
        <div className="wizard-stepper">
          {steps.map((s) => (
            <div key={s.n} className={`wizard-step ${step === s.n ? 'active' : step > s.n ? 'done' : ''}`}>
              <div className="wizard-dot">{step > s.n ? <Check size={13} /> : s.n}</div>
              <span>{s.label}</span>
            </div>
          ))}
        </div>

        <div className="modal-body" style={{ minHeight: 380, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {step === 1 && (
            <div className="wizard-type-grid">
              {([
                {
                  id: 'screenplay' as const,
                  icon: <Clapperboard size={28} />,
                  title: t(lang, 'nav_screenplay'),
                  desc: t(lang, 'wiz_typeScreenplayDesc'),
                },
                {
                  id: 'novel' as const,
                  icon: <BookOpen size={28} />,
                  title: t(lang, 'nav_novel'),
                  desc: t(lang, 'wiz_typeNovelDesc'),
                },
                {
                  id: 'hybrid' as const,
                  icon: <Layers size={28} />,
                  title: t(lang, 'dash_modeHybrid'),
                  desc: t(lang, 'wiz_typeHybridDesc'),
                },
              ]).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`wizard-type-card ${projectType === opt.id ? 'selected' : ''}`}
                  onClick={() => setProjectType(opt.id)}
                >
                  <div className="wizard-type-icon">{opt.icon}</div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{opt.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>{opt.desc}</div>
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 16, alignItems: 'start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label className="field-label">{t(lang, 'dash_projectTitle')}</label>
                    <input
                      className="input"
                      autoFocus
                      value={title}
                      placeholder={isTr ? 'Örn: Kızıl Yörünge' : 'e.g. Crimson Orbit'}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label className="field-label">{t(lang, 'dash_author')}</label>
                      <input className="input" value={author} onChange={(e) => setAuthor(e.target.value)} />
                    </div>
                    <div>
                      <label className="field-label">{t(lang, 'dash_genre')} ({selectedGenres.length})</label>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <input
                          className="input"
                          placeholder={t(lang, 'genre_addPlaceholder')}
                          value={customGenre}
                          onChange={(e) => setCustomGenre(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addCustomGenre();
                            }
                          }}
                        />
                        <button type="button" className="btn btn-sm" onClick={addCustomGenre}>+</button>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {genreChips.map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`btn btn-sm ${selectedGenres.includes(g) ? 'btn-primary' : 'btn-ghost'}`}
                        style={{ border: '1px solid var(--border)' }}
                        onClick={() => toggleGenre(g)}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  {selectedGenres.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{t(lang, 'genre_selected')}:</span>
                      {selectedGenres.map((g) => (
                        <span key={g} className="badge" style={{ color: 'var(--accent)', gap: 4 }}>
                          {g}
                          <button type="button" style={{ border: 'none', background: 'transparent', padding: 0, color: 'inherit' }} onClick={() => toggleGenre(g)}>×</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="field-label">{t(lang, 'wiz_cover')}</label>
                  <button
                    type="button"
                    className="wizard-cover-box"
                    onClick={uploadCover}
                  >
                    {coverImage ? (
                      <img src={coverImage} alt="cover" style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'rgba(0,0,0,0.16)' }} />
                    ) : (
                      <>
                        <Upload size={20} color="var(--text-muted)" />
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t(lang, 'action_upload')}</span>
                      </>
                    )}
                  </button>
                  {coverImage && (
                    <button type="button" className="btn btn-sm btn-danger" style={{ marginTop: 6, width: '100%', justifyContent: 'center' }} onClick={() => setCoverImage(undefined)}>
                      <X size={12} /> {t(lang, 'action_clearImage')}
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="field-label">{t(lang, 'dash_logline')}</label>
                <textarea className="textarea" rows={3} value={logline} onChange={(e) => setLogline(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="field-label">{t(lang, 'wiz_template')}</label>
                  <select className="select" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                    <option value="">{t(lang, 'action_none')}</option>
                    {STORY_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>{t(lang, tpl.labelKey)}</option>
                    ))}
                  </select>
                </div>
                {projectType !== 'screenplay' && (
                  <div>
                    <label className="field-label">{t(lang, 'dash_wordGoal')}</label>
                    <input
                      className="input"
                      type="number"
                      min={1000}
                      step={5000}
                      value={wordGoal}
                      onChange={(e) => setWordGoal(Number(e.target.value) || 50000)}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label">{t(lang, 'wiz_worldName')}</label>
                  <input className="input" value={worldName} onChange={(e) => setWorldName(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">{t(lang, 'wiz_worldEra')}</label>
                  <input className="input" value={worldEra} onChange={(e) => setWorldEra(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">{t(lang, 'wiz_worldRules')}</label>
                  <input className="input" value={worldRules} onChange={(e) => setWorldRules(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">{t(lang, 'wiz_starterLoc')}</label>
                  <input className="input" value={locationName} onChange={(e) => setLocationName(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">{t(lang, 'wiz_starterItem')}</label>
                  <input className="input" value={itemName} onChange={(e) => setItemName(e.target.value)} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13.5 }}>{t(lang, 'wiz_starterCast')}</strong>
                <button className="btn btn-sm btn-primary" onClick={addChar}>
                  <Plus size={12} /> {t(lang, 'wiz_addChar')}
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {characters.map((c) => (
                  <div key={c.id} className="card" style={{ padding: 10, display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => uploadCharImg(c.id)}
                        style={{
                          width: 56,
                          height: 56,
                          borderRadius: 10,
                          overflow: 'hidden',
                          border: '1px solid var(--border)',
                          background: 'var(--bg-elev)',
                          padding: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        title={t(lang, 'action_upload')}
                      >
                        {c.image ? (
                          <img src={c.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'rgba(0,0,0,0.14)' }} />
                        ) : (
                          <User size={22} color="var(--text-dim)" />
                        )}
                      </button>
                      {c.image && (
                        <button
                          type="button"
                          title={t(lang, 'action_clearImage')}
                          onClick={() => setCharacters((prev) => prev.map((x) => (x.id === c.id ? { ...x, image: undefined } : x)))}
                          style={{ position: 'absolute', top: -6, right: -6, width: 18, height: 18, borderRadius: '50%', border: 'none', background: '#ef4444', color: '#fff', fontSize: 11, lineHeight: 1, padding: 0 }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: 8 }}>
                      <input
                        className="input"
                        placeholder={t(lang, 'wiz_charName')}
                        value={c.name}
                        onChange={(e) =>
                          setCharacters((prev) => prev.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))
                        }
                      />
                      <input
                        className="input"
                        placeholder={t(lang, 'wiz_charRole')}
                        value={c.role}
                        onChange={(e) =>
                          setCharacters((prev) => prev.map((x) => (x.id === c.id ? { ...x, role: e.target.value } : x)))
                        }
                      />
                      <input
                        className="input"
                        placeholder={t(lang, 'wiz_charBio')}
                        value={c.bio}
                        onChange={(e) =>
                          setCharacters((prev) => prev.map((x) => (x.id === c.id ? { ...x, bio: e.target.value } : x)))
                        }
                      />
                    </div>
                    <button
                      className="btn btn-sm btn-ghost btn-danger"
                      onClick={() => setCharacters((prev) => prev.filter((x) => x.id !== c.id))}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                  <Lock size={17} color="var(--accent)" /> {t(lang, 'wiz_pwTitle')}
                </div>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  {t(lang, 'wiz_pwHint')}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label className="field-label">{t(lang, 'hub_password')}</label>
                    <input
                      className="input"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'hub_passwordConfirm')}</label>
                    <input
                      className="input"
                      type="password"
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                    />
                  </div>
                </div>
                {error && <div style={{ color: 'var(--danger)', fontSize: 12.5 }}>{error}</div>}
              </div>

              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong style={{ fontSize: 14 }}>{t(lang, 'wiz_saveLocation')}</strong>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className={`btn ${saveMode === 'default' ? 'btn-primary' : ''}`}
                    style={{ justifyContent: 'center', padding: '10px 12px' }}
                    onClick={() => setSaveMode('default')}
                  >
                    {t(lang, 'wiz_saveDefault')}
                  </button>
                  <button
                    type="button"
                    className={`btn ${saveMode === 'custom' ? 'btn-primary' : ''}`}
                    style={{ justifyContent: 'center', padding: '10px 12px' }}
                    onClick={() => setSaveMode('custom')}
                  >
                    {t(lang, 'wiz_saveCustom')}
                  </button>
                </div>
              </div>

              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13.5, color: 'var(--accent)' }}>{t(lang, 'wiz_summaryTitle')}</strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, fontSize: 13 }}>
                  <div><strong>{t(lang, 'dash_projectTitle')}:</strong> {title || '—'}</div>
                  <div><strong>{t(lang, 'dash_mode')}:</strong> {projectType}</div>
                  <div><strong>{t(lang, 'wiz_starterCast')}:</strong> {characters.filter((c) => c.name.trim()).length}</div>
                  <div><strong>{t(lang, 'hub_locked')}:</strong> {password ? 'AES-256 ✓' : t(lang, 'sec_unlocked')}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            className="btn"
            onClick={() => (step > 1 ? setStep(step - 1) : onClose())}
          >
            <ChevronLeft size={15} /> {step > 1 ? t(lang, 'wiz_back') : t(lang, 'action_cancel')}
          </button>
          {step < 4 ? (
            <button
              className="btn btn-primary"
              onClick={() => setStep(step + 1)}
            >
              {t(lang, 'wiz_next')} <ChevronRight size={15} />
            </button>
          ) : (
            <button
              className="btn btn-primary"
              disabled={creating}
              onClick={finish}
            >
              <Check size={15} /> {t(lang, 'wiz_create')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
