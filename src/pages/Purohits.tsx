import { useMemo, useState } from 'react';
import { useData } from '../data';
import { setAccountStatus } from '../actions';
import { SERVICES, type Purohit } from '../types';
import { Banner, Card, Dialog, Empty, Pill, Segmented, StatusDialog } from '../ui';
import { downloadCsv, fmtDate, fmtInr, maskPhone } from '../utils';

type Filter = 'all' | 'active' | 'payment_required' | 'suspended';
export function Purohits() {
  const { purohits, bookings } = useData();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Purohit | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    bookings.rows.forEach((b) => m.set(b.purohitId, (m.get(b.purohitId) ?? 0) + 1));
    return m;
  }, [bookings.rows]);

  const rows = useMemo(() => purohits.rows
    .filter((p) => (filter === 'all' || p.accountStatus === filter) && `${p.name} ${p.city} ${p.serviceLocations.join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)), [purohits.rows, filter, q]);

  const selected = purohits.rows.find((p) => p.id === open) ?? null;
  const upcoming = (id: string) => bookings.rows.filter((x) => x.purohitId === id && (x.status === 'requested' || x.status === 'confirmed')).length;

  return (
    <>
      <header className="page-head">
        <div><h1>Purohits</h1><p className="muted">{purohits.rows.length} registered</p></div>
        <button className="btn" onClick={() => downloadCsv('purohits.csv', [['Name', 'City', 'Experience (yrs)', 'Services', 'Payment', 'Status', 'Joined', 'Bookings'], ...rows.map((p) => [p.name, p.city, p.experienceYears, p.serviceIds.map((s) => SERVICES[s] ?? s).join('; '), p.paymentStatus, p.accountStatus, fmtDate(p.createdAt), counts.get(p.id) ?? 0])])}>Export CSV</button>
      </header>
      {purohits.error ? <Banner>{purohits.error}</Banner> : null}
      <div className="toolbar">
        <Segmented name="Status filter" value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'active', label: 'Active' }, { id: 'payment_required', label: 'Awaiting payment' }, { id: 'suspended', label: 'Deactivated' }]} />
        <input className="search" type="search" placeholder="Search name or city" aria-label="Search purohits" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card>
        {rows.length === 0 ? <Empty title={purohits.loading ? 'Loading purohits…' : 'No purohits match'} hint={purohits.loading ? undefined : 'Try a different filter or search.'} /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>City</th><th>Experience</th><th>Payment</th><th>Status</th><th>Bookings</th><th>Joined</th><th><span className="sr">Actions</span></th></tr></thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td><button className="linkbtn" onClick={() => setOpen(p.id)}>{p.name || 'Unnamed'}</button></td>
                    <td>{p.city || '—'}</td>
                    <td>{p.experienceYears} yrs</td>
                    <td><Pill value={p.paymentStatus} /></td>
                    <td><Pill value={p.accountStatus} /></td>
                    <td className="num">{counts.get(p.id) ?? 0}</td>
                    <td>{fmtDate(p.createdAt)}</td>
                    <td className="act">
                      {p.accountStatus === 'active'
                        ? <button className="btn danger sm" onClick={() => setConfirm(p)}>Deactivate</button>
                        : <button className="btn sm" disabled={p.paymentStatus !== 'verified'} title={p.paymentStatus !== 'verified' ? 'Can be activated once the ₹1 payment is verified' : undefined} onClick={() => setConfirm(p)}>Activate</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selected ? (
        <Dialog title={selected.name || 'Purohit'} onClose={() => setOpen(null)}>
          <dl className="facts">
            <dt>Status</dt><dd><Pill value={selected.accountStatus} /> <Pill value={selected.paymentStatus} /></dd>
            {selected.accountStatus === 'suspended' ? <><dt>Reason</dt><dd>{selected.statusReason || '—'}</dd></> : null}
            <dt>Mobile</dt><dd>{maskPhone(selected.phone)}</dd>
            <dt>City</dt><dd>{selected.city || '—'}</dd>
            <dt>Service areas</dt><dd>{selected.serviceLocations.join(', ') || '—'}</dd>
            <dt>Languages</dt><dd>{selected.languages.join(', ') || '—'}</dd>
            <dt>Experience</dt><dd>{selected.experienceYears} years</dd>
            <dt>Joined</dt><dd>{fmtDate(selected.createdAt)}</dd>
            <dt>Services</dt>
            <dd>{selected.serviceIds.length ? <ul className="plain">{selected.serviceIds.map((id) => <li key={id}>{SERVICES[id] ?? id}: {fmtInr((selected.pricing[id] ?? 0) * 100)}</li>)}</ul> : '—'}</dd>
            <dt>About</dt><dd>{selected.bio || '—'}</dd>
            <dt>Bookings</dt><dd>{counts.get(selected.id) ?? 0}</dd>
          </dl>
          <div className="dialog-actions"><button className="btn" onClick={() => setOpen(null)}>Close</button></div>
        </Dialog>
      ) : null}

      {confirm ? (
        <StatusDialog kind="purohit" name={confirm.name} deactivating={confirm.accountStatus === 'active'}
          impact={upcoming(confirm.id) ? `${upcoming(confirm.id)} booking request(s) with this purohit are still open. They are not cancelled automatically.` : null}
          onClose={() => setConfirm(null)} onConfirm={(reason) => setAccountStatus('purohit', confirm.id, confirm.accountStatus === 'active' ? 'suspended' : 'active', reason)} />
      ) : null}
    </>
  );
}
