export type OpportunityType =
  | 'Internship'
  | 'Full-Time Job'
  | 'Apprenticeship'
  | 'Contract / Part-Time'
  | 'Skill Training Program';

export type WorkMode = 'Remote' | 'On-site' | 'Hybrid';
export type ApplicationStatus =
  | 'Saved'
  | 'Application Started'
  | 'Application Submitted'
  | 'Under Review'
  | 'Interview'
  | 'Rejected'
  | 'Accepted';

export type ExperienceLevel =
  | 'Internship / Student'
  | 'Entry-Level / Fresher'
  | 'Mid-Level'
  | 'Senior'
  | 'Not Specified';

export type VerificationStatus =
  | 'live_ats'
  | 'verified_active'
  | 'link_reachable'
  | 'unverified'
  | 'host_check_blocked'
  | 'possibly_closed';

export type MockInterviewDifficulty = 'Beginner' | 'Intermediate' | 'Hard';

export interface UserSkill {
  name: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  category: 'Frontend' | 'Backend' | 'Database' | 'DevOps' | 'AI & ML' | 'Mobile' | 'Tools' | 'Core CS';
}

export interface WorkExperienceItem {
  id: string;
  role: string;
  company: string;
  duration: string;
  description: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  techStack: string;
  link?: string;
  description: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  profession?: string;
  phone?: string;
  lookingFor?: string[];
  onboardingCompleted?: boolean;
  headline?: string; // LinkedIn style headline
  avatarUrl?: string;
  bannerUrl?: string;
  institutionId?: string; // Student ID, Roll No, or USN (optional)
  college: string; // University, College, School, or Bootcamp/Self-Taught
  educationLevel: 'Undergraduate / College' | 'Diploma / Polytechnic' | 'Postgraduate' | 'High School' | 'Self-Taught / Career Switcher';
  branch: string; // Field of study / major
  graduationYear: string;
  targetRole: string;
  location: string;
  preferredLocations: string[];
  openToRemote: boolean;
  minStipend: number;
  skills: UserSkill[];
  workExperience?: WorkExperienceItem[];
  projects?: ProjectItem[];
  activeResumeId?: string;
  activeResumeName?: string;
  activeResumeUrl?: string;
  lastLogin?: string;
  interests: string[];
  bio: string;
  githubUrl?: string;
  linkedinUrl?: string;
}

export interface ResumeRecord {
  resumeId: string;
  uid: string;
  fileName: string;
  fileURL?: string;
  storagePath?: string;
  targetRole?: string;
  extractedText?: string;
  extractedSkills: string[];
  extractedExperience?: string[];
  resumeScore: number;
  verdict?: string;
  keyStrengths?: string[];
  criticalMissingKeywords?: string[];
  suggestions: string[];
  improvedSummaryDraft?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MockInterviewAnswerScore {
  questionIndex: number;
  questionType?: string;
  score: number;
  relevance?: number;
  technicalAccuracy?: number;
  completeness?: number;
  communicationClarity?: number;
}

export interface MockInterviewSession {
  interviewId: string;
  uid: string;
  jobRole: string;
  difficulty: MockInterviewDifficulty;
  questions: string[];
  answers: string[];
  individualScores: MockInterviewAnswerScore[];
  totalScore: number;
  feedback: string;
  createdAt?: string;
}

export interface SkillGapRoadmapItem {
  step: number;
  week: string;
  focus: string;
  action: string;
}

export interface SkillGapReport {
  reportId: string;
  uid: string;
  targetJobRole: string;
  currentSkills: string[];
  requiredSkills: string[];
  missingSkills: string[];
  summary?: string;
  learningRoadmap: SkillGapRoadmapItem[];
  readinessScore: number;
  createdAt?: string;
}

export interface LearningProgressRecord {
  progressId: string;
  uid: string;
  resourceId: string;
  title: string;
  skillCovered: string;
  enrolled: boolean;
  completed: boolean;
  updatedAt?: string;
}

export type MockInterviewStage = 'resume' | 'aptitude' | 'coding' | 'interview';

export interface AptitudeQuestion {
  id: string;
  category: 'Quantitative' | 'Logical Reasoning' | 'Verbal Ability';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CodingTestCase {
  input: string;
  expectedOutput: string;
}

export interface CodingProblem {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Logic';
  description: string;
  constraints: string[];
  examples: Array<{ input: string; output: string; explanation?: string }>;
  testCases: CodingTestCase[];
  starterCode: Record<'Python' | 'JavaScript' | 'Java' | 'C++', string>;
}

export interface CodingTestCaseResult {
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
}

export interface CodingEvaluationResult {
  compiled: boolean;
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  stdout: string;
  errorMessage?: string;
  testResults: CodingTestCaseResult[];
  complexity: string;
  feedback: string;
}

export interface VideoMockQuestion {
  id: string;
  type:
    | 'Self Introduction'
    | 'Resume Deep-Dive'
    | 'Technical Viva'
    | 'System Architecture'
    | 'Coding Logic'
    | 'Behavioral HR'
    | 'HR Closing & Fit';
  question: string;
  contextHint: string;
  expectedKeywords: string[];
  durationSeconds: number;
}

export interface VideoAnswerEvaluation {
  score: number;
  confidenceRating: string;
  relevance?: number;
  technicalAccuracy: number;
  completeness?: number;
  communicationClarity: number;
  positiveFeedback: string;
  areasForImprovement: string;
  recommendedAnswerAddition: string;
}

export interface OpportunityIntegrationCapability {
  supportsDirectApi: boolean;
  prefillSupported: boolean;
  integrationMode: 'ats_board_redirect' | 'external_redirect_assisted';
  portalHost: string;
  capabilityNote: string;
}

export interface Opportunity {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  logoBg: string;
  type: OpportunityType;
  roleCategory?: string;
  experienceLevel?: ExperienceLevel;
  mode: WorkMode;
  location: string;
  city: string;
  state: string;
  isIndiaPriority?: boolean;
  stipend: string;
  stipendNumeric: number;
  duration: string;
  deadline: string; // ISO YYYY-MM-DD or '' if omitted by source
  postedDate: string; // ISO YYYY-MM-DD or '' if omitted
  industry: string;
  skillsRequired: string[];
  description: string;
  responsibilities: string[];
  eligibility: string;
  perks: string[];
  providerType: 'Industry' | 'Company ATS' | 'Startup' | 'MNC' | 'Remote Tech' | 'Job Board';
  applyUrl: string;
  sourceName: string;
  sourceUrl?: string;
  verificationStatus: VerificationStatus;
  verificationNote: string;
  fetchedAt?: string;
  isFeatured?: boolean;
  integrationCapability?: OpportunityIntegrationCapability;
}

export interface JobSourceStatus {
  id: string;
  name: string;
  status: 'ok' | 'unconfigured' | 'error';
  count: number;
  docsUrl: string;
  message?: string;
}

export interface AIJobRecommendation {
  id: string;
  matchScore: number;
  reason: string;
  matchedSkills?: string[];
  missingSkills?: string[];
}

export interface AIJobMatchAnalysis {
  jobId: string;
  jobTitle: string;
  company: string;
  sourceName: string;
  applyUrl: string;
  compatibilityScore: number;
  summary: string;
  whyMatch: string;
  matchedSkills: string[];
  missingSkills: string[];
  resumeTailoringTips: string[];
  analyzedAt: string;
}

export interface ApplicationItem {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  company: string;
  type: OpportunityType;
  location: string;
  stipend: string;
  status: ApplicationStatus;
  appliedDate: string;
  appliedTimestamp?: string;
  lastUpdated: string;
  notes: string;
  interviewDate?: string;
  applyUrl?: string;
  sourceName?: string;
  integrationType?: string;
  mode?: WorkMode;
  postedDate?: string;
  deadline?: string;
  verificationStatus?: VerificationStatus;
  skillsRequired?: string[];
  description?: string;
  eligibility?: string;
  experienceLevel?: ExperienceLevel;
}

export interface LearningResource {
  id: string;
  title: string;
  provider: 'NPTEL / Swayam' | 'Coursera' | 'freeCodeCamp' | 'MIT OCW' | 'YouTube / Open Source' | 'Google Cloud';
  skillCovered: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  duration: string;
  url: string;
  videoUrl?: string;
  isFree: boolean;
  rating: number;
  certificateOffered: boolean;
  enrolled: boolean;
  completed: boolean;
}

export interface SkillGapCriticalItem {
  name: string;
  reason: string;
  difficulty: string;
  estimatedHours: number;
}

export interface SkillGapActionPlanStep {
  step: number;
  week: string;
  focus: string;
  action: string;
}

export interface SkillGapResult {
  targetRole: string;
  readinessScore: number;
  summary: string;
  matchedSkills: string[];
  missingCriticalSkills: SkillGapCriticalItem[];
  missingRecommendedSkills: SkillGapCriticalItem[];
  actionPlan: SkillGapActionPlanStep[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'application' | 'opportunity' | 'skill' | 'system';
  targetTab?: string;
}
