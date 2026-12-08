import { useMemo, useState } from 'react';
import { useData } from '../data';
import { ORDER_STATUS_LABEL, type OrderStatus } from '../types';
import { Banner, Card, Empty, Pill, Segmented } from '../ui';
import { downloadCsv, fmtDateTime, fmtRs, inPeriod, periodLabel, type Period } from '../utils';

export function Orders() {
  const { orders } = useData();
  const [period, setPeriod] = useState<Period>('month');
  const [status, setStatus] = useState<'all' | OrderStatus>('all');
  const [q, setQ] = useState('');

  const rows = useMemo(() => orders.rows
    .filter((o) => inPeriod(o.createdAt, period) && (status === 'all' || o.orderStatus === status) && `${o.userName} ${o.merchantName} ${o.city}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)), [orders.rows, period, status, q]);
  const sales = rows.filter((o) => o.orderStatus === 'delivered').reduce((n, o) => n + o.total, 0);

  return (
    <>
      <header className="page-head">
        <div><h1>Orders</h1><p className="muted">{periodLabel[period]} · {rows.length} orders · {fmtRs(sales)} delivered</p></div>
        <button className="btn" onClick={() => downloadCsv('orders.csv', [['Placed on', 'Shop', 'Customer', 'City', 'Items', 'Subtotal', 'Delivery', 'Total', 'Payment', 'Status'], ...rows.map((o) => [fmtDateTime(o.createdAt), o.merchantName, o.userName, o.city, o.itemCount, o.subtotal, o.deliveryFee, o.total, o.paymentMethod, o.orderStatus])])}>Export CSV</button>
      </header>
      {orders.error ? <Banner>{orders.error}</Banner> : null}
      <div className="toolbar">
        <Segmented name="Period" value={period} onChange={setPeriod} options={(['today', 'month', 'year', 'all'] as Period[]).map((p) => ({ id: p, label: periodLabel[p] }))} />
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'all' | OrderStatus)}>
          <option value="all">Any status</option>
          {(Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]).map((k) => <option key={k} value={k}>{ORDER_STATUS_LABEL[k]}</option>)}
        </select>
        <input className="search" type="search" placeholder="Search shop, customer or city" aria-label="Search orders" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card>
        {rows.length === 0 ? <Empty title={orders.loading ? 'Loading orders…' : 'No orders in this view'} hint={orders.loading ? undefined : 'Change the period or status to see more.'} /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Placed on</th><th>Shop</th><th>Customer</th><th>City</th><th>Items</th><th>Delivery</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
              <tbody>{rows.map((o) => (
                <tr key={o.id}>
                  <td>{fmtDateTime(o.createdAt)}</td><td>{o.merchantName}</td><td>{o.userName}</td><td>{o.city}</td>
                  <td className="num">{o.itemCount}</td><td className="num">{o.deliveryFee ? fmtRs(o.deliveryFee) : 'Free'}</td><td className="num">{fmtRs(o.total)}</td>
                  <td><Pill value={o.paymentStatus} /></td><td><Pill value={o.orderStatus} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
