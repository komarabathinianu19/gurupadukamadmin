import { collection, onSnapshot } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { closeTicket, loadProof, sendSolution } from '../actions';
import { useData } from '../data';
import { db } from '../firebase';
import { TICKET_CATEGORIES, type Ticket, type TicketReply, type TicketStatus } from '../types';
import { Banner, Card, Dialog, Empty, Pill, Segmented } from '../ui';
import { downloadCsv, fmtDateTime, toDate } from '../utils';

type Filter = 'all' | TicketStatus;
const statusLabel: Record<TicketStatus, string> = { open: 'Open', answered: 'Awaiting user', closed: 'Closed' };

export function Support() {
  const { tickets } = useData();
  const [filter, setFilter] = useState<Filter>('open');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const counts = useMemo(() => ({
    open: tickets.rows.filter((t) => t.status === 'open').length,
    answered: tickets.rows.filter((t) => t.status === 'answered').length,
    closed: tickets.rows.filter((t) => t.status === 'closed').length,
  }), [tickets.rows]);

  const rows = useMemo(() => tickets.rows
    .filter((t) => (filter === 'all' || t.status === filter) && `${t.id} ${t.subject} ${t.name}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0)), [tickets.rows, filter, q]);

  const selected = tickets.rows.find((t) => t.id === openId) ?? null;

  return (
    <>
      <header className="page-head">
        <div><h1>Support tickets</h1><p className="muted">{counts.open} open · {counts.answered} waiting for the user · {counts.closed} closed</p></div>
        <button className="btn" onClick={() => downloadCsv('tickets.csv', [['Ticket ID', 'Subject', 'From', 'Role', 'Category', 'Status', 'Created', 'Updated'], ...rows.map((t) => [t.id, t.subject, t.name, t.role === 'purohit' ? 'Purohit' : 'Devotee', TICKET_CATEGORIES[t.category] ?? t.category, t.status, fmtDateTime(t.createdAt), fmtDateTime(t.updatedAt)])])}>Export CSV</button>
      </header>
      {tickets.error ? <Banner>{tickets.error}</Banner> : null}
      <div className="toolbar">
        <Segmented name="Status filter" value={filter} onChange={setFilter} options={[{ id: 'open', label: `Open (${counts.open})` }, { id: 'answered', label: `Awaiting user (${counts.answered})` }, { id: 'closed', label: `Closed (${counts.closed})` }, { id: 'all', label: 'All' }]} />
        <input className="search" type="search" placeholder="Search ticket ID, subject or name" aria-label="Search tickets" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card>
        {rows.length === 0 ? <Empty title={tickets.loading ? 'Loading tickets…' : 'No tickets here'} hint={tickets.loading ? undefined : 'Tickets raised in the app appear here instantly.'} /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Ticket ID</th><th>Subject</th><th>From</th><th>Category</th><th>Status</th><th>Raised</th><th>Updated</th></tr></thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <td><button className="linkbtn ticket-id" onClick={() => setOpenId(t.id)}>{t.id}</button></td>
                    <td className="subject-cell">{t.subject}</td>
                    <td>{t.name} <span className="muted">· {t.role === 'purohit' ? 'Purohit' : 'Devotee'}</span></td>
                    <td>{TICKET_CATEGORIES[t.category] ?? t.category}</td>
                    <td><Pill value={t.status === 'answered' ? 'confirmed' : t.status === 'open' ? 'requested' : 'completed'} label={statusLabel[t.status]} />{t.reopenCount > 0 ? <span className="muted"> · reopened {t.reopenCount}×</span> : null}</td>
                    <td>{fmtDateTime(t.createdAt)}</td>
                    <td>{fmtDateTime(t.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {selected ? <TicketDialog ticket={selected} onClose={() => setOpenId(null)} /> : null}
    </>
  );
}

function TicketDialog({ ticket: t, onClose }: { ticket: Ticket; onClose: () => void }) {
  const [replies, setReplies] = useState<TicketReply[]>([]);
  const [proof, setProof] = useState<{ name: string; mime: string; data: string } | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [closing, setClosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => onSnapshot(collection(db, 'tickets', t.id, 'replies'), (snap) => {
    setReplies(snap.docs.map((d) => { const r = d.data(); return { id: d.id, authorId: String(r.authorId ?? ''), authorRole: String(r.authorRole ?? ''), kind: String(r.kind ?? ''), text: String(r.text ?? ''), createdAt: toDate(r.createdAt) }; })
      .sort((a, b) => (a.createdAt?.getTime() ?? Infinity) - (b.createdAt?.getTime() ?? Infinity)));
  }, () => undefined), [t.id]);

  const run = async (fn: () => Promise<void>, done?: () => void) => {
    setBusy(true); setError(null);
    try { await fn(); done?.(); } catch (e) { setError((e as { message?: string }).message ?? 'Something went wrong'); } finally { setBusy(false); }
  };
  const viewProof = async () => { setProofBusy(true); try { setProof(await loadProof(t.id)); } catch (e) { setError((e as { message?: string }).message ?? 'Could not load the picture'); } finally { setProofBusy(false); } };

  return (
    <Dialog title={`Ticket ${t.id}`} onClose={() => !busy && onClose()} wide>
      <div className="ticket-head">
        <Pill value={t.status === 'answered' ? 'confirmed' : t.status === 'open' ? 'requested' : 'completed'} label={statusLabel[t.status]} />
        <span className="muted">{t.name} · {t.role === 'purohit' ? 'Purohit' : 'Devotee'} · {TICKET_CATEGORIES[t.category] ?? t.category} · raised {fmtDateTime(t.createdAt)}</span>
      </div>
      <h3 className="ticket-subject">{t.subject}</h3>
      <p className="ticket-desc">{t.description}</p>
      {t.hasAttachment ? (
        proof ? <img className="proof" alt={`Proof attached to ${t.id}`} src={`data:${proof.mime};base64,${proof.data}`} />
        : <button className="btn" onClick={viewProof} disabled={proofBusy}>{proofBusy ? 'Loading…' : 'View attached picture'}</button>
      ) : <p className="muted">No attachment.</p>}

      <div className="thread" aria-label="Conversation">
        {replies.length === 0 ? <p className="muted">No replies yet.</p> : replies.map((r) => (
          <div key={r.id} className={`tbubble ${r.authorRole === 'admin' ? 'admin' : 'user'}`}>
            <div className="twho">{r.authorRole === 'admin' ? (r.kind === 'solution' ? 'Support · Solution' : 'Support') : `${t.name}`} · {fmtDateTime(r.createdAt)}</div>
            <div>{r.text}</div>
          </div>
        ))}
      </div>

      {t.status === 'closed' ? (
        <Banner tone="info">{t.satisfied ? 'Closed: the user confirmed the solution worked.' : 'Closed by support.'}</Banner>
      ) : (
        <div className="reply-box">
          <label>{t.status === 'answered' ? 'Waiting for the user to confirm. You can send another solution:' : 'Solution for the user'}
            <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Explain how to fix the problem. The user is notified in the app and can confirm it is solved." maxLength={2000} />
          </label>
          {error ? <Banner>{error}</Banner> : null}
          {closing ? (
            <label>Closing note to the user (optional)
              <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </label>
          ) : null}
          <div className="dialog-actions">
            <button className="btn" onClick={onClose} disabled={busy}>Close window</button>
            {!closing ? <button className="btn danger" onClick={() => setClosing(true)} disabled={busy}>Close ticket…</button>
              : <button className="btn danger" onClick={() => run(() => closeTicket(t, note), onClose)} disabled={busy}>{busy ? 'Closing…' : 'Confirm close'}</button>}
            <button className="btn primary" onClick={() => run(() => sendSolution(t, text), () => setText(''))} disabled={busy || text.trim().length < 3}>{busy ? 'Sending…' : 'Send solution'}</button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
