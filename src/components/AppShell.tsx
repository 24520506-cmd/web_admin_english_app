import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, ChevronDown, LayoutDashboard, LogOut, Menu, Tags, TriangleAlert, ClipboardList, X } from 'lucide-react';
import type { SessionUser } from '../api/client';

const links = [
  { path: '/', label: 'Tổng quan', icon: LayoutDashboard, section: 'WORKSPACE' },
  { path: '/lessons', label: 'Bài học', icon: BookOpen, section: 'NỘI DUNG' },
  { path: '/topics', label: 'Chủ đề', icon: Tags, section: 'NỘI DUNG' },
  { path: '/anomalies', label: 'Tiến độ bất thường', icon: TriangleAlert, section: 'THEO DÕI' },
  { path: '/attempts', label: 'Lượt làm bài', icon: ClipboardList, section: 'THEO DÕI' },
];

export function AppShell({ user, path, navigate, onLogout, children }: {
  user: SessionUser;
  path: string;
  navigate: (p: string) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const go = (destination: string) => {
    navigate(destination);
    setOpen(false);
  };
  const displayName = user.profile?.display_name || user.username || 'Admin';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'A';
  const currentPage = links.find(item => item.path === path)?.label || 'Tổng quan';

  return <div className="app-shell">
    <div className="mobile-top">
      <button className="icon-button" type="button" aria-label="Mở điều hướng" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={19}/></button>
      <span className="brand-name">english<span>app</span></span>
      <div className="avatar" aria-label={`Tài khoản ${displayName}`}>{initial}</div>
    </div>

    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Điều hướng quản trị">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">e<span>.</span></div>
        <div><strong>english<span>app</span></strong><small>ADMIN CONSOLE</small></div>
        <button className="mobile-close" type="button" aria-label="Đóng điều hướng" onClick={() => setOpen(false)}><X size={18}/></button>
      </div>

      <div className="workspace-switch" aria-label="Không gian làm việc hiện tại">
        <div className="workspace-icon">EA</div>
        <div><strong>English App</strong><small>Không gian làm việc</small></div>
        <ChevronDown size={15} aria-hidden="true"/>
      </div>

      <nav>
        {['WORKSPACE', 'NỘI DUNG', 'THEO DÕI'].map(section => <div className="nav-section" key={section}>
          <div className="nav-label">{section}</div>
          {links.filter(item => item.section === section).map(item => <button
            key={item.path}
            type="button"
            className={`nav-item ${path === item.path || (item.path !== '/' && path.startsWith(item.path)) ? 'active' : ''}`}
            aria-current={path === item.path || (item.path !== '/' && path.startsWith(item.path)) ? 'page' : undefined}
            onClick={() => go(item.path)}
          ><item.icon size={17} aria-hidden="true"/><span>{item.label}</span></button>)}
        </div>)}
      </nav>

      <div className="sidebar-bottom">
        <div className="api-status"><i aria-hidden="true"/> Phiên quản trị <span>Đã xác thực</span></div>
        <div className="user-card">
          <div className="avatar" aria-hidden="true">{initial}</div>
          <div className="user-meta"><strong>{displayName}</strong><small>Quản trị viên</small></div>
          <button className="icon-button tiny" type="button" aria-label="Đăng xuất" title="Đăng xuất" onClick={onLogout}><LogOut size={16}/></button>
        </div>
      </div>
    </aside>

    {open && <button className="scrim" type="button" aria-label="Đóng điều hướng" onClick={() => setOpen(false)}/>}
    <main className="main-content">
      <header className="topbar">
        <div className="breadcrumbs"><span>Admin</span><span aria-hidden="true">/</span><strong>{currentPage}</strong></div>
        <div className="top-actions"><span className="today-label"><i aria-hidden="true"/> Không gian quản trị</span><div className="avatar small" aria-hidden="true">{initial}</div></div>
      </header>
      <div className="page-content">{children}</div>
    </main>
  </div>;
}
