import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  AIJobMatchAnalysis,
  ApplicationItem,
  ApplicationStatus,
  ExperienceLevel,
  LearningProgressRecord,
  MockInterviewDifficulty,
  MockInterviewSession,
  OpportunityType,
  ProjectItem,
  ResumeRecord,
  SkillGapReport,
  UserProfile,
  UserSkill,
  VerificationStatus,
  WorkExperienceItem,
  WorkMode,
} from '../shared/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

function clampString(value: string | undefined, maxLen: number): string {
  return (value || '').trim().slice(0, maxLen);
}

export function sanitizeFirestoreId(rawId: string | undefined, fallbackPrefix = 'item'): string {
  const cleaned = (rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

export function normalizeApplicationStatus(raw: string | undefined): ApplicationStatus {
  const s = String(raw || '').trim();
  if (s === 'Applied') return 'Application Submitted';
  if (s === 'Interview Scheduled') return 'Interview';
  if (s === 'Offer Received') return 'Accepted';
  if (
    s === 'Saved' ||
    s === 'Application Started' ||
    s === 'Application Submitted' ||
    s === 'Under Review' ||
    s === 'Interview' ||
    s === 'Rejected' ||
    s === 'Accepted'
  ) {
    return s;
  }
  return 'Saved';
}

function clampStringList(
  items: string[] | undefined,
  maxItems: number,
  maxItemLen: number
): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => clampString(String(item || ''), maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function sanitizeSkillsForFirestore(skills: UserSkill[] | undefined): UserSkill[] {
  if (!Array.isArray(skills)) return [];
  return skills.slice(0, 40).map((skill) => ({
    name: clampString(skill.name, 60) || 'Skill',
    level: skill.level || 'Intermediate',
    category: skill.category || 'Frontend',
  }));
}

function sanitizeWorkExperienceForFirestore(items: WorkExperienceItem[] | undefined): WorkExperienceItem[] {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 20).map((item, idx) => ({
    id: sanitizeFirestoreId(item.id, `exp-${idx}`),
    role: clampString(item.role, 120),
    company: clampString(item.company, 120),
    duration: clampString(item.duration, 60),
    description: clampString(item.description, 500),
  }));
}

function sanitizeProjectsForFirestore(items: ProjectItem[] | undefined): ProjectItem[] {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 20).map((item, idx) => ({
    id: sanitizeFirestoreId(item.id, `proj-${idx}`),
    title: clampString(item.title, 120),
    techStack: clampString(item.techStack, 160),
    link: clampString(item.link, 300),
    description: clampString(item.description, 500),
  }));
}

function sanitizeLookingForForFirestore(items: string[] | undefined): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => clampString(item, 80))
    .filter(Boolean)
    .slice(0, 10);
}

export function canUseAuthenticatedFirestore(uid?: string | null): boolean {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) return false;
  if (uid && current.uid !== uid) return false;
  return true;
}

export async function getCurrentIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function uploadResumeToStorage(
  uid: string,
  file: File
): Promise<{ fileURL: string; storagePath: string; fileName: string }> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeFileName = (file.name || 'resume.pdf').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120);
  const storagePath = `resumes/${safeUid}/${Date.now()}_${safeFileName}`;
  const fileRef = storageRef(storage, storagePath);
  await uploadBytes(fileRef, file, {
    contentType: file.type || 'application/octet-stream',
  });
  const fileURL = await getDownloadURL(fileRef);
  return { fileURL, storagePath, fileName: file.name || safeFileName };
}

export async function deleteResumeFromStorage(storagePath: string): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(storageRef(storage, storagePath));
  } catch {
    // Ignore missing object cleanup errors
  }
}

export async function loadUserFromFirestore(uid: string): Promise<UserProfile | null> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: safeUid,
      name: String(data.name || ''),
      email: String(data.email || ''),
      profession: typeof data.profession === 'string' ? data.profession : '',
      phone: typeof data.phone === 'string' ? data.phone : '',
      avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
      headline: typeof data.headline === 'string' ? data.headline : '',
      targetRole: typeof data.targetRole === 'string' ? data.targetRole : 'Full Stack Developer',
      location: typeof data.location === 'string' ? data.location : '',
      college: typeof data.college === 'string' ? data.college : '',
      educationLevel:
        (data.educationLevel as UserProfile['educationLevel']) || 'Undergraduate / College',
      branch: typeof data.branch === 'string' ? data.branch : '',
      graduationYear: typeof data.graduationYear === 'string' ? data.graduationYear : '2027',
      bio: typeof data.bio === 'string' ? data.bio : '',
      githubUrl: typeof data.githubUrl === 'string' ? data.githubUrl : '',
      linkedinUrl: typeof data.linkedinUrl === 'string' ? data.linkedinUrl : '',
      lookingFor: Array.isArray(data.lookingFor) ? data.lookingFor : [],
      skills: Array.isArray(data.skills) ? data.skills : [],
      workExperience: Array.isArray(data.workExperience) ? data.workExperience : [],
      projects: Array.isArray(data.projects) ? data.projects : [],
      activeResumeId: typeof data.activeResumeId === 'string' ? data.activeResumeId : '',
      activeResumeName: typeof data.activeResumeName === 'string' ? data.activeResumeName : '',
      activeResumeUrl: typeof data.activeResumeUrl === 'string' ? data.activeResumeUrl : '',
      lastLogin: typeof data.lastLogin === 'string' ? data.lastLogin : '',
      onboardingCompleted: Boolean(data.onboardingCompleted),
      preferredLocations: ['Remote'],
      openToRemote: true,
      minStipend: 15000,
      interests: Array.isArray(data.lookingFor) ? data.lookingFor : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserToFirestore(uid: string, profile: UserProfile): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);

  const sanitizedAvatar = clampString(profile.avatarUrl, 200000);
  const commonFields = {
    name: clampString(profile.name, 120) || 'Account Holder',
    email: clampString(profile.email, 200) || 'user@example.com',
    profession: clampString(profile.profession, 100),
    phone: clampString(profile.phone, 32),
    avatarUrl: sanitizedAvatar,
    headline: clampString(profile.headline, 200),
    targetRole: clampString(profile.targetRole, 120),
    location: clampString(profile.location, 120),
    college: clampString(profile.college, 160),
    educationLevel: clampString(profile.educationLevel, 80),
    branch: clampString(profile.branch, 120),
    graduationYear: clampString(profile.graduationYear, 16),
    bio: clampString(profile.bio, 1000),
    githubUrl: clampString(profile.githubUrl, 300),
    linkedinUrl: clampString(profile.linkedinUrl, 300),
    lookingFor: sanitizeLookingForForFirestore(profile.lookingFor),
    skills: sanitizeSkillsForFirestore(profile.skills),
    workExperience: sanitizeWorkExperienceForFirestore(profile.workExperience),
    projects: sanitizeProjectsForFirestore(profile.projects),
    activeResumeId: clampString(profile.activeResumeId, 128),
    activeResumeName: clampString(profile.activeResumeName, 200),
    activeResumeUrl: clampString(profile.activeResumeUrl, 1000),
    lastLogin: clampString(profile.lastLogin, 64) || new Date().toISOString(),
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, commonFields);
    } else {
      await setDoc(ref, {
        uid: safeUid,
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function ensureParentUserExists(uid: string, fallbackProfile?: UserProfile): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) return;
  const authUser = auth.currentUser;
  const seedProfile: UserProfile = fallbackProfile || {
    id: uid,
    name: authUser?.displayName || 'Account Holder',
    email: authUser?.email || 'user@example.com',
    profession: 'Candidate',
    college: '',
    educationLevel: 'Undergraduate / College',
    branch: '',
    graduationYear: '2027',
    targetRole: 'Full Stack Developer',
    location: 'India',
    preferredLocations: ['Remote'],
    openToRemote: true,
    minStipend: 0,
    skills: [],
    interests: [],
    lookingFor: [],
    bio: '',
    onboardingCompleted: true,
  };
  await saveUserToFirestore(uid, seedProfile);
}

export async function loadResumesFromFirestore(uid: string): Promise<ResumeRecord[]> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `users/${safeUid}/resumes`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'resumes'),
      where('uid', '==', safeUid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          resumeId: String(data.resumeId || d.id),
          uid: safeUid,
          fileName: String(data.fileName || 'Resume'),
          fileURL: typeof data.fileURL === 'string' ? data.fileURL : '',
          storagePath: typeof data.storagePath === 'string' ? data.storagePath : '',
          targetRole: typeof data.targetRole === 'string' ? data.targetRole : '',
          extractedText: typeof data.extractedText === 'string' ? data.extractedText : '',
          extractedSkills: Array.isArray(data.extractedSkills)
            ? data.extractedSkills.map((s) => String(s))
            : [],
          extractedExperience: Array.isArray(data.extractedExperience)
            ? data.extractedExperience.map((s) => String(s))
            : [],
          resumeScore: Number(data.resumeScore || 0),
          verdict: typeof data.verdict === 'string' ? data.verdict : '',
          keyStrengths: Array.isArray(data.keyStrengths)
            ? data.keyStrengths.map((s) => String(s))
            : [],
          criticalMissingKeywords: Array.isArray(data.criticalMissingKeywords)
            ? data.criticalMissingKeywords.map((s) => String(s))
            : [],
          suggestions: Array.isArray(data.suggestions)
            ? data.suggestions.map((s) => String(s))
            : [],
          improvedSummaryDraft:
            typeof data.improvedSummaryDraft === 'string' ? data.improvedSummaryDraft : '',
          createdAt:
            data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : undefined,
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveResumeToFirestore(
  uid: string,
  record: ResumeRecord,
  fallbackProfile?: UserProfile
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeResumeId = sanitizeFirestoreId(record.resumeId, 'res');
  const path = `users/${safeUid}/resumes/${safeResumeId}`;
  const ref = doc(db, 'users', safeUid, 'resumes', safeResumeId);

  const mutableFields = {
    fileName: clampString(record.fileName, 200) || 'Resume.pdf',
    fileURL: clampString(record.fileURL, 1000),
    storagePath: clampString(record.storagePath, 300),
    targetRole: clampString(record.targetRole, 120),
    extractedText: clampString(record.extractedText, 12000),
    extractedSkills: clampStringList(record.extractedSkills, 40, 60),
    extractedExperience: clampStringList(record.extractedExperience, 20, 300),
    resumeScore: Math.min(100, Math.max(0, Math.round(Number(record.resumeScore) || 0))),
    verdict: clampString(record.verdict, 250),
    keyStrengths: clampStringList(record.keyStrengths, 10, 300),
    criticalMissingKeywords: clampStringList(record.criticalMissingKeywords, 20, 80),
    suggestions: clampStringList(record.suggestions, 15, 300),
    improvedSummaryDraft: clampString(record.improvedSummaryDraft, 1200),
    updatedAt: serverTimestamp(),
  };

  try {
    await ensureParentUserExists(safeUid, fallbackProfile);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        resumeId: safeResumeId,
        uid: safeUid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteResumeFromFirestore(uid: string, resumeId: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeResumeId = sanitizeFirestoreId(resumeId, 'res');
  const path = `users/${safeUid}/resumes/${safeResumeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'resumes', safeResumeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadApplicationsFromFirestore(uid: string): Promise<ApplicationItem[]> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `users/${safeUid}/applications`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'applications'),
      where('uid', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: ApplicationItem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        opportunityId: String(data.opportunityId || ''),
        opportunityTitle: String(data.opportunityTitle || ''),
        company: String(data.company || ''),
        type: (data.type as OpportunityType) || 'Full-Time Job',
        location: typeof data.location === 'string' ? data.location : '',
        stipend: typeof data.stipend === 'string' ? data.stipend : '',
        status: normalizeApplicationStatus(typeof data.status === 'string' ? data.status : undefined),
        appliedDate: typeof data.appliedDate === 'string' ? data.appliedDate : '',
        appliedTimestamp: typeof data.appliedTimestamp === 'string' ? data.appliedTimestamp : undefined,
        lastUpdated: typeof data.lastUpdated === 'string' ? data.lastUpdated : '',
        notes: typeof data.notes === 'string' ? data.notes : '',
        interviewDate: typeof data.interviewDate === 'string' && data.interviewDate ? data.interviewDate : undefined,
        applyUrl: typeof data.applyUrl === 'string' ? data.applyUrl : undefined,
        sourceName: typeof data.sourceName === 'string' ? data.sourceName : undefined,
        integrationType: typeof data.integrationType === 'string' ? data.integrationType : undefined,
        mode: typeof data.mode === 'string' ? (data.mode as WorkMode) : undefined,
        postedDate: typeof data.postedDate === 'string' ? data.postedDate : undefined,
        deadline: typeof data.deadline === 'string' ? data.deadline : undefined,
        verificationStatus:
          typeof data.verificationStatus === 'string'
            ? (data.verificationStatus as VerificationStatus)
            : undefined,
        skillsRequired: Array.isArray(data.skillsRequired)
          ? data.skillsRequired.map((s) => String(s))
          : undefined,
        description: typeof data.description === 'string' ? data.description : undefined,
        eligibility: typeof data.eligibility === 'string' ? data.eligibility : undefined,
        experienceLevel:
          typeof data.experienceLevel === 'string'
            ? (data.experienceLevel as ExperienceLevel)
            : undefined,
      };
    });
    return items.sort((a, b) => (b.lastUpdated || '').localeCompare(a.lastUpdated || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveApplicationToFirestore(
  uid: string,
  appItem: ApplicationItem,
  fallbackProfile?: UserProfile
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeAppId = sanitizeFirestoreId(appItem.id, 'app');
  const path = `users/${safeUid}/applications/${safeAppId}`;
  const ref = doc(db, 'users', safeUid, 'applications', safeAppId);

  const mutableFields = {
    opportunityTitle: clampString(appItem.opportunityTitle, 200) || 'Opportunity',
    company: clampString(appItem.company, 160) || 'Company',
    type: clampString(appItem.type, 60) || 'Full-Time Job',
    location: clampString(appItem.location, 180),
    stipend: clampString(appItem.stipend, 120),
    status: normalizeApplicationStatus(appItem.status),
    appliedDate: clampString(appItem.appliedDate, 32),
    appliedTimestamp: clampString(appItem.appliedTimestamp, 64),
    lastUpdated: clampString(appItem.lastUpdated, 32),
    notes: clampString(appItem.notes, 1500),
    interviewDate: clampString(appItem.interviewDate, 64),
    applyUrl: clampString(appItem.applyUrl, 500),
    sourceName: clampString(appItem.sourceName, 120),
    integrationType: clampString(appItem.integrationType, 80),
    mode: clampString(appItem.mode, 32),
    postedDate: clampString(appItem.postedDate, 32),
    deadline: clampString(appItem.deadline, 32),
    verificationStatus: clampString(appItem.verificationStatus, 40),
    skillsRequired: clampStringList(appItem.skillsRequired, 20, 60),
    description: clampString(appItem.description, 2500),
    eligibility: clampString(appItem.eligibility, 300),
    experienceLevel: clampString(appItem.experienceLevel, 60),
    updatedAt: serverTimestamp(),
  };

  try {
    await ensureParentUserExists(safeUid, fallbackProfile);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        id: safeAppId,
        uid: safeUid,
        opportunityId: clampString(appItem.opportunityId, 128) || safeAppId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteApplicationFromFirestore(uid: string, appId: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeAppId = sanitizeFirestoreId(appId, 'app');
  const path = `users/${safeUid}/applications/${safeAppId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'applications', safeAppId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadJobAnalysesFromFirestore(
  uid: string
): Promise<Record<string, AIJobMatchAnalysis>> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `users/${safeUid}/jobAnalyses`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'jobAnalyses'),
      where('uid', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    const map: Record<string, AIJobMatchAnalysis> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      const jobId = String(data.jobId || d.id);
      map[jobId] = {
        jobId,
        jobTitle: String(data.jobTitle || ''),
        company: String(data.company || ''),
        sourceName: String(data.sourceName || ''),
        applyUrl: String(data.applyUrl || ''),
        compatibilityScore: Number(data.compatibilityScore || 0),
        summary: String(data.summary || ''),
        whyMatch: String(data.whyMatch || ''),
        matchedSkills: Array.isArray(data.matchedSkills)
          ? data.matchedSkills.map((s) => String(s))
          : [],
        missingSkills: Array.isArray(data.missingSkills)
          ? data.missingSkills.map((s) => String(s))
          : [],
        resumeTailoringTips: Array.isArray(data.resumeTailoringTips)
          ? data.resumeTailoringTips.map((s) => String(s))
          : [],
        analyzedAt: String(data.analyzedAt || ''),
      };
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveJobAnalysisToFirestore(
  uid: string,
  analysis: AIJobMatchAnalysis,
  fallbackProfile?: UserProfile
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeJobId = sanitizeFirestoreId(analysis.jobId, 'job');
  const path = `users/${safeUid}/jobAnalyses/${safeJobId}`;
  const ref = doc(db, 'users', safeUid, 'jobAnalyses', safeJobId);

  const mutableFields = {
    jobTitle: clampString(analysis.jobTitle, 200) || 'Role',
    company: clampString(analysis.company, 160) || 'Company',
    sourceName: clampString(analysis.sourceName, 120),
    applyUrl: clampString(analysis.applyUrl, 500),
    compatibilityScore: Math.min(100, Math.max(0, Math.round(Number(analysis.compatibilityScore) || 0))),
    summary: clampString(analysis.summary, 800),
    whyMatch: clampString(analysis.whyMatch, 1000) || 'Analyzed against your skills and resume.',
    matchedSkills: clampStringList(analysis.matchedSkills, 20, 60),
    missingSkills: clampStringList(analysis.missingSkills, 20, 60),
    resumeTailoringTips: clampStringList(analysis.resumeTailoringTips, 10, 300),
    analyzedAt: clampString(analysis.analyzedAt, 64) || new Date().toISOString(),
    updatedAt: serverTimestamp(),
  };

  try {
    await ensureParentUserExists(safeUid, fallbackProfile);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        uid: safeUid,
        jobId: safeJobId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadInterviewSessionsFromFirestore(uid: string): Promise<MockInterviewSession[]> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `users/${safeUid}/mockInterviews`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'mockInterviews'),
      where('uid', '==', safeUid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const diff = String(data.difficulty || 'Intermediate');
        const safeDifficulty: MockInterviewDifficulty =
          diff === 'Beginner' || diff === 'Intermediate' || diff === 'Hard'
            ? diff
            : 'Intermediate';
        return {
          interviewId: String(data.interviewId || d.id),
          uid: safeUid,
          jobRole: String(data.jobRole || 'Software Engineer'),
          difficulty: safeDifficulty,
          questions: Array.isArray(data.questions) ? data.questions.map((x) => String(x)) : [],
          answers: Array.isArray(data.answers) ? data.answers.map((x) => String(x)) : [],
          individualScores: Array.isArray(data.individualScores) ? data.individualScores : [],
          totalScore: Number(data.totalScore || 0),
          feedback: String(data.feedback || ''),
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : undefined,
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveInterviewSessionToFirestore(
  uid: string,
  session: MockInterviewSession,
  fallbackProfile?: UserProfile
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeInterviewId = sanitizeFirestoreId(session.interviewId, 'int');
  const path = `users/${safeUid}/mockInterviews/${safeInterviewId}`;
  const ref = doc(db, 'users', safeUid, 'mockInterviews', safeInterviewId);

  const safeDifficulty: MockInterviewDifficulty =
    session.difficulty === 'Beginner' || session.difficulty === 'Hard'
      ? session.difficulty
      : 'Intermediate';

  const mutableFields = {
    jobRole: clampString(session.jobRole, 160) || 'Software Engineer',
    difficulty: safeDifficulty,
    questions: clampStringList(session.questions, 12, 500),
    answers: clampStringList(session.answers, 12, 2000),
    individualScores: Array.isArray(session.individualScores)
      ? session.individualScores.slice(0, 12)
      : [],
    totalScore: Math.min(100, Math.max(0, Math.round(Number(session.totalScore) || 0))),
    feedback: clampString(session.feedback, 2000),
    updatedAt: serverTimestamp(),
  };

  try {
    await ensureParentUserExists(safeUid, fallbackProfile);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        interviewId: safeInterviewId,
        uid: safeUid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadSkillGapReportsFromFirestore(uid: string): Promise<SkillGapReport[]> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `users/${safeUid}/skillGapReports`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'skillGapReports'),
      where('uid', '==', safeUid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          reportId: String(data.reportId || d.id),
          uid: safeUid,
          targetJobRole: String(data.targetJobRole || ''),
          currentSkills: Array.isArray(data.currentSkills)
            ? data.currentSkills.map((s) => String(s))
            : [],
          requiredSkills: Array.isArray(data.requiredSkills)
            ? data.requiredSkills.map((s) => String(s))
            : [],
          missingSkills: Array.isArray(data.missingSkills)
            ? data.missingSkills.map((s) => String(s))
            : [],
          summary: typeof data.summary === 'string' ? data.summary : '',
          learningRoadmap: Array.isArray(data.learningRoadmap) ? data.learningRoadmap : [],
          readinessScore: Number(data.readinessScore || 0),
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : undefined,
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSkillGapReportToFirestore(
  uid: string,
  report: SkillGapReport,
  fallbackProfile?: UserProfile
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeReportId = sanitizeFirestoreId(report.reportId, 'sgr');
  const path = `users/${safeUid}/skillGapReports/${safeReportId}`;
  const ref = doc(db, 'users', safeUid, 'skillGapReports', safeReportId);

  const mutableFields = {
    targetJobRole: clampString(report.targetJobRole, 160) || 'Software Engineer',
    currentSkills: clampStringList(report.currentSkills, 40, 60),
    requiredSkills: clampStringList(report.requiredSkills, 40, 60),
    missingSkills: clampStringList(report.missingSkills, 40, 60),
    summary: clampString(report.summary, 1000),
    learningRoadmap: Array.isArray(report.learningRoadmap)
      ? report.learningRoadmap.slice(0, 10)
      : [],
    readinessScore: Math.min(100, Math.max(0, Math.round(Number(report.readinessScore) || 0))),
    updatedAt: serverTimestamp(),
  };

  try {
    await ensureParentUserExists(safeUid, fallbackProfile);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        reportId: safeReportId,
        uid: safeUid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadLearningProgressFromFirestore(
  uid: string
): Promise<Record<string, LearningProgressRecord>> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `users/${safeUid}/learningProgress`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'learningProgress'),
      where('uid', '==', safeUid),
      limit(60)
    );
    const snap = await getDocs(q);
    const map: Record<string, LearningProgressRecord> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      const resourceId = String(data.resourceId || d.id);
      map[resourceId] = {
        progressId: String(data.progressId || d.id),
        uid: safeUid,
        resourceId,
        title: String(data.title || ''),
        skillCovered: String(data.skillCovered || ''),
        enrolled: Boolean(data.enrolled),
        completed: Boolean(data.completed),
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : undefined,
      };
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLearningProgressToFirestore(
  uid: string,
  record: LearningProgressRecord,
  fallbackProfile?: UserProfile
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const safeProgressId = sanitizeFirestoreId(record.progressId || record.resourceId, 'lr');
  const path = `users/${safeUid}/learningProgress/${safeProgressId}`;
  const ref = doc(db, 'users', safeUid, 'learningProgress', safeProgressId);

  const mutableFields = {
    title: clampString(record.title, 200) || 'Learning Module',
    skillCovered: clampString(record.skillCovered, 80) || 'Skill',
    enrolled: Boolean(record.enrolled),
    completed: Boolean(record.completed),
    updatedAt: serverTimestamp(),
  };

  try {
    await ensureParentUserExists(safeUid, fallbackProfile);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        progressId: safeProgressId,
        uid: safeUid,
        resourceId: clampString(record.resourceId, 128) || safeProgressId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
