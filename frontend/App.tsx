/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { useIsAppMode } from './lib/appMode';
import { Navbar } from './components/Navbar';
import { BottomNav } from './components/BottomNav';
import { DashboardTab } from './components/DashboardTab';
import { OpportunitiesTab } from './components/OpportunitiesTab';
import { SkillGapTab } from './components/SkillGapTab';
import { LearningResourcesTab } from './components/LearningResourcesTab';
import { ApplicationTrackerTab } from './components/ApplicationTrackerTab';
import { MockInterviewTab } from './components/MockInterviewTab';
import { ProfileTab } from './components/ProfileTab';
import { OpportunityDetailModal } from './components/OpportunityDetailModal';
import { AIInterviewPrepModal } from './components/AIInterviewPrepModal';
import { AuthGate } from './components/AuthGate';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3 shadow-sm">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Something went wrong
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl cursor-pointer transition"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const MainContent: React.FC = () => {
  const isAppMode = useIsAppMode();
  const { isSignedIn, needsOnboarding, activeTab, setActiveTab } = useApp();

  if (!isSignedIn || needsOnboarding) {
    return <AuthGate />;
  }

  return (
    <div
      className={`min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200 ${
        isAppMode ? 'overflow-x-hidden select-none pb-24' : 'pb-16 sm:pb-18'
      }`}
    >
      <Navbar />

      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 ${
          isAppMode ? 'pt-2 pb-24' : 'pt-6'
        }`}
      >
        {activeTab === 'dashboard' && <DashboardTab />}
        {activeTab === 'opportunities' && <OpportunitiesTab />}
        {activeTab === 'saved' && <OpportunitiesTab savedOnly />}
        {activeTab === 'learning' && <LearningResourcesTab />}
        {activeTab === 'skillgap' && <SkillGapTab />}
        {activeTab === 'applications' && <ApplicationTrackerTab />}
        {activeTab === 'mock-interview' && <MockInterviewTab />}
        {activeTab === 'profile' && <ProfileTab />}
      </main>

      {/* Global Modals */}
      <OpportunityDetailModal />
      <AIInterviewPrepModal />

      {/* Universal Footer (Browser mode only) */}
      {!isAppMode && (
        <footer className="mt-auto bg-slate-900 border-t border-slate-800 text-slate-400 py-8 px-4 sm:px-6 lg:px-8 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2">
              <img
                src="/assets/aistudio/image_f2ed3502.png"
                alt="वृत्ति Siddhi logo"
                className="w-6 h-6 rounded-full object-cover shrink-0"
              />
              <span className="font-bold text-slate-200 text-sm">
                वृत्ति Siddhi · Career & Internship Network
              </span>
            </div>
            <p className="text-slate-400 text-xs max-w-xl">
              A unified platform bridging education and industry through AI skill-gap roadmaps, curated learning resources, application tracking, and multi-stage mock interview preparation.
            </p>
          </div>

          <div className="flex flex-col items-center md:items-end gap-2 text-center md:text-right">
            <div className="flex flex-wrap items-center justify-center gap-3 text-slate-300">
              <button
                type="button"
                onClick={() => setActiveTab('opportunities')}
                className="hover:text-blue-400 transition cursor-pointer"
              >
                Opportunities
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setActiveTab('skillgap')}
                className="hover:text-blue-400 transition cursor-pointer"
              >
                Skill Gap
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setActiveTab('mock-interview')}
                className="hover:text-blue-400 transition cursor-pointer"
              >
                Mock Interview
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Open Career & Skill Development Platform
            </p>
          </div>
        </div>
        </footer>
      )}

      {/* Persistent Bottom Navigation */}
      <BottomNav />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
