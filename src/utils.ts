import type { Booking } from './types';

export const toDate = (v: unknown): Date | null => {
  if (v && typeof v === 'object' && 'toDate' in v && typeof (v as { toDate: unknown }).toDate === 'function') return (v as { toDate: () => Date }).toDate();
  if (typeof v === 'string' || typeof v === 'number') { const d = new Date(v); return isNaN(+d) ? null : d; }
  return null;
};

/** Contact numbers are private: the console shows only the last 3 digits. */
export const maskPhone = (p: string) => { const d = p.replace(/\D/g, ''); return d.length >= 3 ? `+91 ••••• ••${d.slice(-3)}` : '—'; };

export const fmtDate = (d: Date | null) => (d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d: Date | null) => (d ? d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');
export const fmtInr = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export type Period = 'today' | 'month' | 'year' | 'all';
export const periodLabel: Record<Period, string> = { today: 'Today', month: 'This month', year: 'This year', all: 'All time' };

export function inPeriod(date: Date | null, period: Period, now = new Date()): boolean {
  if (!date) return false;
  if (period === 'all') return true;
  if (period === 'today') return startOfDay(date).getTime() === startOfDay(now).getTime();
  if (period === 'month') return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  return date.getFullYear() === now.getFullYear();
}
/** Bookings are grouped by the day of the ceremony (dateISO). */
export const ceremonyDate = (b: Booking) => { const d = new Date(b.dateISO); return isNaN(+d) ? null : d; };

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Rupee amounts (bookings, orders, wallets) are stored in whole rupees; registration payments are in paise (fmtInr). */
export const fmtRs = (rs: number) => `₹${rs.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

/** Last `n` calendar days (oldest first), each with a zero value, for the activity charts. */
export function lastDays(n: number, now = new Date()) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i));
    return { key: d.toDateString(), label: String(d.getDate()), value: 0 };
  });
}

/** Approximate city centres, used when a purohit's public listing is rebuilt after re-activation. */
const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  hyderabad: { lat: 17.385, lng: 78.4867 }, secunderabad: { lat: 17.4399, lng: 78.4983 }, bengaluru: { lat: 12.9716, lng: 77.5946 }, bangalore: { lat: 12.9716, lng: 77.5946 },
  chennai: { lat: 13.0827, lng: 80.2707 }, mumbai: { lat: 19.076, lng: 72.8777 }, pune: { lat: 18.5204, lng: 73.8567 }, delhi: { lat: 28.6139, lng: 77.209 },
  'new delhi': { lat: 28.6139, lng: 77.209 }, kolkata: { lat: 22.5726, lng: 88.3639 }, varanasi: { lat: 25.3176, lng: 82.9739 }, tirupati: { lat: 13.6288, lng: 79.4192 },
  vijayawada: { lat: 16.5062, lng: 80.648 },
};
export const cityCoords = (name: string) => CITY_COORDS[name.toLowerCase().split(',')[0]!.trim()] ?? null;
