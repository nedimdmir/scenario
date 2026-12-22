import { useMemo, useState } from 'react';
import { ArrowLeft, Pencil, Plus, Save, Search, Upload, User, X } from 'lucide-react';
import type { CharacterDesign, Language, Project, Sheet } from '../types/project';
import { t } from '../i18n';
import { characterSvgToDataUrl, defaultCharacterDesign, renderCharacterSvg } from '../utils/characterSvg';
import { pickImageFile } from '../utils/storage';
import { SketchModal } from './SketchModal';

interface Props {
  project: Project;
  lang: Language;
  selectedSheetId: string | null;
  onSelectSheet: (id: string) => void;
  onChangeSheets: (sheets: Sheet[]) => void;
  onBackToCharacters?: () => void;
  onNotify: (msg: string) => void;
}

const SKIN_SWATCHES = ['#fde2c8', '#f1c29f', '#e5b899', '#d29970', '#a9714b', '#6d4730', '#cbd5e1', '#93c5fd'];
const HAIR_SWATCHES = ['#111827', '#3f2e21', '#7c4a1e', '#b45309', '#d97706', '#64748b', '#e2e8f0', '#0284c7', '#be123c'];

function RadarChart({ traits }: { traits: CharacterDesign['traits'] }) {
  const cx = 130;
  const cy = 120;
  const R = 82;
  const n = Math.max(3, traits.length);

  const pt = (i: number, ratio: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * R * ratio, cy + Math.sin(a) * R * ratio] as const;
  };

  const rings = [0.25, 0.5, 0.75, 1].map((r) =>
    traits.map((_, i) => pt(i, r).join(',')).join(' ')
  );
  const poly = traits.map((tr, i) => pt(i, Math.max(0.05, Math.min(1, tr.value / 10))).join(',')).join(' ');

  return (
    <svg viewBox="0 0 260 240" style={{ width: '100%', maxWidth: 260, display: 'block', margin: '0 auto' }}>
      {rings.map((pts, idx) => (
        <polygon key={idx} points={pts} fill="none" stroke="var(--border)" strokeWidth="1" />
      ))}
      {traits.map((_, i) => {
        const [x, y] = pt(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" strokeWidth="1" />;
      })}
      <polygon points={poly} fill="rgba(245, 180, 75, 0.28)" stroke="var(--accent)" strokeWidth="2" />
      {traits.map((tr, i) => {
        const [x, y] = pt(i, Math.max(0.05, Math.min(1, tr.value / 10)));
        const [lx, ly] = pt(i, 1.24);
        return (
          <g key={i}>
            <circle cx={x} cy={y} r="3.5" fill="var(--accent)" />
            <text
              x={lx}
              y={ly}
              fill="var(--text-muted)"
              fontSize="10.5"
              fontWeight="600"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {tr.label.slice(0, 10)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function CharacterDesignerView({
  project,
  lang,
  selectedSheetId,
  onSelectSheet,
  onChangeSheets,
  onBackToCharacters,
  onNotify,
}: Props) {
  const isTr = lang === 'tr';
  const [sketchOpen, setSketchOpen] = useState(false);
  const [castSearch, setCastSearch] = useState('');

  const characters = useMemo(
    () => project.sheets.filter((s) => s.category === 'character'),
    [project.sheets]
  );

  const active =
    characters.find((c) => c.id === selectedSheetId) ?? characters[0] ?? null;

  const design: CharacterDesign = active?.design ?? defaultCharacterDesign(isTr);

  const updateDesign = (patch: Partial<CharacterDesign>) => {
    if (!active) return;
    const next = { ...design, ...patch };
    onChangeSheets(
      project.sheets.map((s) => (s.id === active.id ? { ...s, design: next } : s))
    );
  };

  const savePortraitToSheet = () => {
    if (!active) return;
    const url = characterSvgToDataUrl(design);
    onChangeSheets(
      project.sheets.map((s) => (s.id === active.id ? { ...s, image: url, design } : s))
    );
    onNotify(t(lang, 'action_saved'));
  };

  const addCharacter = () => {
    const nc: Sheet = {
      id: `sh_char_${Date.now().toString(36)}`,
      category: 'character',
      name: `${isTr ? 'Yeni Karakter' : 'New Character'} ${characters.length + 1}`,
      subtitle: '',
      tags: [],
      summary: '',
      fields: {},
      customFields: [],
      gallery: [],
      linkedIds: [],
      color: '#f5b44b',
      design: defaultCharacterDesign(isTr),
    };
    nc.image = characterSvgToDataUrl(nc.design!);
    onChangeSheets([...project.sheets, nc]);
    onSelectSheet(nc.id);
  };

  const uploadPhoto = async () => {
    if (!active) return;
    const url = await pickImageFile(960);
    if (!url) return;
    onChangeSheets(project.sheets.map((s) => (s.id === active.id ? { ...s, image: url } : s)));
    onNotify(t(lang, 'action_saved'));
  };

  const clearPortrait = () => {
    if (!active) return;
    onChangeSheets(project.sheets.map((s) => (s.id === active.id ? { ...s, image: undefined } : s)));
  };

  const svgMarkup = useMemo(() => renderCharacterSvg(design), [design]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          {onBackToCharacters && (
            <button className="btn btn-sm btn-ghost" onClick={onBackToCharacters}>
              <ArrowLeft size={14} /> {t(lang, 'cd_backToChars')}
            </button>
          )}
          <h2 className="view-title">{t(lang, 'cd_title')}</h2>
          {active && <span className="badge">{active.name}</span>}
        </div>
        <div className="toolbar-group">
          <button className="btn btn-sm" onClick={addCharacter}>
            <Plus size={13} /> {t(lang, 'wiz_addChar')}
          </button>
          {active && (
            <>
              <button className="btn btn-sm" onClick={uploadPhoto}>
                <Upload size={13} /> {t(lang, 'action_upload')}
              </button>
              {active.image && (
                <button className="btn btn-sm btn-danger" onClick={clearPortrait} title={t(lang, 'action_clearImage')}>
                  <X size={13} /> {t(lang, 'action_clearImage')}
                </button>
              )}
              <button className="btn btn-sm" onClick={() => setSketchOpen(true)}>
                <Pencil size={13} /> {t(lang, 'cd_sketchBtn')}
              </button>
              <button className="btn btn-sm btn-primary" onClick={savePortraitToSheet}>
                <Save size={13} /> {t(lang, 'cd_savePortrait')}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="split-pane">
        <aside className="pane-left" style={{ width: 220 }}>
          <div className="pane-left-header">
            <strong style={{ fontSize: 12.5 }}>{t(lang, 'sheet_character')} ({characters.length})</strong>
          </div>
          <div style={{ padding: '8px 8px 4px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={12} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--text-dim)' }} />
              <input className="input" style={{ padding: '4px 8px 4px 26px', fontSize: 12 }} placeholder={t(lang, 'search_cast')} value={castSearch} onChange={(e) => setCastSearch(e.target.value)} />
            </div>
          </div>
          <div className="pane-list">
            {characters.filter((c) => !castSearch.trim() || c.name.toLowerCase().includes(castSearch.toLowerCase())).map((c) => (
              <button
                key={c.id}
                className={`list-row ${active?.id === c.id ? 'active' : ''}`}
                onClick={() => onSelectSheet(c.id)}
              >
                <div style={{ width: 32, height: 32, borderRadius: '50%', overflow: 'hidden', background: 'var(--bg-panel)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {c.image ? (
                    <img src={c.image} alt={c.name} style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'rgba(0,0,0,0.14)' }} />
                  ) : (
                    <User size={15} />
                  )}
                </div>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5 }}>
                  {c.name}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {!active ? (
          <div className="scroll-area" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--text-muted)' }}>
            <User size={40} opacity={0.5} />
            <div>{t(lang, 'cd_empty')}</div>
            <button className="btn btn-primary" onClick={addCharacter}>
              <Plus size={14} /> {t(lang, 'wiz_addChar')}
            </button>
          </div>
        ) : (
          <div className="scroll-area">
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 340px) minmax(260px, 1fr) minmax(260px, 320px)', gap: 18, alignItems: 'start' }}>
              {/* Live SVG Preview (Instagram 4:5 vertical portrait) + Palette */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    width: '100%',
                    maxWidth: 300,
                    margin: '0 auto',
                    aspectRatio: '4 / 5',
                    borderRadius: 14,
                    overflow: 'hidden',
                    border: '2px solid var(--border)',
                    boxShadow: 'var(--shadow)',
                  }}
                  dangerouslySetInnerHTML={{ __html: svgMarkup }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={savePortraitToSheet}>
                    <Save size={14} /> {t(lang, 'cd_savePortrait')}
                  </button>
                </div>
                <div>
                  <label className="field-label">{t(lang, 'cd_palette')}</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                    {design.palette.map((col, idx) => (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'center' }}>
                        <input
                          type="color"
                          value={col}
                          onChange={(e) => {
                            const next = [...design.palette];
                            next[idx] = e.target.value;
                            updateDesign({ palette: next });
                          }}
                          style={{ width: '100%', height: 34, border: 'none', borderRadius: 6, background: 'transparent', padding: 0, cursor: 'pointer' }}
                        />
                        <span style={{ fontSize: 10, fontFamily: 'monospace', color: 'var(--text-dim)' }}>{col}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Modular Appearance Controls */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">{t(lang, 'cd_build')}</label>
                    <select className="select" value={design.build} onChange={(e) => updateDesign({ build: e.target.value as CharacterDesign['build'] })}>
                      <option value="slim">Slim</option>
                      <option value="average">Average</option>
                      <option value="athletic">Athletic</option>
                      <option value="broad">Broad</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'cd_face')}</label>
                    <select className="select" value={design.faceShape} onChange={(e) => updateDesign({ faceShape: e.target.value as CharacterDesign['faceShape'] })}>
                      <option value="oval">Oval</option>
                      <option value="angular">Angular</option>
                      <option value="round">Round</option>
                      <option value="heart">Heart</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="field-label">{t(lang, 'cd_skin')}</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {SKIN_SWATCHES.map((c) => (
                      <button
                        key={c}
                        onClick={() => updateDesign({ skinColor: c })}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: c,
                          border: design.skinColor === c ? '2px solid var(--accent)' : '1px solid var(--border)',
                        }}
                      />
                    ))}
                    <input type="color" value={design.skinColor} onChange={(e) => updateDesign({ skinColor: e.target.value })} style={{ width: 26, height: 24, border: 'none', background: 'transparent', padding: 0 }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">{t(lang, 'cd_hair')}</label>
                    <select className="select" value={design.hairStyle} onChange={(e) => updateDesign({ hairStyle: e.target.value as CharacterDesign['hairStyle'] })}>
                      <option value="short">Short</option>
                      <option value="long">Long</option>
                      <option value="bob">Bob</option>
                      <option value="curly">Curly</option>
                      <option value="bun">Bun</option>
                      <option value="ponytail">Ponytail</option>
                      <option value="mohawk">Mohawk</option>
                      <option value="bald">Bald</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'cd_eyes')}</label>
                    <select className="select" value={design.eyeStyle} onChange={(e) => updateDesign({ eyeStyle: e.target.value as CharacterDesign['eyeStyle'] })}>
                      <option value="calm">Calm</option>
                      <option value="sharp">Sharp</option>
                      <option value="wide">Wide</option>
                      <option value="cyber">Cyber</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="field-label">{t(lang, 'cd_hairColor')}</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {HAIR_SWATCHES.map((c) => (
                      <button
                        key={c}
                        onClick={() => updateDesign({ hairColor: c })}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: c,
                          border: design.hairColor === c ? '2px solid var(--accent)' : '1px solid var(--border)',
                        }}
                      />
                    ))}
                    <input type="color" value={design.hairColor} onChange={(e) => updateDesign({ hairColor: e.target.value })} style={{ width: 26, height: 22, border: 'none', background: 'transparent', padding: 0 }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">{t(lang, 'cd_eyeColor')}</label>
                    <input type="color" value={design.eyeColor} onChange={(e) => updateDesign({ eyeColor: e.target.value })} style={{ width: '100%', height: 32, border: 'none', background: 'transparent', padding: 0 }} />
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'cd_mark')}</label>
                    <select className="select" value={design.facialMark} onChange={(e) => updateDesign({ facialMark: e.target.value as CharacterDesign['facialMark'] })}>
                      <option value="none">None</option>
                      <option value="scar">Scar</option>
                      <option value="beard">Beard</option>
                      <option value="stubble">Stubble</option>
                      <option value="glasses">Glasses</option>
                      <option value="visor">Cyber Visor</option>
                      <option value="freckles">Freckles</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <label className="field-label">{t(lang, 'cd_outfit')}</label>
                    <select className="select" value={design.outfit} onChange={(e) => updateDesign({ outfit: e.target.value as CharacterDesign['outfit'] })}>
                      <option value="jacket">Jacket</option>
                      <option value="coat">Trench Coat</option>
                      <option value="armor">Armor</option>
                      <option value="suit">Suit</option>
                      <option value="robe">Robe</option>
                      <option value="tunic">Tunic</option>
                      <option value="hoodie">Hoodie</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'cd_outfitColor1')}</label>
                    <input type="color" value={design.outfitPrimary} onChange={(e) => updateDesign({ outfitPrimary: e.target.value })} style={{ width: '100%', height: 32, border: 'none', background: 'transparent', padding: 0 }} />
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'cd_outfitColor2')}</label>
                    <input type="color" value={design.outfitSecondary} onChange={(e) => updateDesign({ outfitSecondary: e.target.value })} style={{ width: '100%', height: 32, border: 'none', background: 'transparent', padding: 0 }} />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="field-label">{t(lang, 'cd_accessory')}</label>
                    <select className="select" value={design.accessory} onChange={(e) => updateDesign({ accessory: e.target.value as CharacterDesign['accessory'] })}>
                      <option value="none">None</option>
                      <option value="scarf">Scarf</option>
                      <option value="necklace">Necklace</option>
                      <option value="badge">Badge</option>
                      <option value="headset">Headset</option>
                      <option value="crown">Crown</option>
                      <option value="cloak">Cloak</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'cd_backdrop')}</label>
                    <select className="select" value={design.bgStyle} onChange={(e) => updateDesign({ bgStyle: e.target.value as CharacterDesign['bgStyle'] })}>
                      <option value="studio">Studio</option>
                      <option value="amber">Amber</option>
                      <option value="cyber">Cyber</option>
                      <option value="forest">Forest</option>
                      <option value="crimson">Crimson</option>
                      <option value="noir">Noir</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Trait Radar + 3-Act Arc */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <strong style={{ fontSize: 13.5 }}>{t(lang, 'cd_traits')}</strong>
                  <RadarChart traits={design.traits} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {design.traits.map((tr, i) => (
                      <div key={i} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 24px', gap: 6, alignItems: 'center' }}>
                        <input
                          className="input"
                          style={{ padding: '3px 6px', fontSize: 11.5 }}
                          value={tr.label}
                          onChange={(e) => {
                            const next = design.traits.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x));
                            updateDesign({ traits: next });
                          }}
                        />
                        <input
                          type="range"
                          min={0}
                          max={10}
                          value={tr.value}
                          onChange={(e) => {
                            const next = design.traits.map((x, idx) => (idx === i ? { ...x, value: Number(e.target.value) } : x));
                            updateDesign({ traits: next });
                          }}
                        />
                        <span style={{ fontSize: 11.5, color: 'var(--accent)', fontWeight: 700, textAlign: 'right' }}>{tr.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>{t(lang, 'cd_arc')}</strong>
                  <div>
                    <label className="field-label">{t(lang, 'plot_act1')}</label>
                    <textarea className="textarea" rows={2} value={design.arcAct1} onChange={(e) => updateDesign({ arcAct1: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'plot_act2')}</label>
                    <textarea className="textarea" rows={2} value={design.arcAct2} onChange={(e) => updateDesign({ arcAct2: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label">{t(lang, 'plot_act3')}</label>
                    <textarea className="textarea" rows={2} value={design.arcAct3} onChange={(e) => updateDesign({ arcAct3: e.target.value })} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {sketchOpen && active && (
        <SketchModal
          lang={lang}
          title={active.name}
          aspectRatio="4:5"
          initialImage={active.image}
          showAnatomyOption
          onClose={() => setSketchOpen(false)}
          onSave={(dataUrl) => {
            onChangeSheets(
              project.sheets.map((s) => (s.id === active.id ? { ...s, image: dataUrl } : s))
            );
            setSketchOpen(false);
            onNotify(t(lang, 'action_saved'));
          }}
        />
      )}
    </div>
  );
}
