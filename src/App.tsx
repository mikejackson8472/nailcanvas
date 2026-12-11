import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { RequireAuth, useLoad } from './components/common';
import { api } from './lib/api';
import { useAuth } from './lib/auth';
import { Login, Signup } from './pages/Auth';
import { DesignDetail, Designs } from './pages/Designs';
import Home from './pages/Home';
import { Inventory, ProfilePage } from './pages/Profile';
import Studio from './pages/Studio';
import TryOn from './pages/TryOn';
import { Send, StylistDetail, Stylists } from './pages/Stylists';
import { Inbox, SubmissionDetail } from './pages/Submissions';

function BottomNav() {
  const { user, profile } = useAuth();
  const inbox = useLoad(async () => (profile?.role === 'stylist' ? api.listInbox() : []), [profile?.id]);
  const fresh = inbox.data?.filter((s) => s.status === 'sent').length ?? 0;
  const item = (to: string, icon: string, label: string, count = 0) => (
    <NavLink to={to} end={to === '/'} className={({ isActive }) => `nav ${isActive ? 'active' : ''}`}>
      <b>{icon}</b>
      {label}
      {count > 0 && <span className="count">{count}</span>}
    </NavLink>
  );
  if (!user)
    return (
      <nav className="bottom">
        {item('/', '⌂', 'Home')}
        {item('/studio', '✦', 'Design')}
        {item('/login', '☺', 'Sign in')}
      </nav>
    );
  if (profile?.role === 'stylist')
    return (
      <nav className="bottom">
        {item('/', '⌂', 'Home')}
        {item('/inbox', '✉', 'Inbox', fresh)}
        {item('/studio', '✦', 'Design')}
        {item('/inventory', '🧴', 'Stock')}
        {item('/profile', '☺', 'Profile')}
      </nav>
    );
  return (
    <nav className="bottom">
      {item('/', '⌂', 'Home')}
      {item('/studio', '✦', 'Design')}
      {item('/designs', '♡', 'My designs')}
      {item('/stylists', '✂', 'Nail techs')}
      {item('/profile', '☺', 'Profile')}
    </nav>
  );
}

export default function App() {
  const { profile } = useAuth();
  return (
    <div className="app">
      {api.mode === 'demo' && <div className="demo-banner">Demo mode — data is saved in this browser only</div>}
      <header className="top">
        <Link to="/" className="logo">Nail<span>Canvas</span></Link>
        <span className="badge">{profile?.role === 'stylist' ? 'NAIL TECH' : '10-NAIL STUDIO'}</span>
      </header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/studio" element={<Studio key="new" />} />
        <Route path="/studio/:id" element={<RequireAuth><Studio /></RequireAuth>} />
        <Route path="/try-on" element={<TryOn />} />
        <Route path="/designs" element={<RequireAuth><Designs /></RequireAuth>} />
        <Route path="/designs/:id" element={<RequireAuth><DesignDetail /></RequireAuth>} />
        <Route path="/stylists" element={<RequireAuth><Stylists /></RequireAuth>} />
        <Route path="/stylists/:id" element={<RequireAuth><StylistDetail /></RequireAuth>} />
        <Route path="/send" element={<RequireAuth role="customer"><Send /></RequireAuth>} />
        <Route path="/sent/:id" element={<RequireAuth role="customer"><SubmissionDetail as="customer" /></RequireAuth>} />
        <Route path="/inbox" element={<RequireAuth role="stylist"><Inbox /></RequireAuth>} />
        <Route path="/inbox/:id" element={<RequireAuth role="stylist"><SubmissionDetail as="stylist" /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
        <Route path="/inventory" element={<RequireAuth role="stylist"><Inventory /></RequireAuth>} />
        <Route path="*" element={<div className="screen"><h1>Page not found</h1><Link to="/" className="btn">Go home</Link></div>} />
      </Routes>
      <BottomNav />
    </div>
  );
}
