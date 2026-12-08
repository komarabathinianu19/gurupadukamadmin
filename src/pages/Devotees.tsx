import { useMemo, useState } from 'react';
import { setAccountStatus } from '../actions';
import { useData } from '../data';
import type { Devotee } from '../types';
import { Banner, Card, Dialog, Empty, Pill, Segmented, StatusDialog } from '../ui';
import { downloadCsv, fmtDate, fmtRs, maskPhone } from '../utils';

type Filter = 'all' | 'active' | 'suspended';

export function Devotees() {
  const { devotees, bookings, orders, wallets } = useData();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [target, setTarget] = useState<Devotee | null>(null);

  const bCount = useMemo(() => { const m = new Map<string, number>(); bookings.rows.forEach((b) => m.set(b.userId, (m.get(b.userId) ?? 0) + 1)); return m; }, [bookings.rows]);
  const oCount = useMemo(() => { const m = new Map<string, number>(); orders.rows.forEach((o) => m.set(o.userId, (m.get(o.userId) ?? 0) + 1)); return m; }, [orders.rows]);
  const rows = useMemo(() => devotees.rows
    .filter((d) => (filter === 'all' || d.accountStatus === filter) && d.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)), [devotees.rows, q, filter]);
  const selected = devotees.rows.find((d) => d.id === open) ?? null;
  const open_ = (id: string) => bookings.rows.filter((b) => b.userId === id && (b.status === 'requested' || b.status === 'confirmed')).length + orders.rows.filter((o) => o.userId === id && ['placed', 'accepted', 'out_for_delivery'].includes(o.orderStatus)).length;

  return (
    <>
      <header className="page-head">
        <div><h1>Devotees</h1><p className="muted">{devotees.rows.length} registered · {devotees.rows.filter((d) => d.accountStatus === 'suspended').length} deactivated</p></div>
        <button className="btn" onClick={() => downloadCsv('devotees.csv', [['Name', 'Status', 'Joined', 'Bookings', 'Orders'], ...rows.map((d) => [d.name, d.accountStatus, fmtDate(d.createdAt), bCount.get(d.id) ?? 0, oCount.get(d.id) ?? 0])])}>Export CSV</button>
      </header>
      {devotees.error ? <Banner>{devotees.error}</Banner> : null}
      <div className="toolbar">
        <Segmented name="Status filter" value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'active', label: 'Active' }, { id: 'suspended', label: 'Deactivated' }]} />
        <input className="search" type="search" placeholder="Search name" aria-label="Search devotees" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card>
        {rows.length === 0 ? <Empty title={devotees.loading ? 'Loading devotees…' : 'No devotees match'} hint={devotees.loading ? undefined : 'Accounts appear here as people sign up in the app.'} /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Mobile</th><th>Status</th><th>Joined</th><th>Bookings</th><th>Orders</th><th><span className="sr">Actions</span></th></tr></thead>
              <tbody>{rows.map((d) => (
                <tr key={d.id}>
                  <td><button className="linkbtn" onClick={() => setOpen(d.id)}>{d.name || 'Unnamed'}</button></td>
                  <td>{maskPhone(d.phone)}</td>
                  <td><Pill value={d.accountStatus} /></td>
                  <td>{fmtDate(d.createdAt)}</td>
                  <td className="num">{bCount.get(d.id) ?? 0}</td>
                  <td className="num">{oCount.get(d.id) ?? 0}</td>
                  <td className="act">{d.accountStatus === 'active' ? <button className="btn danger sm" onClick={() => setTarget(d)}>Deactivate</button> : <button className="btn sm" onClick={() => setTarget(d)}>Reactivate</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>

      {selected ? (
        <Dialog title={selected.name || 'Devotee'} onClose={() => setOpen(null)}>
          <dl className="facts">
            <dt>Status</dt><dd><Pill value={selected.accountStatus} /></dd>
            {selected.accountStatus === 'suspended' ? <><dt>Reason</dt><dd>{selected.statusReason || '—'}</dd></> : null}
            <dt>Mobile</dt><dd>{maskPhone(selected.phone)}</dd>
            <dt>Joined</dt><dd>{fmtDate(selected.createdAt)}</dd>
            <dt>Bookings</dt><dd>{bCount.get(selected.id) ?? 0}</dd>
            <dt>Orders</dt><dd>{oCount.get(selected.id) ?? 0}</dd>
            <dt>Wallet</dt><dd>{fmtRs(wallets.rows.find((w) => w.id === selected.id)?.balance ?? 0)}</dd>
          </dl>
          <div className="dialog-actions"><button className="btn" onClick={() => setOpen(null)}>Close</button></div>
        </Dialog>
      ) : null}

      {target ? (
        <StatusDialog kind="user" name={target.name} deactivating={target.accountStatus === 'active'}
          impact={open_(target.id) ? `${open_(target.id)} booking(s) or order(s) of theirs are still in progress. They are not cancelled automatically.` : null}
          onClose={() => setTarget(null)} onConfirm={(reason) => setAccountStatus('user', target.id, target.accountStatus === 'active' ? 'suspended' : 'active', reason)} />
      ) : null}
    </>
  );
}
