import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { DataProvider } from './data';
import { auth, configured, db } from './firebase';
import { Splash } from './Splash';
import { Banner } from './ui';
import { Bookings } from './pages/Bookings';
import { Devotees } from './pages/Devotees';
import { Merchants } from './pages/Merchants';
import { Orders } from './pages/Orders';
import { Overview } from './pages/Overview';
import { Payments } from './pages/Payments';
import { Posters } from './pages/Posters';
import { Purohits } from './pages/Purohits';
import { Support } from './pages/Support';
import { useData } from './data';

const VIEWS = [
  { id: 'overview', label: 'Dashboard', C: Overview },
  { id: 'purohits', label: 'Purohits', C: Purohits },
  { id: 'merchants', label: 'Merchants', C: Merchants },
  { id: 'devotees', label: 'Devotees', C: Devotees },
  { id: 'bookings', label: 'Bookings', C: Bookings },
  { id: 'orders', label: 'Orders', C: Orders },
  { id: 'payments', label: 'Payments', C: Payments },
  { id: 'posters', label: 'Posters', C: Posters },
  { id: 'support', label: 'Support', C: Support },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];
const readHash = (): ViewId => (VIEWS.find((v) => v.id === location.hash.slice(1))?.id ?? 'overview');

type Session = { state: 'loading' } | { state: 'out' } | { state: 'denied'; email: string } | { state: 'admin'; user: User };

/** The brand splash shows on top while the sign-in check runs underneath, so nothing waits twice. */
export default function App() {
  const [splash, setSplash] = useState(true);
  const done = useCallback(() => setSplash(false), []);
  return <>{splash ? <Splash onDone={done} /> : null}<Gate /></>;
}

function Gate() {
  const [session, setSession] = useState<Session>({ state: 'loading' });
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) return setSession({ state: 'out' });
    const t = await u.getIdTokenResult(true).catch(() => null);
    // Admin = custom claim, OR a document admins/<uid> created in the Firebase console (simplest for testing).
    const viaDoc = t?.claims.admin === true ? true : await getDoc(doc(db, 'admins', u.uid)).then((s) => s.exists()).catch(() => false);
    setSession(viaDoc ? { state: 'admin', user: u } : { state: 'denied', email: u.email ?? '' });
  }), []);

  if (!configured) return <Shell><Banner>Firebase keys are missing. Copy .env.example to .env, fill in your Firebase web app values and restart.</Banner></Shell>;
  if (session.state === 'loading') return <Shell><p className="muted">Checking your session…</p></Shell>;
  if (session.state === 'out') return <Login />;
  if (session.state === 'denied') {
    return (
      <Shell>
        <h1>No admin access</h1>
        <p className="muted">{session.email} is signed in but does not have the admin role. Ask the owner to add an <code>admins/&lt;your user id&gt;</code> document in Firestore (see README), then sign in again.</p>
        <button className="btn" onClick={() => signOut(auth)}>Sign out</button>
      </Shell>
    );
  }
  return <DataProvider><Console user={session.user} /></DataProvider>;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="shell"><div className="shell-card">{children}</div></main>;
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await signInWithEmailAndPassword(auth, email.trim(), password); }
    catch (err) {
      const code = (err as { code?: string }).code ?? '';
      setError(code === 'auth/operation-not-allowed' ? 'Email/Password sign-in is not enabled in Firebase (Authentication > Sign-in method).' : code.startsWith('auth/invalid') || code === 'auth/user-not-found' || code === 'auth/wrong-password' ? 'Incorrect email or password.' : code === 'auth/too-many-requests' ? 'Too many attempts. Try again in a few minutes.' : `Could not sign in (${code || 'unknown'}). Check your connection and Firebase settings.`);
    } finally { setBusy(false); }
  };
  return (
    <Shell>
      <img className="brand-logo" src="/logo.png" alt="" width={56} height={56} />
      <h1>Gurupadukam admin</h1>
      <p className="muted">Sign in with your admin account.</p>
      <form onSubmit={submit} className="form">
        <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error ? <Banner>{error}</Banner> : null}
        <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </Shell>
  );
}

function Console({ user }: { user: User }) {
  const [view, setView] = useState<ViewId>(readHash);
  useEffect(() => {
    const on = () => setView(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const Current = VIEWS.find((v) => v.id === view)!.C;
  const { tickets } = useData();
  const openTickets = tickets.rows.filter((t) => t.status === 'open').length;
  return (
    <div className="console">
      <aside className="side">
        <div className="side-brand"><img className="brand-logo small" src="/logo.png" alt="" width={32} height={32} /><span>Gurupadukam</span></div>
        <nav aria-label="Sections">
          {VIEWS.map((v) => <a key={v.id} href={`#${v.id}`} className={view === v.id ? 'on' : ''} aria-current={view === v.id ? 'page' : undefined}>{v.label}{v.id === 'support' && openTickets > 0 ? <span className="nav-badge" aria-label={`${openTickets} open tickets`}>{openTickets}</span> : null}</a>)}
        </nav>
        <div className="side-foot">
          <span className="who" title={user.email ?? ''}>{user.email}</span>
          <button className="btn ghost" onClick={() => signOut(auth)}>Sign out</button>
        </div>
      </aside>
      <main className="main"><Current /></main>
    </div>
  );
}
