import { useMemo, useState } from 'react';
import { useData } from '../data';
import { ORDER_STATUS_LABEL, SERVICES, type OrderStatus } from '../types';
import { BarChart, Banner, Card, Empty, Kpi, Pill, Segmented } from '../ui';
import { ceremonyDate, fmtInr, fmtRs, inPeriod, lastDays } from '../utils';

const DAY = 864e5;
type Series = 'bookings' | 'orders' | 'signups';

export function Overview() {
  const { devotees, purohits, merchants, bookings, orders, payments, tickets, wallets, products } = useData();
  const [series, setSeries] = useState<Series>('bookings');
  const now = new Date();

  const s = useMemo(() => {
    const b = bookings.rows, o = orders.rows;
    const t = Date.now();
    const rs = (list: typeof b, st: string) => list.filter((x) => x.feeStatus === st).reduce((n, x) => n + x.bookingFee, 0);
    const delivered = o.filter((x) => x.orderStatus === 'delivered');
    const days = { bookings: lastDays(30), orders: lastDays(30), signups: lastDays(30) };
    const bump = (k: Series, d: Date | null) => { const i = d ? days[k].findIndex((x) => x.key === d.toDateString()) : -1; if (i >= 0) days[k][i]!.value++; };
    b.forEach((x) => bump('bookings', x.createdAt));
    o.forEach((x) => bump('orders', x.createdAt));
    [...devotees.rows, ...purohits.rows, ...merchants.rows].forEach((x) => bump('signups', x.createdAt));

    const count = <K extends string>(keys: readonly K[], pick: (i: number) => K, n: number) => { const m = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>; for (let i = 0; i < n; i++) m[pick(i)]++; return m; };
    const bStatus = count(['requested', 'confirmed', 'completed', 'cancelled'] as const, (i) => b[i]!.status, b.length);
    const oStatus = count(['placed', 'accepted', 'out_for_delivery', 'delivered', 'cancelled'] as const, (i) => o[i]!.orderStatus, o.length);

    const topBy = (pairs: [string, number][], n = 5) => [...pairs.reduce((m, [k, v]) => m.set(k, (m.get(k) ?? 0) + v), new Map<string, number>()).entries()].sort((p, q) => q[1] - p[1]).slice(0, n);
    const topServices = topBy(b.map((x) => [x.serviceId, 1]));
    const topPurohits = topBy(b.filter((x) => x.status === 'completed' || x.status === 'confirmed').map((x) => [x.purohitId, 1]));
    const topShops = topBy(delivered.map((x) => [x.merchantId, x.total]));
    const topCities = topBy(purohits.rows.filter((p) => p.city).map((p) => [p.city, 1]));

    const regPaise = payments.rows.filter((p) => p.status === 'verified').reduce((n, p) => n + p.amount, 0);
    const kept = rs(b, 'kept');
    return {
      days, bStatus, oStatus, topServices, topPurohits, topShops, topCities,
      today: b.filter((x) => inPeriod(ceremonyDate(x), 'today')).sort((p, q) => p.dateISO.localeCompare(q.dateISO)),
      held: rs(b, 'held'), kept, refunded: rs(b, 'refunded'), regPaise, earnings: regPaise / 100 + kept,
      walletTotal: wallets.rows.reduce((n, w) => n + w.balance, 0), walletsWithMoney: wallets.rows.filter((w) => w.balance > 0).length,
      sales: delivered.reduce((n, x) => n + x.total, 0), deliveryFees: delivered.reduce((n, x) => n + x.deliveryFee, 0),
      inProgress: oStatus.placed + oStatus.accepted + oStatus.out_for_delivery,
      codShare: o.length ? Math.round((o.filter((x) => x.paymentMethod === 'cod').length / o.length) * 100) : 0,
      avgOrder: delivered.length ? Math.round(delivered.reduce((n, x) => n + x.total, 0) / delivered.length) : 0,
      newDevotees: devotees.rows.filter((d) => d.createdAt && t - d.createdAt.getTime() < 7 * DAY).length,
      awaitingP: purohits.rows.filter((p) => p.accountStatus === 'payment_required').length,
      awaitingM: merchants.rows.filter((m) => m.accountStatus === 'payment_required').length,
      stalePlaced: o.filter((x) => x.orderStatus === 'placed' && x.createdAt && t - x.createdAt.getTime() > 30 * 60000).length,
      staleRequests: b.filter((x) => x.status === 'requested' && x.createdAt && t - x.createdAt.getTime() > 20 * 3600000).length,
      openTickets: tickets.rows.filter((x) => x.status === 'open').length,
      off: { d: devotees.rows.filter((x) => x.accountStatus === 'suspended').length, p: purohits.rows.filter((x) => x.accountStatus === 'suspended').length, m: merchants.rows.filter((x) => x.accountStatus === 'suspended').length },
      activeP: purohits.rows.filter((x) => x.accountStatus === 'active').length, activeM: merchants.rows.filter((x) => x.accountStatus === 'active').length,
      inStock: products.rows.filter((x) => x.inStock).length,
    };
  }, [bookings.rows, orders.rows, devotees.rows, purohits.rows, merchants.rows, payments.rows, tickets.rows, wallets.rows, products.rows]);

  const errors = [devotees, purohits, merchants, bookings, orders, payments, tickets, wallets, products].map((x) => x.error).filter(Boolean);
  const loading = devotees.loading || purohits.loading || bookings.loading;
  const nameOf = (id: string, f: string) => f || devotees.rows.find((d) => d.id === id)?.name || 'Devotee';
  const purohitName = (id: string) => purohits.rows.find((p) => p.id === id)?.name ?? bookings.rows.find((x) => x.purohitId === id)?.purohitName ?? 'Unknown';
  const shopName = (id: string) => merchants.rows.find((m) => m.id === id)?.shopName ?? orders.rows.find((x) => x.merchantId === id)?.merchantName ?? 'Unknown';
  const offTotal = s.off.d + s.off.p + s.off.m;
  const chart = s.days[series];
  const chartTotal = chart.reduce((n, d) => n + d.value, 0);

  return (
    <>
      <header className="page-head">
        <div><h1>Dashboard</h1><p className="muted">{now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · updates live</p></div>
      </header>
      {errors.length ? <Banner>{errors[0]}{errors.length > 1 ? ` (+${errors.length - 1} more feeds failed)` : ''}</Banner> : null}

      <div className="hero-grid">
        <Card className="today" title="Ceremonies today" aside={<span className="big-num" aria-label={`${s.today.length} ceremonies today`}>{loading ? '–' : s.today.length}</span>}>
          {s.today.length === 0 ? <Empty title="Nothing scheduled today" hint="Bookings dated today will show up here." /> : (
            <ul className="list">
              {s.today.map((b) => (
                <li key={b.id}>
                  <div><strong>{SERVICES[b.serviceId] ?? b.serviceId}</strong><span className="muted">{nameOf(b.userId, b.customerName)} with {b.purohitName || 'purohit'}</span></div>
                  <Pill value={b.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Needs attention">
          <ul className="list tight">
            <li><span>Deactivated accounts</span><strong>{offTotal}</strong></li>
            <li><span>Purohits / merchants awaiting the ₹1 payment</span><strong>{s.awaitingP} / {s.awaitingM}</strong></li>
            <li><span>Booking requests waiting 20+ hours (refund soon)</span><strong>{s.staleRequests}</strong></li>
            <li><span>Orders not accepted for 30+ minutes</span><strong>{s.stalePlaced}</strong></li>
            <li><span>Support tickets waiting for a reply</span><strong>{s.openTickets}</strong></li>
          </ul>
          <a className="link" href="#purohits">Purohits</a> · <a className="link" href="#merchants">Merchants</a> · <a className="link" href="#devotees">Devotees</a> · <a className="link" href="#support">Support</a>
        </Card>
      </div>

      <h2 className="section-title">People</h2>
      <div className="kpis auto">
        <Kpi label="Devotees" value={devotees.rows.length} note={`${s.newDevotees} new this week`} />
        <Kpi label="Purohits" value={purohits.rows.length} note={`${s.activeP} active`} />
        <Kpi label="Merchants" value={merchants.rows.length} note={`${s.activeM} active`} />
        <Kpi label="Products listed" value={products.rows.length} note={`${s.inStock} in stock`} />
        <Kpi label="Deactivated" value={offTotal} note={`${s.off.d} devotees · ${s.off.p} purohits · ${s.off.m} shops`} tone={offTotal ? 'bad' : undefined} />
      </div>

      <h2 className="section-title">Money</h2>
      <div className="kpis auto">
        <Kpi label="Platform earnings" value={fmtRs(s.earnings)} note="registration + kept booking fees" tone="good" />
        <Kpi label="Registration fees" value={fmtInr(s.regPaise)} note={`${payments.rows.filter((p) => p.status === 'verified').length} verified`} />
        <Kpi label="Booking fees kept" value={fmtRs(s.kept)} note="purohit accepted" />
        <Kpi label="Booking fees on hold" value={fmtRs(s.held)} note="waiting for the purohit" tone={s.held ? 'warn' : undefined} />
        <Kpi label="Refunded to wallets" value={fmtRs(s.refunded)} />
        <Kpi label="Wallet balances" value={fmtRs(s.walletTotal)} note={`${s.walletsWithMoney} devotees hold money`} />
        <Kpi label="Marketplace sales" value={fmtRs(s.sales)} note={`${s.oStatus.delivered} delivered, avg ${fmtRs(s.avgOrder)}`} />
        <Kpi label="Delivery charges" value={fmtRs(s.deliveryFees)} note="on delivered orders" />
      </div>

      <h2 className="section-title">Bookings and orders</h2>
      <div className="kpis auto">
        <Kpi label="Bookings" value={bookings.rows.length} note={`${s.bStatus.completed} completed`} />
        <Kpi label="Requests waiting" value={s.bStatus.requested} tone={s.bStatus.requested ? 'warn' : undefined} />
        <Kpi label="Cancelled bookings" value={s.bStatus.cancelled} />
        <Kpi label="Orders" value={orders.rows.length} note={`${s.codShare}% cash on delivery`} />
        <Kpi label="Orders in progress" value={s.inProgress} tone={s.inProgress ? 'warn' : undefined} />
        <Kpi label="Cancelled orders" value={s.oStatus.cancelled} />
      </div>

      <div className="two">
        <Card title="Last 30 days" aside={<Segmented name="Chart series" value={series} onChange={setSeries} options={[{ id: 'bookings', label: 'Bookings' }, { id: 'orders', label: 'Orders' }, { id: 'signups', label: 'Sign-ups' }]} />}>
          <BarChart data={chart} unit={series === 'signups' ? 'sign-ups' : series} />
          <p className="muted">{chartTotal} {series === 'signups' ? 'new accounts' : series} in the last 30 days</p>
        </Card>
        <Card title="Status breakdown">
          <h3 style={{ marginTop: 0 }}>Bookings</h3>
          {bookings.rows.length === 0 ? <p className="muted">No bookings yet.</p> : (
            <ul className="status-bars">
              {(['requested', 'confirmed', 'completed', 'cancelled'] as const).map((k) => <li key={k}><span><Pill value={k} /></span><div className="meter"><i style={{ width: `${(s.bStatus[k] / bookings.rows.length) * 100}%` }} /></div><strong>{s.bStatus[k]}</strong></li>)}
            </ul>
          )}
          <h3>Orders</h3>
          {orders.rows.length === 0 ? <p className="muted">No orders yet.</p> : (
            <ul className="status-bars">
              {(Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]).map((k) => <li key={k}><span><Pill value={k} /></span><div className="meter"><i style={{ width: `${(s.oStatus[k] / orders.rows.length) * 100}%` }} /></div><strong>{s.oStatus[k]}</strong></li>)}
            </ul>
          )}
        </Card>
      </div>

      <div className="three">
        <Card title="Most booked services">
          {s.topServices.length === 0 ? <p className="muted">No bookings to rank yet.</p> : <ol className="rank">{s.topServices.map(([id, n]) => <li key={id}><span>{SERVICES[id] ?? id}</span><strong>{n}</strong></li>)}</ol>}
        </Card>
        <Card title="Top purohits">
          {s.topPurohits.length === 0 ? <p className="muted">No accepted bookings yet.</p> : <ol className="rank">{s.topPurohits.map(([id, n]) => <li key={id}><span>{purohitName(id)}</span><strong>{n}</strong></li>)}</ol>}
        </Card>
        <Card title="Top shops by sales">
          {s.topShops.length === 0 ? <p className="muted">No delivered orders yet.</p> : <ol className="rank">{s.topShops.map(([id, n]) => <li key={id}><span>{shopName(id)}</span><strong>{fmtRs(n)}</strong></li>)}</ol>}
        </Card>
      </div>
      <Card title="Purohits by city">
        {s.topCities.length === 0 ? <p className="muted">No purohits yet.</p> : <ol className="rank">{s.topCities.map(([c, n]) => <li key={c}><span>{c}</span><strong>{n}</strong></li>)}</ol>}
      </Card>
    </>
  );
}
