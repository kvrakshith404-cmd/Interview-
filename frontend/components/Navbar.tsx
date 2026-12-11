import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { useIsAppMode } from '../lib/appMode';
import {
  Bell,
  BookOpen,
  ChevronDown,
  Home,
  LogOut,
  Search,
  Target,
  User,
  Video,
  X,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const isAppMode = useIsAppMode();
  const {
    user,
    setActiveTab,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    openMockInterviewStage,
    signOut,
    searchQuery,
    setSearchQuery,
  } = useApp();

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const notificationsRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showNotifications && !showProfileMenu) return;

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (
        showNotifications &&
        notificationsRef.current &&
        target &&
        !notificationsRef.current.contains(target)
      ) {
        setShowNotifications(false);
      }
      if (
        showProfileMenu &&
        profileMenuRef.current &&
        target &&
        !profileMenuRef.current.contains(target)
      ) {
        setShowProfileMenu(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showNotifications, showProfileMenu]);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveTab('opportunities');
  };

  return (
    <header
      className={`sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 ${
        isAppMode ? 'safe-area-top select-none' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab(isAppMode ? 'opportunities' : 'dashboard')}
            className="flex items-center gap-2.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg active:scale-[0.98] transition-transform"
          >
            <img
              src="/assets/aistudio/image_f2ed3502.png"
              alt={isAppMode ? 'Vritti Siddhi logo' : 'वृत्ति Siddhi logo'}
              className="w-8 h-8 rounded-full object-cover shrink-0 shadow-xs"
            />
            <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              {isAppMode ? 'Vritti Siddhi' : 'वृत्ति Siddhi'}
            </span>
          </button>

          {/* Zone 2: Quick Search Bar (Browser mode only) */}
          {!isAppMode && (
            <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md hidden sm:block">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search internships, skills, or companies..."
                  className="w-full pl-9 pr-8 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 rounded-lg text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Zone 3: Primary Actions (Notifications, Account Holder) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notifications Bell */}
            <div ref={notificationsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowProfileMenu(false);
                }}
                className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-3 z-50 text-slate-800 dark:text-slate-200">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-blue-600" />
                      Notifications
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 mt-2">
                    {notifications.length === 0 ? (
                      <p className="text-center text-xs text-slate-500 py-4">No notifications yet</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.targetTab) {
                              setActiveTab(n.targetTab === 'skills' ? 'profile' : n.targetTab);
                            }
                            setShowNotifications(false);
                          }}
                          className={`p-2.5 rounded-lg cursor-pointer transition text-xs ${
                            n.read
                              ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50 opacity-80'
                              : 'bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">{n.title}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">{n.time}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                            {n.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Account Holder Profile Menu */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(!showProfileMenu);
                  setShowNotifications(false);
                }}
                aria-label="Account profile"
                className={
                  isAppMode
                    ? 'min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer active:scale-95'
                    : 'flex items-center gap-2 p-1 sm:px-2.5 sm:py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition cursor-pointer whitespace-nowrap shrink-0'
                }
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className={`${
                      isAppMode ? 'w-8 h-8' : 'w-7 h-7'
                    } rounded-full object-cover border border-slate-200 dark:border-slate-700`}
                  />
                ) : (
                  <div
                    className={`${
                      isAppMode ? 'w-8 h-8' : 'w-7 h-7'
                    } rounded-full bg-blue-600 flex items-center justify-center font-bold text-xs text-white`}
                  >
                    {user.name.charAt(0)}
                  </div>
                )}
                {!isAppMode && (
                  <>
                    <div className="hidden sm:block text-left max-w-[130px]">
                      <div className="text-xs font-semibold leading-tight text-slate-900 dark:text-white truncate">
                        {user.name}
                      </div>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </>
                )}
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-3 z-50 text-slate-800 dark:text-slate-200">
                  <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {user.name.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                    </div>
                  </div>

                  <div className="py-1.5 space-y-1 text-xs">
                    {isAppMode && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            setActiveTab('dashboard');
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-2 cursor-pointer transition font-medium"
                        >
                          <Home className="w-4 h-4 text-blue-600" />
                          <span>Home Dashboard</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            setActiveTab('skillgap');
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-2 cursor-pointer transition font-medium"
                        >
                          <Target className="w-4 h-4 text-emerald-600" />
                          <span>Skill Gap & Roadmap</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            setActiveTab('learning');
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-2 cursor-pointer transition font-medium"
                        >
                          <BookOpen className="w-4 h-4 text-indigo-600" />
                          <span>Learning Courses</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        setActiveTab('profile');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-2 cursor-pointer transition font-medium"
                    >
                      <User className="w-4 h-4 text-blue-600" />
                      <span>Manage Profile & Settings</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        openMockInterviewStage('interview');
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-2 cursor-pointer transition font-medium"
                    >
                      <Video className="w-4 h-4 text-rose-500" />
                      <span>Open HR Mock Interview</span>
                    </button>
                  </div>

                  <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        signOut();
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center gap-2 text-xs font-semibold cursor-pointer transition"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out / Switch Account</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
