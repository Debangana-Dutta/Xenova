import React, { useCallback, useEffect, useState } from 'react';
import ThemeToggle from './ThemeToggle';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import usePresence from '../hooks/usePresence';
import AmbientBackground from './AmbientBackground';
import SidebarContent from './Sidebar';
import { BrandLockup, LogoIcon } from './Logo';

const SIDEBAR_KEY = 'xenova:sidebar-collapsed';

const readCollapsed = () => {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === '1';
  } catch {
    return false;
  }
};

const FullScreenLoader = () => (
  <div className="relative flex h-screen w-full items-center justify-center">
    <AmbientBackground />
    <div className="relative z-10 flex flex-col items-center gap-4" role="status" aria-label="Loading your account">
      <LogoIcon size={56} className="animate-pulse" />
    </div>
  </div>
);

const PrivateLayout = () => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { mounted: drawerMounted, closing: drawerClosing } = usePresence(drawerOpen, 200);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0');
      } catch {
        // Storage unavailable: the preference just won't persist.
      }
      return next;
    });
  }, []);

  // Close the mobile drawer on route change, and with Escape.
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setDrawerOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;

  const immersive = location.pathname.startsWith('/focus');
  return (
    <div className="relative min-h-screen" style={{ '--sb': collapsed ? '92px' : '276px' }}>
      <AmbientBackground />
      <ThemeToggle />

      {/* Desktop sidebar */}
      <aside
        className={`glass fixed inset-y-3 left-3 z-30 hidden rounded-3xl transition-[width] duration-300 ease-out lg:block ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        <SidebarContent collapsed={collapsed} onToggle={toggleCollapsed} />
      </aside>

      {/* Mobile top bar */}
      <header className="glass sticky top-0 z-30 flex h-14 items-center justify-between rounded-none border-x-0 border-t-0 pl-4 pr-16 lg:hidden">
        <BrandLockup iconSize={26} />
        <button onClick={() => setDrawerOpen(true)} className="icon-btn" aria-label="Open navigation menu">
          <Menu size={20} />
        </button>
      </header>

      {/* Mobile drawer */}
      {drawerMounted && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className={`absolute inset-0 bg-black/60 backdrop-blur-sm ${drawerClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
            onClick={() => setDrawerOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className={`glass glass-strong absolute inset-y-2 left-2 w-72 max-w-[84vw] ${
              drawerClosing ? 'animate-slide-out-left' : 'animate-slide-in-left'
            }`}
          >
            <button
              onClick={() => setDrawerOpen(false)}
              className="icon-btn absolute right-3 top-4"
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      {immersive ? (
        <main className="focus-main relative z-10">
          <div key={location.pathname} className="animate-page-in"><Outlet /></div>
        </main>
      ) : (
        <div className={`relative z-10 transition-[padding] duration-300 ease-out lg:pt-8 ${collapsed ? 'lg:pl-[92px]' : 'lg:pl-[276px]'}`}>
          <main className="mx-auto w-full max-w-[1240px] px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pb-24 lg:pt-10">
            <div key={location.pathname} className="animate-page-in">
              <Outlet />
            </div>
          </main>
        </div>
      )}
    </div>
  );
};

export default PrivateLayout;
