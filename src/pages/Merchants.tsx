import { useMemo, useState } from 'react';
import { setAccountStatus } from '../actions';
import { useData } from '../data';
import { SHOP_CATEGORIES, type Merchant } from '../types';
import { Banner, Card, Dialog, Empty, Pill, Segmented, StatusDialog } from '../ui';
import { downloadCsv, fmtDate, fmtRs, maskPhone } from '../utils';

type Filter = 'all' | 'active' | 'payment_required' | 'suspended';

export function Merchants() {
  const { merchants, products, orders } = useData();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [target, setTarget] = useState<Merchant | null>(null);

  const stats = useMemo(() => {
    const m = new Map<string, { products: number; orders: number; sales: number; open: number }>();
    const get = (id: string) => m.get(id) ?? { products: 0, orders: 0, sales: 0, open: 0 };
    products.rows.forEach((p) => m.set(p.merchantId, { ...get(p.merchantId), products: get(p.merchantId).products + 1 }));
    orders.rows.forEach((o) => {
      const c = get(o.merchantId);
      m.set(o.merchantId, { ...c, orders: c.orders + 1, sales: c.sales + (o.orderStatus === 'delivered' ? o.total : 0), open: c.open + (['placed', 'accepted', 'out_for_delivery'].includes(o.orderStatus) ? 1 : 0) });
    });
    return m;
  }, [products.rows, orders.rows]);
  const st = (id: string) => stats.get(id) ?? { products: 0, orders: 0, sales: 0, open: 0 };

  const rows = useMemo(() => merchants.rows
    .filter((x) => (filter === 'all' || x.accountStatus === filter) && `${x.shopName} ${x.name} ${x.city}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)), [merchants.rows, filter, q]);
  const selected = merchants.rows.find((x) => x.id === open) ?? null;

  return (
    <>
      <header className="page-head">
        <div><h1>Merchants</h1><p className="muted">{merchants.rows.length} registered · {merchants.rows.filter((x) => x.accountStatus === 'suspended').length} deactivated</p></div>
        <button className="btn" onClick={() => downloadCsv('merchants.csv', [['Shop', 'Owner', 'City', 'Payment', 'Status', 'Products', 'Orders', 'Delivered sales (Rs)', 'Joined'], ...rows.map((x) => [x.shopName, x.name, x.city, x.paymentStatus, x.accountStatus, st(x.id).products, st(x.id).orders, st(x.id).sales, fmtDate(x.createdAt)])])}>Export CSV</button>
      </header>
      {merchants.error ? <Banner>{merchants.error}</Banner> : null}
      <div className="toolbar">
        <Segmented name="Status filter" value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'active', label: 'Active' }, { id: 'payment_required', label: 'Awaiting payment' }, { id: 'suspended', label: 'Deactivated' }]} />
        <input className="search" type="search" placeholder="Search shop, owner or city" aria-label="Search merchants" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card>
        {rows.length === 0 ? <Empty title={merchants.loading ? 'Loading merchants…' : 'No merchants match'} hint={merchants.loading ? undefined : 'Try a different filter or search.'} /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Shop</th><th>Owner</th><th>City</th><th>Payment</th><th>Status</th><th>Products</th><th>Orders</th><th>Delivered sales</th><th>Joined</th><th><span className="sr">Actions</span></th></tr></thead>
              <tbody>{rows.map((x) => (
                <tr key={x.id}>
                  <td><button className="linkbtn" onClick={() => setOpen(x.id)}>{x.shopName || 'Unnamed shop'}</button></td>
                  <td>{x.name || '—'}</td>
                  <td>{x.city || '—'}</td>
                  <td><Pill value={x.paymentStatus} /></td>
                  <td><Pill value={x.accountStatus} /></td>
                  <td className="num">{st(x.id).products}</td>
                  <td className="num">{st(x.id).orders}</td>
                  <td className="num">{fmtRs(st(x.id).sales)}</td>
                  <td>{fmtDate(x.createdAt)}</td>
                  <td className="act">
                    {x.accountStatus === 'active'
                      ? <button className="btn danger sm" onClick={() => setTarget(x)}>Deactivate</button>
                      : <button className="btn sm" disabled={x.paymentStatus !== 'verified'} title={x.paymentStatus !== 'verified' ? 'Can be activated once the ₹1 payment is verified' : undefined} onClick={() => setTarget(x)}>{x.accountStatus === 'suspended' ? 'Reactivate' : 'Activate'}</button>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>

      {selected ? (
        <Dialog title={selected.shopName || 'Shop'} onClose={() => setOpen(null)}>
          <dl className="facts">
            <dt>Status</dt><dd><Pill value={selected.accountStatus} /> <Pill value={selected.paymentStatus} /></dd>
            {selected.accountStatus === 'suspended' ? <><dt>Reason</dt><dd>{selected.statusReason || '—'}</dd></> : null}
            <dt>Owner</dt><dd>{selected.name || '—'}</dd>
            <dt>Mobile</dt><dd>{maskPhone(selected.phone)}</dd>
            <dt>City</dt><dd>{selected.city || '—'}</dd>
            <dt>Address</dt><dd>{selected.address || '—'}</dd>
            <dt>Categories</dt><dd>{selected.categoryIds.map((c) => SHOP_CATEGORIES[c] ?? c).join(', ') || '—'}</dd>
            <dt>Products</dt><dd>{st(selected.id).products}</dd>
            <dt>Orders</dt><dd>{st(selected.id).orders} ({st(selected.id).open} in progress)</dd>
            <dt>Delivered sales</dt><dd>{fmtRs(st(selected.id).sales)}</dd>
            <dt>Joined</dt><dd>{fmtDate(selected.createdAt)}</dd>
          </dl>
          <div className="dialog-actions"><button className="btn" onClick={() => setOpen(null)}>Close</button></div>
        </Dialog>
      ) : null}

      {target ? (
        <StatusDialog kind="merchant" name={target.shopName} deactivating={target.accountStatus === 'active'}
          impact={st(target.id).open ? `${st(target.id).open} order(s) of this shop are still in progress. They are not cancelled automatically, so check them with the customers.` : null}
          onClose={() => setTarget(null)} onConfirm={(reason) => setAccountStatus('merchant', target.id, target.accountStatus === 'active' ? 'suspended' : 'active', reason)} />
      ) : null}
    </>
  );
}
