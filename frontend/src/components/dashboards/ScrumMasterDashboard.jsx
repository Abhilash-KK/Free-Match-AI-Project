/* eslint-disable */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Toast from '../Toast';
import NotificationCenter from '../NotificationCenter';
import { fetchNotifications } from '../../utils/notificationService';
import { getInitials } from '../../utils/avatarUtils';
import {
  LayoutDashboard,
  FolderKanban,
  Bell,
  UserCircle,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Mail,
  Phone,
  Calendar,
  Menu,
  X,
  CheckCircle2,
  UserCog,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

const BACKEND_URL = (
  process.env.REACT_APP_BACKEND_URL ||
  process.env.REACT_APP_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
    ? 'https://freematch-ai-backend.onrender.com'
    : 'http://localhost:8000')
).replace(/\/api\/?$/, '');

const ScrumMasterDashboard = ({ userSession, onSignOut }) => {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'projects' | 'notifications' | 'profile'
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState(false);
  const [toast, setToast] = useState(null);
  const dropdownRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [account, setAccount] = useState(null);
  const [metrics, setMetrics] = useState({
    assigned_projects_count: 0,
    unread_notifications_count: 0,
  });
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const currentUserId = (userSession?.user_id || userSession?.username || userSession?.email || '').toString().trim();
  const displayName = account?.name || userSession?.name || userSession?.first_name || 'Scrum Master';

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowProfileDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!userSession?.token) {
      setAuthError('Missing authentication token. Please sign in again as Scrum Master.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setAuthError('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/scrum-master/dashboard/`, {
        headers: {
          Authorization: `Bearer ${userSession.token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(data.detail || data.error || 'Unable to load Scrum Master dashboard.');
      } else {
        if (data.account) setAccount(data.account);
        if (data.metrics) setMetrics(data.metrics);
        if (Array.isArray(data.assigned_projects)) setAssignedProjects(data.assigned_projects);
      }
    } catch (err) {
      setAuthError('Unable to reach backend server.');
    } finally {
      setLoading(false);
    }
  }, [userSession?.token]);

  const loadLiveNotifications = useCallback(async () => {
    if (!currentUserId) return;
    const list = await fetchNotifications(currentUserId);
    setNotifications(Array.isArray(list) ? list : []);
  }, [currentUserId]);

  useEffect(() => {
    loadDashboardData();
    loadLiveNotifications();
    const handleNotifEvent = () => {
      loadLiveNotifications();
      loadDashboardData();
    };
    window.addEventListener('freematch_notification_event', handleNotifEvent);
    return () => window.removeEventListener('freematch_notification_event', handleNotifEvent);
  }, [loadDashboardData, loadLiveNotifications]);

  const unreadNotifCount = notifications.length > 0
    ? notifications.filter((n) => !n.is_read).length
    : (metrics.unread_notifications_count || 0);

  const navItems = [
    { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { id: 'projects', label: 'Assigned Projects', icon: FolderKanban, badge: metrics.assigned_projects_count || null },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifCount || null },
  ];

  return (
    <div className="min-h-screen flex bg-[#f4f7fc] text-slate-900 font-sans relative">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between p-5 transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="space-y-7">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-md shadow-blue-500/20">
                <UserCog className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-extrabold text-base tracking-tight text-blue-600">FreeMatch AI</h1>
                <p className="text-[11px] text-slate-500 font-bold tracking-wider uppercase">Scrum Master</p>
              </div>
            </div>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1 text-xs font-semibold">
            {navItems.map((item) => {
              const IconComp = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
                    activeTab === item.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center space-x-2.5">
                    <IconComp className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="bg-rose-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Section */}
        <div className="pt-6 border-t border-slate-200 space-y-1 text-xs font-semibold">
          <p className="px-3 text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-1.5">ACCOUNT</p>
          <button
            onClick={() => {
              setActiveTab('profile');
              setMobileSidebarOpen(false);
            }}
            className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold ${
              activeTab === 'profile' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserCircle className="w-4 h-4" />
            <span>View Profile</span>
          </button>
          <button
            onClick={() => setShowLogoutConfirmModal(true)}
            className="w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer font-bold text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-[#f4f7fc]">
        {/* Top Control Bar */}
        <header className="sticky top-0 z-30 px-4 sm:px-8 py-3.5 border-b border-slate-200/80 bg-[#f4f7fc]/90 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Scrum Master Workspace
              </h2>
              <p className="text-xs text-slate-500 font-medium hidden sm:block">
                Coordinate delivery across Admin-assigned projects
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => loadDashboardData()}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-all cursor-pointer"
              title="Refresh dashboard"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={() => setActiveTab('notifications')}
              className="relative p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-all cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            {/* Profile Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowProfileDropdown((prev) => !prev)}
                className="flex items-center space-x-2.5 bg-white border border-slate-200 rounded-2xl px-3 py-1.5 hover:border-blue-300 transition-all cursor-pointer"
              >
                <div className="w-7 h-7 rounded-xl bg-blue-600 text-white flex items-center justify-center text-xs font-extrabold">
                  {getInitials(displayName)}
                </div>
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-extrabold text-slate-900 leading-tight">{displayName}</p>
                  <p className="text-[11px] font-semibold text-blue-600 leading-tight">Scrum Master</p>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-500" />
              </button>

              {showProfileDropdown && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-xs font-extrabold text-slate-900 truncate">{displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{account?.email || userSession?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setActiveTab('profile');
                      setShowProfileDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <UserCircle className="w-4 h-4" />
                    <span>View Profile</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileDropdown(false);
                      setShowLogoutConfirmModal(true);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Auth Error Banner */}
        {authError && (
          <div className="mx-4 sm:mx-8 mt-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-3">
            <span className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{authError}</span>
            </span>
            <button
              onClick={onSignOut}
              className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-extrabold cursor-pointer shrink-0"
            >
              Sign In Again
            </button>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="p-4 sm:p-8 space-y-6">
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-extrabold border border-blue-100">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verified Scrum Master Account</span>
                </span>
                <h2 className="editorial-page-title text-slate-900">
                  Welcome, {displayName}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-2xl">
                  Your Scrum Master account is active. You can view Admin-assigned projects here; sprint planning, task boards, and meeting tools will unlock as projects are assigned.
                </p>
              </div>
              <div className="flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>Status: {account?.status || 'Active'}</span>
              </div>
            </div>

            {/* Real Database Metrics (Zero Mock Data) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Assigned Projects</p>
                <p className="text-3xl font-black text-slate-900">
                  {loading ? '—' : metrics.assigned_projects_count}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  Active projects assigned by Administrator
                </p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Unread Notifications</p>
                <p className="text-3xl font-black text-blue-600">
                  {loading ? '—' : unreadNotifCount}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  Account and project assignment alerts
                </p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Access Scope</p>
                <p className="text-lg font-black text-slate-900">Assigned Projects Only</p>
                <p className="text-xs text-slate-500 font-medium">
                  Coordination role (no payment or deliverable approval)
                </p>
              </div>
            </div>

            {/* Assigned Projects Preview */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900">Assigned Projects</h3>
                <button
                  onClick={() => setActiveTab('projects')}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              {assignedProjects.length === 0 ? (
                <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                  <FolderKanban className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No projects assigned yet</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    An Administrator will assign approved projects to your Scrum Master account. Assigned projects will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {assignedProjects.map((proj) => (
                    <div key={proj.id} className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">{proj.title}</p>
                        <p className="text-xs text-slate-500">{proj.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ASSIGNED PROJECTS TAB */}
        {activeTab === 'projects' && (
          <div className="p-4 sm:p-8 space-y-6">
            <div>
              <h2 className="editorial-page-title text-slate-900">Assigned Projects</h2>
              <p className="text-xs text-slate-500 font-medium mt-1">
                Projects explicitly assigned to you by the platform Administrator.
              </p>
            </div>
            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xs">
              {assignedProjects.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <FolderKanban className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm font-extrabold text-slate-800">No assigned projects yet</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Once the Administrator assigns a project to your account, you will be able to coordinate sprints, tasks, and Scrum meetings here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {assignedProjects.map((proj) => (
                    <div key={proj.id} className="p-4 rounded-2xl border border-slate-200">
                      <p className="text-sm font-extrabold text-slate-900">{proj.title}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && (
          <div className="p-4 sm:p-8">
            <NotificationCenter userSession={userSession} onNavigateTab={setActiveTab} />
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <div className="p-4 sm:p-8 space-y-6 max-w-4xl">
            <h2 className="editorial-page-title text-slate-900">Scrum Master Profile</h2>
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-slate-100 pb-6">
                <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl font-black shrink-0">
                  {getInitials(displayName)}
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">{displayName}</h3>
                  <p className="text-xs font-bold text-blue-600">Scrum Master • @{account?.user_id || currentUserId}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <span className="text-slate-500 font-bold flex items-center space-x-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Work Email</span>
                  </span>
                  <p className="font-extrabold text-slate-900">{account?.email || userSession?.email || '—'}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <span className="text-slate-500 font-bold flex items-center space-x-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    <span>Phone</span>
                  </span>
                  <p className="font-extrabold text-slate-900">{account?.phone || 'Not provided'}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <span className="text-slate-500 font-bold flex items-center space-x-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Joined</span>
                  </span>
                  <p className="font-extrabold text-slate-900">{account?.joined || 'Recently'}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <span className="text-slate-500 font-bold flex items-center space-x-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Account Status</span>
                  </span>
                  <p className="font-extrabold text-emerald-600">{account?.status || 'Active'}</p>
                </div>
              </div>

              {account?.bio && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1 text-xs">
                  <span className="text-slate-500 font-bold">Role Notes</span>
                  <p className="text-slate-700 font-medium leading-relaxed">{account.bio}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL: LOGOUT CONFIRMATION */}
        {showLogoutConfirmModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="p-6 sm:p-8 rounded-3xl max-w-md w-full border bg-white border-slate-200 text-slate-900 shadow-2xl space-y-4">
              <h3 className="editorial-modal-title">Sign Out?</h3>
              <p className="text-xs text-slate-600 font-medium">
                Are you sure you want to sign out of your Scrum Master workspace?
              </p>
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirmModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default ScrumMasterDashboard;
