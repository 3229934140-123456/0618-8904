import { useState, useEffect, useRef } from 'react';
import { Outlet, useLocation, Link, useNavigate } from 'react-router-dom';
import { Search, Bell, ChevronRight, User, LogOut } from 'lucide-react';
import Sidebar from './Sidebar';
import { useNotificationStore } from '@/stores/notification.store';

const breadcrumbMap: Record<string, string> = {
  '/': 'Dashboard',
  '/datasources': 'Data Sources',
  '/reports': 'Reports',
  '/reports/designer': 'Report Designer',
  '/schedules': 'Schedules',
  '/settings': 'Settings',
};

function getBreadcrumbs(pathname: string) {
  const parts = pathname.split('/').filter(Boolean);
  const crumbs: { path: string; label: string }[] = [{ path: '/', label: 'Home' }];
  let accumulated = '';
  for (const part of parts) {
    accumulated += `/${part}`;
    const label = breadcrumbMap[accumulated] || part;
    crumbs.push({ path: accumulated, label });
  }
  return crumbs;
}

function getPageTitle(pathname: string) {
  if (pathname.startsWith('/datasources/') && pathname.endsWith('/edit')) return 'Edit Data Source';
  if (pathname.startsWith('/datasources/')) return 'Data Source Detail';
  if (pathname.startsWith('/reports/view/')) return 'View Report';
  if (pathname.startsWith('/reports/designer/')) return 'Edit Report';
  return breadcrumbMap[pathname] || 'Page';
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const breadcrumbs = getBreadcrumbs(location.pathname);
  const pageTitle = getPageTitle(location.pathname);

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(() => fetchNotifications(), 15000);
    return () => clearInterval(timer);
  }, [fetchNotifications]);

  const handleNotificationClick = async (n: { id: string; relatedId?: string; type: string; read: boolean }) => {
    if (!n.read) {
      await markRead(n.id);
    }
    setShowNotifications(false);
    if (n.relatedId && (n.type === 'query_complete' || n.type === 'schedule_complete' || n.type === 'share')) {
      navigate(`/reports/view/${n.relatedId}`);
    }
  };

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />

      <div
        className={`transition-all duration-300 ${
          collapsed ? 'ml-16' : 'ml-60'
        }`}
      >
        <header className="sticky top-0 z-30 h-16 border-b border-white/10 bg-slate-950/80 backdrop-blur-md flex items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold font-[var(--font-heading)] text-white">
              {pageTitle}
            </h1>
            <div className="flex items-center text-sm text-slate-500">
              {breadcrumbs.map((crumb, i) => (
                <span key={crumb.path} className="flex items-center">
                  {i > 0 && <ChevronRight className="w-3.5 h-3.5 mx-1" />}
                  {i === breadcrumbs.length - 1 ? (
                    <span className="text-slate-300">{crumb.label}</span>
                  ) : (
                    <Link to={crumb.path} className="hover:text-cyan-400 transition-colors">
                      {crumb.label}
                    </Link>
                  )}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search..."
                className="bg-white/5 border border-white/10 rounded-lg pl-9 pr-4 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/30 w-56 transition-all"
              />
            </div>

            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-all"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-0.5">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-slate-900 border border-white/10 rounded-xl shadow-2xl overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
                    <span className="text-sm font-semibold text-white">Notifications</span>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} className="text-xs text-cyan-400 hover:text-cyan-300">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-slate-500">
                        No notifications
                      </div>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => handleNotificationClick(n)}
                          className={`w-full text-left px-4 py-3 border-b border-white/5 hover:bg-white/5 transition-colors ${
                            !n.read ? 'bg-cyan-500/5' : ''
                          }`}
                        >
                          <p className={`text-sm ${!n.read ? 'text-white font-medium' : 'text-slate-300'}`}>
                            {n.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white/5 transition-all"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-emerald-500 flex items-center justify-center">
                  <User className="w-4 h-4 text-slate-900" />
                </div>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-slate-900 border border-white/10 rounded-xl shadow-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/10">
                    <p className="text-sm font-medium text-white">Admin User</p>
                    <p className="text-xs text-slate-500">admin@bistudio.io</p>
                  </div>
                  <button className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-400 hover:text-white hover:bg-white/5 transition-colors">
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
