import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { getVerificationMeta } from './OpportunitiesTab';
import { OpportunityIntegrationCapability } from '../../shared/types';
import {
  X,
  Building2,
  MapPin,
  Zap,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Sparkles,
  Bookmark,
  Check,
  Copy,
  UserCheck,
  FileText,
  Briefcase,
  ShieldCheck,
  RefreshCw,
  Loader2,
  Globe,
  Calendar,
  ShieldAlert,
  ClipboardCheck,
} from 'lucide-react';

export const OpportunityDetailModal: React.FC = () => {
  const {
    selectedOpportunity,
    setSelectedOpportunity,
    autoOpenApplyForm,
    setAutoOpenApplyForm,
    user,
    resumes,
    resumeText,
    startApplicationWorkflow,
    confirmApplicationSubmitted,
    saveOpportunity,
    isOpportunitySaved,
    getOpportunityApplication,
    setInterviewTarget,
    calculateMatchScore,
    jobAnalyses,
    jobAnalysisLoadingId,
    analyzeJobCompatibility,
    verifyJobAvailability,
    setActiveTab,
  } = useApp();

  const [viewMode, setViewMode] = useState<'overview' | 'form'>('overview');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedFieldKey, setCopiedFieldKey] = useState<string | null>(null);
  const [aiTailoring, setAiTailoring] = useState(false);
  const [verifyingLink, setVerifyingLink] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [integrationInfo, setIntegrationInfo] =
    useState<OpportunityIntegrationCapability | null>(null);
  const [checkingCapability, setCheckingCapability] = useState(false);
  const [manualConsentChecked, setManualConsentChecked] = useState(false);

  // Mapped Candidate Profile fields for 9-Step Application Assistant
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [profession, setProfession] = useState('');
  const [educationSummary, setEducationSummary] = useState('');
  const [applicantLocation, setApplicantLocation] = useState('');
  const [experienceSummary, setExperienceSummary] = useState('');
  const [projectsSummary, setProjectsSummary] = useState('');
  const [portfolioGithub, setPortfolioGithub] = useState('');
  const [linkedinProfile, setLinkedinProfile] = useState('');
  const [availability, setAvailability] = useState('');
  const [whyFitAnswer, setWhyFitAnswer] = useState('');
  const [coverNote, setCoverNote] = useState('');

  const userEditedAnswersRef = useRef(false);

  const buildAccountAutofill = (opId: string) => {
    if (!selectedOpportunity || selectedOpportunity.id !== opId) return;
    const op = selectedOpportunity;
    const userSkillNames = user.skills.map((s) => s.name);
    const matched = op.skillsRequired.filter((req) =>
      userSkillNames.some(
        (u) =>
          u.toLowerCase().includes(req.toLowerCase()) ||
          req.toLowerCase().includes(u.toLowerCase())
      )
    );
    const highlighted =
      matched.length > 0
        ? matched.join(', ')
        : userSkillNames.slice(0, 4).join(', ') || 'software development';

    const expLines = (user.workExperience || [])
      .map((w) => `${w.role} at ${w.company} (${w.duration}): ${w.description}`)
      .join(' | ');
    const projLines = (user.projects || [])
      .map((p) => `${p.title} [${p.techStack}]${p.link ? ` (${p.link})` : ''}`)
      .join(' | ');

    setFullName(user.name || '');
    setEmail(user.email || '');
    setPhone(user.phone || '');
    setProfession(user.profession || user.targetRole || 'Candidate');
    setEducationSummary(
      [user.educationLevel, user.branch, user.college, user.graduationYear]
        .filter(Boolean)
        .join(' · ')
    );
    setApplicantLocation(user.location || 'India');
    setExperienceSummary(expLines);
    setProjectsSummary(projLines);
    setPortfolioGithub(user.githubUrl || '');
    setLinkedinProfile(user.linkedinUrl || '');
    setAvailability(`Immediate / Flexible (${op.mode})`);
    setWhyFitAnswer(
      `As a ${user.profession || user.targetRole || 'motivated candidate'} specializing in ${highlighted}, I align closely with ${op.company}'s ${op.title} requirements and can contribute from day one.`
    );
    setCoverNote(
      `Dear ${op.company} Hiring Team,\n\nI am ${user.name}, applying for the ${op.title} role. My background in ${highlighted} (${user.skills.length} skills on record) prepares me to deliver value quickly in your ${op.mode.toLowerCase()} ${op.type.toLowerCase()} team.\n\nBest regards,\n${user.name}${user.phone ? ` | ${user.phone}` : ''}`
    );
  };

  const fetchIntegrationCapability = async (opId: string) => {
    setCheckingCapability(true);
    try {
      const response = await fetch(`/api/opportunities/${encodeURIComponent(opId)}`);
      if (response.ok) {
        const json = await response.json();
        if (json.success && json.opportunity?.integrationCapability) {
          setIntegrationInfo(json.opportunity.integrationCapability);
        }
      }
    } catch {
      // Non-blocking; falls back cleanly to opportunity payload
    } finally {
      setCheckingCapability(false);
    }
  };

  const runAiTailoring = async () => {
    if (!selectedOpportunity) return;
    setAiTailoring(true);
    try {
      const response = await fetch('/api/ai/autofill-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile: user,
          opportunity: selectedOpportunity,
          resumeText,
        }),
      });
      const json = await response.json();
      if (json.success && json.data) {
        if (json.data.integrationCapability) {
          setIntegrationInfo(json.data.integrationCapability);
        }
        if (!userEditedAnswersRef.current) {
          if (json.data.coverLetter) setCoverNote(json.data.coverLetter);
          if (json.data.whyFitAnswer) setWhyFitAnswer(json.data.whyFitAnswer);
          if (json.data.availability) setAvailability(json.data.availability);
        }
      }
    } catch {
      // Deterministic account autofill already populated cleanly
    } finally {
      setAiTailoring(false);
    }
  };

  useEffect(() => {
    if (!selectedOpportunity) return;
    userEditedAnswersRef.current = false;
    setStatusFeedback(null);
    setLogoFailed(false);
    setManualConsentChecked(false);
    setIntegrationInfo(selectedOpportunity.integrationCapability || null);
    setViewMode(autoOpenApplyForm ? 'form' : 'overview');
    buildAccountAutofill(selectedOpportunity.id);
    void fetchIntegrationCapability(selectedOpportunity.id);
    if (autoOpenApplyForm) {
      void runAiTailoring();
    }
  }, [selectedOpportunity?.id, autoOpenApplyForm]);

  if (!selectedOpportunity) return null;

  const op = selectedOpportunity;
  const activeResume = resumes[0];
  const resolvedResumeName = user.activeResumeName || activeResume?.fileName || '';
  const resolvedResumeUrl = user.activeResumeUrl || activeResume?.fileURL || '';

  const matchScore = calculateMatchScore(op);
  const isSaved = isOpportunitySaved(op.id);
  const existingApp = getOpportunityApplication(op.id);
  const targetApplyUrl = op.applyUrl;
  const verMeta = getVerificationMeta(op.verificationStatus);
  const analysis = jobAnalyses[op.id];
  const isAnalyzingCompatibility = jobAnalysisLoadingId === op.id;

  const resolvedCapability: OpportunityIntegrationCapability = integrationInfo ||
    op.integrationCapability || {
      supportsDirectApi: false,
      prefillSupported: false,
      integrationMode: 'external_redirect_assisted',
      portalHost: (() => {
        try {
          return new URL(op.applyUrl).hostname;
        } catch {
          return op.sourceName;
        }
      })(),
      capabilityNote:
        'External employer portal requires manual browser submission. No third-party submission API is authorized; your mapped profile and tailored responses can be copied directly.',
    };

  const matchedSkillsList = op.skillsRequired.filter((skill) =>
    user.skills.some(
      (s) =>
        s.name.toLowerCase() === skill.toLowerCase() ||
        s.name.toLowerCase().includes(skill.toLowerCase()) ||
        skill.toLowerCase().includes(s.name.toLowerCase())
    )
  );

  const handleOpenCompanyForm = () => {
    setViewMode('form');
    buildAccountAutofill(op.id);
    void runAiTailoring();
  };

  const handleClose = () => {
    setAutoOpenApplyForm(false);
    setSelectedOpportunity(null);
  };

  const handleCheckLinkNow = async () => {
    setVerifyingLink(true);
    try {
      await verifyJobAvailability(op.id);
    } finally {
      setVerifyingLink(false);
    }
  };

  const buildApplicationSummaryNote = (actionVerb: string) =>
    [
      `${actionVerb} via ${op.sourceName} (${targetApplyUrl})`,
      `Applicant: ${fullName} (${email}${phone ? `, ${phone}` : ''})`,
      resolvedResumeName ? `Resume: ${resolvedResumeName}` : 'Resume: Profile summary',
      `Matched Skills: ${matchedSkillsList.join(', ') || 'Profile analyzed'}`,
      whyFitAnswer ? `Fit Summary: ${whyFitAnswer}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

  const handleStartPortalWorkflow = () => {
    const summaryNote = buildApplicationSummaryNote('Opened official portal');
    void startApplicationWorkflow(
      { ...op, integrationCapability: resolvedCapability },
      summaryNote
    );
    setStatusFeedback(
      'Application status recorded as "Application Started". Complete submission on the employer portal, then return and click "Confirm I Submitted Application".'
    );
  };

  const handleConfirmSubmitted = async () => {
    const summaryNote = buildApplicationSummaryNote('Submitted manually on official portal');
    await confirmApplicationSubmitted(
      { ...op, integrationCapability: resolvedCapability },
      summaryNote
    );
    setManualConsentChecked(true);
    setStatusFeedback(
      'Application Confirmed & Recorded as "Application Submitted" with timestamp in Firebase!'
    );
  };

  const copySingleField = (key: string, value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedFieldKey(key);
    setTimeout(() => setCopiedFieldKey(null), 1500);
  };

  const handleCopyFilledDetails = () => {
    const payload = [
      `Role: ${op.title} at ${op.company}`,
      `Source: ${op.sourceName}`,
      `Official Application URL: ${targetApplyUrl}`,
      `Full Name: ${fullName}`,
      `Email: ${email}`,
      `Phone: ${phone || 'N/A'}`,
      `Profession / Role: ${profession}`,
      `Location: ${applicantLocation}`,
      `Education: ${educationSummary || 'N/A'}`,
      `Work Experience: ${experienceSummary || 'Fresher / Academic Projects'}`,
      `Projects: ${projectsSummary || 'N/A'}`,
      `Verified Skills: ${user.skills.map((s) => s.name).join(', ')}`,
      `GitHub: ${portfolioGithub || 'N/A'}`,
      `LinkedIn: ${linkedinProfile || 'N/A'}`,
      `Resume File: ${resolvedResumeName || 'Not attached'} ${resolvedResumeUrl ? `(${resolvedResumeUrl})` : ''}`,
      `Availability: ${availability}`,
      `\nWhy Fit:\n${whyFitAnswer}`,
      `\nCover Note:\n${coverNote}`,
    ].join('\n');

    navigator.clipboard?.writeText(payload).catch(() => {});
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden my-8">
        {/* Modal Header */}
        <div className="relative p-6 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white">
          <button
            type="button"
            onClick={handleClose}
            className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-start gap-4 pr-10">
            {op.companyLogo && !logoFailed ? (
              <div className="w-14 h-14 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-md overflow-hidden">
                <img
                  src={op.companyLogo}
                  alt={op.company}
                  onError={() => setLogoFailed(true)}
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
            ) : (
              <div
                className={`w-14 h-14 rounded-2xl ${op.logoBg} text-white flex items-center justify-center font-bold text-2xl shrink-0 shadow-md`}
              >
                {op.company.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/30 text-blue-200 border border-blue-400/30">
                  {op.type}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200">
                  Source: {op.sourceName}
                </span>
                {op.experienceLevel && op.experienceLevel !== 'Not Specified' && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white/10 text-slate-200">
                    {op.experienceLevel}
                  </span>
                )}
              </div>
              <h2 className="text-xl font-extrabold text-white leading-tight">{op.title}</h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 pt-1">
                <span className="flex items-center gap-1 font-medium">
                  <Building2 className="w-3.5 h-3.5 text-blue-400" />
                  {op.company}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  {op.location} ({op.mode})
                </span>
              </div>
            </div>
          </div>

          {/* Mode Tabs & Quick Metrics */}
          <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('overview')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'overview'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Role & AI Match</span>
              </button>
              <button
                type="button"
                onClick={handleOpenCompanyForm}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'form'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Smart Apply (9-Step)</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="text-emerald-400 font-bold">{op.stipend}</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-200 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-300" />
                {op.deadline
                  ? `Deadline: ${op.deadline}`
                  : op.postedDate
                  ? `Posted ${op.postedDate}`
                  : 'Deadline not specified'}
              </span>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[62vh] overflow-y-auto">
          {viewMode === 'form' ? (
            <div className="space-y-4">
              {/* Step 1 & 2: Authorized Portal Capability Check */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    {resolvedCapability.supportsDirectApi ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-amber-500" />
                    )}
                    <span>
                      Step 1–2 · Portal Integration Check ({resolvedCapability.portalHost})
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      resolvedCapability.supportsDirectApi
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {checkingCapability
                      ? 'Checking...'
                      : resolvedCapability.supportsDirectApi
                      ? 'Authorized API Prefill'
                      : 'External Portal · Manual Submit'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {resolvedCapability.capabilityNote}
                </p>
              </div>

              {/* Step 3: Candidate Profile & Firebase Storage Resume Check */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-emerald-900 dark:text-emerald-200">
                      Step 3 · Candidate Profile & Resume Ready ({user.name || 'Candidate'})
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      {resolvedResumeName ? (
                        <>
                          Active Resume: <strong>{resolvedResumeName}</strong>
                          {resolvedResumeUrl && (
                            <>
                              {' · '}
                              <a
                                href={resolvedResumeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline font-semibold"
                              >
                                Download File
                              </a>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          No PDF/DOCX attached yet —{' '}
                          <button
                            type="button"
                            onClick={() => {
                              handleClose();
                              setActiveTab('resume');
                            }}
                            className="underline font-semibold cursor-pointer"
                          >
                            upload in AI Resume Analyzer
                          </button>{' '}
                          to attach your file URL.
                        </>
                      )}
                      {aiTailoring ? ' Tailoring cover letter with AI...' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      userEditedAnswersRef.current = false;
                      void runAiTailoring();
                    }}
                    disabled={aiTailoring}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{aiTailoring ? 'Tailoring...' : 'AI Tailor Note'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyFilledDetails}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedSummary ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedSummary ? 'Copied All' : 'Copy All'}</span>
                  </button>
                </div>
              </div>

              {/* Step 4-7: Mapped Profile Fields + Inline Review & Copy */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Step 4–7 · Review, Edit & Copy Mapped Application Fields
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[
                    { key: 'fullName', label: 'Full Name', value: fullName, setter: setFullName },
                    { key: 'email', label: 'Email Address', value: email, setter: setEmail },
                    { key: 'phone', label: 'Phone Number', value: phone, setter: setPhone },
                    {
                      key: 'location',
                      label: 'Location',
                      value: applicantLocation,
                      setter: setApplicantLocation,
                    },
                    {
                      key: 'education',
                      label: 'Education',
                      value: educationSummary,
                      setter: setEducationSummary,
                    },
                    {
                      key: 'profession',
                      label: 'Current Role / Target',
                      value: profession,
                      setter: setProfession,
                    },
                    {
                      key: 'linkedin',
                      label: 'LinkedIn URL',
                      value: linkedinProfile,
                      setter: setLinkedinProfile,
                    },
                    {
                      key: 'github',
                      label: 'GitHub / Portfolio',
                      value: portfolioGithub,
                      setter: setPortfolioGithub,
                    },
                  ].map((field) => (
                    <div key={field.key}>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-slate-700 dark:text-slate-300">
                          {field.label}
                        </label>
                        {field.value && (
                          <button
                            type="button"
                            onClick={() => copySingleField(field.key, field.value)}
                            className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                          >
                            {copiedFieldKey === field.key ? (
                              <>
                                <Check className="w-2.5 h-2.5" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-2.5 h-2.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={field.value}
                        onChange={(e) => field.setter(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  ))}

                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Experience & Projects Summary
                      </label>
                      {(experienceSummary || projectsSummary) && (
                        <button
                          type="button"
                          onClick={() =>
                            copySingleField(
                              'expProj',
                              [experienceSummary, projectsSummary].filter(Boolean).join('\n')
                            )
                          }
                          className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                        >
                          {copiedFieldKey === 'expProj' ? 'Copied' : 'Copy'}
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={[experienceSummary, projectsSummary].filter(Boolean).join(' | ')}
                      onChange={(e) => setExperienceSummary(e.target.value)}
                      placeholder="Add internships or projects in Profile tab to map automatically"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Screening Answer: Why are you a strong fit for {op.company}?
                      </label>
                      <button
                        type="button"
                        onClick={() => copySingleField('whyFit', whyFitAnswer)}
                        className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {copiedFieldKey === 'whyFit' ? 'Copied' : 'Copy Answer'}
                      </button>
                    </div>
                    <textarea
                      value={whyFitAnswer}
                      onChange={(e) => {
                        userEditedAnswersRef.current = true;
                        setWhyFitAnswer(e.target.value);
                      }}
                      rows={2}
                      className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Tailored Cover Note / Pitch
                      </label>
                      <button
                        type="button"
                        onClick={() => copySingleField('cover', coverNote)}
                        className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {copiedFieldKey === 'cover' ? 'Copied' : 'Copy Note'}
                      </button>
                    </div>
                    <textarea
                      value={coverNote}
                      onChange={(e) => {
                        userEditedAnswersRef.current = true;
                        setCoverNote(e.target.value);
                      }}
                      rows={4}
                      className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Step 8-9: Explicit Manual Confirmation & Status Record */}
              <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 space-y-2.5 text-xs">
                <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between gap-2">
                  <span>Step 8–9 · Manual Portal Submission & Status Confirmation</span>
                  {existingApp && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px]">
                      Current: {existingApp.status}
                    </span>
                  )}
                </div>
                <label className="flex items-start gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualConsentChecked}
                    onChange={(e) => setManualConsentChecked(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    I confirm I have manually reviewed my information and submitted my application directly on{' '}
                    <strong>{op.company}</strong>&apos;s official portal.
                  </span>
                </label>
              </div>

              {statusFeedback && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusFeedback}</span>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Source Attribution & Live Availability Verification */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5 text-blue-500" />
                      {op.sourceName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${verMeta.classes}`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>{verMeta.label}</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {op.verificationNote}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCheckLinkNow}
                  disabled={verifyingLink}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {verifyingLink ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-blue-500" />
                  )}
                  <span>{verifyingLink ? 'Checking...' : 'Check Link Now'}</span>
                </button>
              </div>

              {/* Gemini Resume-to-Job Compatibility & Skill Gap Analysis */}
              <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/70 dark:from-blue-950/30 dark:to-indigo-950/20 border border-blue-200 dark:border-blue-900/60 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-blue-600/15 text-blue-600 dark:text-blue-400">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                        Gemini Resume & Job Compatibility Analysis
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Evaluates your resume + {user.skills.length} skills strictly against this posting
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => analyzeJobCompatibility(op)}
                    disabled={isAnalyzingCompatibility}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                  >
                    {isAnalyzingCompatibility ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isAnalyzingCompatibility
                        ? 'Analyzing...'
                        : analysis
                        ? 'Re-run AI Analysis'
                        : 'Run AI Match Analysis'}
                    </span>
                  </button>
                </div>

                {analysis && (
                  <div className="space-y-3 pt-2 border-t border-blue-200/70 dark:border-blue-900/50 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        AI Compatibility Score:
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-extrabold tabular-nums">
                        {analysis.compatibilityScore}% Match
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      <strong>Why you match:</strong> {analysis.whyMatch}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-900/50">
                        <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 mb-1">
                          Matched Skills ({analysis.matchedSkills.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {analysis.matchedSkills.length > 0 ? (
                            analysis.matchedSkills.map((s) => (
                              <span
                                key={s}
                                className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium"
                              >
                                ✓ {s}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-slate-400">None detected yet</span>
                          )}
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-rose-200 dark:border-rose-900/50">
                        <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 mb-1">
                          Skill Gaps to Close ({analysis.missingSkills.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {analysis.missingSkills.length > 0 ? (
                            analysis.missingSkills.map((s) => (
                              <span
                                key={s}
                                className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-medium"
                              >
                                {s}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-emerald-600">All listed skills covered!</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {analysis.resumeTailoringTips.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Resume Tailoring Recommendations:
                        </div>
                        <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                          {analysis.resumeTailoringTips.map((tip, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="text-blue-500 font-bold">•</span>
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Match Score & Skill Gap Comparison */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      <Zap className="w-4 h-4 fill-emerald-500" />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                        Skill Readiness Estimate: {matchScore}%
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Calculated for {user.name || 'you'} ({user.skills.length} skills)
                      </p>
                    </div>
                  </div>

                  {existingApp && (
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-700">
                      Status: {existingApp.status}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Extracted Technical Competencies:
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(op.skillsRequired.length > 0
                      ? op.skillsRequired
                      : ['See full job description below']
                    ).map((skill) => {
                      const hasSkill = user.skills.some(
                        (s) => s.name.toLowerCase() === skill.toLowerCase()
                      );
                      return (
                        <span
                          key={skill}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium ${
                            hasSkill
                              ? 'bg-emerald-100/70 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50'
                          }`}
                        >
                          {hasSkill ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                          )}
                          <span>{skill}</span>
                          {!hasSkill && op.skillsRequired.length > 0 && (
                            <span className="text-[9px] font-bold text-rose-600 dark:text-rose-400 underline ml-0.5">
                              (Gap)
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  Official Job Description
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {op.description}
                </p>
              </div>

              {/* Eligibility & Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-1 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    Eligibility & Experience
                  </span>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {op.eligibility}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    Posting Metadata
                  </span>
                  <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    <div>
                      <strong>Posted:</strong> {op.postedDate || 'Not specified by source'}
                    </div>
                    <div>
                      <strong>Deadline:</strong> {op.deadline || 'Not specified by source'}
                    </div>
                    <div>
                      <strong>Compensation:</strong> {op.stipend}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => saveOpportunity(op)}
              className={`p-2.5 rounded-xl border text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                isSaved
                  ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700 text-blue-600 dark:text-blue-300'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-blue-500' : ''}`} />
              <span>{isSaved ? 'Bookmarked' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                setInterviewTarget(op);
              }}
              className="px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>AI Interview Prep</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'overview' ? (
              <>
                <button
                  type="button"
                  onClick={handleOpenCompanyForm}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Smart Apply Prep</span>
                </button>
                <a
                  href={targetApplyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleStartPortalWorkflow}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition shadow-md flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Official Site</span>
                </a>
              </>
            ) : (
              <>
                <a
                  href={targetApplyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleStartPortalWorkflow}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition shadow-md flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Official Application Portal</span>
                </a>
                <button
                  type="button"
                  onClick={handleConfirmSubmitted}
                  disabled={!manualConsentChecked}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs transition cursor-pointer flex items-center gap-1.5"
                  title={
                    manualConsentChecked
                      ? 'Record official application submission'
                      : 'Check the confirmation box above after submitting on the official portal'
                  }
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirm Submitted</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
