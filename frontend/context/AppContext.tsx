import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  updateProfile as firebaseUpdateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  UserProfile,
  Opportunity,
  ApplicationItem,
  LearningResource,
  NotificationItem,
  UserSkill,
  ApplicationStatus,
  MockInterviewStage,
  JobSourceStatus,
  AIJobRecommendation,
  AIJobMatchAnalysis,
  VerificationStatus,
  ResumeRecord,
  MockInterviewSession,
  SkillGapReport,
  SkillGapResult,
} from '../../shared/types';
import { MOCK_LEARNING_RESOURCES } from '../../database/mockData';
import {
  auth,
  googleProvider,
  canUseAuthenticatedFirestore,
  getCurrentIdToken,
  normalizeApplicationStatus,
  uploadResumeToStorage,
  deleteResumeFromStorage,
  loadUserFromFirestore,
  saveUserToFirestore,
  loadResumesFromFirestore,
  saveResumeToFirestore,
  deleteResumeFromFirestore,
  loadApplicationsFromFirestore,
  saveApplicationToFirestore,
  deleteApplicationFromFirestore,
  loadJobAnalysesFromFirestore,
  saveJobAnalysisToFirestore,
  loadInterviewSessionsFromFirestore,
  saveInterviewSessionToFirestore,
  loadSkillGapReportsFromFirestore,
  saveSkillGapReportToFirestore,
  loadLearningProgressFromFirestore,
  saveLearningProgressToFirestore,
  sanitizeFirestoreId,
} from '../../database/firebase';

const LEGACY_KEYS_TO_MIGRATE = {
  AUTH_SESSION: 'youth_career_auth_session_v2',
  ACTIVE_PROFILE: 'youth_career_user_profile_v2',
  ACCOUNTS_REGISTRY: 'youth_career_accounts_v1',
  APPLICATIONS_PREFIX: 'youth_career_applications_v2_',
  JOB_ANALYSES_PREFIX: 'youth_career_job_analyses_v1_',
  LEGACY_APPLICATIONS: 'youth_career_applications',
  RESUME_TEXT: 'youth_career_resume_text',
  RESUME_SKILLS: 'youth_career_resume_skills',
  LEARNING_RESOURCES: 'youth_career_learning_resources',
};

const SEED_APPLICATION_IDS = new Set(['app-seed-1', 'app-seed-2', 'app-seed-3']);

const EMPTY_USER_PROFILE: UserProfile = {
  id: '',
  name: '',
  email: '',
  profession: '',
  phone: '',
  lookingFor: [],
  onboardingCompleted: false,
  headline: '',
  avatarUrl: undefined,
  college: '',
  educationLevel: 'Undergraduate / College',
  branch: '',
  graduationYear: '2027',
  targetRole: 'Full Stack Developer',
  location: 'India',
  preferredLocations: ['Remote'],
  openToRemote: true,
  minStipend: 15000,
  skills: [],
  workExperience: [],
  projects: [],
  activeResumeId: '',
  activeResumeName: '',
  activeResumeUrl: '',
  lastLogin: '',
  interests: [],
  bio: '',
};

function formatNameFromEmail(email: string): string {
  const localPart = email.split('@')[0] || 'Candidate';
  const cleaned = localPart.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Candidate';
  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read uploaded resume file.'));
    reader.readAsDataURL(file);
  });
}

export function validatePasswordCriteria(password: string) {
  return {
    minLength: password.length >= 6,
    hasUppercase: /[A-Z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };
}

interface AuthActionResult {
  status: 'signed_in' | 'needs_onboarding' | 'needs_verification' | 'error';
  error?: string;
}

interface OnboardingPayload {
  profession: string;
  skills: UserSkill[];
  lookingFor: string[];
  targetRole: string;
  name: string;
  phone: string;
  avatarUrl?: string;
}

interface LinkVerificationResult {
  status: VerificationStatus;
  note: string;
  checkedAt: string;
  httpStatus?: number;
}

interface AppContextType {
  user: UserProfile;
  updateProfile: (updated: Partial<UserProfile>) => void;
  addSkill: (skill: UserSkill) => void;
  removeSkill: (skillName: string) => void;
  opportunities: Opportunity[];
  jobsLoading: boolean;
  jobsError: string | null;
  jobSources: JobSourceStatus[];
  jobsFetchedAt: string | null;
  refreshJobs: (forceRefresh?: boolean, queryHint?: string) => Promise<void>;
  aiRecommendations: AIJobRecommendation[];
  aiRecsLoading: boolean;
  fetchAiRecommendations: () => Promise<void>;
  jobAnalyses: Record<string, AIJobMatchAnalysis>;
  jobAnalysisLoadingId: string | null;
  analyzeJobCompatibility: (opportunity: Opportunity) => Promise<AIJobMatchAnalysis | null>;
  verifyJobAvailability: (jobId: string) => Promise<LinkVerificationResult | null>;
  applications: ApplicationItem[];
  saveOpportunity: (opportunity: Opportunity) => void;
  startApplicationWorkflow: (opportunity: Opportunity, customNotes?: string) => Promise<void>;
  confirmApplicationSubmitted: (opportunity: Opportunity, customNotes?: string) => Promise<void>;
  applyToOpportunity: (opportunity: Opportunity, customNotes?: string) => void;
  updateApplicationStatus: (
    appId: string,
    status: ApplicationStatus,
    notes?: string,
    interviewDate?: string
  ) => void;
  deleteApplication: (appId: string) => void;
  isOpportunitySaved: (opId: string) => boolean;
  getOpportunityApplication: (opId: string) => ApplicationItem | undefined;
  resumes: ResumeRecord[];
  uploadAndAnalyzeResume: (options: {
    file?: File;
    resumeText?: string;
    targetRole?: string;
  }) => Promise<ResumeRecord>;
  deleteResumeRecord: (resumeId: string) => Promise<void>;
  interviewHistory: MockInterviewSession[];
  saveCompletedInterviewSession: (session: Omit<MockInterviewSession, 'uid'>) => Promise<void>;
  skillGapReports: SkillGapReport[];
  saveSkillGapReportFromResult: (
    result: SkillGapResult,
    currentSkills: string[]
  ) => Promise<void>;
  learningResources: LearningResource[];
  toggleEnrollResource: (resId: string) => void;
  toggleCompleteResource: (resId: string) => void;
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedOpportunity: Opportunity | null;
  setSelectedOpportunity: (op: Opportunity | null) => void;
  autoOpenApplyForm: boolean;
  setAutoOpenApplyForm: (open: boolean) => void;
  openDirectApplication: (op: Opportunity) => void;
  learningSkillFilter: string;
  setLearningSkillFilter: (skill: string) => void;
  openLearningForSkill: (skill: string) => void;
  interviewTarget: Opportunity | null;
  setInterviewTarget: (op: Opportunity | null) => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  calculateMatchScore: (op: Opportunity) => number;
  isSignedIn: boolean;
  needsOnboarding: boolean;
  needsEmailVerification: boolean;
  unverifiedEmail: string;
  pendingAuthDraft: Partial<UserProfile> | null;
  authLoading: boolean;
  authenticateWithEmailPassword: (
    email: string,
    password: string,
    mode: 'signin' | 'signup'
  ) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  checkEmailVerificationStatus: () => Promise<AuthActionResult>;
  resendVerificationEmail: () => Promise<{ ok: boolean; message: string }>;
  completeOnboarding: (payload: OnboardingPayload) => Promise<void>;
  cancelOnboarding: () => Promise<void>;
  signOut: () => Promise<void>;
  isVideoRoomOpen: boolean;
  setIsVideoRoomOpen: (open: boolean) => void;
  videoInterviewRole: string;
  setVideoInterviewRole: (role: string) => void;
  startVideoMockInterview: (role?: string) => void;
  mockInterviewStage: MockInterviewStage;
  setMockInterviewStage: (stage: MockInterviewStage) => void;
  openMockInterviewStage: (stage: MockInterviewStage, role?: string) => void;
  resumeSkills: string[];
  setResumeSkills: (skills: string[]) => void;
  resumeText: string;
  setResumeText: (text: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile>(EMPTY_USER_PROFILE);
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState<boolean>(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string>('');
  const [pendingAuthDraft, setPendingAuthDraft] = useState<Partial<UserProfile> | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [activeTab, setActiveTab] = useState<string>('dashboard');

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [jobsLoading, setJobsLoading] = useState<boolean>(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [jobSources, setJobSources] = useState<JobSourceStatus[]>([]);
  const [jobsFetchedAt, setJobsFetchedAt] = useState<string | null>(null);

  const [aiRecommendations, setAiRecommendations] = useState<AIJobRecommendation[]>([]);
  const [aiRecsLoading, setAiRecsLoading] = useState<boolean>(false);
  const [jobAnalyses, setJobAnalyses] = useState<Record<string, AIJobMatchAnalysis>>({});
  const [jobAnalysisLoadingId, setJobAnalysisLoadingId] = useState<string | null>(null);

  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [interviewHistory, setInterviewHistory] = useState<MockInterviewSession[]>([]);
  const [skillGapReports, setSkillGapReports] = useState<SkillGapReport[]>([]);
  const [learningResources, setLearningResources] = useState<LearningResource[]>(
    MOCK_LEARNING_RESOURCES
  );

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('youth_career_read_notifications');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity | null>(null);
  const [autoOpenApplyForm, setAutoOpenApplyForm] = useState<boolean>(false);
  const [learningSkillFilter, setLearningSkillFilter] = useState<string>('All');
  const [interviewTarget, setInterviewTarget] = useState<Opportunity | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  const [isVideoRoomOpen, setIsVideoRoomOpen] = useState<boolean>(false);
  const [videoInterviewRole, setVideoInterviewRole] = useState<string>('Full Stack Developer');
  const [mockInterviewStage, setMockInterviewStage] = useState<MockInterviewStage>('resume');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [resumeText, setResumeText] = useState<string>('');
  const [resumeSkills, setResumeSkills] = useState<string[]>([]);

  // Safe migration helper: persists legacy localStorage data (if any) to Firestore first,
  // and only clears PII localStorage keys inside `try` after all Firestore writes settle cleanly.
  const migrateLegacyLocalStorageToFirestore = useCallback(
    async (uid: string, email: string, activeProfile: UserProfile) => {
      if (!canUseAuthenticatedFirestore(uid)) return;
      const accountKey = email.trim().toLowerCase();
      try {
        // 1. Migrate legacy non-seed applications
        const legacyAppKeys = [
          accountKey ? `${LEGACY_KEYS_TO_MIGRATE.APPLICATIONS_PREFIX}${accountKey}` : '',
          `${LEGACY_KEYS_TO_MIGRATE.APPLICATIONS_PREFIX}${uid.toLowerCase()}`,
        ].filter(Boolean);

        for (const storageKey of legacyAppKeys) {
          const rawApps = localStorage.getItem(storageKey);
          if (rawApps) {
            const parsed = JSON.parse(rawApps);
            if (Array.isArray(parsed)) {
              for (const item of parsed) {
                if (item && typeof item.id === 'string' && !SEED_APPLICATION_IDS.has(item.id)) {
                  await saveApplicationToFirestore(
                    uid,
                    {
                      ...item,
                      status: normalizeApplicationStatus(item.status),
                    },
                    activeProfile
                  );
                }
              }
            }
          }
        }

        // 2. Migrate legacy job analyses
        const legacyAnalysisKey = accountKey
          ? `${LEGACY_KEYS_TO_MIGRATE.JOB_ANALYSES_PREFIX}${accountKey}`
          : '';
        if (legacyAnalysisKey) {
          const rawAnalyses = localStorage.getItem(legacyAnalysisKey);
          if (rawAnalyses) {
            const parsed = JSON.parse(rawAnalyses);
            if (parsed && typeof parsed === 'object') {
              for (const analysis of Object.values(parsed) as AIJobMatchAnalysis[]) {
                if (analysis?.jobId) {
                  await saveJobAnalysisToFirestore(uid, analysis, activeProfile);
                }
              }
            }
          }
        }

        // 3. Migrate legacy learning progress if any item was enrolled/completed
        const rawLearning = localStorage.getItem(LEGACY_KEYS_TO_MIGRATE.LEARNING_RESOURCES);
        if (rawLearning) {
          const parsed = JSON.parse(rawLearning);
          if (Array.isArray(parsed)) {
            for (const res of parsed) {
              if (res && res.id && (res.enrolled || res.completed)) {
                await saveLearningProgressToFirestore(
                  uid,
                  {
                    progressId: sanitizeFirestoreId(res.id, 'lr'),
                    uid,
                    resourceId: String(res.id),
                    title: String(res.title || 'Learning Course'),
                    skillCovered: String(res.skillCovered || 'Core Skill'),
                    enrolled: Boolean(res.enrolled),
                    completed: Boolean(res.completed),
                  },
                  activeProfile
                );
              }
            }
          }
        }

        // Only delete legacy PII/password/token keys after verified Firestore migration succeeds
        const keysToRemove: string[] = [
          LEGACY_KEYS_TO_MIGRATE.AUTH_SESSION,
          LEGACY_KEYS_TO_MIGRATE.ACTIVE_PROFILE,
          LEGACY_KEYS_TO_MIGRATE.ACCOUNTS_REGISTRY,
          LEGACY_KEYS_TO_MIGRATE.LEGACY_APPLICATIONS,
          LEGACY_KEYS_TO_MIGRATE.RESUME_TEXT,
          LEGACY_KEYS_TO_MIGRATE.RESUME_SKILLS,
          LEGACY_KEYS_TO_MIGRATE.LEARNING_RESOURCES,
          ...legacyAppKeys,
        ];
        if (legacyAnalysisKey) keysToRemove.push(legacyAnalysisKey);
        keysToRemove.forEach((k) => {
          try {
            localStorage.removeItem(k);
          } catch {
            // ignore
          }
        });
      } catch {
        // Keep legacy data untouched if Firestore write fails; will retry next verified login
      }
    },
    []
  );

  const hydrateUserFirestoreCollections = useCallback(
    async (uid: string, profile: UserProfile) => {
      if (!canUseAuthenticatedFirestore(uid)) return;
      try {
        await migrateLegacyLocalStorageToFirestore(uid, profile.email, profile);

        const [
          remoteResumes,
          remoteApps,
          remoteAnalyses,
          remoteInterviews,
          remoteSkillReports,
          remoteLearningMap,
        ] = await Promise.all([
          loadResumesFromFirestore(uid),
          loadApplicationsFromFirestore(uid),
          loadJobAnalysesFromFirestore(uid),
          loadInterviewSessionsFromFirestore(uid),
          loadSkillGapReportsFromFirestore(uid),
          loadLearningProgressFromFirestore(uid),
        ]);

        setResumes(remoteResumes);
        if (remoteResumes.length > 0) {
          const latest = remoteResumes[0];
          if (latest.extractedText) setResumeText(latest.extractedText);
          if (latest.extractedSkills.length > 0) {
            setResumeSkills(latest.extractedSkills);
          } else {
            setResumeSkills(profile.skills.map((s) => s.name));
          }
        } else {
          setResumeSkills(profile.skills.map((s) => s.name));
        }

        setApplications(remoteApps);
        setJobAnalyses(remoteAnalyses);
        setInterviewHistory(remoteInterviews);
        setSkillGapReports(remoteSkillReports);

        setLearningResources(
          MOCK_LEARNING_RESOURCES.map((item) => {
            const remote = remoteLearningMap[item.id];
            return remote
              ? { ...item, enrolled: remote.enrolled, completed: remote.completed }
              : { ...item, enrolled: false, completed: false };
          })
        );
      } catch {
        // Structured Firestore error already logged by handleFirestoreError
      }
    },
    [migrateLegacyLocalStorageToFirestore]
  );

  const handleAuthenticatedFirebaseUser = useCallback(
    async (fbUser: FirebaseUser): Promise<AuthActionResult> => {
      const fbEmail = (fbUser.email || '').trim();
      if (!fbUser.emailVerified) {
        setNeedsEmailVerification(true);
        setUnverifiedEmail(fbEmail);
        setIsSignedIn(false);
        setNeedsOnboarding(false);
        return { status: 'needs_verification' };
      }

      setNeedsEmailVerification(false);
      setUnverifiedEmail('');

      let existingProfile: UserProfile | null = null;
      try {
        existingProfile = await loadUserFromFirestore(fbUser.uid);
      } catch {
        existingProfile = null;
      }

      if (existingProfile && existingProfile.onboardingCompleted) {
        const hydrated: UserProfile = {
          ...existingProfile,
          id: fbUser.uid,
          email: fbEmail || existingProfile.email,
          avatarUrl: existingProfile.avatarUrl || fbUser.photoURL || undefined,
          lastLogin: new Date().toISOString(),
          skills: Array.isArray(existingProfile.skills) ? existingProfile.skills : [],
          lookingFor: Array.isArray(existingProfile.lookingFor) ? existingProfile.lookingFor : [],
          workExperience: Array.isArray(existingProfile.workExperience)
            ? existingProfile.workExperience
            : [],
          projects: Array.isArray(existingProfile.projects) ? existingProfile.projects : [],
        };

        setUser(hydrated);
        setVideoInterviewRole(hydrated.targetRole || 'Full Stack Developer');
        setResumeSkills(hydrated.skills.map((s) => s.name));
        setIsSignedIn(true);
        setNeedsOnboarding(false);
        setPendingAuthDraft(null);
        saveUserToFirestore(fbUser.uid, hydrated).catch(() => {});
        await hydrateUserFirestoreCollections(fbUser.uid, hydrated);
        return { status: 'signed_in' };
      }

      const draft: Partial<UserProfile> = {
        id: fbUser.uid,
        email: fbEmail,
        name: fbUser.displayName || (fbEmail ? formatNameFromEmail(fbEmail) : 'Candidate'),
        avatarUrl: fbUser.photoURL || undefined,
        onboardingCompleted: false,
      };
      setPendingAuthDraft(draft);
      setNeedsOnboarding(true);
      setIsSignedIn(false);
      return { status: 'needs_onboarding' };
    },
    [hydrateUserFirestoreCollections]
  );

  // Sync strictly from Firebase Authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(EMPTY_USER_PROFILE);
        setIsSignedIn(false);
        setNeedsOnboarding(false);
        setNeedsEmailVerification(false);
        setUnverifiedEmail('');
        setPendingAuthDraft(null);
        setApplications([]);
        setResumes([]);
        setJobAnalyses({});
        setInterviewHistory([]);
        setSkillGapReports([]);
        setLearningResources(MOCK_LEARNING_RESOURCES);
        setResumeText('');
        setResumeSkills([]);
        setAuthLoading(false);
        return;
      }

      try {
        await handleAuthenticatedFirebaseUser(fbUser);
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsubscribe();
  }, [handleAuthenticatedFirebaseUser]);

  const refreshJobs = useCallback(async (forceRefresh = false, queryHint?: string) => {
    setJobsLoading(true);
    setJobsError(null);
    try {
      const params = new URLSearchParams();
      if (forceRefresh) params.set('refresh', 'true');
      if (queryHint?.trim()) params.set('q', queryHint.trim());
      const qs = params.toString();
      const response = await fetch(`/api/jobs${qs ? `?${qs}` : ''}`);
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.error || `Failed to load external job sources (${response.status})`);
      }
      const nextJobs: Opportunity[] = Array.isArray(json.jobs) ? json.jobs : [];
      setOpportunities(nextJobs);
      setJobSources(Array.isArray(json.sources) ? json.sources : []);
      setJobsFetchedAt(typeof json.fetchedAt === 'string' ? json.fetchedAt : new Date().toISOString());
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to fetch real-time job feeds right now.';
      setJobsError(msg);
    } finally {
      setJobsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshJobs(false);
  }, [refreshJobs]);

  const calculateMatchScore = useCallback(
    (op: Opportunity): number => {
      const userSkillNames = new Set(user.skills.map((s) => s.name.toLowerCase()));
      if (userSkillNames.size === 0) {
        const targetWords = (user.targetRole || '')
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length > 2);
        const titleLower = op.title.toLowerCase();
        const roleHits = targetWords.filter((w) => titleLower.includes(w)).length;
        return Math.min(72, 42 + roleHits * 12);
      }

      let matchedCount = 0;
      op.skillsRequired.forEach((reqSkill) => {
        const reqLower = reqSkill.toLowerCase();
        if (
          userSkillNames.has(reqLower) ||
          Array.from(userSkillNames).some((s) => s.includes(reqLower) || reqLower.includes(s))
        ) {
          matchedCount++;
        }
      });

      let score = 42;
      if (op.skillsRequired.length > 0) {
        const skillRatio = matchedCount / op.skillsRequired.length;
        score = Math.round(skillRatio * 68 + 22);
      } else {
        const descLower = `${op.title} ${op.description}`.toLowerCase();
        const textMatches = Array.from(userSkillNames).filter((s) => descLower.includes(s)).length;
        score = Math.min(84, 44 + textMatches * 12);
      }

      if (
        op.mode === 'Remote' ||
        user.preferredLocations.some((loc) => op.location.toLowerCase().includes(loc.toLowerCase()))
      ) {
        score += 8;
      }

      return Math.min(98, Math.max(35, score));
    },
    [user.skills, user.targetRole, user.preferredLocations]
  );

  const fetchAiRecommendations = useCallback(async () => {
    if (opportunities.length === 0) return;
    setAiRecsLoading(true);
    try {
      const topPool = [...opportunities]
        .map((op) => ({ op, score: calculateMatchScore(op) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 18)
        .map(({ op }) => ({
          id: op.id,
          title: op.title,
          company: op.company,
          type: op.type,
          location: op.location,
          mode: op.mode,
          sourceName: op.sourceName,
          skillsRequired: op.skillsRequired,
          description: op.description.slice(0, 350),
        }));

      const response = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile: {
            name: user.name,
            targetRole: user.targetRole,
            location: user.location,
            skills: user.skills,
          },
          availableOpportunities: topPool,
          resumeText: resumeText.slice(0, 1000),
        }),
      });
      const json = await response.json();
      if (response.ok && json.success && Array.isArray(json.data)) {
        setAiRecommendations(json.data);
      }
    } catch {
      // Silent fallback
    } finally {
      setAiRecsLoading(false);
    }
  }, [opportunities, calculateMatchScore, user.name, user.targetRole, user.location, user.skills, resumeText]);

  const analyzeJobCompatibility = async (
    opportunity: Opportunity
  ): Promise<AIJobMatchAnalysis | null> => {
    setJobAnalysisLoadingId(opportunity.id);
    try {
      const response = await fetch('/api/ai/job-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile: {
            name: user.name,
            targetRole: user.targetRole,
            educationLevel: user.educationLevel,
            branch: user.branch,
            bio: user.bio,
            skills: user.skills,
          },
          opportunity,
          resumeText: resumeText.slice(0, 2200),
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.success || !json.data) {
        return null;
      }
      const analysis = json.data as AIJobMatchAnalysis;
      setJobAnalyses((prev) => ({
        ...prev,
        [opportunity.id]: analysis,
      }));
      if (canUseAuthenticatedFirestore(user.id)) {
        saveJobAnalysisToFirestore(user.id, analysis, user).catch(() => {});
      }
      return analysis;
    } catch {
      return null;
    } finally {
      setJobAnalysisLoadingId(null);
    }
  };

  const verifyJobAvailability = async (
    jobId: string
  ): Promise<LinkVerificationResult | null> => {
    try {
      const response = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/verify`, {
        method: 'POST',
      });
      const json = await response.json();
      if (!response.ok || !json.success || !json.data) {
        return null;
      }
      const result = json.data as LinkVerificationResult;
      setOpportunities((prev) =>
        prev.map((op) =>
          op.id === jobId
            ? {
                ...op,
                verificationStatus: result.status,
                verificationNote: result.note,
              }
            : op
        )
      );
      setSelectedOpportunity((prev) =>
        prev && prev.id === jobId
          ? {
              ...prev,
              verificationStatus: result.status,
              verificationNote: result.note,
            }
          : prev
      );
      return result;
    } catch {
      return null;
    }
  };

  // Real Firebase Email/Password Auth
  const authenticateWithEmailPassword = async (
    email: string,
    password: string,
    mode: 'signin' | 'signup'
  ): Promise<AuthActionResult> => {
    const trimmedEmail = email.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail || !emailPattern.test(trimmedEmail)) {
      return {
        status: 'error',
        error: 'Please enter a valid email address (for example, name@example.com).',
      };
    }

    if (!password || password.length < 6) {
      return {
        status: 'error',
        error: 'Password must be at least 6 characters long.',
      };
    }

    setAuthLoading(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await firebaseUpdateProfile(cred.user, {
          displayName: formatNameFromEmail(trimmedEmail),
        });
        await sendEmailVerification(cred.user);
        setNeedsEmailVerification(true);
        setUnverifiedEmail(trimmedEmail);
        setIsSignedIn(false);
        return { status: 'needs_verification' };
      }

      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      if (!cred.user.emailVerified) {
        setNeedsEmailVerification(true);
        setUnverifiedEmail(trimmedEmail);
        setIsSignedIn(false);
        return { status: 'needs_verification' };
      }
      return await handleAuthenticatedFirebaseUser(cred.user);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      const rawMsg = error instanceof Error ? error.message : '';
      let message = 'Authentication failed. Please try again.';
      if (code === 'auth/email-already-in-use') {
        message = 'An account with this email already exists. Click "Sign In" below instead.';
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        message = 'Incorrect email or password. Please verify and try again.';
      } else if (code === 'auth/user-not-found') {
        message = 'No account found with this email. Click "Sign Up (New Account)" first.';
      } else if (code === 'auth/operation-not-allowed') {
        message =
          'Email/Password sign-in is disabled in Firebase Console. Enable Email/Password under Authentication → Sign-in method, or use Sign in with Google.';
      } else if (code === 'auth/too-many-requests') {
        message = 'Too many attempts. Wait a moment before trying again.';
      } else if (rawMsg) {
        message = rawMsg;
      }
      return { status: 'error', error: message };
    } finally {
      setAuthLoading(false);
    }
  };

  const checkEmailVerificationStatus = async (): Promise<AuthActionResult> => {
    const current = auth.currentUser;
    if (!current) {
      return { status: 'error', error: 'No active account session found. Please sign in again.' };
    }
    setAuthLoading(true);
    try {
      await current.reload();
      const refreshed = auth.currentUser;
      if (refreshed && refreshed.emailVerified) {
        return await handleAuthenticatedFirebaseUser(refreshed);
      }
      return {
        status: 'needs_verification',
        error: 'Email is not verified yet. Click the link in your inbox (check spam) and try again.',
      };
    } catch (error: unknown) {
      return {
        status: 'error',
        error: error instanceof Error ? error.message : 'Could not verify status right now.',
      };
    } finally {
      setAuthLoading(false);
    }
  };

  const resendVerificationEmail = async (): Promise<{ ok: boolean; message: string }> => {
    const current = auth.currentUser;
    if (!current) {
      return { ok: false, message: 'Session expired. Please sign in again.' };
    }
    try {
      await sendEmailVerification(current);
      return {
        ok: true,
        message: `Verification email resent to ${current.email}. Check your inbox and spam folder.`,
      };
    } catch (error: unknown) {
      return {
        ok: false,
        message:
          error instanceof Error ? error.message : 'Please wait a moment before resending.',
      };
    }
  };

  const signInWithGoogle = async (): Promise<AuthActionResult> => {
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return await handleAuthenticatedFirebaseUser(result.user);
    } catch (error: unknown) {
      const rawMsg = error instanceof Error ? error.message : '';
      const message =
        rawMsg.includes('popup-closed-by-user') || rawMsg.includes('cancelled-popup-request')
          ? 'Google sign-in popup was closed before finishing. Please try again.'
          : rawMsg.includes('popup-blocked')
          ? 'Popup was blocked by your browser. Allow popups for this site or sign up with your email above.'
          : rawMsg.includes('unauthorized-domain')
          ? 'Google sign-in is not authorized on this preview domain.'
          : rawMsg.includes('network-request-failed')
          ? 'Network connection issue during Google sign-in. Please check your internet connection.'
          : rawMsg || 'Google sign-in failed. Please try again.';
      return { status: 'error', error: message };
    } finally {
      setAuthLoading(false);
    }
  };

  const completeOnboarding = async (payload: OnboardingPayload) => {
    const uid = auth.currentUser?.uid || pendingAuthDraft?.id || '';
    if (!uid) {
      throw new Error('Authenticated Firebase session required to complete profile setup.');
    }
    const baseEmail = (pendingAuthDraft?.email || auth.currentUser?.email || 'user@example.com').trim();
    const resolvedName =
      payload.name.trim() || pendingAuthDraft?.name || formatNameFromEmail(baseEmail);
    const resolvedRole = payload.targetRole || 'Full Stack Developer';

    const completedUser: UserProfile = {
      ...EMPTY_USER_PROFILE,
      id: uid,
      name: resolvedName,
      email: baseEmail,
      profession: payload.profession.trim(),
      phone: payload.phone.trim(),
      avatarUrl: payload.avatarUrl || pendingAuthDraft?.avatarUrl,
      lookingFor: payload.lookingFor,
      interests: payload.lookingFor,
      skills: payload.skills,
      targetRole: resolvedRole,
      headline: `${payload.profession.trim()} · ${resolvedRole}`,
      location: 'India',
      preferredLocations: ['Remote', 'India'],
      openToRemote: true,
      minStipend: 15000,
      college: payload.profession === 'Student' ? 'University / College' : payload.profession,
      educationLevel:
        payload.profession === 'Student'
          ? 'Undergraduate / College'
          : 'Self-Taught / Career Switcher',
      branch: resolvedRole,
      graduationYear: '2027',
      bio: `${payload.profession.trim()} looking for ${payload.lookingFor.join(', ') || 'career growth'} in ${resolvedRole}.`,
      lastLogin: new Date().toISOString(),
      onboardingCompleted: true,
    };

    if (canUseAuthenticatedFirestore(uid)) {
      await saveUserToFirestore(uid, completedUser);
      await hydrateUserFirestoreCollections(uid, completedUser);
    }

    setUser(completedUser);
    setVideoInterviewRole(resolvedRole);
    setResumeSkills(completedUser.skills.map((s) => s.name));
    setPendingAuthDraft(null);
    setNeedsOnboarding(false);
    setNeedsEmailVerification(false);
    setIsSignedIn(true);
    setActiveTab('dashboard');

    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        title: 'Profile Setup Complete!',
        message: `Welcome ${completedUser.name}! Your profile is synced to Firebase.`,
        time: 'Just now',
        read: false,
        type: 'system',
      },
      ...prev,
    ]);
  };

  const cancelOnboarding = async () => {
    setPendingAuthDraft(null);
    setNeedsOnboarding(false);
    setNeedsEmailVerification(false);
    setUnverifiedEmail('');
    setIsSignedIn(false);
    setApplications([]);
    setResumes([]);
    setJobAnalyses({});
    setInterviewHistory([]);
    setSkillGapReports([]);
    setNotifications([]);
    try {
      if (auth.currentUser) {
        await firebaseSignOut(auth);
      }
    } catch {
      // ignore
    }
  };

  const signOut = async () => {
    setIsSignedIn(false);
    setNeedsOnboarding(false);
    setNeedsEmailVerification(false);
    setUnverifiedEmail('');
    setPendingAuthDraft(null);
    setUser(EMPTY_USER_PROFILE);
    setApplications([]);
    setResumes([]);
    setJobAnalyses({});
    setInterviewHistory([]);
    setSkillGapReports([]);
    setAiRecommendations([]);
    setNotifications([]);
    setActiveTab('dashboard');
    try {
      if (auth.currentUser) {
        await firebaseSignOut(auth);
      }
    } catch {
      // ignore sign-out error
    }
  };

  const openMockInterviewStage = (stage: MockInterviewStage, role?: string) => {
    if (role) {
      setVideoInterviewRole(role);
    } else if (user.targetRole) {
      setVideoInterviewRole(user.targetRole);
    }
    setMockInterviewStage(stage);
    setActiveTab('mock-interview');
  };

  const openDirectApplication = (op: Opportunity) => {
    setAutoOpenApplyForm(true);
    setSelectedOpportunity(op);
  };

  const openLearningForSkill = (skill: string) => {
    setLearningSkillFilter(skill || 'All');
    setActiveTab('learning');
  };

  const startVideoMockInterview = (role?: string) => {
    openMockInterviewStage('interview', role);
  };

  const updateProfile = (updated: Partial<UserProfile>) => {
    setUser((prev) => {
      const next = { ...prev, ...updated };
      if (canUseAuthenticatedFirestore(next.id) && next.onboardingCompleted) {
        saveUserToFirestore(next.id, next).catch(() => {});
      }
      return next;
    });
  };

  const addSkill = (newSkill: UserSkill) => {
    setUser((prev) => {
      const exists = prev.skills.some(
        (s) => s.name.toLowerCase() === newSkill.name.toLowerCase()
      );
      const nextSkills = exists
        ? prev.skills.map((s) =>
            s.name.toLowerCase() === newSkill.name.toLowerCase() ? newSkill : s
          )
        : [...prev.skills, newSkill];
      const next = { ...prev, skills: nextSkills };
      if (canUseAuthenticatedFirestore(next.id) && next.onboardingCompleted) {
        saveUserToFirestore(next.id, next).catch(() => {});
      }
      return next;
    });
  };

  const removeSkill = (skillName: string) => {
    setUser((prev) => {
      const next = {
        ...prev,
        skills: prev.skills.filter((s) => s.name.toLowerCase() !== skillName.toLowerCase()),
      };
      if (canUseAuthenticatedFirestore(next.id) && next.onboardingCompleted) {
        saveUserToFirestore(next.id, next).catch(() => {});
      }
      return next;
    });
  };

  const uploadAndAnalyzeResume = async (options: {
    file?: File;
    resumeText?: string;
    targetRole?: string;
  }): Promise<ResumeRecord> => {
    const uid = user.id || auth.currentUser?.uid || '';
    const targetRole = (options.targetRole || user.targetRole || 'Software Engineer').trim();
    const rawText = (options.resumeText || '').trim();
    let fileName = options.file?.name || `Resume_${new Date().toISOString().split('T')[0]}.txt`;
    let fileURL = '';
    let storagePath = '';
    let fileBase64 = '';
    let mimeType = options.file?.type || 'text/plain';

    if (options.file) {
      fileBase64 = await fileToBase64(options.file);
      if (canUseAuthenticatedFirestore(uid)) {
        try {
          const uploaded = await uploadResumeToStorage(uid, options.file);
          fileURL = uploaded.fileURL;
          storagePath = uploaded.storagePath;
          fileName = uploaded.fileName;
        } catch (storageErr) {
          console.warn('Firebase Storage upload skipped/failed:', storageErr);
        }
      }
    }

    const response = await fetch('/api/ai/resume-analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resumeText: rawText,
        fileBase64,
        fileName,
        mimeType,
        targetRole,
      }),
    });
    const json = await response.json();
    if (!response.ok || !json.success || !json.data) {
      throw new Error(json.error || 'Resume analysis failed.');
    }

    const d = json.data;
    const resolvedText = String(d.extractedText || rawText || '').trim();
    const extractedSkills: string[] = Array.isArray(d.extractedSkills)
      ? d.extractedSkills.map((s: unknown) => String(s)).filter(Boolean)
      : [];
    const extractedExperience: string[] = Array.isArray(d.extractedExperience)
      ? d.extractedExperience.map((s: unknown) => String(s)).filter(Boolean)
      : [];

    const record: ResumeRecord = {
      resumeId: sanitizeFirestoreId(`res-${Date.now()}`, 'res'),
      uid,
      fileName,
      fileURL,
      storagePath,
      targetRole,
      extractedText: resolvedText,
      extractedSkills,
      extractedExperience,
      resumeScore: Number(d.atsScore || 0),
      verdict: String(d.verdict || ''),
      keyStrengths: Array.isArray(d.keyStrengths) ? d.keyStrengths.map(String) : [],
      criticalMissingKeywords: Array.isArray(d.criticalMissingKeywords)
        ? d.criticalMissingKeywords.map(String)
        : [],
      suggestions: Array.isArray(d.actionableTips) ? d.actionableTips.map(String) : [],
      improvedSummaryDraft: String(d.improvedSummaryDraft || ''),
      createdAt: new Date().toISOString(),
    };

    if (resolvedText) setResumeText(resolvedText);
    if (extractedSkills.length > 0) setResumeSkills(extractedSkills);

    setResumes((prev) => [record, ...prev]);

    if (canUseAuthenticatedFirestore(uid)) {
      await saveResumeToFirestore(uid, record, user);
      updateProfile({
        activeResumeId: record.resumeId,
        activeResumeName: record.fileName,
        activeResumeUrl: record.fileURL || '',
      });
    }

    return record;
  };

  const deleteResumeRecord = async (resumeId: string) => {
    const target = resumes.find((r) => r.resumeId === resumeId);
    setResumes((prev) => prev.filter((r) => r.resumeId !== resumeId));
    if (canUseAuthenticatedFirestore(user.id)) {
      if (target?.storagePath) {
        await deleteResumeFromStorage(target.storagePath);
      }
      await deleteResumeFromFirestore(user.id, resumeId);
      if (user.activeResumeId === resumeId) {
        updateProfile({
          activeResumeId: '',
          activeResumeName: '',
          activeResumeUrl: '',
        });
      }
    }
  };

  const saveCompletedInterviewSession = async (session: Omit<MockInterviewSession, 'uid'>) => {
    const uid = user.id || auth.currentUser?.uid || '';
    const fullSession: MockInterviewSession = {
      ...session,
      uid,
      interviewId: sanitizeFirestoreId(session.interviewId || `int-${Date.now()}`, 'int'),
      createdAt: session.createdAt || new Date().toISOString(),
    };
    setInterviewHistory((prev) => [fullSession, ...prev.filter((s) => s.interviewId !== fullSession.interviewId)]);
    if (canUseAuthenticatedFirestore(uid)) {
      await saveInterviewSessionToFirestore(uid, fullSession, user);
    }
  };

  const saveSkillGapReportFromResult = async (result: SkillGapResult, currentSkills: string[]) => {
    const uid = user.id || auth.currentUser?.uid || '';
    const missingCritical = (result.missingCriticalSkills || []).map((s) => s.name);
    const missingRecommended = (result.missingRecommendedSkills || []).map((s) => s.name);
    const missingSkills = Array.from(new Set([...missingCritical, ...missingRecommended]));
    const requiredSkills = Array.from(new Set([...(result.matchedSkills || []), ...missingSkills]));

    const report: SkillGapReport = {
      reportId: sanitizeFirestoreId(`sgr-${Date.now()}`, 'sgr'),
      uid,
      targetJobRole: result.targetRole || user.targetRole || 'Software Engineer',
      currentSkills,
      requiredSkills,
      missingSkills,
      summary: result.summary || '',
      learningRoadmap: result.actionPlan || [],
      readinessScore: result.readinessScore,
      createdAt: new Date().toISOString(),
    };

    setSkillGapReports((prev) => [report, ...prev]);
    if (canUseAuthenticatedFirestore(uid)) {
      await saveSkillGapReportToFirestore(uid, report, user);
    }
  };

  const isOpportunitySaved = (opId: string): boolean => {
    return applications.some((a) => a.opportunityId === opId);
  };

  const getOpportunityApplication = (opId: string): ApplicationItem | undefined => {
    return applications.find((a) => a.opportunityId === opId);
  };

  const buildApplicationSnapshot = (
    opportunity: Opportunity,
    status: ApplicationStatus,
    notes: string,
    id?: string,
    existingAppliedDate?: string,
    existingAppliedTimestamp?: string
  ): ApplicationItem => {
    const nowIso = new Date().toISOString();
    const today = nowIso.split('T')[0];
    return {
      id: sanitizeFirestoreId(id || `app-${Date.now()}`, 'app'),
      opportunityId: opportunity.id,
      opportunityTitle: opportunity.title,
      company: opportunity.company,
      type: opportunity.type,
      location: opportunity.location,
      stipend: opportunity.stipend,
      status,
      appliedDate: existingAppliedDate || today,
      appliedTimestamp:
        status === 'Application Submitted'
          ? existingAppliedTimestamp || nowIso
          : existingAppliedTimestamp,
      lastUpdated: today,
      notes,
      applyUrl: opportunity.applyUrl,
      sourceName: opportunity.sourceName,
      integrationType:
        opportunity.integrationCapability?.integrationMode || 'external_redirect_assisted',
      mode: opportunity.mode,
      postedDate: opportunity.postedDate,
      deadline: opportunity.deadline,
      verificationStatus: opportunity.verificationStatus,
      skillsRequired: opportunity.skillsRequired,
      description: opportunity.description.slice(0, 2400),
      eligibility: opportunity.eligibility,
      experienceLevel: opportunity.experienceLevel,
    };
  };

  const syncApplicationWithBackend = async (
    method: 'POST' | 'PATCH',
    appItem: ApplicationItem
  ) => {
    try {
      const token = await getCurrentIdToken();
      if (!token) return;
      const endpoint =
        method === 'POST'
          ? '/api/applications'
          : `/api/applications/${encodeURIComponent(appItem.id)}`;
      await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(appItem),
      });
    } catch {
      // Non-blocking audit/normalization check
    }
  };

  const saveOpportunity = (opportunity: Opportunity) => {
    const existing = applications.find((a) => a.opportunityId === opportunity.id);
    if (existing) {
      return;
    }

    const newApp = buildApplicationSnapshot(
      opportunity,
      'Saved',
      `Bookmarked from ${opportunity.sourceName} for review and application.`
    );

    setApplications((prev) => [newApp, ...prev]);

    if (canUseAuthenticatedFirestore(user.id)) {
      saveApplicationToFirestore(user.id, newApp, user).catch(() => {});
      syncApplicationWithBackend('POST', newApp);
    }

    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        title: 'Opportunity Bookmarked',
        message: `Saved "${opportunity.title}" at ${opportunity.company} to your application tracker.`,
        time: 'Just now',
        read: false,
        type: 'application',
        targetTab: 'applications',
      },
      ...prev,
    ]);
  };

  const startApplicationWorkflow = async (opportunity: Opportunity, customNotes?: string) => {
    const existing = applications.find((a) => a.opportunityId === opportunity.id);
    const noteText =
      customNotes ||
      existing?.notes ||
      `Application workflow started via ${opportunity.sourceName} official portal.`;

    const nextStatus: ApplicationStatus =
      existing &&
      ['Application Submitted', 'Under Review', 'Interview', 'Accepted'].includes(existing.status)
        ? existing.status
        : 'Application Started';

    const targetApp = buildApplicationSnapshot(
      opportunity,
      nextStatus,
      noteText,
      existing?.id,
      existing?.appliedDate,
      existing?.appliedTimestamp
    );

    setApplications((prev) => {
      if (existing) {
        return prev.map((a) => (a.id === existing.id ? { ...a, ...targetApp } : a));
      }
      return [targetApp, ...prev];
    });

    if (canUseAuthenticatedFirestore(user.id)) {
      await saveApplicationToFirestore(user.id, targetApp, user);
      await syncApplicationWithBackend(existing ? 'PATCH' : 'POST', targetApp);
    }
  };

  const confirmApplicationSubmitted = async (opportunity: Opportunity, customNotes?: string) => {
    const existing = applications.find((a) => a.opportunityId === opportunity.id);
    const noteText =
      customNotes ||
      existing?.notes ||
      `Submitted manually on ${opportunity.company} official portal (${opportunity.sourceName}).`;

    const targetApp = buildApplicationSnapshot(
      opportunity,
      'Application Submitted',
      noteText,
      existing?.id,
      existing?.appliedDate,
      new Date().toISOString()
    );

    setApplications((prev) => {
      if (existing) {
        return prev.map((a) => (a.id === existing.id ? { ...a, ...targetApp } : a));
      }
      return [targetApp, ...prev];
    });

    if (canUseAuthenticatedFirestore(user.id)) {
      await saveApplicationToFirestore(user.id, targetApp, user);
      await syncApplicationWithBackend(existing ? 'PATCH' : 'POST', targetApp);
    }

    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        title: 'Application Submitted & Tracked!',
        message: `Confirmed submission for ${opportunity.title} at ${opportunity.company}.`,
        time: 'Just now',
        read: false,
        type: 'application',
        targetTab: 'applications',
      },
      ...prev,
    ]);
  };

  const applyToOpportunity = (opportunity: Opportunity, customNotes?: string) => {
    confirmApplicationSubmitted(opportunity, customNotes).catch(() => {});
  };

  const updateApplicationStatus = (
    appId: string,
    status: ApplicationStatus,
    notes?: string,
    interviewDate?: string
  ) => {
    const normalizedStatus = normalizeApplicationStatus(status);
    let updatedItem: ApplicationItem | null = null;
    setApplications((prev) =>
      prev.map((app) => {
        if (app.id === appId) {
          updatedItem = {
            ...app,
            status: normalizedStatus,
            appliedTimestamp:
              normalizedStatus === 'Application Submitted'
                ? app.appliedTimestamp || new Date().toISOString()
                : app.appliedTimestamp,
            notes: notes !== undefined ? notes : app.notes,
            interviewDate: interviewDate !== undefined ? interviewDate : app.interviewDate,
            lastUpdated: new Date().toISOString().split('T')[0],
          };
          return updatedItem;
        }
        return app;
      })
    );

    if (updatedItem && canUseAuthenticatedFirestore(user.id)) {
      saveApplicationToFirestore(user.id, updatedItem, user).catch(() => {});
      syncApplicationWithBackend('PATCH', updatedItem);
    }
  };

  const deleteApplication = (appId: string) => {
    setApplications((prev) => prev.filter((a) => a.id !== appId));
    if (canUseAuthenticatedFirestore(user.id)) {
      deleteApplicationFromFirestore(user.id, appId).catch(() => {});
    }
  };

  const toggleEnrollResource = (resId: string) => {
    let changed: LearningResource | null = null;
    setLearningResources((prev) =>
      prev.map((res) => {
        if (res.id === resId) {
          const nextEnrolled = !res.enrolled;
          changed = {
            ...res,
            enrolled: nextEnrolled,
            completed: nextEnrolled ? res.completed : false,
          };
          return changed;
        }
        return res;
      })
    );
    if (changed && canUseAuthenticatedFirestore(user.id)) {
      const target = changed as LearningResource;
      saveLearningProgressToFirestore(
        user.id,
        {
          progressId: sanitizeFirestoreId(target.id, 'lr'),
          uid: user.id,
          resourceId: target.id,
          title: target.title,
          skillCovered: target.skillCovered,
          enrolled: target.enrolled,
          completed: target.completed,
        },
        user
      ).catch(() => {});
    }
  };

  const toggleCompleteResource = (resId: string) => {
    let changed: LearningResource | null = null;
    setLearningResources((prev) =>
      prev.map((res) => {
        if (res.id === resId) {
          const nextCompleted = !res.completed;
          if (nextCompleted) {
            addSkill({
              name: res.skillCovered,
              level: 'Intermediate',
              category: 'Backend',
            });
            setNotifications((n) => [
              {
                id: `notif-${Date.now()}`,
                title: 'Skill Mastered!',
                message: `You completed "${res.title}". Added/upgraded "${res.skillCovered}" in your profile!`,
                time: 'Just now',
                read: false,
                type: 'skill',
                targetTab: 'skills',
              },
              ...n,
            ]);
          }
          changed = {
            ...res,
            enrolled: true,
            completed: nextCompleted,
          };
          return changed;
        }
        return res;
      })
    );
    if (changed && canUseAuthenticatedFirestore(user.id)) {
      const target = changed as LearningResource;
      saveLearningProgressToFirestore(
        user.id,
        {
          progressId: sanitizeFirestoreId(target.id, 'lr'),
          uid: user.id,
          resourceId: target.id,
          title: target.title,
          skillCovered: target.skillCovered,
          enrolled: target.enrolled,
          completed: target.completed,
        },
        user
      ).catch(() => {});
    }
  };

  const markNotificationRead = (id: string) => {
    setReadNotificationIds((prev) => {
      const next = { ...prev, [id]: true };
      localStorage.setItem('youth_career_read_notifications', JSON.stringify(next));
      return next;
    });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setReadNotificationIds((prev) => {
      const next = { ...prev };
      notifications.forEach((n) => {
        next[n.id] = true;
      });
      localStorage.setItem('youth_career_read_notifications', JSON.stringify(next));
      return next;
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  useEffect(() => {
    if (!isSignedIn) return;

    const liveItems: NotificationItem[] = [];

    const activeApps = applications.filter((a) => a.status !== 'Rejected');
    if (activeApps.length > 0) {
      const appsWithDeadlines = activeApps
        .map((app) => ({
          app,
          op: opportunities.find((o) => o.id === app.opportunityId),
        }))
        .sort((a, b) => {
          const da = a.op?.deadline || a.app.deadline || '9999-12-31';
          const db = b.op?.deadline || b.app.deadline || '9999-12-31';
          return da.localeCompare(db);
        });

      const primary = appsWithDeadlines[0];
      const knownDeadline = primary.op?.deadline || primary.app.deadline;
      const deadlineText = knownDeadline
        ? `Deadline: ${knownDeadline}.`
        : 'Review your application status.';
      const deadlineId = `live-deadline-${primary.app.opportunityId}-${primary.app.status}`;
      liveItems.push({
        id: deadlineId,
        title:
          primary.app.status === 'Saved'
            ? 'Saved Role Tracker Update'
            : 'Applied Role Deadline & Status',
        message: `${primary.app.opportunityTitle} at ${primary.app.company} (${primary.app.status}) — ${deadlineText}`,
        time: 'Live update',
        read: Boolean(readNotificationIds[deadlineId]),
        type: 'application',
        targetTab: 'applications',
      });
    }

    const enrolledList = learningResources.filter((r) => r.enrolled || r.completed);
    const completedCount = learningResources.filter((r) => r.completed).length;
    const denominator = enrolledList.length > 0 ? enrolledList.length : learningResources.length;
    const pct = denominator > 0 ? Math.round((completedCount / denominator) * 100) : 0;
    const nextPendingCourse =
      enrolledList.find((r) => !r.completed) || learningResources.find((r) => !r.completed);
    const courseId = `live-course-${pct}-${completedCount}-${denominator}`;

    liveItems.push({
      id: courseId,
      title: `Course Progress: ${pct}% Complete`,
      message:
        pct >= 100
          ? `Great job completing all ${completedCount} active learning modules! Explore advanced courses to level up further.`
          : `You have completed ${pct}% of your courses (${completedCount}/${denominator}). Continue "${nextPendingCourse?.title || 'your next module'}" to earn your next skill badge!`,
      time: 'Today',
      read: Boolean(readNotificationIds[courseId]),
      type: 'skill',
      targetTab: 'learning',
    });

    const appliedIds = new Set(applications.map((a) => a.opportunityId));
    const bestUnapplied = [...opportunities]
      .filter((o) => !appliedIds.has(o.id))
      .map((o) => ({ op: o, score: calculateMatchScore(o) }))
      .sort((a, b) => b.score - a.score)[0];

    if (bestUnapplied) {
      const oppId = `live-match-${bestUnapplied.op.id}-${bestUnapplied.score}`;
      const deadlineClause = bestUnapplied.op.deadline
        ? `Apply by ${bestUnapplied.op.deadline}`
        : `Source: ${bestUnapplied.op.sourceName}`;
      liveItems.push({
        id: oppId,
        title: `Live ${bestUnapplied.score}% Skill Match`,
        message: `${bestUnapplied.op.company} is hiring for ${bestUnapplied.op.title} (${deadlineClause}).`,
        time: 'Live feed',
        read: Boolean(readNotificationIds[oppId]),
        type: 'opportunity',
        targetTab: 'opportunities',
      });
    }

    setNotifications((prev) => {
      const eventItems = prev.filter((item) => !item.id.startsWith('live-'));
      return [...liveItems, ...eventItems].slice(0, 12);
    });
  }, [
    isSignedIn,
    applications,
    learningResources,
    user.skills,
    opportunities,
    readNotificationIds,
    calculateMatchScore,
  ]);

  return (
    <AppContext.Provider
      value={{
        user,
        updateProfile,
        addSkill,
        removeSkill,
        opportunities,
        jobsLoading,
        jobsError,
        jobSources,
        jobsFetchedAt,
        refreshJobs,
        aiRecommendations,
        aiRecsLoading,
        fetchAiRecommendations,
        jobAnalyses,
        jobAnalysisLoadingId,
        analyzeJobCompatibility,
        verifyJobAvailability,
        applications,
        saveOpportunity,
        startApplicationWorkflow,
        confirmApplicationSubmitted,
        applyToOpportunity,
        updateApplicationStatus,
        deleteApplication,
        isOpportunitySaved,
        getOpportunityApplication,
        resumes,
        uploadAndAnalyzeResume,
        deleteResumeRecord,
        interviewHistory,
        saveCompletedInterviewSession,
        skillGapReports,
        saveSkillGapReportFromResult,
        learningResources,
        toggleEnrollResource,
        toggleCompleteResource,
        notifications,
        markNotificationRead,
        markAllNotificationsRead,
        activeTab,
        setActiveTab,
        selectedOpportunity,
        setSelectedOpportunity,
        autoOpenApplyForm,
        setAutoOpenApplyForm,
        openDirectApplication,
        learningSkillFilter,
        setLearningSkillFilter,
        openLearningForSkill,
        interviewTarget,
        setInterviewTarget,
        isAuthModalOpen,
        setIsAuthModalOpen,
        calculateMatchScore,
        isSignedIn,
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
        signOut,
        isVideoRoomOpen,
        setIsVideoRoomOpen,
        videoInterviewRole,
        setVideoInterviewRole,
        startVideoMockInterview,
        mockInterviewStage,
        setMockInterviewStage,
        openMockInterviewStage,
        resumeSkills,
        setResumeSkills,
        resumeText,
        setResumeText,
        searchQuery,
        setSearchQuery,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
