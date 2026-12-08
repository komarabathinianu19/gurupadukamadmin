import { collection, onSnapshot, type DocumentData } from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { db } from './firebase';
import type { Booking, Devotee, Merchant, Order, Payment, Product, Purohit, Ticket, Wallet } from './types';
import { toDate } from './utils';

type Live<T> = { rows: T[]; loading: boolean; error: string | null };
type Data = {
  devotees: Live<Devotee>; purohits: Live<Purohit>; merchants: Live<Merchant>; bookings: Live<Booking>; orders: Live<Order>;
  payments: Live<Payment>; tickets: Live<Ticket>; wallets: Live<Wallet>; products: Live<Product>;
};

function useLive<T>(name: string, map: (id: string, d: DocumentData) => T): Live<T> {
  const [state, setState] = useState<Live<T>>({ rows: [], loading: true, error: null });
  useEffect(() => {
    return onSnapshot(
      collection(db, name),
      (snap) => setState({ rows: snap.docs.map((d) => map(d.id, d.data())), loading: false, error: null }),
      (e) => setState({ rows: [], loading: false, error: e.code === 'permission-denied' ? `No permission to read “${name}”. Deploy the latest Firestore rules (FULL_FIRESTORE_RULES_PASTE_THIS.txt) and make sure this account is an admin.` : e.message }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);
  return state;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const acct = (v: unknown, dflt: 'active' | 'payment_required') => (v === 'suspended' || v === 'active' || v === 'payment_required' ? v : dflt);

const Ctx = createContext<Data | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const devotees = useLive<Devotee>('users', (id, d) => ({
    id, name: str(d.name), phone: str(d.phone), accountStatus: d.accountStatus === 'suspended' ? 'suspended' : 'active', statusReason: str(d.statusReason), createdAt: toDate(d.createdAt),
  }));
  const purohits = useLive<Purohit>('purohits', (id, d) => ({
    id, name: str(d.name), phone: str(d.phone), city: str(d.city), serviceLocations: arr(d.serviceLocations), languages: arr(d.languages),
    experienceYears: Number(d.experienceYears ?? 0), serviceIds: arr(d.serviceIds), bio: str(d.bio), pricing: (d.pricing ?? {}) as Record<string, number>,
    accountStatus: acct(d.accountStatus, 'payment_required'), paymentStatus: (d.paymentStatus ?? 'unpaid') as Purohit['paymentStatus'], statusReason: str(d.statusReason),
    createdAt: toDate(d.createdAt), paymentVerifiedAt: toDate(d.paymentVerifiedAt),
  }));
  const merchants = useLive<Merchant>('merchants', (id, d) => ({
    id, name: str(d.name), phone: str(d.phone), shopName: str(d.shopName), city: str(d.city), address: str(d.address), categoryIds: arr(d.categoryIds),
    accountStatus: acct(d.accountStatus, 'payment_required'), paymentStatus: (d.paymentStatus ?? 'unpaid') as Merchant['paymentStatus'], statusReason: str(d.statusReason),
    createdAt: toDate(d.createdAt), paymentVerifiedAt: toDate(d.paymentVerifiedAt),
  }));
  const bookings = useLive<Booking>('bookings', (id, d) => ({
    id, userId: str(d.userId), purohitId: str(d.purohitId), serviceId: str(d.serviceId), dateISO: str(d.dateISO),
    status: (d.status ?? 'requested') as Booking['status'], customerName: str(d.customerName), purohitName: str(d.purohitName), createdAt: toDate(d.createdAt),
    bookingFee: num(d.bookingFee), feeStatus: d.feeStatus === 'held' || d.feeStatus === 'kept' || d.feeStatus === 'refunded' ? d.feeStatus : '', feeSource: str(d.feeSource),
  }));
  const orders = useLive<Order>('orders', (id, d) => {
    const items = Array.isArray(d.items) ? (d.items as { qty?: number }[]) : [];
    const fee = num(d.deliveryFee);
    return {
      id, userId: str(d.userId), userName: str(d.userName), merchantId: str(d.merchantId), merchantName: str(d.merchantName), city: str(d.city),
      itemCount: items.reduce((n, i) => n + (typeof i.qty === 'number' ? i.qty : 1), 0), subtotal: typeof d.subtotal === 'number' ? d.subtotal : num(d.total) - fee, deliveryFee: fee, total: num(d.total),
      paymentMethod: d.paymentMethod === 'cod' ? 'cod' : 'online', paymentStatus: str(d.paymentStatus), orderStatus: (d.orderStatus ?? 'placed') as Order['orderStatus'], createdAt: toDate(d.createdAt),
    };
  });
  const payments = useLive<Payment>('registrationPayments', (id, d) => ({
    id, uid: str(d.uid), amount: Number(d.amount ?? 0), currency: str(d.currency) || 'INR', status: str(d.status), createdAt: toDate(d.createdAt), verifiedAt: toDate(d.verifiedAt),
  }));
  const tickets = useLive<Ticket>('tickets', (id, d) => ({
    id, userId: str(d.userId), role: d.role === 'purohit' ? 'purohit' : 'user', name: str(d.name), category: str(d.category), subject: str(d.subject), description: str(d.description),
    status: (d.status ?? 'open') as Ticket['status'], hasAttachment: d.hasAttachment === true, reopenCount: Number(d.reopenCount ?? 0), satisfied: d.satisfied === true,
    createdAt: toDate(d.createdAt), updatedAt: toDate(d.updatedAt), closedAt: toDate(d.closedAt),
  }));
  const wallets = useLive<Wallet>('wallets', (id, d) => ({ id, balance: num(d.balance) }));
  const products = useLive<Product>('products', (id, d) => ({ id, merchantId: str(d.merchantId), inStock: d.inStock === true }));

  const value = useMemo(() => ({ devotees, purohits, merchants, bookings, orders, payments, tickets, wallets, products }),
    [devotees, purohits, merchants, bookings, orders, payments, tickets, wallets, products]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): Data {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}
