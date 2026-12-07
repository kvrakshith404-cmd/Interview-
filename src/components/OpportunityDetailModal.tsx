import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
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
  Send,
  Copy,
  UserCheck,
  FileText,
  Briefcase,
} from 'lucide-react';

export const OpportunityDetailModal: React.FC = () => {
  const {
    selectedOpportunity,
    setSelectedOpportunity,
    autoOpenApplyForm,
    setAutoOpenApplyForm,
    user,
    resumeText,
    applyToOpportunity,
    saveOpportunity,
    isOpportunitySaved,
    getOpportunityApplication,
    setInterviewTarget,
    calculateMatchScore,
  } = useApp();

  const [viewMode, setViewMode] = useState<'overview' | 'form'>('overview');
  const [appliedJustNow, setAppliedJustNow] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [aiTailoring, setAiTailoring] = useState(false);

  // Auto-filled company application form fields analyzed from signed-in account
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [profession, setProfession] = useState('');
  const [educationSummary, setEducationSummary] = useState('');
  const [applicantLocation, setApplicantLocation] = useState('');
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
        (u) => u.toLowerCase().includes(req.toLowerCase()) || req.toLowerCase().includes(u.toLowerCase())
      )
    );
    const highlighted = matched.length > 0 ? matched.join(', ') : userSkillNames.slice(0, 4).join(', ') || 'software development';

    setFullName(user.name || '');
    setEmail(user.email || '');
    setPhone(user.phone || '');
    setProfession(user.profession || user.targetRole || 'Candidate');
    setEducationSummary(
      [user.educationLevel, user.branch, user.college].filter(Boolean).join(' · ')
    );
    setApplicantLocation(user.location || 'India');
    setPortfolioGithub(user.githubUrl || '');
    setLinkedinProfile(user.linkedinUrl || '');
    setAvailability(`Immediate / Flexible (${op.mode})`);
    setWhyFitAnswer(
      `As a ${user.profession || user.targetRole || 'motivated candidate'} specializing in ${highlighted}, I align closely with ${op.company}'s ${op.title} requirements and can contribute from day one.`
    );
    setCoverNote(
      `Dear ${op.company} Hiring Team,\n\nI am ${user.name}, applying for the ${op.title} role. My background in ${highlighted} (${user.skills.length} verified skills on record) prepares me to deliver value quickly in your ${op.mode.toLowerCase()} ${op.type.toLowerCase()} team.\n\nBest regards,\n${user.name}${user.phone ? ` | ${user.phone}` : ''}`
    );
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
      if (json.success && json.data && !userEditedAnswersRef.current) {
        if (json.data.coverLetter) setCoverNote(json.data.coverLetter);
        if (json.data.whyFitAnswer) setWhyFitAnswer(json.data.whyFitAnswer);
        if (json.data.availability) setAvailability(json.data.availability);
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
    setAppliedJustNow(false);
    setViewMode(autoOpenApplyForm ? 'form' : 'overview');
    buildAccountAutofill(selectedOpportunity.id);
    if (autoOpenApplyForm) {
      runAiTailoring();
    }
  }, [selectedOpportunity?.id, autoOpenApplyForm]);

  if (!selectedOpportunity) return null;

  const op = selectedOpportunity;
  const matchScore = calculateMatchScore(op);
  const isSaved = isOpportunitySaved(op.id);
  const existingApp = getOpportunityApplication(op.id);
  const targetApplyUrl = op.applyUrl || 'https://www.ncs.gov.in/';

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
    runAiTailoring();
  };

  const handleClose = () => {
    setAutoOpenApplyForm(false);
    setSelectedOpportunity(null);
  };

  const handleRecordApplication = () => {
    const summaryNote = [
      `Applied as ${fullName} (${email}${phone ? `, ${phone}` : ''})`,
      `Matched Skills: ${matchedSkillsList.join(', ') || 'Profile analyzed'}`,
      `Availability: ${availability}`,
      whyFitAnswer ? `Fit Summary: ${whyFitAnswer}` : '',
      coverNote ? `Note: ${coverNote.slice(0, 160)}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    applyToOpportunity(op, summaryNote);
    setAppliedJustNow(true);
    setTimeout(() => {
      setAppliedJustNow(false);
    }, 2500);
  };

  const handleCopyFilledDetails = () => {
    const payload = [
      `Role: ${op.title} at ${op.company}`,
      `Full Name: ${fullName}`,
      `Email: ${email}`,
      `Phone: ${phone || 'N/A'}`,
      `Profession / Role: ${profession}`,
      `Education: ${educationSummary}`,
      `Location: ${applicantLocation}`,
      `Verified Skills: ${user.skills.map((s) => s.name).join(', ')}`,
      `GitHub: ${portfolioGithub || 'N/A'}`,
      `LinkedIn: ${linkedinProfile || 'N/A'}`,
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
            <div
              className={`w-14 h-14 rounded-2xl ${op.logoBg} text-white flex items-center justify-center font-bold text-2xl shrink-0 shadow-md`}
            >
              {op.company.charAt(0)}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/30 text-blue-200 border border-blue-400/30">
                  {op.type}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                  {op.providerType}
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-white leading-tight">
                {op.title}
              </h2>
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
                onClick={handleOpenCompanyForm}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'form'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Company Application Form</span>
              </button>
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
                <span>Role Details</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="text-emerald-400 font-bold">{op.stipend}</span>
              <span className="text-slate-400">·</span>
              <span className="text-amber-300 font-semibold">By {op.deadline}</span>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[62vh] overflow-y-auto">
          {viewMode === 'form' ? (
            <div className="space-y-4">
              {/* Auto-Fill Account Analysis Banner */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-bold text-emerald-900 dark:text-emerald-200">
                      Auto-Filled from Your Account ({user.name})
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                      {matchedSkillsList.length} of {op.skillsRequired.length} required skills matched ({matchScore}% readiness).
                      {aiTailoring ? ' Tailoring cover letter with AI...' : ' Review any field before submitting.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      userEditedAnswersRef.current = false;
                      runAiTailoring();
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
                    {copiedSummary ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSummary ? 'Copied' : 'Copy All'}</span>
                  </button>
                </div>
              </div>

              {/* Company Application Form Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Current Profession / Role
                  </label>
                  <input
                    type="text"
                    value={profession}
                    onChange={(e) => setProfession(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Education / Institution
                  </label>
                  <input
                    type="text"
                    value={educationSummary}
                    onChange={(e) => setEducationSummary(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={applicantLocation}
                    onChange={(e) => setApplicantLocation(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Availability
                  </label>
                  <input
                    type="text"
                    value={availability}
                    onChange={(e) => {
                      userEditedAnswersRef.current = true;
                      setAvailability(e.target.value);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GitHub / Portfolio Link
                  </label>
                  <input
                    type="url"
                    value={portfolioGithub}
                    onChange={(e) => setPortfolioGithub(e.target.value)}
                    placeholder="https://github.com/username"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    value={linkedinProfile}
                    onChange={(e) => setLinkedinProfile(e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Matched Account Skills Attached
                  </label>
                  <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    {user.skills.length === 0 ? (
                      <span className="text-slate-400">No skills added to profile yet.</span>
                    ) : (
                      user.skills.map((s) => (
                        <span
                          key={s.name}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            matchedSkillsList.some((m) => m.toLowerCase() === s.name.toLowerCase())
                              ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {s.name}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Screening Answer: Why are you a strong fit for {op.company}?
                  </label>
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
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tailored Cover Note / Resume Pitch
                  </label>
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

              {appliedJustNow && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Application recorded in your tracker with your auto-filled account profile!</span>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Match Score & Skill Gap Comparison */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      <Zap className="w-4 h-4 fill-emerald-500" />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                        Your Match Readiness: {matchScore}%
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Calculated for {user.name} ({user.skills.length} verified skills)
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
                    Required Competencies Breakdown:
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {op.skillsRequired.map((skill) => {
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
                          {!hasSkill && (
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
                  Opportunity Overview
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {op.description}
                </p>
              </div>

              {/* Responsibilities */}
              {op.responsibilities && op.responsibilities.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                    Key Responsibilities
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {op.responsibilities.map((r, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-blue-500 font-bold">•</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Eligibility & Perks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-1 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    Eligibility & Qualifications
                  </span>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {op.eligibility}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white block">
                    Perks & Benefits
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {op.perks.map((p, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-semibold"
                      >
                        ✓ {p}
                      </span>
                    ))}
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
                <a
                  href={targetApplyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs transition flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Company Link</span>
                </a>
                <button
                  type="button"
                  onClick={handleOpenCompanyForm}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition cursor-pointer shadow-md flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Auto-Fill & Apply</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleRecordApplication}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white font-semibold text-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  {appliedJustNow ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{appliedJustNow ? 'Saved to Tracker' : 'Submit Here'}</span>
                </button>
                <a
                  href={targetApplyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleRecordApplication}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition shadow-md flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Submit & Open Company Portal</span>
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
