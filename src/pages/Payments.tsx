import { useMemo, useState } from 'react';
import { useData } from '../data';
import { SERVICES } from '../types';
import { Banner, Card, Empty, Pill, Segmented } from '../ui';
import { fmtDate, fmtDateTime, fmtInr, fmtRs } from '../utils';

export function Payments() {
  const { payments, purohits, merchants, bookings, devotees } = useData();
  const [tab, setTab] = useState<'registration' | 'booking'>('registration');
  const regRows = useMemo(() => [...payments.rows].sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)), [payments.rows]);
  const feeRows = useMemo(() => bookings.rows.filter((b) => b.feeStatus).sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)), [bookings.rows]);
  const regTotal = regRows.filter((p) => p.status === 'verified').reduce((n, p) => n + p.amount, 0);
  const sum = (st: string) => feeRows.filter((b) => b.feeStatus === st).reduce((n, b) => n + b.bookingFee, 0);
  const owner = (uid: string) => purohits.rows.find((x) => x.id === uid)?.name ?? merchants.rows.find((x) => x.id === uid)?.shopName ?? '—';

  return (
    <>
      <header className="page-head">
        <div><h1>Payments</h1><p className="muted">{tab === 'registration' ? `${fmtInr(regTotal)} collected from ${regRows.filter((p) => p.status === 'verified').length} registrations` : `${fmtRs(sum('kept'))} kept · ${fmtRs(sum('held'))} on hold · ${fmtRs(sum('refunded'))} refunded`}</p></div>
        <Segmented name="Payment type" value={tab} onChange={setTab} options={[{ id: 'registration', label: 'Registration fees' }, { id: 'booking', label: 'Booking fees' }]} />
      </header>
      {payments.error || bookings.error ? <Banner>{payments.error ?? bookings.error}</Banner> : null}
      <Card>
        {tab === 'registration' ? (
          regRows.length === 0 ? <Empty title={payments.loading ? 'Loading payments…' : 'No payments yet'} hint={payments.loading ? undefined : 'Each purohit’s and merchant’s ₹1 registration appears here.'} /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Account</th><th>Order</th><th>Amount</th><th>Status</th><th>Started</th><th>Verified</th></tr></thead>
                <tbody>{regRows.map((p) => <tr key={p.id}><td>{owner(p.uid)}</td><td><code>{p.id}</code></td><td>{fmtInr(p.amount)}</td><td><Pill value={p.status} /></td><td>{fmtDateTime(p.createdAt)}</td><td>{fmtDateTime(p.verifiedAt)}</td></tr>)}</tbody>
              </table>
            </div>
          )
        ) : (
          feeRows.length === 0 ? <Empty title={bookings.loading ? 'Loading…' : 'No booking fees yet'} hint="Booking fees appear here once devotees request purohits." /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Booked on</th><th>Devotee</th><th>Purohit</th><th>Service</th><th>Fee</th><th>Paid via</th><th>Fee status</th><th>Booking</th></tr></thead>
                <tbody>{feeRows.map((b) => (
                  <tr key={b.id}>
                    <td>{fmtDate(b.createdAt)}</td>
                    <td>{b.customerName || devotees.rows.find((d) => d.id === b.userId)?.name || 'Devotee'}</td>
                    <td>{b.purohitName || owner(b.purohitId)}</td>
                    <td>{SERVICES[b.serviceId] ?? b.serviceId}</td>
                    <td className="num">{fmtRs(b.bookingFee)}</td>
                    <td>{b.feeSource === 'wallet' ? 'Wallet' : 'Online'}</td>
                    <td><Pill value={b.feeStatus} /></td>
                    <td><Pill value={b.status} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )
        )}
      </Card>
    </>
  );
}
