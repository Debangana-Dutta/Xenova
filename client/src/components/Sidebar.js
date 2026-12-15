import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  Timer,
  Trophy,
  Settings,
  LogOut,
  Sun,
  Moon,
  ChevronsLeft,
  ChevronsRight,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BookOpen, CalendarDays, Sprout } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { LogoFull, LogoIcon } from './Logo';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/subjects', label: 'Subjects', icon: BookOpen },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/growth', label: 'My Growth World', icon: Sprout },
  { to: '/finance', label: 'Finance', icon: Wallet },
  { to: '/focus', label: 'Focus', icon: Timer },
  { to: '/activities', label: 'Activities', icon: Trophy },
];

const Avatar = ({ initials, size = 36 }) => (
  <span
    className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand/40 to-aqua/30 text-xs font-bold text-ink ring-1 ring-line/15"
    style={{ width: size, height: size }}
  >
    {initials || '--'}
  </span>
);

const NavItem = ({ to, label, icon: Icon, collapsed, onNavigate }) => (
  <NavLink
    to={to}
    onClick={onNavigate}
    title={collapsed ? label : undefined}
    className={({ isActive }) =>
      `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors duration-150 ${
        collapsed ? 'justify-center' : ''
      } ${
        isActive
          ? 'bg-brand/[0.12] text-ink shadow-[inset_0_0_0_1px_rgb(var(--brand)/0.25)]'
          : 'text-mute hover:bg-line/[0.08] hover:text-ink'
      }`
    }
  >
    {({ isActive }) => (
      <>
        {isActive && (
          <span className="absolute -left-3 top-2 bottom-2 w-[3px] rounded-r-full bg-gradient-to-b from-brand to-aqua shadow-[0_0_12px_rgb(var(--brand)/0.8)]" />
        )}
        <Icon
          size={19}
          strokeWidth={isActive ? 2.25 : 1.9}
          className={`shrink-0 transition-colors ${isActive ? 'text-accent' : ''}`}
        />
        {!collapsed && <span className="truncate">{label}</span>}
      </>
    )}
  </NavLink>
);

const UserMenu = ({ collapsed, onNavigate }) => {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const go = (path) => {
    setOpen(false);
    navigate(path);
    onNavigate?.();
  };

  return (
    <div className="relative" ref={ref}>
      {open && (
        <div
          role="menu"
          className={`glass glass-strong absolute bottom-full z-50 mb-2 animate-pop-in rounded-xl p-1.5 ${
            collapsed ? 'left-0 w-56' : 'inset-x-0'
          }`}
        >
          <button role="menuitem" onClick={() => go('/settings')} className="btn-ghost w-full justify-start px-3 py-2">
            <Settings size={16} /> Settings
          </button>
          <button role="menuitem" onClick={toggleTheme} className="btn-ghost w-full justify-start px-3 py-2">
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
            {isDark ? 'Light theme' : 'Dark theme'}
          </button>
          <div className="my-1 h-px bg-line/10" />
          <button
            role="menuitem"
            onClick={logout}
            className="btn-ghost w-full justify-start px-3 py-2 hover:bg-bad/10 hover:text-bad"
          >
            <LogOut size={16} /> Log out
          </button>
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open account menu"
        className={`flex w-full items-center gap-3 rounded-xl border border-line/10 bg-line/5 p-2 text-left transition hover:border-line/20 hover:bg-line/10 ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <Avatar initials={user?.initials} />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{user?.name}</span>
              <span className="block truncate text-xs text-ink/75">{user?.email}</span>
            </span>
            <ChevronUp
              size={15}
              className={`shrink-0 text-mute transition-transform duration-200 ${open ? '' : 'rotate-180'}`}
            />
          </>
        )}
      </button>
    </div>
  );
};

// Shared by the fixed desktop sidebar and the mobile drawer.
const SidebarContent = ({ collapsed = false, onToggle, onNavigate }) => (
  <div className="flex h-full flex-col">
    <div className={`relative flex items-center justify-center ${collapsed ? 'h-[76px]' : 'h-[150px] pt-2'}`}>
      <NavLink to="/dashboard" onClick={onNavigate} aria-label="Xenova home" className="rounded-2xl">
        {collapsed ? <LogoIcon size={40} /> : <LogoFull width={108} />}
      </NavLink>
      {onToggle && !collapsed && (
        <button onClick={onToggle} className="icon-btn absolute right-3 top-3" aria-label="Collapse sidebar" title="Collapse sidebar">
          <ChevronsLeft size={18} />
        </button>
      )}
    </div>

    <nav className="flex-1 space-y-1 px-3 pt-2" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => (
        <NavItem key={item.to} {...item} collapsed={collapsed} onNavigate={onNavigate} />
      ))}
    </nav>

    <div className="space-y-2 p-3">
      {onToggle && collapsed && (
        <button
          onClick={onToggle}
          className="icon-btn mx-auto flex"
          aria-label="Expand sidebar"
          title="Expand sidebar"
        >
          <ChevronsRight size={18} />
        </button>
      )}
      <UserMenu collapsed={collapsed} onNavigate={onNavigate} />
    </div>
  </div>
);

export default SidebarContent;
