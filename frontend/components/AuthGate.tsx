import React, { useState, useRef, useEffect } from 'react';
import { useApp, validatePasswordCriteria } from '../context/AppContext';
import { useIsAppMode } from '../lib/appMode';
import { POPULAR_CAREER_PATHS } from '../../database/mockData';
import { UserSkill } from '../../shared/types';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Briefcase,
  Layers,
  Target,
  Phone,
  Camera,
  User,
  Plus,
  X,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

const PROFESSION_OPTIONS = [
  'Student',
  'Software Engineer',
  'Data Analyst',
  'UI/UX Designer',
  'Cloud / DevOps Engineer',
  'Fresh Graduate / Job Seeker',
  'Working Professional',
  'Other',
];

const QUICK_SKILLS = [
  'JavaScript',
  'Python',
  'React',
  'SQL',
  'Java',
  'Node.js',
  'TypeScript',
  'Data Structures',
  'Docker',
  'Figma',
  'HTML & CSS',
  'Git',
];

const LOOKING_FOR_OPTIONS = [
  'Internships',
  'Apprenticeships',
  'Full-Time Jobs',
  'Skill Training Programs',
  'AI Mock Interview Prep',
  'Remote Opportunities',
];

function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Could not process selected image.'));
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const AuthGate: React.FC = () => {
  const isAppMode = useIsAppMode();
  const {
    needsOnboarding,
    needsEmailVerification,
    unverifiedEmail,
    pendingAuthDraft,
    authLoading,
    authenticateWithEmailPassword,
    signInWithGoogle,
    checkEmailVerificationStatus,
    resendVerificationEmail,
    completeOnboarding,
    cancelOnboarding,
  } = useApp();

  const [verificationMsg, setVerificationMsg] = useState('');
  const [verificationErr, setVerificationErr] = useState('');

  // Step 1 state (Opening Sign Up / Sign In page)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  // Onboarding sub-step (1 = Profession + Skills + Looking For, 2 = Phone + Pic + Finish Setup)
  const [onboardingStep, setOnboardingStep] = useState<1 | 2>(1);

  // Onboarding Step 1 state
  const [selectedProfession, setSelectedProfession] = useState('Student');
  const [customProfession, setCustomProfession] = useState('');
  const [skills, setSkills] = useState<UserSkill[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [skillLevel, setSkillLevel] = useState<UserSkill['level']>('Intermediate');
  const [lookingFor, setLookingFor] = useState<string[]>(['Internships']);
  const [targetRole, setTargetRole] = useState<string>(POPULAR_CAREER_PATHS[0]);
  const [step1Error, setStep1Error] = useState('');

  // Onboarding Step 2 state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [step2Error, setStep2Error] = useState('');
  const [submittingFinish, setSubmittingFinish] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (needsOnboarding && pendingAuthDraft) {
      setOnboardingStep(1);
      setFullName(pendingAuthDraft.name || '');
      setAvatarUrl(pendingAuthDraft.avatarUrl || '');
      setStep1Error('');
      setStep2Error('');
    }
  }, [needsOnboarding, pendingAuthDraft]);

  const criteria = validatePasswordCriteria(password);
  const passwordValid = criteria.minLength;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const handleAuthAction = async (mode: 'signup' | 'signin') => {
    setAuthError('');
    setVerificationMsg('');
    setVerificationErr('');
    const result = await authenticateWithEmailPassword(email, password, mode);
    if (result.status === 'error' && result.error) {
      setAuthError(result.error);
    }
  };

  const handleEmailPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleAuthAction('signup');
  };

  const handleGoogleClick = async () => {
    setAuthError('');
    setVerificationMsg('');
    setVerificationErr('');
    const result = await signInWithGoogle();
    if (result.status === 'error' && result.error) {
      setAuthError(result.error);
    }
  };

  const handleCheckVerification = async () => {
    setVerificationErr('');
    setVerificationMsg('');
    const result = await checkEmailVerificationStatus();
    if (result.error) {
      setVerificationErr(result.error);
    }
  };

  const handleResendVerification = async () => {
    setVerificationErr('');
    setVerificationMsg('');
    const res = await resendVerificationEmail();
    if (res.ok) {
      setVerificationMsg(res.message);
    } else {
      setVerificationErr(res.message);
    }
  };

  const handleAddSkill = (nameToAdd: string, levelToUse: UserSkill['level'] = skillLevel) => {
    const cleaned = nameToAdd.trim();
    if (!cleaned) return;
    if (skills.some((s) => s.name.toLowerCase() === cleaned.toLowerCase())) {
      setSkillInput('');
      return;
    }
    setSkills((prev) => [
      ...prev,
      { name: cleaned, level: levelToUse, category: 'Frontend' },
    ]);
    setSkillInput('');
    setStep1Error('');
  };

  const handleRemoveSkill = (skillName: string) => {
    setSkills((prev) => prev.filter((s) => s.name.toLowerCase() !== skillName.toLowerCase()));
  };

  const toggleLookingFor = (option: string) => {
    setLookingFor((prev) =>
      prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option]
    );
    setStep1Error('');
  };

  const resolvedProfession =
    selectedProfession === 'Other' ? customProfession.trim() : selectedProfession;

  const handleStep1Continue = (e: React.FormEvent) => {
    e.preventDefault();
    setStep1Error('');
    if (!resolvedProfession) {
      setStep1Error('Please select or enter your profession.');
      return;
    }

    let finalSkills = skills;
    const pendingSkill = skillInput.trim();
    if (pendingSkill) {
      const exists = skills.some((s) => s.name.toLowerCase() === pendingSkill.toLowerCase());
      if (!exists) {
        finalSkills = [...skills, { name: pendingSkill, level: skillLevel, category: 'Frontend' }];
        setSkills(finalSkills);
      }
      setSkillInput('');
    }

    if (finalSkills.length === 0) {
      setStep1Error('Please add at least one skill to personalize your profile.');
      return;
    }
    if (lookingFor.length === 0) {
      setStep1Error('Please choose at least one option under "What are you looking for?".');
      return;
    }
    setOnboardingStep(2);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStep2Error('');
    if (file.size > 5 * 1024 * 1024) {
      setStep2Error('Please pick an image under 5 MB.');
      return;
    }
    try {
      const compressed = await compressAvatarFile(file);
      setAvatarUrl(compressed);
    } catch {
      setStep2Error('Failed to process that image. Please try another file.');
    }
  };

  const handleFinishSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep2Error('');
    const digitsCount = phone.replace(/\D/g, '').length;
    if (!fullName.trim()) {
      setStep2Error('Please enter your full name.');
      return;
    }
    if (digitsCount < 7) {
      setStep2Error('Please enter a valid phone number (at least 7 digits).');
      return;
    }
    setSubmittingFinish(true);
    try {
      await completeOnboarding({
        profession: resolvedProfession,
        skills,
        lookingFor,
        targetRole,
        name: fullName.trim(),
        phone: phone.trim(),
        avatarUrl: avatarUrl.trim() || undefined,
      });
    } catch {
      setStep2Error('Something went wrong saving your setup. Please try again.');
    } finally {
      setSubmittingFinish(false);
    }
  };

  if (needsEmailVerification) {
    return (
      <div
        className={`min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 font-sans ${
          isAppMode ? 'safe-area-top safe-area-bottom overflow-x-hidden select-none' : ''
        }`}
      >
        <div className="max-w-md w-full mx-auto space-y-6">
          <div className="flex items-center justify-center gap-2.5">
            <img
              src="/assets/aistudio/image_f2ed3502.png"
              alt={isAppMode ? 'Vritti Siddhi logo' : 'वृत्ति Siddhi logo'}
              className="w-10 h-10 rounded-full object-cover shrink-0 shadow-xs"
            />
            <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">
              {isAppMode ? 'Vritti Siddhi' : 'वृत्ति Siddhi'}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-center mx-auto text-blue-600 dark:text-blue-400">
              <Mail className="w-6 h-6" />
            </div>

            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Verify Your Email Address
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                We sent a verification link to{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {unverifiedEmail || 'your inbox'}
                </span>
                . Click the link in your email to activate secure cloud database access, then click continue below.
              </p>
            </div>

            {verificationErr && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2 text-left">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{verificationErr}</span>
              </div>
            )}

            {verificationMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-start gap-2 text-left">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{verificationMsg}</span>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleCheckVerification}
                disabled={authLoading}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
              >
                {authLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>I&apos;ve Verified My Email — Continue</span>
              </button>

              <button
                type="button"
                onClick={handleResendVerification}
                disabled={authLoading}
                className="w-full py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                Resend Verification Email
              </button>

              <button
                type="button"
                onClick={cancelOnboarding}
                className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition cursor-pointer"
              >
                Use a different account or Sign in with Google
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // RENDER ONBOARDING FLOW FOR NEW USERS
  if (needsOnboarding) {
    return (
      <div
        className={`min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 font-sans ${
          isAppMode ? 'safe-area-top safe-area-bottom overflow-x-hidden select-none' : ''
        }`}
      >
        <div className="max-w-2xl w-full mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/image_f2ed3502.png"
                alt={isAppMode ? 'Vritti Siddhi logo' : 'वृत्ति Siddhi logo'}
                className="w-9 h-9 rounded-full object-cover shrink-0 shadow-xs"
              />
              <div>
                <div className="font-bold text-base text-slate-900 dark:text-white leading-tight">
                  {isAppMode ? 'Vritti Siddhi' : 'वृत्ति Siddhi'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {pendingAuthDraft?.email}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={cancelOnboarding}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition cursor-pointer"
            >
              Switch account
            </button>
          </div>

          {/* Step Progress Bar */}
          <div className="mb-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  onboardingStep === 1
                    ? 'bg-blue-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {onboardingStep > 1 ? <Check className="w-4 h-4" /> : '1'}
              </div>
              <div className="text-xs">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Profession, Skills & Goals
                </div>
                <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                  Personalize opportunities & AI prep
                </div>
              </div>
            </div>

            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800 hidden sm:block" />

            <div className="flex items-center gap-3">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  onboardingStep === 2
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                }`}
              >
                2
              </div>
              <div className="text-xs">
                <div
                  className={`font-semibold ${
                    onboardingStep === 2
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Phone & Profile Picture
                </div>
                <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                  Finish account setup
                </div>
              </div>
            </div>
          </div>

          {/* ONBOARDING STEP 1: Profession + Skills + Looking For */}
          {onboardingStep === 1 && (
            <form
              onSubmit={handleStep1Continue}
              noValidate
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
            >
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Tell us about your career profile
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Enter your profession, current skills, and what you are looking for so we can tailor opportunities and mock interviews.
                </p>
              </div>

              {step1Error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{step1Error}</span>
                </div>
              )}

              {/* Section 1: Profession */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-blue-600" />
                  1. Your Current Profession
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PROFESSION_OPTIONS.map((prof) => {
                    const active = selectedProfession === prof;
                    return (
                      <button
                        key={prof}
                        type="button"
                        onClick={() => {
                          setSelectedProfession(prof);
                          setStep1Error('');
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                        }`}
                      >
                        {prof}
                      </button>
                    );
                  })}
                </div>
                {selectedProfession === 'Other' && (
                  <input
                    type="text"
                    value={customProfession}
                    onChange={(e) => setCustomProfession(e.target.value)}
                    placeholder="Enter your profession (e.g., Mechanical Engineer, Researcher)"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                )}
              </div>

              {/* Section 2: Skills */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-blue-600" />
                  2. Enter Your Skills ({skills.length} added)
                </label>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSkill(skillInput);
                      }
                    }}
                    placeholder="Type a skill (e.g., Python, React, SQL) and click Add"
                    className="flex-1 px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <select
                    value={skillLevel}
                    onChange={(e) => setSkillLevel(e.target.value as UserSkill['level'])}
                    className="px-3 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleAddSkill(skillInput)}
                    className="px-4 py-2.5 bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {/* Quick Skill Picks */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_SKILLS.filter(
                    (qs) => !skills.some((s) => s.name.toLowerCase() === qs.toLowerCase())
                  ).map((qs) => (
                    <button
                      key={qs}
                      type="button"
                      onClick={() => handleAddSkill(qs, 'Intermediate')}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700 transition cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{qs}</span>
                    </button>
                  ))}
                </div>

                {skills.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {skills.map((skill) => (
                      <div
                        key={skill.name}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-xs font-semibold"
                      >
                        <span>{skill.name}</span>
                        <span className="text-[10px] opacity-75">· {skill.level}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(skill.name)}
                          className="ml-1 text-blue-600 dark:text-blue-300 hover:text-rose-600 cursor-pointer"
                          aria-label={`Remove ${skill.name}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 3: What You Are Looking For */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-blue-600" />
                  3. What are you looking for?
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {LOOKING_FOR_OPTIONS.map((option) => {
                    const checked = lookingFor.includes(option);
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => toggleLookingFor(option)}
                        className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between transition cursor-pointer ${
                          checked
                            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-800 dark:text-blue-200'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <span>{option}</span>
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            checked
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Primary Target Role
                  </label>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white cursor-pointer"
                  >
                    {POPULAR_CAREER_PATHS.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-xs"
                >
                  <span>Continue to Phone & Photo</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* ONBOARDING STEP 2: Phone + Profile Picture + Finish Setup */}
          {onboardingStep === 2 && (
            <form
              onSubmit={handleFinishSetup}
              noValidate
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
            >
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Complete your profile
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Add your phone number and profile picture, then click Finish Setup to enter the platform.
                </p>
              </div>

              {step2Error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{step2Error}</span>
                </div>
              )}

              {/* Profile Picture Upload */}
              <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="relative w-24 h-24 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center shadow-xs">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={fullName || 'Profile'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-blue-600 flex items-center justify-center text-white text-2xl font-bold">
                      {(fullName || pendingAuthDraft?.email || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2 text-center sm:text-left w-full">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Profile Picture
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Upload a photo or paste an image URL.
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Upload Photo</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </div>
                  <input
                    type="url"
                    value={avatarUrl.startsWith('data:') ? '' : avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder={
                      avatarUrl.startsWith('data:')
                        ? 'Uploaded photo selected'
                        : 'Or paste image URL (optional)'
                    }
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Phone Number */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setOnboardingStep(1)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <button
                  type="submit"
                  disabled={submittingFinish}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-xs"
                >
                  {submittingFinish ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Finishing Setup...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Finish Setup</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // RENDER STEP 1: OPENING SIGN UP / SIGN IN SCREEN
  return (
    <div
      className={`min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 font-sans ${
        isAppMode ? 'safe-area-top safe-area-bottom overflow-x-hidden select-none' : ''
      }`}
    >
      <div className="max-w-md w-full mx-auto space-y-6">
        {/* Clean Brand Header */}
        <div className="flex items-center justify-center gap-2.5">
          <img
            src="/assets/aistudio/image_f2ed3502.png"
            alt={isAppMode ? 'Vritti Siddhi logo' : 'वृत्ति Siddhi logo'}
            className="w-10 h-10 rounded-full object-cover shrink-0 shadow-xs"
          />
          <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">
            {isAppMode ? 'Vritti Siddhi' : 'वृत्ति Siddhi'}
          </span>
        </div>

        {/* Centered Auth Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm w-full space-y-5">
          <div className="text-center">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Get Started
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enter your email and password or continue with Google.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleEmailPasswordSubmit} noValidate className="space-y-4">
            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (authError) setAuthError('');
                  }}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              {email.length > 0 && !emailValid && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                  Enter a valid email address (e.g. you@example.com).
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (authError) setAuthError('');
                  }}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Password Criteria & Strength Tips */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
                <CriteriaItem met={criteria.minLength} label="6+ chars (required)" />
                <CriteriaItem met={criteria.hasUppercase} label="Uppercase (optional)" />
                <CriteriaItem met={criteria.hasNumber} label="Number (optional)" />
                <CriteriaItem met={criteria.hasSymbol} label="Symbol (optional)" />
              </div>
            </div>

            {/* Google Sign-In */}
            <div className="pt-1">
              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="shrink mx-3 text-[11px] font-medium text-slate-400">
                  OR
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              <button
                type="button"
                onClick={handleGoogleClick}
                disabled={authLoading}
                className="w-full py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-white flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60"
              >
                {authLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                <span>Sign in with Google</span>
              </button>
            </div>

            {/* Bottom Actions: First Sign Up, then below Sign In */}
            <div className="pt-2 space-y-2.5 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                disabled={authLoading}
                className={`w-full py-2.5 px-4 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 shadow-xs ${
                  emailValid && passwordValid
                    ? 'bg-blue-600 hover:bg-blue-500'
                    : 'bg-blue-600/85 hover:bg-blue-600'
                }`}
              >
                <span>Sign Up (New Account)</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleAuthAction('signin')}
                disabled={authLoading}
                className="w-full py-2.5 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const CriteriaItem: React.FC<{ met: boolean; label: string }> = ({ met, label }) => (
  <div
    className={`flex items-center gap-1.5 text-[11px] font-medium ${
      met ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
    }`}
  >
    <span
      className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
        met
          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
          : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
      }`}
    >
      <Check className="w-2.5 h-2.5" />
    </span>
    <span>{label}</span>
  </div>
);
