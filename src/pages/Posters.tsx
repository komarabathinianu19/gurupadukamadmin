import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase';
import { fileToPoster, type FitMode } from '../image';
import { Banner, Card, Dialog, Empty, Pill, Segmented } from '../ui';

type Placement = 'hero' | 'events';
type Action = 'none' | 'market' | 'explore' | 'url';
interface PosterRow { id: string; placement: Placement; image: string; title: string; action: Action; url: string; order: number; active: boolean }

const SPEC: Record<Placement, { label: string; w: number; h: number; ratio: string; hint: string; titleHint: string }> = {
  hero: { label: 'Home banners', w: 1280, h: 720, ratio: '16 / 9', hint: 'Large banners that slide at the top of the Home screen (best size 1280 × 720, landscape).', titleHint: 'Optional, for your reference and accessibility' },
  events: { label: 'Events & festivals', w: 1000, h: 620, ratio: '100 / 62', hint: 'Cards in the “Events & Festivals” strip on Home (best size 1000 × 620, landscape). The title shows on the card.', titleHint: 'Shown on the card, e.g. “Karthika Pournami · 15 Nov”' },
};
const ACTION_LABEL: Record<Action, string> = { none: 'Nothing', market: 'Opens the Marketplace', explore: 'Opens Explore (purohits)', url: 'Opens a web link' };

export function Posters() {
  const [rows, setRows] = useState<PosterRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Placement>('hero');
  const [editing, setEditing] = useState<PosterRow | 'new' | null>(null);
  const [removing, setRemoving] = useState<PosterRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => onSnapshot(collection(db, 'posters'),
    (snap) => {
      setRows(snap.docs.map((d) => {
        const x = d.data();
        return { id: d.id, placement: x.placement === 'events' ? 'events' : 'hero', image: String(x.image ?? ''), title: String(x.title ?? ''), action: (x.action ?? 'none') as Action, url: String(x.url ?? ''), order: typeof x.order === 'number' ? x.order : 0, active: x.active !== false };
      }));
      setLoading(false); setError(null);
    },
    (e) => { setLoading(false); setError(e.code === 'permission-denied' ? 'No permission to read posters. Publish the latest Firestore rules (FULL_FIRESTORE_RULES_PASTE_THIS.txt) and make sure this account is an admin.' : e.message); },
  ), []);

  const list = useMemo(() => rows.filter((r) => r.placement === tab).sort((a, b) => a.order - b.order), [rows, tab]);
  const spec = SPEC[tab];
  const nextOrder = (list[list.length - 1]?.order ?? 0) + 1;
  const showing = list.filter((p) => p.active).length;

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id); setError(null);
    try { await fn(); } catch (e) { setError((e as { message?: string }).message ?? 'Could not save the change.'); } finally { setBusyId(null); }
  };
  const toggle = (p: PosterRow) => run(p.id, () => updateDoc(doc(db, 'posters', p.id), { active: !p.active, updatedAt: serverTimestamp() }));
  const move = (i: number, dir: -1 | 1) => {
    const a = list[i], b = list[i + dir];
    if (!a || !b) return;
    return run(a.id, async () => {
      const batch = writeBatch(db);
      batch.update(doc(db, 'posters', a.id), { order: b.order === a.order ? b.order + dir : b.order, updatedAt: serverTimestamp() });
      batch.update(doc(db, 'posters', b.id), { order: a.order, updatedAt: serverTimestamp() });
      await batch.commit();
    });
  };

  return (
    <>
      <header className="page-head">
        <div><h1>Posters</h1><p className="muted">{showing} of {list.length} {spec.label.toLowerCase()} showing in the app</p></div>
        <button className="btn primary" onClick={() => setEditing('new')}>+ Add poster</button>
      </header>
      {error ? <Banner>{error}</Banner> : null}
      <Banner tone="info">Posters appear in the user app within seconds of saving. Upload as many as you like; they show in the order below. If none are showing, the app falls back to its built-in pictures.</Banner>
      <div className="toolbar">
        <Segmented name="Poster place" value={tab} onChange={setTab} options={[{ id: 'hero', label: SPEC.hero.label }, { id: 'events', label: SPEC.events.label }]} />
        <span className="muted">{spec.hint}</span>
      </div>

      {list.length === 0 ? (
        <Card><Empty title={loading ? 'Loading posters…' : `No ${spec.label.toLowerCase()} yet`} hint={loading ? undefined : 'Tap “Add poster” to upload the first one.'} /></Card>
      ) : (
        <div className="poster-grid">
          {list.map((p, i) => (
            <div key={p.id} className={`poster-card${p.active ? '' : ' off'}`}>
              <div className="poster-img" style={{ aspectRatio: spec.ratio }}>
                <img src={p.image} alt={p.title || `Poster ${i + 1}`} />
                <span className="poster-n">{i + 1}</span>
                {!p.active ? <span className="poster-hidden">Hidden</span> : null}
              </div>
              <div className="poster-body">
                <strong>{p.title || <span className="muted">No title</span>}</strong>
                <span className="muted">{ACTION_LABEL[p.action]}{p.action === 'url' && p.url ? `: ${p.url}` : ''}</span>
                <label className="switch"><input type="checkbox" checked={p.active} disabled={busyId === p.id} onChange={() => toggle(p)} /> <Pill value={p.active ? 'active' : 'suspended'} label={p.active ? 'Showing' : 'Hidden'} /></label>
                <div className="poster-actions">
                  <button className="btn sm" disabled={i === 0 || busyId !== null} onClick={() => move(i, -1)} aria-label="Move earlier">↑ Earlier</button>
                  <button className="btn sm" disabled={i === list.length - 1 || busyId !== null} onClick={() => move(i, 1)} aria-label="Move later">↓ Later</button>
                  <button className="btn sm" onClick={() => setEditing(p)}>Edit</button>
                  <button className="btn danger sm" onClick={() => setRemoving(p)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing ? <PosterDialog placement={tab} poster={editing === 'new' ? null : editing} nextOrder={nextOrder} onClose={() => setEditing(null)} /> : null}

      {removing ? (
        <Dialog title="Delete this poster?" onClose={() => setRemoving(null)}>
          <p>It will disappear from the app. This cannot be undone. To hide it for a while instead, switch it to “Hidden”.</p>
          <div className="dialog-actions">
            <button className="btn" onClick={() => setRemoving(null)}>Cancel</button>
            <button className="btn danger" onClick={() => { const p = removing; setRemoving(null); void run(p.id, () => deleteDoc(doc(db, 'posters', p.id))); }}>Delete</button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

function PosterDialog({ placement, poster, nextOrder, onClose }: { placement: Placement; poster: PosterRow | null; nextOrder: number; onClose: () => void }) {
  const spec = SPEC[placement];
  const [image, setImage] = useState<string | null>(poster?.image ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [fit, setFit] = useState<FitMode>('fill');
  const [title, setTitle] = useState(poster?.title ?? '');
  const [action, setAction] = useState<Action>(poster?.action ?? 'none');
  const [url, setUrl] = useState(poster?.url ?? '');
  const [active, setActive] = useState(poster?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const process = async (f: File, mode: FitMode) => {
    setBusy(true); setError(null);
    try { setImage(await fileToPoster(f, spec.w, spec.h, mode)); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const choose = (f: File | undefined) => { if (!f) return; setFile(f); void process(f, fit); };
  const refit = (mode: FitMode) => { setFit(mode); if (file) void process(file, mode); };

  const save = async () => {
    if (!image) { setError('Choose a picture first.'); return; }
    if (placement === 'events' && !title.trim()) { /* title is optional: the picture alone is fine */ }
    if (action === 'url' && !/^https:\/\/\S+$/i.test(url.trim())) { setError('Enter a web link that starts with https://'); return; }
    setBusy(true); setError(null);
    try {
      const data = { placement, image, title: title.trim().slice(0, 80), action, url: action === 'url' ? url.trim().slice(0, 300) : '', active, updatedAt: serverTimestamp() };
      if (poster) await updateDoc(doc(db, 'posters', poster.id), data);
      else await addDoc(collection(db, 'posters'), { ...data, order: nextOrder, createdAt: serverTimestamp() });
      onClose();
    } catch (e) { setError((e as { code?: string; message?: string }).code === 'permission-denied' ? 'Not allowed. Publish the latest Firestore rules and sign in as an admin.' : (e as Error).message); setBusy(false); }
  };

  return (
    <Dialog title={poster ? 'Edit poster' : `Add ${placement === 'hero' ? 'a home banner' : 'an event poster'}`} onClose={() => !busy && onClose()} wide>
      <div className="poster-form">
        <div className="poster-preview" style={{ aspectRatio: spec.ratio }}>
          {image ? <img src={image} alt="Poster preview" /> : <span className="muted">Preview appears here</span>}
        </div>
        <label>Picture {poster ? '(leave empty to keep the current one)' : ''}
          <input type="file" accept="image/*" onChange={(e) => choose(e.target.files?.[0])} />
        </label>
        <span className="muted">Best size {spec.w} × {spec.h}. Any picture works; it is resized for you.</span>
        <Segmented name="Fit" value={fit} onChange={refit} options={[{ id: 'fill', label: 'Fill (crop edges)' }, { id: 'whole', label: 'Show whole picture' }]} />
        <label>Title
          <input type="text" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={spec.titleHint} />
        </label>
        <label>When someone taps it
          <select value={action} onChange={(e) => setAction(e.target.value as Action)}>
            {(Object.keys(ACTION_LABEL) as Action[]).map((a) => <option key={a} value={a}>{ACTION_LABEL[a]}</option>)}
          </select>
        </label>
        {action === 'url' ? <label>Web link<input type="url" maxLength={300} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></label> : null}
        <label className="switch"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Show in the app</label>
        {error ? <Banner>{error}</Banner> : null}
      </div>
      <div className="dialog-actions">
        <button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn primary" onClick={save} disabled={busy || !image}>{busy ? 'Working…' : poster ? 'Save changes' : 'Upload poster'}</button>
      </div>
    </Dialog>
  );
}
