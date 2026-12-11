import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { useIsAppMode } from '../lib/appMode';
import { Opportunity, VerificationStatus } from '../../shared/types';
import {
  Search,
  MapPin,
  Briefcase,
  SlidersHorizontal,
  Bookmark,
  Building2,
  Calendar,
  Zap,
  Sparkles,
  ExternalLink,
  ChevronDown,
  X,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
  Loader2,
  Globe,
  Clock,
  CheckCircle2,
} from 'lucide-react';

interface OpportunitiesTabProps {
  savedOnly?: boolean;
}

export function getVerificationMeta(status: VerificationStatus): {
  label: string;
  classes: string;
  isWarning?: boolean;
} {
  switch (status) {
    case 'live_ats':
      return {
        label: 'Live ATS Feed',
        classes:
          'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
      };
    case 'verified_active':
      return {
        label: 'Expiry Verified',
        classes:
          'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
      };
    case 'link_reachable':
      return {
        label: 'Link Reachable',
        classes:
          'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60',
      };
    case 'host_check_blocked':
      return {
        label: 'Check Directly',
        classes:
          'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
      };
    case 'possibly_closed':
      return {
        label: 'Possibly Closed',
        classes:
          'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
        isWarning: true,
      };
    case 'unverified':
    default:
      return {
        label: 'Status Unverified',
        classes:
          'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
      };
  }
}

function isWithinDatePostedRange(postedDate: string, daysFilter: string): boolean {
  if (daysFilter === 'All') return true;
  if (!postedDate) return false;
  const postedMs = Date.parse(`${postedDate}T00:00:00Z`);
  if (Number.isNaN(postedMs)) return false;
  const maxDays = Number(daysFilter);
  if (!Number.isFinite(maxDays)) return true;
  const diffDays = (Date.now() - postedMs) / (1000 * 60 * 60 * 24);
  return diffDays <= maxDays + 1;
}

const INDIA_CITIES_HINT = [
  'india',
  'bengaluru',
  'bangalore',
  'mumbai',
  'pune',
  'hyderabad',
  'delhi',
  'gurgaon',
  'gurugram',
  'noida',
  'chennai',
  'kolkata',
];

const CompanyBadgeAvatar: React.FC<{ op: Opportunity; size?: 'sm' | 'md' }> = ({
  op,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const dim = size === 'sm' ? 'w-10 h-10 text-base' : 'w-12 h-12 text-lg';

  if (op.companyLogo && !imgFailed) {
    return (
      <div
        className={`${dim} rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 overflow-hidden p-1 shadow-xs`}
      >
        <img
          src={op.companyLogo}
          alt={op.company}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain rounded-lg"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dim} rounded-xl ${op.logoBg} text-white flex items-center justify-center font-bold shrink-0 shadow-xs`}
    >
      {op.company.charAt(0).toUpperCase()}
    </div>
  );
};

export const OpportunitiesTab: React.FC<OpportunitiesTabProps> = ({ savedOnly = false }) => {
  const isAppMode = useIsAppMode();
  const {
    opportunities,
    jobsLoading,
    jobsError,
    jobSources,
    jobsFetchedAt,
    refreshJobs,
    aiRecommendations,
    aiRecsLoading,
    fetchAiRecommendations,
    verifyJobAvailability,
    user,
    setSelectedOpportunity,
    setAutoOpenApplyForm,
    startApplicationWorkflow,
    saveOpportunity,
    isOpportunitySaved,
    setInterviewTarget,
    calculateMatchScore,
    searchQuery,
    setSearchQuery,
    setActiveTab,
  } = useApp();

  // All 7 requested filters + Sort
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedRole, setSelectedRole] = useState<string>('All');
  const [selectedLocation, setSelectedLocation] = useState<string>('All');
  const [selectedMode, setSelectedMode] = useState<string>('All');
  const [selectedExperience, setSelectedExperience] = useState<string>('All');
  const [selectedSkillFilter, setSelectedSkillFilter] = useState<string>('All');
  const [selectedDatePosted, setSelectedDatePosted] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'match' | 'recent' | 'india'>('match');

  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const [showSourcesPanel, setShowSourcesPanel] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const availableRoles = useMemo(() => {
    const roles = new Set<string>();
    opportunities.forEach((op) => {
      if (op.roleCategory) roles.add(op.roleCategory);
    });
    return ['All', ...Array.from(roles).sort()];
  }, [opportunities]);

  const availableLocations = [
    { value: 'All', label: 'All Locations' },
    { value: 'India', label: 'India (All Cities)' },
    { value: 'Remote', label: 'Remote / WFH' },
    { value: 'Bengaluru', label: 'Bengaluru / Bangalore' },
    { value: 'Hyderabad', label: 'Hyderabad' },
    { value: 'Pune', label: 'Pune' },
    { value: 'Mumbai', label: 'Mumbai' },
    { value: 'Delhi', label: 'Delhi NCR / Gurgaon / Noida' },
    { value: 'Chennai', label: 'Chennai' },
  ];

  const availableSkills = useMemo(() => {
    const base = [
      'All',
      'React',
      'TypeScript',
      'JavaScript',
      'Node.js',
      'Python',
      'Java',
      'SQL',
      'Docker',
      'Kubernetes',
      'AWS',
      'Machine Learning',
      'Flutter',
    ];
    return base;
  }, []);

  const filteredOpportunities = useMemo(() => {
    return opportunities
      .map((op) => ({
        ...op,
        matchScore: calculateMatchScore(op),
      }))
      .filter((op) => {
        if (savedOnly && !isOpportunitySaved(op.id)) {
          return false;
        }

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = op.title.toLowerCase().includes(q);
          const matchCompany = op.company.toLowerCase().includes(q);
          const matchIndustry = op.industry.toLowerCase().includes(q);
          const matchRole = (op.roleCategory || '').toLowerCase().includes(q);
          const matchSource = op.sourceName.toLowerCase().includes(q);
          const matchSkills = op.skillsRequired.some((s) => s.toLowerCase().includes(q));
          const matchLoc = op.location.toLowerCase().includes(q);
          if (
            !matchTitle &&
            !matchCompany &&
            !matchIndustry &&
            !matchRole &&
            !matchSource &&
            !matchSkills &&
            !matchLoc
          ) {
            return false;
          }
        }

        // 1. Job / Internship type
        if (selectedType !== 'All' && op.type !== selectedType) {
          return false;
        }

        // 2. Technical role
        if (selectedRole !== 'All' && op.roleCategory !== selectedRole) {
          return false;
        }

        // 3. Location
        if (selectedLocation !== 'All') {
          const locLower = op.location.toLowerCase();
          if (selectedLocation === 'India') {
            const isIn =
              op.isIndiaPriority ||
              INDIA_CITIES_HINT.some((hint) => locLower.includes(hint));
            if (!isIn) return false;
          } else if (selectedLocation === 'Remote') {
            if (op.mode !== 'Remote' && !locLower.includes('remote')) return false;
          } else if (selectedLocation === 'Bengaluru') {
            if (!locLower.includes('bengaluru') && !locLower.includes('bangalore')) return false;
          } else if (selectedLocation === 'Delhi') {
            if (
              !locLower.includes('delhi') &&
              !locLower.includes('gurgaon') &&
              !locLower.includes('gurugram') &&
              !locLower.includes('noida')
            ) {
              return false;
            }
          } else if (!locLower.includes(selectedLocation.toLowerCase())) {
            return false;
          }
        }

        // 4. Remote / Hybrid / On-site
        if (selectedMode !== 'All' && op.mode !== selectedMode) {
          return false;
        }

        // 5. Experience level
        if (selectedExperience !== 'All' && op.experienceLevel !== selectedExperience) {
          return false;
        }

        // 6. Skills
        if (selectedSkillFilter !== 'All') {
          const skillQ = selectedSkillFilter.toLowerCase();
          const hasSkill =
            op.skillsRequired.some((s) => s.toLowerCase().includes(skillQ)) ||
            `${op.title} ${op.description}`.toLowerCase().includes(skillQ);
          if (!hasSkill) return false;
        }

        // 7. Date posted
        if (!isWithinDatePostedRange(op.postedDate, selectedDatePosted)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'recent') {
          return (b.postedDate || '').localeCompare(a.postedDate || '');
        }
        if (sortBy === 'india') {
          const aIndia = a.isIndiaPriority ? 1 : 0;
          const bIndia = b.isIndiaPriority ? 1 : 0;
          if (bIndia !== aIndia) return bIndia - aIndia;
          const aEntry =
            a.experienceLevel === 'Internship / Student' ||
            a.experienceLevel === 'Entry-Level / Fresher'
              ? 1
              : 0;
          const bEntry =
            b.experienceLevel === 'Internship / Student' ||
            b.experienceLevel === 'Entry-Level / Fresher'
              ? 1
              : 0;
          if (bEntry !== aEntry) return bEntry - aEntry;
          return b.matchScore - a.matchScore;
        }
        return b.matchScore - a.matchScore;
      });
  }, [
    opportunities,
    savedOnly,
    searchQuery,
    selectedType,
    selectedRole,
    selectedLocation,
    selectedMode,
    selectedExperience,
    selectedSkillFilter,
    selectedDatePosted,
    sortBy,
    calculateMatchScore,
    isOpportunitySaved,
  ]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedType('All');
    setSelectedRole('All');
    setSelectedLocation('All');
    setSelectedMode('All');
    setSelectedExperience('All');
    setSelectedSkillFilter('All');
    setSelectedDatePosted('All');
    setSortBy('match');
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    selectedType !== 'All' ||
    selectedRole !== 'All' ||
    selectedLocation !== 'All' ||
    selectedMode !== 'All' ||
    selectedExperience !== 'All' ||
    selectedSkillFilter !== 'All' ||
    selectedDatePosted !== 'All';

  const activeDrawerFilterCount =
    (selectedRole !== 'All' ? 1 : 0) +
    (selectedLocation !== 'All' ? 1 : 0) +
    (selectedMode !== 'All' ? 1 : 0) +
    (selectedExperience !== 'All' ? 1 : 0) +
    (selectedSkillFilter !== 'All' ? 1 : 0) +
    (selectedDatePosted !== 'All' ? 1 : 0) +
    (sortBy !== 'match' ? 1 : 0);

  const activeSourceCount = jobSources.filter((s) => s.status === 'ok' && s.count > 0).length;

  const handleCheckAvailability = async (opId: string) => {
    setVerifyingId(opId);
    try {
      await verifyJobAvailability(opId);
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDirectExternalApply = (op: Opportunity) => {
    void startApplicationWorkflow(
      op,
      `Opened official application link (${op.sourceName}): ${op.applyUrl}`
    );
  };

  const renderLoadingSkeleton = (compact = false) => (
    <div className={`grid grid-cols-1 md:grid-cols-2 ${compact ? 'gap-3.5' : 'gap-4'}`}>
      {[1, 2, 3, 4].map((idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 animate-pulse space-y-3"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-3 w-1/2 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          </div>
          <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded" />
          <div className="h-3 w-5/6 bg-slate-100 dark:bg-slate-800 rounded" />
          <div className="flex gap-2 pt-2">
            <div className="h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded-lg" />
            <div className="h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );

  const renderAiRecommendationsBanner = (compact = false) => {
    if (savedOnly || opportunities.length === 0) return null;

    return (
      <div
        className={`bg-gradient-to-r from-indigo-50 via-blue-50 to-slate-50 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 border border-blue-200/80 dark:border-blue-900/60 rounded-2xl ${
          compact ? 'p-3.5' : 'p-4'
        } space-y-3`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Gemini AI Personalized Job Matcher
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Analyzes only the {opportunities.length} real vacancies loaded above against your{' '}
                {user.skills.length} skills & resume—never generates fake jobs.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchAiRecommendations()}
            disabled={aiRecsLoading || jobsLoading}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition"
          >
            {aiRecsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {aiRecsLoading
                ? 'Analyzing Real Postings...'
                : aiRecommendations.length > 0
                ? 'Refresh AI Picks'
                : 'Analyze Best Matches'}
            </span>
          </button>
        </div>

        {aiRecommendations.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
            {aiRecommendations.slice(0, 3).map((rec) => {
              const matchedOp = opportunities.find((o) => o.id === rec.id);
              if (!matchedOp) return null;
              return (
                <div
                  key={rec.id}
                  onClick={() => {
                    setAutoOpenApplyForm(false);
                    setSelectedOpportunity(matchedOp);
                  }}
                  className="bg-white dark:bg-slate-900/90 border border-blue-200 dark:border-slate-700 hover:border-blue-500 rounded-xl p-3 space-y-1.5 cursor-pointer transition shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {rec.matchScore}% AI Fit
                    </span>
                    <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                      {matchedOp.sourceName}
                    </span>
                  </div>
                  <div className="font-bold text-xs text-slate-900 dark:text-white line-clamp-1">
                    {matchedOp.title}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 line-clamp-1">
                    {matchedOp.company} · {matchedOp.location}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {rec.reason}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  if (isAppMode) {
    return (
      <div className="space-y-4 pt-20 pb-24 select-none">
        {/* Clean Native App Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {savedOnly ? 'Saved Opportunities' : 'Explore Live Jobs'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {savedOnly
                ? 'Your bookmarked live jobs and internships ready to apply.'
                : `${opportunities.length} real listings across ${activeSourceCount || 'multiple'} live feeds`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refreshJobs(true, searchQuery)}
            disabled={jobsLoading}
            aria-label="Refresh live jobs"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 active:scale-95 transition-transform cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${jobsLoading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>

        {/* Single Horizontal Scrollable Category Tabs Row */}
        <div
          role="tablist"
          aria-label="Opportunity Categories"
          className="flex items-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar pb-1"
        >
          {['All', 'Internship', 'Full-Time Job', 'Apprenticeship', 'Contract / Part-Time'].map(
            (type) => {
              const isSelected = selectedType === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedType(type)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-[0.98] cursor-pointer min-h-[40px] ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {type === 'Full-Time Job'
                    ? 'Full-Time'
                    : type === 'Contract / Part-Time'
                    ? 'Contract'
                    : type}
                </button>
              );
            }
          )}
        </div>

        {/* Compact Search + Single Filters Button Row */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search roles, skills, companies..."
              className="w-full pl-10 pr-8 py-2.5 min-h-[44px] text-xs bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-xs select-text"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilterDrawer(true)}
            className={`px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 shadow-xs active:scale-[0.98] transition-transform cursor-pointer ${
              activeDrawerFilterCount > 0
                ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
            {activeDrawerFilterCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {activeDrawerFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* AI Personalized Recommendations */}
        {renderAiRecommendationsBanner(true)}

        {/* Error Alert */}
        {jobsError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{jobsError}</span>
            </div>
            <button
              type="button"
              onClick={() => refreshJobs(true)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Results Count Line */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-0.5">
          <span>
            <strong className="text-slate-900 dark:text-white tabular-nums">
              {filteredOpportunities.length}
            </strong>{' '}
            {savedOnly ? 'saved' : 'live'} opportunities
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
            >
              Reset all
            </button>
          )}
        </div>

        {/* Job Cards Grid */}
        {jobsLoading && opportunities.length === 0 ? (
          renderLoadingSkeleton(true)
        ) : filteredOpportunities.length === 0 ? (
          <div className="text-center py-14 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-6 space-y-3">
            <Bookmark className="w-11 h-11 text-slate-400 mx-auto stroke-[1.5]" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              {savedOnly ? 'No saved opportunities yet' : 'No matching live opportunities'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
              {savedOnly
                ? 'Tap the bookmark icon on any live job or internship to keep it saved in your Firebase tracker.'
                : 'Adjust your filters or search keywords to explore other active openings.'}
            </p>
            <button
              type="button"
              onClick={() => (savedOnly ? setActiveTab('opportunities') : resetFilters())}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl active:scale-[0.98] transition-transform cursor-pointer min-h-[44px]"
            >
              {savedOnly ? 'Explore Live Jobs' : 'Clear All Filters'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredOpportunities.map((op) => {
              const isSaved = isOpportunitySaved(op.id);
              const verMeta = getVerificationMeta(op.verificationStatus);
              return (
                <div
                  key={op.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl p-4 flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-3">
                    {/* Single Horizontal Header Row: Company Logo + Company Name + Provider Badge + Match & Bookmark */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <CompanyBadgeAvatar op={op} size="sm" />
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {op.company}
                        </span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                          {op.providerType}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {op.matchScore}% Match
                        </span>
                        <button
                          type="button"
                          onClick={() => saveOpportunity(op)}
                          aria-label={isSaved ? 'Bookmarked' : 'Save opportunity'}
                          className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
                            isSaved
                              ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40'
                              : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-blue-600 dark:fill-blue-400' : ''}`} />
                        </button>
                      </div>
                    </div>

                    {/* Primary Job Title */}
                    <div className="space-y-1.5">
                      <h3
                        onClick={() => {
                          setAutoOpenApplyForm(false);
                          setSelectedOpportunity(op);
                        }}
                        className="font-bold text-base text-slate-900 dark:text-white leading-snug cursor-pointer"
                      >
                        {op.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{op.location}</span>
                        <span aria-hidden="true">·</span>
                        <span>{op.mode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {op.stipend}
                        </span>
                      </div>

                      {/* Source & Verification Strip */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          Source: {op.sourceName}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${verMeta.classes}`}
                        >
                          {verMeta.label}
                        </span>
                        {op.postedDate && (
                          <span className="text-[11px] text-slate-400">
                            Posted {op.postedDate}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {op.description}
                    </p>

                    {/* Compact Skill Badges */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(op.skillsRequired.length > 0 ? op.skillsRequired : [op.roleCategory || 'Software']).map(
                        (skill) => {
                          const hasSkill = user.skills.some(
                            (s) => s.name.toLowerCase() === skill.toLowerCase()
                          );
                          return (
                            <span
                              key={skill}
                              className={`px-2.5 py-1 text-xs rounded-lg font-medium ${
                                hasSkill
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {hasSkill ? '✓ ' : ''}
                              {skill}
                            </span>
                          );
                        }
                      )}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setAutoOpenApplyForm(false);
                          setSelectedOpportunity(op);
                        }}
                        className="text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-1 py-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>AI Match & Gap</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCheckAvailability(op.id)}
                        disabled={verifyingId === op.id}
                        className="text-slate-500 dark:text-slate-400 hover:text-blue-600 font-medium flex items-center gap-1 py-1 cursor-pointer disabled:opacity-50"
                      >
                        {verifyingId === op.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )}
                        <span>Check Link</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setInterviewTarget(op)}
                        className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1 py-1 cursor-pointer"
                      >
                        <span>Prep</span>
                      </button>
                    </div>

                    <a
                      href={op.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleDirectExternalApply(op)}
                      className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-sm active:scale-[0.98] transition-transform cursor-pointer min-h-[44px] flex items-center justify-center gap-2"
                    >
                      <span>Apply for Job</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Slide-Up Filter Bottom Sheet Drawer */}
        {showFilterDrawer && (
          <div
            onClick={() => setShowFilterDrawer(false)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end justify-center"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 shadow-2xl p-5 safe-area-bottom max-h-[85vh] overflow-y-auto animate-sheet-up space-y-5"
            >
              <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />

              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Filter Live Opportunities
                </h2>
                <div className="flex items-center gap-3">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowFilterDrawer(false)}
                    aria-label="Close filters"
                    className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Clean 2-Column Filter Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Technical Role
                  </label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {availableRoles.map((role) => (
                      <option key={role} value={role}>
                        {role === 'All' ? 'All Roles' : role}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Location
                  </label>
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {availableLocations.map((loc) => (
                      <option key={loc.value} value={loc.value}>
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Work Mode
                  </label>
                  <select
                    value={selectedMode}
                    onChange={(e) => setSelectedMode(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="All">All Modes</option>
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="On-site">On-site</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Experience Level
                  </label>
                  <select
                    value={selectedExperience}
                    onChange={(e) => setSelectedExperience(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="All">All Levels</option>
                    <option value="Internship / Student">Internship / Student</option>
                    <option value="Entry-Level / Fresher">Entry-Level / Fresher</option>
                    <option value="Mid-Level">Mid-Level</option>
                    <option value="Senior">Senior</option>
                    <option value="Not Specified">Not Specified</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Date Posted
                  </label>
                  <select
                    value={selectedDatePosted}
                    onChange={(e) => setSelectedDatePosted(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="All">Any Time</option>
                    <option value="1">Last 24 hours</option>
                    <option value="7">Last 7 days</option>
                    <option value="14">Last 14 days</option>
                    <option value="30">Last 30 days</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Sort By
                  </label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'match' | 'recent' | 'india')}
                    className="w-full px-3 py-2.5 min-h-[44px] text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="match">Highest Match %</option>
                    <option value="recent">Most Recently Posted</option>
                    <option value="india">India & Entry Priority</option>
                  </select>
                </div>
              </div>

              {/* Skill Filter Pills */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Filter by Skill
                </div>
                <div className="flex flex-wrap gap-2">
                  {availableSkills.map((sk) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => setSelectedSkillFilter(sk)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold active:scale-[0.97] transition-transform cursor-pointer ${
                        selectedSkillFilter === sk
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {sk}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFilterDrawer(false)}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-sm active:scale-[0.98] transition-transform cursor-pointer min-h-[44px]"
              >
                Show {filteredOpportunities.length} Opportunities
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Standard Desktop / Browser Website View (Theme & design preserved)
  return (
    <div className="space-y-6 pb-12">
      {/* Header section */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            {savedOnly ? 'Saved Live Opportunities' : 'Real-Time Job & Internship Finder'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Live openings fetched from authorized job APIs and public company ATS career boards (prioritizing India, remote, and entry-level roles).
          </p>
        </div>

        {/* Opportunity Type Pill Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {['All', 'Internship', 'Full-Time Job', 'Apprenticeship', 'Contract / Part-Time'].map(
            (type) => (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedType(type)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  selectedType === type
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {type}
              </button>
            )
          )}
        </div>
      </div>

      {/* Live Source Transparency & Refresh Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <Globe className="w-4 h-4 text-blue-500" />
              {jobsLoading ? 'Fetching live external sources...' : `${activeSourceCount} Live External Sources Active`}
            </span>
            {jobsFetchedAt && (
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Updated {new Date(jobsFetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSourcesPanel((v) => !v)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
            >
              {showSourcesPanel ? 'Hide Sources' : `View ${jobSources.length || ''} Sources`}
            </button>

            <button
              type="button"
              onClick={() => refreshJobs(true, searchQuery)}
              disabled={jobsLoading}
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${jobsLoading ? 'animate-spin' : ''}`} />
              <span>{jobsLoading ? 'Syncing...' : 'Refresh Live Feed'}</span>
            </button>
          </div>
        </div>

        {showSourcesPanel && jobSources.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
            {jobSources.map((src) => (
              <a
                key={src.id}
                href={src.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={src.message || `${src.name}: ${src.count} listings`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                  src.status === 'ok'
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                    : src.status === 'unconfigured'
                    ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300'
                }`}
              >
                {src.status === 'ok' ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <HelpCircle className="w-3 h-3" />
                )}
                <span>{src.name}</span>
                <span className="font-bold tabular-nums">
                  {src.status === 'ok'
                    ? `(${src.count})`
                    : src.status === 'unconfigured'
                    ? '(API key optional)'
                    : '(Unavailable)'}
                </span>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Gemini AI Recommendations */}
      {renderAiRecommendationsBanner(false)}

      {/* Search & 7 Filters Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Main search input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search genuine titles, companies, tech skills, or cities..."
              className="w-full pl-10 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Primary Dropdown Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Technical role */}
            <div className="relative min-w-[145px]">
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                aria-label="Technical role"
                className="w-full px-3 py-2 pr-7 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {availableRoles.map((role) => (
                  <option key={role} value={role}>
                    {role === 'All' ? 'All Technical Roles' : role}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Location filter */}
            <div className="relative min-w-[145px]">
              <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                aria-label="Location"
                className="w-full pl-8 pr-6 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {availableLocations.map((loc) => (
                  <option key={loc.value} value={loc.value}>
                    {loc.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Remote / Hybrid / On-site filter */}
            <div className="relative min-w-[120px]">
              <select
                value={selectedMode}
                onChange={(e) => setSelectedMode(e.target.value)}
                aria-label="Work mode"
                className="w-full px-3 py-2 pr-6 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="All">All Modes</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Experience level filter */}
            <div className="relative min-w-[145px]">
              <select
                value={selectedExperience}
                onChange={(e) => setSelectedExperience(e.target.value)}
                aria-label="Experience level"
                className="w-full px-3 py-2 pr-6 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="All">All Experience</option>
                <option value="Internship / Student">Internship / Student</option>
                <option value="Entry-Level / Fresher">Entry-Level / Fresher</option>
                <option value="Mid-Level">Mid-Level</option>
                <option value="Senior">Senior</option>
                <option value="Not Specified">Not Specified</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Secondary Filter Tags: Skills + Date Posted + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 text-[11px] font-medium mr-1 flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3" />
              Skills:
            </span>
            {availableSkills.map((sk) => (
              <button
                key={sk}
                type="button"
                onClick={() => setSelectedSkillFilter(sk)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  selectedSkillFilter === sk
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {sk}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date posted */}
            <select
              value={selectedDatePosted}
              onChange={(e) => setSelectedDatePosted(e.target.value)}
              aria-label="Date posted"
              className="px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <option value="All">Any Date Posted</option>
              <option value="1">Last 24 hours</option>
              <option value="7">Last 7 days</option>
              <option value="14">Last 14 days</option>
              <option value="30">Last 30 days</option>
            </select>

            {/* Sort by */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'match' | 'recent' | 'india')}
              aria-label="Sort by"
              className="px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 cursor-pointer font-medium"
            >
              <option value="match">Sort: Highest Match %</option>
              <option value="recent">Sort: Most Recent</option>
              <option value="india">Sort: India & Entry Priority</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs text-rose-500 hover:text-rose-600 font-medium transition cursor-pointer ml-1"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error State */}
      {jobsError && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{jobsError}</span>
          </div>
          <button
            type="button"
            onClick={() => refreshJobs(true, searchQuery)}
            className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold shrink-0 cursor-pointer"
          >
            Retry Fetching Jobs
          </button>
        </div>
      )}

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
        <span>
          Showing{' '}
          <strong className="text-slate-900 dark:text-white tabular-nums">
            {filteredOpportunities.length}
          </strong>{' '}
          live opportunities
          {selectedLocation !== 'All' && ` · ${selectedLocation}`}
        </span>
        <span className="text-[11px]">
          Matched against {user.name || 'your profile'} ({user.skills.length} skills) · External links open official application pages
        </span>
      </div>

      {/* Opportunities Grid */}
      {jobsLoading && opportunities.length === 0 ? (
        renderLoadingSkeleton(false)
      ) : filteredOpportunities.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 space-y-3">
          <Briefcase className="w-12 h-12 text-slate-400 mx-auto stroke-[1.5]" />
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-base">
            {savedOnly ? 'No saved opportunities yet' : 'No live listings match your current filters'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {savedOnly
              ? 'Bookmark genuine listings from the live job feed to save them in your account.'
              : 'Try broadening your location, role, or skill filters, or refresh to pull the latest openings.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => (savedOnly ? setActiveTab('opportunities') : resetFilters())}
              className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-500 transition cursor-pointer"
            >
              {savedOnly ? 'Browse Live Feed' : 'Clear All Filters'}
            </button>
            {!savedOnly && (
              <button
                type="button"
                onClick={() => refreshJobs(true)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Refresh Feed
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredOpportunities.map((op) => {
            const isSaved = isOpportunitySaved(op.id);
            const verMeta = getVerificationMeta(op.verificationStatus);
            return (
              <div
                key={op.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group relative"
              >
                <div className="space-y-3">
                  {/* Top card bar */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <CompanyBadgeAvatar op={op} size="md" />
                      <div className="min-w-0">
                        <h3
                          onClick={() => {
                            setAutoOpenApplyForm(false);
                            setSelectedOpportunity(op);
                          }}
                          className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 text-sm cursor-pointer transition line-clamp-2"
                        >
                          {op.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 font-medium mt-0.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[180px]">{op.company}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {op.type}
                          </span>
                          {op.isIndiaPriority && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800/50 font-semibold">
                              India Priority
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Match Score Badge */}
                    <div className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1 shrink-0 tabular-nums">
                      <Zap className="w-3 h-3 fill-emerald-500" />
                      <span>{op.matchScore}% Match</span>
                    </div>
                  </div>

                  {/* Metadata Chips */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {op.location} ({op.mode})
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800/40">
                      {op.stipend}
                    </span>
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {op.postedDate ? `Posted ${op.postedDate}` : 'Date unlisted'}
                    </span>
                    {op.deadline && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-medium">
                        Deadline: {op.deadline}
                      </span>
                    )}
                  </div>

                  {/* Source & Verification Status */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    title={op.verificationNote}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                        Source: {op.sourceName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium ${verMeta.classes}`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>{verMeta.label}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCheckAvailability(op.id)}
                      disabled={verifyingId === op.id}
                      className="text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title={op.verificationNote}
                    >
                      {verifyingId === op.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      <span>Verify Link</span>
                    </button>
                  </div>

                  {/* Description snippet */}
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {op.description}
                  </p>

                  {/* Skills required tags with highlight */}
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
                      <span>Detected Technical Skills:</span>
                      {op.experienceLevel && op.experienceLevel !== 'Not Specified' && (
                        <span className="text-[10px] text-slate-500">{op.experienceLevel}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {(op.skillsRequired.length > 0
                        ? op.skillsRequired
                        : ['See job description']
                      ).map((skill) => {
                        const hasSkill = user.skills.some(
                          (s) => s.name.toLowerCase() === skill.toLowerCase()
                        );
                        return (
                          <span
                            key={skill}
                            className={`text-[10px] font-medium px-2 py-0.5 rounded ${
                              hasSkill
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {hasSkill ? '✓ ' : ''}
                            {skill}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Footer buttons */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => saveOpportunity(op)}
                      className={`p-2 rounded-lg border transition text-xs cursor-pointer flex items-center gap-1 ${
                        isSaved
                          ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700 text-blue-600 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      title={isSaved ? 'Bookmarked in Tracker' : 'Save opportunity'}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-blue-500' : ''}`} />
                      <span className="text-[11px] hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAutoOpenApplyForm(false);
                        setSelectedOpportunity(op);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 text-[11px] font-medium transition flex items-center gap-1 cursor-pointer"
                      title="Inspect full details & run Gemini AI Resume Compatibility Analysis"
                    >
                      <Sparkles className="w-3 h-3 text-blue-500" />
                      <span>AI Match</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setInterviewTarget(op)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-amber-400 text-slate-700 dark:text-slate-300 hover:text-amber-500 text-[11px] font-medium transition flex items-center gap-1 cursor-pointer"
                      title="Generate AI mock interview questions for this real posting"
                    >
                      <span>Prep</span>
                    </button>
                  </div>

                  <a
                    href={op.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleDirectExternalApply(op)}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs transition cursor-pointer shadow-sm flex items-center gap-1.5"
                    title={`Open official ${op.company} application page`}
                  >
                    <span>Apply Now</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
