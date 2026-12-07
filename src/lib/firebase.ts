import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserProfile, UserSkill } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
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

function sanitizeSkillsForFirestore(skills: UserSkill[] | undefined): UserSkill[] {
  if (!Array.isArray(skills)) return [];
  return skills.slice(0, 40).map((skill) => ({
    name: clampString(skill.name, 60) || 'Skill',
    level: skill.level || 'Intermediate',
    category: skill.category || 'Frontend',
  }));
}

function sanitizeLookingForForFirestore(items: string[] | undefined): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => clampString(item, 80))
    .filter(Boolean)
    .slice(0, 10);
}

export async function loadUserFromFirestore(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: uid,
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
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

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
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, commonFields);
    } else {
      await setDoc(ref, {
        uid,
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
