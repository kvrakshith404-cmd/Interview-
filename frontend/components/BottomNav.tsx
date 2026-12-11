import React from 'react';
import { useApp } from '../context/AppContext';
import { useIsAppMode } from '../lib/appMode';
import {
  Home,
  Briefcase,
  BookOpen,
  Bookmark,
  Compass,
  Target,
  CheckSquare,
  Video,
  User,
} from 'lucide-react';

export const BottomNav: React.FC = () => {
  const isAppMode = useIsAppMode();
  const { activeTab, setActiveTab, applications, user } = useApp();

  const activeApplicationsCount = applications.filter(
    (a) => a.status !== 'Saved' && a.status !== 'Rejected'
  ).length;
  const savedCount = applications.filter((a) => a.status === 'Saved').length;

  if (isAppMode) {
    const appNavItems = [
      { id: 'opportunities', label: 'Explore', icon: Compass },
      {
        id: 'saved',
        label: 'Saved',
        icon: Bookmark,
        badge: savedCount > 0 ? savedCount : undefined,
      },
      {
        id: 'applications',
        label: 'Applications',
        icon: CheckSquare,
        badge: activeApplicationsCount > 0 ? activeApplicationsCount : undefined,
      },
      { id: 'profile', label: 'Profile', icon: User, isProfile: true },
    ];

    return (
      <nav
        aria-label="App Bottom Navigation"
        className="fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 z-50 safe-area-bottom select-none"
      >
        <div className="max-w-lg mx-auto px-2">
          <div className="grid grid-cols-4 h-16 items-center">
            {appNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 py-1.5 transition-transform active:scale-95 cursor-pointer focus-visible:outline-none ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    {item.isProfile && user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className={`w-[22px] h-[22px] rounded-full object-cover border ${
                          isActive
                            ? 'border-blue-600 dark:border-blue-400 ring-2 ring-blue-500/20'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      />
                    ) : (
                      <Icon className="w-[22px] h-[22px]" />
                    )}

                    {item.badge !== undefined && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 bg-blue-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] leading-none tracking-tight whitespace-nowrap truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Home', icon: Home },
    { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
    { id: 'learning', label: 'Learning', icon: BookOpen },
    { id: 'skillgap', label: 'Skill Gap', icon: Target },
    {
      id: 'applications',
      label: 'Applications',
      icon: CheckSquare,
      badge: activeApplicationsCount > 0 ? activeApplicationsCount : undefined,
    },
    { id: 'mock-interview', label: 'Mock Interview', icon: Video },
    { id: 'profile', label: 'Profile', icon: User, isProfile: true },
  ];

  return (
    <nav
      aria-label="Primary Bottom Navigation"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.35)]"
    >
      <div className="max-w-5xl mx-auto px-1 sm:px-4">
        <div className="grid grid-cols-7 h-15 sm:h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {/* Amazon-style Active Top Indicator Bar */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-2 right-2 h-0.5 rounded-b-full bg-blue-600 dark:bg-blue-400"
                  />
                )}

                <div className="relative flex items-center justify-center">
                  {item.isProfile && user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className={`w-5 h-5 rounded-full object-cover border ${
                        isActive ? 'border-blue-600 dark:border-blue-400' : 'border-slate-300 dark:border-slate-600'
                      }`}
                    />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}

                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 bg-blue-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </div>

                <span className="text-[10px] sm:text-[11px] leading-tight tracking-tight whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

