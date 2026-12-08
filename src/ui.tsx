import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

const tone: Record<string, string> = {
  active: 'good', verified: 'good', completed: 'good', confirmed: 'info',
  requested: 'warn', pending: 'warn', payment_required: 'warn', unpaid: 'warn', created: 'warn',
  suspended: 'bad', failed: 'bad', cancelled: 'bad',
  held: 'warn', kept: 'good', refunded: 'info',
  placed: 'warn', accepted: 'info', out_for_delivery: 'info', delivered: 'good', paid: 'good', cod_pending: 'warn', cod_collected: 'good',
};
const label: Record<string, string> = {
  payment_required: 'Awaiting payment', suspended: 'Deactivated', unpaid: 'Unpaid', held: 'On hold', kept: 'Kept', refunded: 'Refunded to wallet',
  out_for_delivery: 'Out for delivery', cod_pending: 'COD pending', cod_collected: 'COD collected',
};

export function Pill({ value, label: text }: { value: string; label?: string }) {
  return <span className={`pill ${tone[value] ?? 'neutral'}`}>{text ?? label[value] ?? value.charAt(0).toUpperCase() + value.slice(1)}</span>;
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return <div className="empty"><strong>{title}</strong>{hint ? <span>{hint}</span> : null}</div>;
}

export function Banner({ tone: t = 'bad', children }: { tone?: 'bad' | 'info'; children: ReactNode }) {
  return <div className={`banner ${t}`} role={t === 'bad' ? 'alert' : undefined}>{children}</div>;
}

export function Card({ title, aside, children, className = '' }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {title ? <header className="card-head"><h2>{title}</h2>{aside}</header> : null}
      {children}
    </section>
  );
}

export function Segmented<T extends string>({ value, options, onChange, name }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; name: string }) {
  return (
    <div className="segmented" role="group" aria-label={name}>
      {options.map((o) => <button key={o.id} type="button" aria-pressed={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  // Always call the latest onClose without re-running the effect below: that effect moves focus, so re-running it on every
  // keystroke (onClose is a new function each render) would pull the cursor out of any text box inside the dialog.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('textarea, input, button, [href]')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus(); };
  }, []);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref}>
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function BarChart({ data, unit = 'bookings' }: { data: { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const W = 720, H = 200, pad = 22, bw = (W - pad * 2) / data.length;
  const every = data.length > 16 ? Math.ceil(data.length / 12) : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} className="chart" role="img" aria-label={`${unit} per period`}>
      {[0, 0.5, 1].map((t) => <line key={t} x1={pad} x2={W - pad} y1={H - t * (H - 16)} y2={H - t * (H - 16)} className="grid" />)}
      <text x={pad} y={10} className="axis">{max}</text>
      {data.map((d, i) => {
        const h = (d.value / max) * (H - 16);
        return (
          <g key={i}>
            <rect x={pad + i * bw + bw * 0.18} y={H - h} width={bw * 0.64} height={Math.max(h, d.value ? 2 : 0)} rx={2} className="bar"><title>{`${d.label}: ${d.value} ${unit}`}</title></rect>
            {i % every === 0 ? <text x={pad + i * bw + bw / 2} y={H + 16} textAnchor="middle" className="axis">{d.label}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}

const REASONS = ['Abusive or rude behaviour', 'Fraud or fake details', 'Spam or misuse of the app', 'Repeated cancellations or no-shows', 'Complaints from other users'];
const EFFECT = {
  user: 'They will be blocked from the app: they cannot book purohits or place orders until you reactivate them.',
  purohit: 'They will disappear from the devotee app and lose access to their dashboard until you reactivate them.',
  merchant: 'Their shop will be hidden from the Marketplace, and they cannot receive orders or manage products until you reactivate them.',
} as const;

/** Deactivate (reason required) or re-activate an account. `impact` warns about work in progress, e.g. open bookings. */
export function StatusDialog({ kind, name, deactivating, impact, onClose, onConfirm }: {
  kind: 'user' | 'purohit' | 'merchant'; name: string; deactivating: boolean; impact?: string | null; onClose: () => void; onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setError(null);
    try { await onConfirm(reason); onClose(); }
    catch (e) { setError((e as { message?: string }).message ?? 'Could not update this account.'); setBusy(false); }
  };
  return (
    <Dialog title={deactivating ? `Deactivate ${name || 'this account'}?` : `Reactivate ${name || 'this account'}?`} onClose={() => !busy && onClose()}>
      <p>{deactivating ? EFFECT[kind] : 'They will get their access back right away.'}</p>
      {deactivating && impact ? <Banner tone="info">{impact}</Banner> : null}
      {deactivating ? (
        <div className="reply-box">
          <label>Reason (saved in the audit log)
            <textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What did they do wrong?" />
          </label>
          <div className="reason-chips">{REASONS.map((r) => <button key={r} type="button" className="chip" onClick={() => setReason(r)}>{r}</button>)}</div>
        </div>
      ) : null}
      {error ? <Banner>{error}</Banner> : null}
      <div className="dialog-actions">
        <button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
        <button className={`btn ${deactivating ? 'danger' : 'primary'}`} onClick={go} disabled={busy || (deactivating && reason.trim().length < 5)}>{busy ? 'Saving…' : deactivating ? 'Deactivate' : 'Reactivate'}</button>
      </div>
    </Dialog>
  );
}

export function Kpi({ label, value, note, tone }: { label: string; value: number | string; note?: string; tone?: 'bad' | 'good' | 'warn' }) {
  return <div className={`kpi${tone ? ` ${tone}` : ''}`}><span className="kpi-label">{label}</span><strong>{value}</strong>{note ? <span className="muted">{note}</span> : null}</div>;
}
