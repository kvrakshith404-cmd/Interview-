import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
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
} from '../types';
import {
  MOCK_OPPORTUNITIES,
  MOCK_LEARNING_RESOURCES,
} from '../data/mockData';
import {
  auth,
  googleProvider,
  loadUserFromFirestore,
  saveUserToFirestore,
} from '../lib/firebase';

const AUTH_SESSION_KEY = 'youth_career_auth_session_v2';
const ACTIVE_PROFILE_KEY = 'youth_career_user_profile_v2';
const ACCOUNTS_REGISTRY_KEY = 'youth_career_accounts_v1';
const APPLICATIONS_KEY_PREFIX = 'youth_career_applications_v2_';
const LEGACY_APPLICATIONS_KEY = 'youth_career_applications';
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
  interests: [],
  bio: '',
};

function loadAccountsMap(): Record<string, UserProfile> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_REGISTRY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return {};
}

function safeSetLocalStorage(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function saveAccountToRegistry(profile: UserProfile) {
  if (!profile.email) return;
  const key = profile.email.trim().toLowerCase();
  const accounts = loadAccountsMap();
  accounts[key] = profile;
  if (!safeSetLocalStorage(ACCOUNTS_REGISTRY_KEY, JSON.stringify(accounts))) {
    // Retry without large base64 avatar if browser storage quota is tight
    const compactProfile: UserProfile = {
      ...profile,
      avatarUrl:
        profile.avatarUrl && profile.avatarUrl.startsWith('data:')
          ? undefined
          : profile.avatarUrl,
    };
    accounts[key] = compactProfile;
    safeSetLocalStorage(ACCOUNTS_REGISTRY_KEY, JSON.stringify(accounts));
  }
}

function getAccountKey(profile?: Partial<UserProfile> | null): string {
  const email = profile?.email?.trim().toLowerCase();
  if (email) return email;
  const id = profile?.id?.trim().toLowerCase();
  return id || '';
}

function loadApplicationsForAccount(accountKey: string): ApplicationItem[] {
  if (!accountKey) return [];
  try {
    const raw = localStorage.getItem(`${APPLICATIONS_KEY_PREFIX}${accountKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ApplicationItem =>
        Boolean(item && typeof item.id === 'string' && !SEED_APPLICATION_IDS.has(item.id))
    );
  } catch {
    return [];
  }
}

function saveApplicationsForAccount(accountKey: string, items: ApplicationItem[]) {
  if (!accountKey) return;
  safeSetLocalStorage(`${APPLICATIONS_KEY_PREFIX}${accountKey}`, JSON.stringify(items));
}

function formatNameFromEmail(email: string): string {
  const localPart = email.split('@')[0] || 'Candidate';
  const cleaned = localPart.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Candidate';
  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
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
  status: 'signed_in' | 'needs_onboarding' | 'error';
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

interface AppContextType {
  user: UserProfile;
  updateProfile: (updated: Partial<UserProfile>) => void;
  addSkill: (skill: UserSkill) => void;
  removeSkill: (skillName: string) => void;
  opportunities: Opportunity[];
  applications: ApplicationItem[];
  saveOpportunity: (opportunity: Opportunity) => void;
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
  pendingAuthDraft: Partial<UserProfile> | null;
  authLoading: boolean;
  authenticateWithEmailPassword: (
    email: string,
    password: string,
    mode: 'signin' | 'signup'
  ) => AuthActionResult;
  signInWithGoogle: () => Promise<AuthActionResult>;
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
  // 1. User Profile State (no automatic dummy account login)
  const [user, setUser] = useState<UserProfile>(() => {
    const hasSession = localStorage.getItem(AUTH_SESSION_KEY) === 'true';
    const saved = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (hasSession && saved) {
      try {
        const parsed = JSON.parse(saved) as UserProfile;
        if (parsed && parsed.email && parsed.onboardingCompleted) {
          return parsed;
        }
      } catch {
        // ignore corrupted storage
      }
    }
    return EMPTY_USER_PROFILE;
  });

  const [isSignedIn, setIsSignedIn] = useState<boolean>(() => {
    const hasSession = localStorage.getItem(AUTH_SESSION_KEY) === 'true';
    const saved = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (hasSession && saved) {
      try {
        const parsed = JSON.parse(saved) as UserProfile;
        return Boolean(parsed && parsed.email && parsed.onboardingCompleted);
      } catch {
        return false;
      }
    }
    return false;
  });

  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [pendingAuthDraft, setPendingAuthDraft] = useState<Partial<UserProfile> | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  // Sync Firebase Auth session if page reloads with a signed-in Google user
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      const hasSession = localStorage.getItem(AUTH_SESSION_KEY) === 'true';
      if (!hasSession) return;
      try {
        const remote = await loadUserFromFirestore(fbUser.uid);
        if (remote && remote.onboardingCompleted) {
          setUser((prev) => ({ ...prev, ...remote }));
          setApplications(loadApplicationsForAccount(getAccountKey(remote)));
          saveAccountToRegistry(remote);
        }
      } catch {
        // local profile remains active if offline or uninitialized
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Active Tab
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // 3. Opportunities
  const [opportunities] = useState<Opportunity[]>(MOCK_OPPORTUNITIES);

  // 4. Applications (scoped per signed-in account; new accounts always start empty)
  const [applications, setApplications] = useState<ApplicationItem[]>(() => {
    try {
      localStorage.removeItem(LEGACY_APPLICATIONS_KEY);
    } catch {
      // ignore storage errors
    }
    const hasSession = localStorage.getItem(AUTH_SESSION_KEY) === 'true';
    const savedProfile = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (hasSession && savedProfile) {
      try {
        const parsed = JSON.parse(savedProfile) as UserProfile;
        if (parsed && parsed.email && parsed.onboardingCompleted) {
          return loadApplicationsForAccount(getAccountKey(parsed));
        }
      } catch {
        // ignore corrupted profile
      }
    }
    return [];
  });

  // 5. Learning Resources (preserve enrollment/completion while hydrating latest direct links)
  const [learningResources, setLearningResources] = useState<LearningResource[]>(() => {
    const saved = localStorage.getItem('youth_career_learning_resources');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const statusMap = new Map<string, { enrolled: boolean; completed: boolean }>();
          parsed.forEach((item: any) => {
            if (item && typeof item.id === 'string') {
              statusMap.set(item.id, {
                enrolled: Boolean(item.enrolled),
                completed: Boolean(item.completed),
              });
            }
          });
          return MOCK_LEARNING_RESOURCES.map((fresh) => {
            const st = statusMap.get(fresh.id);
            return st ? { ...fresh, enrolled: st.enrolled, completed: st.completed } : fresh;
          });
        }
      } catch {
        // fallback
      }
    }
    return MOCK_LEARNING_RESOURCES;
  });

  // 6. Real-Time Dynamic Notifications
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('youth_career_read_notifications');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // 7. Modals & Deep Navigation State
  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity | null>(null);
  const [autoOpenApplyForm, setAutoOpenApplyForm] = useState<boolean>(false);
  const [learningSkillFilter, setLearningSkillFilter] = useState<string>('All');
  const [interviewTarget, setInterviewTarget] = useState<Opportunity | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  // 8. Unified Mock Interview Hub
  const [isVideoRoomOpen, setIsVideoRoomOpen] = useState<boolean>(false);
  const [videoInterviewRole, setVideoInterviewRole] = useState<string>(
    user.targetRole || 'Full Stack Developer'
  );
  const [mockInterviewStage, setMockInterviewStage] = useState<MockInterviewStage>('resume');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [resumeText, setResumeText] = useState<string>(() => {
    return localStorage.getItem('youth_career_resume_text') || '';
  });
  const [resumeSkills, setResumeSkills] = useState<string[]>(() => {
    const saved = localStorage.getItem('youth_career_resume_skills');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // fallback
      }
    }
    return user.skills.map((s) => s.name);
  });

  useEffect(() => {
    if (resumeText) {
      localStorage.setItem('youth_career_resume_text', resumeText);
    }
  }, [resumeText]);

  useEffect(() => {
    localStorage.setItem('youth_career_resume_skills', JSON.stringify(resumeSkills));
  }, [resumeSkills]);

  useEffect(() => {
    if (isSignedIn && user.email) {
      localStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(user));
      saveAccountToRegistry(user);
    }
  }, [user, isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) return;
    const accountKey = getAccountKey(user);
    if (!accountKey) return;
    saveApplicationsForAccount(accountKey, applications);
  }, [applications, isSignedIn, user.email, user.id]);

  useEffect(() => {
    localStorage.setItem('youth_career_learning_resources', JSON.stringify(learningResources));
  }, [learningResources]);

  useEffect(() => {
    localStorage.setItem(AUTH_SESSION_KEY, isSignedIn ? 'true' : 'false');
  }, [isSignedIn]);

  // Auth Actions
  const authenticateWithEmailPassword = (
    email: string,
    password: string,
    mode: 'signin' | 'signup'
  ): AuthActionResult => {
    const trimmedEmail = email.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail || !emailPattern.test(trimmedEmail)) {
      return { status: 'error', error: 'Please enter a valid email address (for example, name@example.com).' };
    }

    if (!password || password.length < 6) {
      return {
        status: 'error',
        error: 'Password must be at least 6 characters long.',
      };
    }

    // Clear any lingering Firebase Auth session from a different email before email/password onboarding
    if (
      auth.currentUser &&
      auth.currentUser.email &&
      auth.currentUser.email.trim().toLowerCase() !== trimmedEmail.toLowerCase()
    ) {
      firebaseSignOut(auth).catch(() => {});
    }

    const accounts = loadAccountsMap();
    const key = trimmedEmail.toLowerCase();
    const existingAccount = accounts[key];

    if (existingAccount) {
      if (!existingAccount.password) {
        if (mode === 'signin') {
          return {
            status: 'error',
            error:
              'This email was registered with Google Sign-In. Please click "Sign in with Google" or use Sign Up to set a password.',
          };
        }
      } else if (existingAccount.password !== password) {
        return {
          status: 'error',
          error:
            mode === 'signup'
              ? 'An account with this email already exists. Please enter its password or click Sign In.'
              : 'Incorrect password for this email address.',
        };
      }

      const hydratedAccount: UserProfile = {
        ...existingAccount,
        password: existingAccount.password || password,
        skills: Array.isArray(existingAccount.skills) ? existingAccount.skills : [],
        lookingFor: Array.isArray(existingAccount.lookingFor) ? existingAccount.lookingFor : [],
      };

      if (hydratedAccount.onboardingCompleted) {
        setUser(hydratedAccount);
        setApplications(loadApplicationsForAccount(getAccountKey(hydratedAccount)));
        setVideoInterviewRole(hydratedAccount.targetRole || 'Full Stack Developer');
        setResumeSkills(hydratedAccount.skills.map((s) => s.name));
        setIsSignedIn(true);
        setNeedsOnboarding(false);
        setPendingAuthDraft(null);
        setActiveTab('dashboard');
        safeSetLocalStorage(AUTH_SESSION_KEY, 'true');
        safeSetLocalStorage(ACTIVE_PROFILE_KEY, JSON.stringify(hydratedAccount));
        setNotifications((prev) => [
          {
            id: `notif-${Date.now()}`,
            title: 'Welcome Back!',
            message: `Signed in as ${hydratedAccount.name}.`,
            time: 'Just now',
            read: false,
            type: 'system',
          },
          ...prev,
        ]);
        return { status: 'signed_in' };
      }

      setPendingAuthDraft(hydratedAccount);
      setNeedsOnboarding(true);
      setIsSignedIn(false);
      return { status: 'needs_onboarding' };
    }

    // New user (Sign Up or Sign In with a brand-new email+password proceeds to onboarding)
    const draft: Partial<UserProfile> = {
      id: `usr_${Date.now()}`,
      email: trimmedEmail,
      password,
      name: formatNameFromEmail(trimmedEmail),
      onboardingCompleted: false,
    };
    setPendingAuthDraft(draft);
    setNeedsOnboarding(true);
    setIsSignedIn(false);
    return { status: 'needs_onboarding' };
  };

  const signInWithGoogle = async (): Promise<AuthActionResult> => {
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const fbEmail = (fbUser.email || '').trim();

      let existingProfile: UserProfile | null = null;
      try {
        existingProfile = await Promise.race([
          loadUserFromFirestore(fbUser.uid),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
        ]);
      } catch {
        // Fallback to local account registry if Firestore read fails
      }

      if (!existingProfile && fbEmail) {
        const accounts = loadAccountsMap();
        existingProfile = accounts[fbEmail.toLowerCase()] || null;
      }

      if (existingProfile && existingProfile.onboardingCompleted) {
        const hydrated: UserProfile = {
          ...existingProfile,
          id: fbUser.uid,
          email: fbEmail || existingProfile.email,
          avatarUrl: existingProfile.avatarUrl || fbUser.photoURL || undefined,
          skills: Array.isArray(existingProfile.skills) ? existingProfile.skills : [],
          lookingFor: Array.isArray(existingProfile.lookingFor) ? existingProfile.lookingFor : [],
        };
        setUser(hydrated);
        setApplications(loadApplicationsForAccount(getAccountKey(hydrated)));
        saveAccountToRegistry(hydrated);
        setVideoInterviewRole(hydrated.targetRole || 'Full Stack Developer');
        setResumeSkills(hydrated.skills.map((s) => s.name));
        setIsSignedIn(true);
        setNeedsOnboarding(false);
        setPendingAuthDraft(null);
        setActiveTab('dashboard');
        safeSetLocalStorage(AUTH_SESSION_KEY, 'true');
        safeSetLocalStorage(ACTIVE_PROFILE_KEY, JSON.stringify(hydrated));
        setNotifications((prev) => [
          {
            id: `notif-${Date.now()}`,
            title: 'Signed in with Google',
            message: `Welcome back, ${hydrated.name}!`,
            time: 'Just now',
            read: false,
            type: 'system',
          },
          ...prev,
        ]);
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
    } catch (error: unknown) {
      const rawMsg = error instanceof Error ? error.message : '';
      const message = rawMsg.includes('popup-closed-by-user') || rawMsg.includes('cancelled-popup-request')
        ? 'Google sign-in popup was closed before finishing. Please try again.'
        : rawMsg.includes('popup-blocked')
        ? 'Popup was blocked by your browser. Allow popups for this site or sign up with your email and password above.'
        : rawMsg.includes('unauthorized-domain')
        ? 'Google sign-in is not authorized on this preview domain. Please sign up with your email and password above.'
        : rawMsg.includes('network-request-failed')
        ? 'Network connection issue during Google sign-in. Please check your internet or sign up with email above.'
        : rawMsg || 'Google sign-in failed. Please try signing up with email and password above.';
      return { status: 'error', error: message };
    } finally {
      setAuthLoading(false);
    }
  };

  const completeOnboarding = async (payload: OnboardingPayload) => {
    const baseEmail = (pendingAuthDraft?.email || 'user@example.com').trim();
    const resolvedName =
      payload.name.trim() || pendingAuthDraft?.name || formatNameFromEmail(baseEmail);
    const resolvedRole = payload.targetRole || 'Full Stack Developer';

    const completedUser: UserProfile = {
      ...EMPTY_USER_PROFILE,
      id: pendingAuthDraft?.id || auth.currentUser?.uid || `usr_${Date.now()}`,
      name: resolvedName,
      email: baseEmail,
      password: pendingAuthDraft?.password,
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
      onboardingCompleted: true,
    };

    saveAccountToRegistry(completedUser);
    saveApplicationsForAccount(getAccountKey(completedUser), []);
    if (!safeSetLocalStorage(ACTIVE_PROFILE_KEY, JSON.stringify(completedUser))) {
      safeSetLocalStorage(
        ACTIVE_PROFILE_KEY,
        JSON.stringify({
          ...completedUser,
          avatarUrl:
            completedUser.avatarUrl && completedUser.avatarUrl.startsWith('data:')
              ? undefined
              : completedUser.avatarUrl,
        })
      );
    }
    safeSetLocalStorage(AUTH_SESSION_KEY, 'true');

    if (auth.currentUser && auth.currentUser.uid === completedUser.id) {
      try {
        await Promise.race([
          saveUserToFirestore(auth.currentUser.uid, completedUser),
          new Promise<void>((resolve) => setTimeout(resolve, 4000)),
        ]);
      } catch {
        // Structured Firestore error already logged by handleFirestoreError
      }
    }

    setUser(completedUser);
    setApplications([]);
    setVideoInterviewRole(resolvedRole);
    setResumeSkills(completedUser.skills.map((s) => s.name));
    setPendingAuthDraft(null);
    setNeedsOnboarding(false);
    setIsSignedIn(true);
    setActiveTab('dashboard');

    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        title: 'Profile Setup Complete!',
        message: `Welcome ${completedUser.name}! Your profile is ready.`,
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
    setIsSignedIn(false);
    setApplications([]);
    setNotifications([]);
    localStorage.setItem(AUTH_SESSION_KEY, 'false');
    try {
      if (auth.currentUser) {
        await firebaseSignOut(auth);
      }
    } catch {
      // ignore
    }
  };

  const signOut = async () => {
    localStorage.setItem(AUTH_SESSION_KEY, 'false');
    localStorage.removeItem(ACTIVE_PROFILE_KEY);
    setIsSignedIn(false);
    setNeedsOnboarding(false);
    setPendingAuthDraft(null);
    setUser(EMPTY_USER_PROFILE);
    setApplications([]);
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
      saveAccountToRegistry(next);
      if (auth.currentUser && next.onboardingCompleted) {
        saveUserToFirestore(auth.currentUser.uid, next).catch(() => {});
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
      saveAccountToRegistry(next);
      if (auth.currentUser && next.onboardingCompleted) {
        saveUserToFirestore(auth.currentUser.uid, next).catch(() => {});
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
      saveAccountToRegistry(next);
      if (auth.currentUser && next.onboardingCompleted) {
        saveUserToFirestore(auth.currentUser.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const calculateMatchScore = (op: Opportunity): number => {
    if (!user.skills || user.skills.length === 0) return 40;
    const userSkillNames = new Set(user.skills.map((s) => s.name.toLowerCase()));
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

    const skillRatio =
      op.skillsRequired.length > 0 ? matchedCount / op.skillsRequired.length : 0.5;
    let score = Math.round(skillRatio * 70 + 20);

    if (
      op.mode === 'Remote' ||
      user.preferredLocations.some((loc) => op.location.toLowerCase().includes(loc.toLowerCase()))
    ) {
      score += 10;
    }

    return Math.min(98, Math.max(35, score));
  };

  const isOpportunitySaved = (opId: string): boolean => {
    return applications.some((a) => a.opportunityId === opId);
  };

  const getOpportunityApplication = (opId: string): ApplicationItem | undefined => {
    return applications.find((a) => a.opportunityId === opId);
  };

  const saveOpportunity = (opportunity: Opportunity) => {
    const existing = applications.find((a) => a.opportunityId === opportunity.id);
    if (existing) {
      return;
    }

    const newApp: ApplicationItem = {
      id: `app-${Date.now()}`,
      opportunityId: opportunity.id,
      opportunityTitle: opportunity.title,
      company: opportunity.company,
      type: opportunity.type,
      location: opportunity.location,
      stipend: opportunity.stipend,
      status: 'Saved',
      appliedDate: new Date().toISOString().split('T')[0],
      lastUpdated: new Date().toISOString().split('T')[0],
      notes: 'Bookmarked for review and resume preparation.',
    };

    setApplications((prev) => [newApp, ...prev]);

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

  const applyToOpportunity = (opportunity: Opportunity, customNotes?: string) => {
    const existingIndex = applications.findIndex((a) => a.opportunityId === opportunity.id);

    if (existingIndex >= 0) {
      const updated = [...applications];
      updated[existingIndex] = {
        ...updated[existingIndex],
        status: 'Applied',
        appliedDate: new Date().toISOString().split('T')[0],
        lastUpdated: new Date().toISOString().split('T')[0],
        notes:
          customNotes ||
          updated[existingIndex].notes ||
          'Application submitted with updated profile credentials.',
      };
      setApplications(updated);
    } else {
      const newApp: ApplicationItem = {
        id: `app-${Date.now()}`,
        opportunityId: opportunity.id,
        opportunityTitle: opportunity.title,
        company: opportunity.company,
        type: opportunity.type,
        location: opportunity.location,
        stipend: opportunity.stipend,
        status: 'Applied',
        appliedDate: new Date().toISOString().split('T')[0],
        lastUpdated: new Date().toISOString().split('T')[0],
        notes: customNotes || 'Application submitted through वृत्ति Siddhi Career Portal.',
      };
      setApplications((prev) => [newApp, ...prev]);
    }

    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        title: 'Application Submitted!',
        message: `You applied for ${opportunity.title} at ${opportunity.company}. Track your progress on the dashboard.`,
        time: 'Just now',
        read: false,
        type: 'application',
        targetTab: 'applications',
      },
      ...prev,
    ]);
  };

  const updateApplicationStatus = (
    appId: string,
    status: ApplicationStatus,
    notes?: string,
    interviewDate?: string
  ) => {
    setApplications((prev) =>
      prev.map((app) => {
        if (app.id === appId) {
          return {
            ...app,
            status,
            notes: notes !== undefined ? notes : app.notes,
            interviewDate: interviewDate !== undefined ? interviewDate : app.interviewDate,
            lastUpdated: new Date().toISOString().split('T')[0],
          };
        }
        return app;
      })
    );
  };

  const deleteApplication = (appId: string) => {
    setApplications((prev) => prev.filter((a) => a.id !== appId));
  };

  const toggleEnrollResource = (resId: string) => {
    setLearningResources((prev) =>
      prev.map((res) => {
        if (res.id === resId) {
          const nextEnrolled = !res.enrolled;
          return {
            ...res,
            enrolled: nextEnrolled,
            completed: nextEnrolled ? res.completed : false,
          };
        }
        return res;
      })
    );
  };

  const toggleCompleteResource = (resId: string) => {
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
          return {
            ...res,
            enrolled: true,
            completed: nextCompleted,
          };
        }
        return res;
      })
    );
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

  // Keep real-time deadline, course progress, and role match notifications updated live
  useEffect(() => {
    if (!isSignedIn) return;

    const liveItems: NotificationItem[] = [];

    // 1. Live Application Deadline / Interview Notification
    const activeApps = applications.filter((a) => a.status !== 'Rejected');
    if (activeApps.length > 0) {
      const appsWithDeadlines = activeApps
        .map((app) => ({
          app,
          op: opportunities.find((o) => o.id === app.opportunityId),
        }))
        .sort((a, b) => {
          const da = a.op?.deadline || '9999-12-31';
          const db = b.op?.deadline || '9999-12-31';
          return da.localeCompare(db);
        });

      const primary = appsWithDeadlines[0];
      const deadlineText = primary.op?.deadline
        ? `Deadline: ${primary.op.deadline}.`
        : 'Review your application status.';
      const deadlineId = `live-deadline-${primary.app.opportunityId}-${primary.app.status}`;
      liveItems.push({
        id: deadlineId,
        title:
          primary.app.status === 'Saved'
            ? 'Application Deadline Approaching'
            : 'Applied Role Deadline & Status',
        message: `${primary.app.opportunityTitle} at ${primary.app.company} (${primary.app.status}) — ${deadlineText}`,
        time: 'Live update',
        read: Boolean(readNotificationIds[deadlineId]),
        type: 'application',
        targetTab: 'applications',
      });
    }

    // 2. Live Course Completion Percentage Notification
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

    // 3. Real-Time Top Matching Opportunity News
    const appliedIds = new Set(applications.map((a) => a.opportunityId));
    const bestUnapplied = [...opportunities]
      .filter((o) => !appliedIds.has(o.id))
      .map((o) => ({ op: o, score: calculateMatchScore(o) }))
      .sort((a, b) => b.score - a.score)[0];

    if (bestUnapplied) {
      const oppId = `live-match-${bestUnapplied.op.id}-${bestUnapplied.score}`;
      liveItems.push({
        id: oppId,
        title: `New ${bestUnapplied.score}% Skill Match`,
        message: `${bestUnapplied.op.company} is hiring for ${bestUnapplied.op.title} (Apply by ${bestUnapplied.op.deadline}).`,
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
  }, [isSignedIn, applications, learningResources, user.skills, opportunities, readNotificationIds]);

  return (
    <AppContext.Provider
      value={{
        user,
        updateProfile,
        addSkill,
        removeSkill,
        opportunities,
        applications,
        saveOpportunity,
        applyToOpportunity,
        updateApplicationStatus,
        deleteApplication,
        isOpportunitySaved,
        getOpportunityApplication,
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
        pendingAuthDraft,
        authLoading,
        authenticateWithEmailPassword,
        signInWithGoogle,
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
