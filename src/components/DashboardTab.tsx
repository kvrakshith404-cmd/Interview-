import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Calendar,
  Sparkles,
  ArrowRight,
  TrendingUp,
  MapPin,
  Building2,
  Zap,
  Bookmark,
  Plus,
  Layers,
  Eye,
  Target,
  ExternalLink,
  FileText,
  Video,
  BookOpen,
} from 'lucide-react';

export const DashboardTab: React.FC = () => {
  const {
    user,
    opportunities,
    jobsLoading,
    applications,
    resumes,
    interviewHistory,
    skillGapReports,
    learningResources,
    setActiveTab,
    setSelectedOpportunity,
    setAutoOpenApplyForm,
    startApplicationWorkflow,
    saveOpportunity,
    isOpportunitySaved,
    calculateMatchScore,
    addSkill,
    removeSkill,
  } = useApp();

  const [isAddingSkillInline, setIsAddingSkillInline] = useState(false);
  const [inlineSkillName, setInlineSkillName] = useState('');
  const [inlineSkillLevel, setInlineSkillLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');

  // Stats
  const totalOpportunities = opportunities.length;

  const scores = opportunities.map((op) => calculateMatchScore(op));
  const avgReadiness =
    scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  // Firestore-backed summary analytics
  const latestResume = resumes[0];
  const avgMockScore =
    interviewHistory.length > 0
      ? Math.round(
          interviewHistory.reduce((sum, s) => sum + (s.totalScore || 0), 0) /
            interviewHistory.length
        )
      : 0;
  const latestSkillReport = skillGapReports[0];
  const effectiveReadiness = latestSkillReport ? latestSkillReport.readinessScore : avgReadiness;

  const enrolledCourses = learningResources.filter((r) => r.enrolled || r.completed);
  const completedCourses = learningResources.filter((r) => r.completed);
  const learningDenominator =
    enrolledCourses.length > 0 ? enrolledCourses.length : learningResources.length;
  const learningPct =
    learningDenominator > 0 ? Math.round((completedCourses.length / learningDenominator) * 100) : 0;

  // Top matching opportunities from live feed
  const sortedOpportunities = [...opportunities]
    .map((op) => ({ ...op, matchScore: calculateMatchScore(op) }))
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 4);

  const upcomingInterviewApp = applications.find((a) => a.status === 'Interview');

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineSkillName.trim()) return;
    addSkill({
      name: inlineSkillName.trim(),
      level: inlineSkillLevel,
      category: 'Frontend',
    });
    setInlineSkillName('');
    setIsAddingSkillInline(false);
  };

  return (
    <div className="pb-12">
      {/* 3-Column LinkedIn-Style Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Account Holder Profile Card (col-span-3) */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            {/* Banner Photo */}
            <div className="h-20 bg-gradient-to-r from-blue-700 via-indigo-600 to-blue-900" />

            {/* Profile Avatar & LinkedIn Essentials */}
            <div className="px-4 pb-4 -mt-10 text-center relative z-10">
              <div className="w-20 h-20 rounded-full bg-white dark:bg-slate-900 p-1 mx-auto shadow-md ring-2 ring-white dark:ring-slate-900 overflow-hidden">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-2xl text-white">
                    {user.name.charAt(0)}
                  </div>
                )}
              </div>

              <h2 className="mt-2.5 text-base font-bold text-slate-900 dark:text-white leading-tight">
                {user.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                {user.headline || user.profession || user.targetRole}
              </p>
              <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1 mt-1">
                <MapPin className="w-3 h-3 shrink-0" />
                <span>{user.location}</span>
              </div>
            </div>

            {/* Profile Analytics */}
            <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-blue-500" />
                  Tracked applications
                </span>
                <span className="font-bold text-blue-600 dark:text-blue-400">
                  {applications.length}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-indigo-500" />
                  Resume analyses
                </span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  {resumes.length}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-amber-500" />
                  Mock interviews
                </span>
                <span className="font-bold text-amber-600 dark:text-amber-400">
                  {interviewHistory.length}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                  Live Feed Match Avg
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {jobsLoading && scores.length === 0 ? '...' : `${avgReadiness}%`}
                </span>
              </div>
            </div>

            {/* Account Holder's Skills Section */}
            <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-blue-500" />
                  My Skills ({user.skills.length})
                </span>
                <button
                  type="button"
                  onClick={() => setIsAddingSkillInline(!isAddingSkillInline)}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              {isAddingSkillInline && (
                <form onSubmit={handleAddSkill} className="p-2.5 bg-slate-50 dark:bg-slate-800/80 rounded-xl space-y-2 border border-slate-200 dark:border-slate-700">
                  <input
                    type="text"
                    value={inlineSkillName}
                    onChange={(e) => setInlineSkillName(e.target.value)}
                    placeholder="Enter skill (e.g. React, Python)"
                    className="w-full px-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white focus:outline-none"
                    autoFocus
                  />
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={inlineSkillLevel}
                      onChange={(e) =>
                        setInlineSkillLevel(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')
                      }
                      className="px-2 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setIsAddingSkillInline(false)}
                        className="px-2 py-1 text-[11px] text-slate-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 max-h-48 overflow-y-auto">
                {user.skills.map((skill) => (
                  <span
                    key={skill.name}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 group"
                  >
                    <span>{skill.name}</span>
                    <button
                      type="button"
                      onClick={() => removeSkill(skill.name)}
                      className="text-slate-400 hover:text-rose-500 opacity-60 group-hover:opacity-100 transition cursor-pointer"
                      title="Remove skill"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Center Column: Career Snapshot + Live Opportunities (col-span-6) */}
        <div className="lg:col-span-6 space-y-4">
          {/* Authenticated Firestore Analytics Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('resume')}
              className="text-left p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Resumes</span>
                <FileText className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {resumes.length}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {latestResume ? `Latest ATS: ${latestResume.resumeScore}%` : 'Upload & scan'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('mock-interview')}
              className="text-left p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Interviews</span>
                <Video className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {interviewHistory.length}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {interviewHistory.length > 0 ? `Avg Score: ${avgMockScore}%` : 'Start Stage 4'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('skillgap')}
              className="text-left p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-400 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Skill Reports</span>
                <Target className="w-3.5 h-3.5 text-purple-500" />
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {skillGapReports.length}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {latestSkillReport
                  ? `${latestSkillReport.readinessScore}% Ready`
                  : 'Run benchmark'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('learning')}
              className="text-left p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Learning</span>
                <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {learningPct}%
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {completedCourses.length}/{learningDenominator} done
              </div>
            </button>
          </div>

          {upcomingInterviewApp && (
            <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-500">
                    Upcoming Interview Scheduled
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-xs">
                    {upcomingInterviewApp.opportunityTitle} at {upcomingInterviewApp.company}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {upcomingInterviewApp.notes}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('applications')}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
              >
                <span>View Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Recommended Live Opportunities Stream */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-500" />
                Live Opportunities Matched for You
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('opportunities')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View all ({totalOpportunities})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {jobsLoading && sortedOpportunities.length === 0 ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 animate-pulse space-y-2.5"
                  >
                    <div className="h-4 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-1/2 bg-slate-100 dark:bg-slate-800 rounded" />
                    <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded" />
                  </div>
                ))}
              </div>
            ) : sortedOpportunities.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-500 space-y-2">
                <p>No live openings loaded right now.</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('opportunities')}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-semibold cursor-pointer"
                >
                  Open Job & Internship Finder
                </button>
              </div>
            ) : (
              sortedOpportunities.map((op) => {
                const isSaved = isOpportunitySaved(op.id);
                return (
                  <div
                    key={op.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 rounded-2xl p-4 shadow-xs hover:shadow-md transition space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-11 h-11 rounded-xl ${op.logoBg} text-white flex items-center justify-center font-bold text-base shrink-0 shadow-xs`}
                        >
                          {op.company.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h4
                            onClick={() => {
                              setAutoOpenApplyForm(false);
                              setSelectedOpportunity(op);
                            }}
                            className="font-bold text-sm text-slate-900 dark:text-white hover:text-blue-600 cursor-pointer transition line-clamp-1"
                          >
                            {op.title}
                          </h4>
                          <div className="text-xs text-slate-600 dark:text-slate-400 font-medium flex flex-wrap items-center gap-1.5 mt-0.5">
                            <Building2 className="w-3 h-3 text-slate-400" />
                            <span>{op.company}</span>
                            <span>•</span>
                            <span className="text-[11px] text-slate-500">{op.location}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                              {op.sourceName}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1 shrink-0">
                        <Zap className="w-3 h-3 fill-emerald-500" />
                        <span>{op.matchScore}% Match</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {op.description}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {op.stipend}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => saveOpportunity(op)}
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            isSaved
                              ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 text-blue-600'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                          title={isSaved ? 'Saved' : 'Save'}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-blue-500' : ''}`} />
                        </button>

                        <a
                          href={op.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            void startApplicationWorkflow(
                              op,
                              `Opened official application link (${op.sourceName}): ${op.applyUrl}`
                            )
                          }
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition flex items-center gap-1"
                        >
                          <span>Apply Now</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Target Readiness, Recent Activity & Trending Skills (col-span-3) */}
        <div className="lg:col-span-3 space-y-4">
          {/* Skill Readiness Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-purple-500" />
                Target Readiness
              </span>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                {effectiveReadiness}%
              </span>
            </div>

            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-500 to-indigo-600 h-full rounded-full transition-all duration-700"
                style={{ width: `${effectiveReadiness}%` }}
              />
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-2">
              <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                <span>Target: <strong>{user.targetRole}</strong></span>
              </div>
              {latestSkillReport && latestSkillReport.missingSkills.length > 0 && (
                <div className="text-[11px] text-rose-600 dark:text-rose-400">
                  Focus gaps: {latestSkillReport.missingSkills.slice(0, 3).join(', ')}
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('skillgap')}
                className="w-full py-1.5 px-3 rounded-lg border border-purple-500 text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-xs font-semibold text-center transition cursor-pointer"
              >
                Run Skill-Gap Analysis
              </button>
            </div>
          </div>

          {/* Recent Mock Interviews & Resume Activity */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3 text-xs">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Video className="w-4 h-4 text-amber-500" />
              Recent Career Activity
            </h4>

            {latestResume ? (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-0.5">
                <div className="font-semibold text-slate-900 dark:text-white truncate">
                  {latestResume.fileName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  ATS Score: <strong className="text-blue-600 dark:text-blue-400">{latestResume.resumeScore}%</strong> · {latestResume.extractedSkills.length} skills
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                No resume analyses saved yet.
              </p>
            )}

            {interviewHistory.length > 0 ? (
              <div className="space-y-1.5">
                {interviewHistory.slice(0, 2).map((session) => (
                  <div
                    key={session.interviewId}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {session.jobRole}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {session.difficulty} · {session.questions.length} Qs
                      </div>
                    </div>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">
                      {session.totalScore}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                No mock interviews completed yet.
              </p>
            )}
          </div>

          {/* Trending Industry Skills Widget */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3 text-xs">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              Trending Skills in 2026
            </h4>
            <div className="space-y-2">
              {[
                { name: 'TypeScript & Next.js', growth: '+42% demand' },
                { name: 'Docker & Kubernetes', growth: '+38% demand' },
                { name: 'Python & Generative AI', growth: '+65% demand' },
                { name: 'SQL & Database Indexing', growth: '+29% demand' },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">{item.growth}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
