import { Clapperboard, Globe } from 'lucide-react';
import type { Language } from '../types/project';
import { LANGUAGE_OPTIONS, t } from '../i18n';

interface Props {
  lang: Language;
  onSelectLang: (lang: Language) => void;
  onContinue: () => void;
}

export function LanguageWelcomeModal({ lang, onSelectLang, onContinue }: Props) {
  return (
    <div className="modal-backdrop" style={{ zIndex: 400, background: 'rgba(8, 10, 16, 0.9)' }}>
      <div className="modal-box" style={{ maxWidth: 620, textAlign: 'center', padding: 28, gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div className="hub-logo" style={{ width: 56, height: 56, borderRadius: 16 }}>
            <Clapperboard size={28} />
          </div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>{t(lang, 'appName')}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent)', fontWeight: 600 }}>
            <Globe size={16} />
            <span>{t(lang, 'langPick_title')}</span>
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13.5 }}>
            {t(lang, 'langPick_subtitle')}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10 }}>
          {LANGUAGE_OPTIONS.map((opt) => (
            <button
              key={opt.code}
              type="button"
              className={`wizard-type-card ${lang === opt.code ? 'selected' : ''}`}
              style={{ padding: '16px 10px', gap: 6 }}
              onClick={() => onSelectLang(opt.code)}
            >
              <strong style={{ fontSize: 18, color: lang === opt.code ? 'var(--accent)' : 'var(--text)' }}>
                {opt.flag}
              </strong>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{opt.label}</span>
            </button>
          ))}
        </div>

        <div>
          <button className="btn btn-lg btn-primary" onClick={onContinue}>
            {t(lang, 'langPick_continue')}
          </button>
        </div>
      </div>
    </div>
  );
}
