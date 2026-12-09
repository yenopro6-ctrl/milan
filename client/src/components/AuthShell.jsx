import { Link } from 'react-router-dom';
import { useState } from 'react';

export default function AuthShell({ title, subtitle, children, footer, asideTitle, asideText }) {
  return (
    <div className="auth-shell">
      <aside className="auth-side">
        <div>
          <span className="eyebrow">NOX Academy</span>
          <h2 style={{ marginTop: 18 }}>{asideTitle}</h2>
          <p className="lead" style={{ marginTop: 16, maxWidth: '32ch', fontSize: '0.95rem' }}>
            {asideText}
          </p>
        </div>
        <div className="auth-quote">
          « Ce que j’ai préféré : chaque leçon se termine par un exercice réel. On comprend immédiatement ce qu’on
          vient d’apprendre. »
          <div className="small" style={{ marginTop: 10, fontStyle: 'normal' }}>
            — Membre NOX Academy
          </div>
        </div>
        <div className="row" style={{ gap: 20 }}>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 600, letterSpacing: '-0.04em' }}>8</div>
            <div className="small">parcours</div>
          </div>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 600, letterSpacing: '-0.04em' }}>32</div>
            <div className="small">leçons</div>
          </div>
          <div>
            <div style={{ fontSize: '1.4rem', fontWeight: 600, letterSpacing: '-0.04em' }}>100%</div>
            <div className="small">interactif</div>
          </div>
        </div>
      </aside>

      <div className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="lead">{subtitle}</p>
          {children}
          {footer}
        </div>
      </div>
    </div>
  );
}

export function PasswordField({ id, label, value, onChange, autoComplete = 'current-password', hint }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          id={id}
          className="input"
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required
          minLength={8}
          style={{ paddingRight: 64 }}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          style={{
            position: 'absolute',
            right: 8,
            top: '50%',
            transform: 'translateY(-50%)',
            border: 0,
            background: 'transparent',
            fontSize: '0.78rem',
            color: 'var(--muted)',
            padding: '6px 8px',
          }}
        >
          {visible ? 'Cacher' : 'Voir'}
        </button>
      </div>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function AuthSwitch({ text, linkText, to }) {
  return (
    <p className="auth-switch">
      {text} <Link to={to}>{linkText}</Link>
    </p>
  );
}
