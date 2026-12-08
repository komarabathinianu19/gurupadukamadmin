import { useMemo, useState } from 'react';
import { useData } from '../data';
import { SERVICES, type BookingStatus } from '../types';
import { Banner, Card, Empty, Pill, Segmented } from '../ui';
import { ceremonyDate, downloadCsv, fmtDate, inPeriod, periodLabel, type Period } from '../utils';

export function Bookings() {
  const { bookings, devotees, purohits } = useData();
  const [period, setPeriod] = useState<Period>('month');
  const [status, setStatus] = useState<'all' | BookingStatus>('all');
  const [q, setQ] = useState('');
  const devName = (id: string, f: string) => f || devotees.rows.find((d) => d.id === id)?.name || 'Devotee';
  const purName = (id: string, f: string) => f || purohits.rows.find((p) => p.id === id)?.name || 'Purohit';

  const rows = useMemo(() => bookings.rows
    .filter((b) => inPeriod(ceremonyDate(b), period) && (status === 'all' || b.status === status))
    .map((b) => ({ ...b, dev: devName(b.userId, b.customerName), pur: purName(b.purohitId, b.purohitName) }))
    .filter((b) => `${b.dev} ${b.pur} ${SERVICES[b.serviceId] ?? b.serviceId}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO)), // eslint-disable-next-line react-hooks/exhaustive-deps
  [bookings.rows, devotees.rows, purohits.rows, period, status, q]);

  return (
    <>
      <header className="page-head">
        <div><h1>Bookings</h1><p className="muted">{periodLabel[period]} · {rows.length} ceremonies, by ceremony date</p></div>
        <button className="btn" onClick={() => downloadCsv('bookings.csv', [['Ceremony date', 'Service', 'Devotee', 'Purohit', 'Status', 'Booked on'], ...rows.map((b) => [fmtDate(ceremonyDate(b)), SERVICES[b.serviceId] ?? b.serviceId, b.dev, b.pur, b.status, fmtDate(b.createdAt)])])}>Export CSV</button>
      </header>
      {bookings.error ? <Banner>{bookings.error}</Banner> : null}
      <div className="toolbar">
        <Segmented name="Period" value={period} onChange={setPeriod} options={(['today', 'month', 'year', 'all'] as Period[]).map((p) => ({ id: p, label: periodLabel[p] }))} />
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'all' | BookingStatus)}>
          <option value="all">Any status</option><option value="requested">Requested</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
        </select>
        <input className="search" type="search" placeholder="Search devotee, purohit or service" aria-label="Search bookings" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card>
        {rows.length === 0 ? <Empty title={bookings.loading ? 'Loading bookings…' : 'No bookings in this view'} hint={bookings.loading ? undefined : 'Change the period or status to see more.'} /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Ceremony date</th><th>Service</th><th>Devotee</th><th>Purohit</th><th>Status</th><th>Booked on</th></tr></thead>
              <tbody>{rows.map((b) => <tr key={b.id}><td>{fmtDate(ceremonyDate(b))}</td><td>{SERVICES[b.serviceId] ?? b.serviceId}</td><td>{b.dev}</td><td>{b.pur}</td><td><Pill value={b.status} /></td><td>{fmtDate(b.createdAt)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
