import { collection, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, fns } from './firebase';
import type { Ticket } from './types';
import { cityCoords } from './utils';

/**
 * TEST MODE (default): works on the free Firebase plan. The admin site changes the purohit's status directly in Firestore
 * (needs firestore.test.rules) instead of calling the Cloud Function. Set VITE_TEST_MODE=false to use the function.
 */
export const TEST_MODE = import.meta.env.VITE_TEST_MODE !== 'false';

const callable = httpsCallable<{ uid: string; status: 'active' | 'suspended' }, { ok: boolean }>(fns, 'adminSetPurohitStatus');

export type AccountKind = 'user' | 'purohit' | 'merchant';
const COLLECTION: Record<AccountKind, string> = { user: 'users', purohit: 'purohits', merchant: 'merchants' };

/**
 * Deactivates or re-activates a devotee, purohit or merchant, with a written reason (kept in the audit log and shown to the admin later).
 *  - Devotee: blocked from booking and ordering; the app shows an "account deactivated" screen.
 *  - Purohit: removed from the devotee app and locked out of the dashboard.
 *  - Merchant: hidden from the Marketplace, cannot receive orders or edit products; the merchant app shows the restricted screen.
 * Everything (status, listing, audit entry) is written in one atomic batch.
 */
export async function setAccountStatus(kind: AccountKind, id: string, next: 'active' | 'suspended', reason: string): Promise<void> {
  const why = reason.trim();
  if (next === 'suspended' && why.length < 5) throw new Error('Write a reason (at least 5 characters) so the decision can be reviewed later.');
  if (!TEST_MODE) {
    if (kind === 'purohit') { await callable({ uid: id, status: next }); return; }
    throw new Error('Deactivating devotees and merchants from the console needs the matching Cloud Function. Use test mode, or add the function.');
  }
  const ref = doc(db, COLLECTION[kind], id);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('This account no longer exists.');
  const d = snap.data() as Record<string, unknown>;
  const from = typeof d.accountStatus === 'string' ? d.accountStatus : 'active';
  if (next === 'active' && kind !== 'user' && d.paymentStatus !== 'verified') throw new Error('The ₹1 registration payment is not verified yet, so this account cannot be activated.');

  const by = auth.currentUser?.uid ?? null;
  const batch = writeBatch(db);
  batch.update(ref, { accountStatus: next, statusReason: next === 'suspended' ? why : '', statusChangedAt: serverTimestamp(), statusChangedBy: by, updatedAt: serverTimestamp() });

  if (kind === 'purohit') {
    if (next === 'suspended') batch.delete(doc(db, 'publicPurohits', id));
    else {
      // Rebuild the public listing from the private profile (never includes the phone number or street address).
      const pt = typeof d.city === 'string' ? cityCoords(d.city) : null;
      batch.set(doc(db, 'publicPurohits', id), {
        ...(pt ? { lat: pt.lat, lng: pt.lng } : {}),
        name: d.name, city: d.city, serviceLocations: d.serviceLocations, languages: d.languages, experienceYears: d.experienceYears, serviceIds: d.serviceIds, bio: d.bio,
        ...(typeof d.photo === 'string' && d.photo ? { photoUrl: d.photo } : {}),
        isVerified: false, createdAt: d.paymentVerifiedAt ?? serverTimestamp(), updatedAt: serverTimestamp(),
      });
    }
  }
  if (kind === 'merchant') {
    // A public "tombstone" lets the devotee app hide this shop's products (shop profiles themselves are private).
    if (next === 'suspended') batch.set(doc(db, 'blockedMerchants', id), { at: serverTimestamp() });
    else batch.delete(doc(db, 'blockedMerchants', id));
  }
  batch.set(doc(collection(db, 'adminAudit')), {
    action: 'setAccountStatus', kind, targetId: id, targetName: String(d.shopName ?? d.name ?? ''), from, to: next, reason: next === 'suspended' ? why : 'reactivated', by, at: serverTimestamp(),
  });
  await batch.commit();
}

const short = (t: string) => (t.length > 140 ? `${t.slice(0, 137)}…` : t);

/** Gives the ticket owner a solution (status "answered") and notifies them in the app, in one atomic write. */
export async function sendSolution(t: Ticket, text: string): Promise<void> {
  const body = text.trim();
  if (body.length < 3) throw new Error('Write the solution first.');
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in again.');
  const batch = writeBatch(db);
  batch.update(doc(db, 'tickets', t.id), { status: 'answered', answeredAt: serverTimestamp(), answeredBy: uid, updatedAt: serverTimestamp() });
  batch.set(doc(collection(db, 'tickets', t.id, 'replies')), { authorId: uid, authorRole: 'admin', kind: 'solution', text: body, createdAt: serverTimestamp() });
  batch.set(doc(collection(db, 'notifications')), {
    userId: t.userId, ticketId: t.id, type: 'ticket_answered', read: false, createdAt: serverTimestamp(),
    title: 'Solution for your ticket', body: `${t.id}: ${short(body)}`,
  });
  await batch.commit();
}

/** Closes the ticket from the admin side (spam, duplicate, or resolved outside the app), with an optional note to the owner. */
export async function closeTicket(t: Ticket, note: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in again.');
  const text = note.trim();
  const batch = writeBatch(db);
  batch.update(doc(db, 'tickets', t.id), { status: 'closed', closedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  if (text) batch.set(doc(collection(db, 'tickets', t.id, 'replies')), { authorId: uid, authorRole: 'admin', kind: 'closing', text, createdAt: serverTimestamp() });
  batch.set(doc(collection(db, 'notifications')), {
    userId: t.userId, ticketId: t.id, type: 'ticket_closed', read: false, createdAt: serverTimestamp(),
    title: 'Ticket closed', body: text ? `${t.id}: ${short(text)}` : `Your ticket ${t.id} has been closed.`,
  });
  await batch.commit();
}

/** The proof picture is loaded only when the admin asks for it (it is stored as compressed base64). */
export async function loadProof(ticketId: string): Promise<{ name: string; mime: string; data: string } | null> {
  const s = await getDoc(doc(db, 'tickets', ticketId, 'attachments', 'proof'));
  return s.exists() ? (s.data() as { name: string; mime: string; data: string }) : null;
}
