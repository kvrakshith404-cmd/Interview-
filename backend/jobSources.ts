import type {
  ExperienceLevel,
  JobSourceStatus,
  Opportunity,
  OpportunityType,
  VerificationStatus,
  WorkMode,
} from '../shared/types';

interface CachedFeed {
  jobs: Opportunity[];
  sources: JobSourceStatus[];
  fetchedAt: string;
  expiresAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const FORCE_REFRESH_COOLDOWN_MS = 30 * 1000; // 30 seconds
let feedCache: CachedFeed | null = null;
let lastForcedRefreshAt = 0;

const LOGO_COLORS = [
  'bg-blue-600',
  'bg-emerald-600',
  'bg-indigo-600',
  'bg-violet-600',
  'bg-cyan-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-teal-600',
];

function pickLogoColor(company: string): string {
  let hash = 0;
  for (let i = 0; i < company.length; i++) {
    hash = (hash * 31 + company.charCodeAt(i)) >>> 0;
  }
  return LOGO_COLORS[hash % LOGO_COLORS.length];
}

function makeSafeId(sourcePrefix: string, rawId: string | number): string {
  const cleaned = `${sourcePrefix}-${String(rawId)}`
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned.slice(0, 120) || `${sourcePrefix}-${Date.now()}`;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&ndash;/gi, '-')
    .replace(/&mdash;/gi, '—')
    .replace(/&bull;/gi, '•')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 65535 ? String.fromCharCode(code) : ' ';
    });
}

function stripHtml(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  // Decode double-encoded entities first (e.g., Greenhouse returns &lt;p&gt; entities)
  const decodedFirst = decodeHtmlEntities(raw);
  const withoutScripts = decodedFirst
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const withBreaks = withoutScripts
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n');
  const stripped = withBreaks.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function toIsoDate(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'number') {
    const ms = value > 1e12 ? value : value * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0];
  }
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

function isExpiredDate(isoDate: string): boolean {
  if (!isoDate) return false;
  const expiryMs = Date.parse(`${isoDate}T23:59:59Z`);
  if (Number.isNaN(expiryMs)) return false;
  return expiryMs < Date.now();
}

const KNOWN_SKILLS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'React', pattern: /\breact(?:\.js|js)?\b/i },
  { label: 'TypeScript', pattern: /\btypescript\b/i },
  { label: 'JavaScript', pattern: /\bjavascript\b|\becmascript\b/i },
  { label: 'Next.js', pattern: /\bnext\.?js\b/i },
  { label: 'Angular', pattern: /\bangular\b/i },
  { label: 'Vue.js', pattern: /\bvue(?:\.js)?\b/i },
  { label: 'Node.js', pattern: /\bnode\.?js\b/i },
  { label: 'Express', pattern: /\bexpress\.?js\b/i },
  { label: 'Python', pattern: /\bpython\b/i },
  { label: 'Java', pattern: /\bjava\b(?!script)/i },
  { label: 'C++', pattern: /\bc\+\+\b/i },
  { label: 'Go', pattern: /\bgolang\b|\bgo\s+(?:programming|developer|engineer)\b/i },
  { label: 'SQL', pattern: /\bsql\b|\bmysql\b|\bpostgres(?:ql)?\b/i },
  { label: 'MongoDB', pattern: /\bmongodb\b/i },
  { label: 'Redis', pattern: /\bredis\b/i },
  { label: 'Docker', pattern: /\bdocker\b/i },
  { label: 'Kubernetes', pattern: /\bkubernetes\b|\bk8s\b/i },
  { label: 'AWS', pattern: /\baws\b|\bamazon web services\b/i },
  { label: 'Azure', pattern: /\bazure\b/i },
  { label: 'GCP', pattern: /\bgcp\b|\bgoogle cloud\b/i },
  { label: 'Linux', pattern: /\blinux\b/i },
  { label: 'Git', pattern: /\bgit\b|\bgithub\b|\bgitlab\b/i },
  { label: 'REST APIs', pattern: /\brest(?:ful)?\s*apis?\b/i },
  { label: 'GraphQL', pattern: /\bgraphql\b/i },
  { label: 'Tailwind CSS', pattern: /\btailwind\b/i },
  { label: 'HTML & CSS', pattern: /\bhtml5?\b|\bcss3?\b/i },
  { label: 'Flutter', pattern: /\bflutter\b|\bdart\b/i },
  { label: 'React Native', pattern: /\breact native\b/i },
  { label: 'Kotlin', pattern: /\bkotlin\b/i },
  { label: 'Swift', pattern: /\bswift\b|\bios\b/i },
  { label: 'Machine Learning', pattern: /\bmachine learning\b|\bdeep learning\b/i },
  { label: 'PyTorch', pattern: /\bpytorch\b/i },
  { label: 'TensorFlow', pattern: /\btensorflow\b/i },
  { label: 'Pandas', pattern: /\bpandas\b|\bnumpy\b/i },
  { label: 'Data Structures', pattern: /\bdata structures\b|\balgorithms\b/i },
  { label: 'Figma', pattern: /\bfigma\b/i },
  { label: 'UI/UX', pattern: /\bui\/ux\b|\buser experience\b|\bproduct design\b/i },
  { label: 'CI/CD', pattern: /\bci\/cd\b|\bgithub actions\b|\bjenkins\b/i },
  { label: 'Terraform', pattern: /\bterraform\b/i },
  { label: 'Firebase', pattern: /\bfirebase\b/i },
  { label: 'Cybersecurity', pattern: /\bcybersecurity\b|\bsecurity operations\b|\bappsec\b/i },
  { label: 'Spark', pattern: /\bapache spark\b|\bpyspark\b/i },
];

const IGNORED_GENERIC_TAGS = new Set([
  'remote',
  'full-time',
  'full_time',
  'part-time',
  'part_time',
  'contract',
  'intern',
  'internship',
  'india',
  'worldwide',
  'anywhere',
  'tech',
  'programming',
  'software',
  'engineering',
  'engineer',
  'developer',
  'senior',
  'junior',
  'entry',
  'mid',
  'all',
  'other',
  'german',
  'english',
]);

function extractTechSkills(title: string, description: string, rawTags: string[] = []): string[] {
  const combined = `${title}\n${description.slice(0, 3500)}`;
  const found = new Set<string>();

  for (const tag of rawTags) {
    const clean = String(tag || '').replace(/[-_]+/g, ' ').trim();
    if (!clean || clean.length < 2 || clean.length > 28) continue;
    if (IGNORED_GENERIC_TAGS.has(clean.toLowerCase())) continue;
    found.add(clean);
  }

  for (const item of KNOWN_SKILLS) {
    if (item.pattern.test(combined)) {
      found.add(item.label);
    }
  }

  return Array.from(found).slice(0, 10);
}

function classifyOpportunityType(
  title: string,
  employmentType = '',
  tags: string[] = []
): OpportunityType {
  const haystack = `${title} ${employmentType} ${tags.join(' ')}`.toLowerCase();
  if (/\b(intern|internship|trainee|co-op|summer analyst|student)\b/i.test(haystack)) {
    return 'Internship';
  }
  if (/\bapprentice(?:ship)?\b/i.test(haystack)) {
    return 'Apprenticeship';
  }
  if (/\b(contract|freelance|part[- ]time)\b/i.test(haystack)) {
    return 'Contract / Part-Time';
  }
  return 'Full-Time Job';
}

function classifyRoleCategory(title: string, tags: string[] = [], department = ''): string {
  const text = `${title} ${tags.join(' ')} ${department}`.toLowerCase();
  if (/\b(ui\/ux|ux|ui designer|product design|figma|graphic)\b/i.test(text)) {
    return 'UI/UX & Product';
  }
  if (/\b(data scien|machine learning|ml|ai |artificial intelligence|analytics|analyst|nlp|llm|data engineer)\b/i.test(text)) {
    return 'Data & AI/ML';
  }
  if (/\b(devops|sre|site reliability|cloud|kubernetes|infrastructure|platform engineer|sysadmin)\b/i.test(text)) {
    return 'DevOps & Cloud';
  }
  if (/\b(flutter|react native|android|ios|mobile)\b/i.test(text)) {
    return 'Mobile';
  }
  if (/\b(security|cyber|appsec|infosec|qa|quality assurance|sdet|test engineer|automation test)\b/i.test(text)) {
    return 'QA & Security';
  }
  if (/\b(full[- ]?stack)\b/i.test(text)) {
    return 'Full Stack';
  }
  if (/\b(front[- ]?end|react|angular|vue|web developer)\b/i.test(text)) {
    return 'Frontend';
  }
  if (/\b(back[- ]?end|node|golang|java developer|python developer|api|microservices|distributed)\b/i.test(text)) {
    return 'Backend';
  }
  if (/\b(software|sde|engineer|developer|programmer|tech)\b/i.test(text)) {
    return 'Software Engineering';
  }
  return 'Product & Tech Ops';
}

function classifyExperienceLevel(
  title: string,
  seniority = '',
  description = ''
): ExperienceLevel {
  const titleLower = `${title} ${seniority}`.toLowerCase();
  if (/\b(intern|internship|trainee|student|co-op)\b/i.test(titleLower)) {
    return 'Internship / Student';
  }
  if (/\b(junior|jr\.?|entry[- ]?level|fresher|associate|graduate|new grad|sde[- ]?1|level 1)\b/i.test(titleLower)) {
    return 'Entry-Level / Fresher';
  }
  if (/\b(senior|sr\.?|staff|principal|lead|architect|manager|director|vp|head of|iii|sde[- ]?3)\b/i.test(titleLower)) {
    return 'Senior';
  }
  if (/\b(mid[- ]?level|intermediate|sde[- ]?2|ii)\b/i.test(titleLower)) {
    return 'Mid-Level';
  }
  const expMatch = description.match(/(\d+)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i);
  if (expMatch) {
    const yrs = Number(expMatch[1]);
    if (yrs <= 1) return 'Entry-Level / Fresher';
    if (yrs <= 4) return 'Mid-Level';
    return 'Senior';
  }
  return 'Not Specified';
}

function classifyWorkMode(
  remoteFlag: boolean | undefined,
  workplaceType: string | undefined,
  location: string,
  title: string
): WorkMode {
  const combined = `${workplaceType || ''} ${location} ${title}`.toLowerCase();
  if (/\bhybrid\b/i.test(combined)) return 'Hybrid';
  if (
    remoteFlag === true ||
    /\b(remote|work from home|wfh|worldwide|anywhere|distributed|virtual)\b/i.test(combined)
  ) {
    return 'Remote';
  }
  return 'On-site';
}

function isIndiaLocation(location: string): boolean {
  return /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|ncr|noida|gurgaon|gurugram|chennai|kolkata|ahmedabad|kochi|mangalore|coimbatore|jaipur|chandigarh|indore|surat|karnataka|maharashtra|telangana|tamil nadu)\b/i.test(
    location
  );
}

function isIndiaOrRemoteAccessible(location: string, mode: WorkMode): boolean {
  if (isIndiaLocation(location)) return true;
  const lower = location.toLowerCase();
  if (
    mode === 'Remote' &&
    /\b(worldwide|anywhere|global|remote|apac|asia|english|everywhere)\b/i.test(lower)
  ) {
    return true;
  }
  if (mode === 'Remote' && (!lower || lower === 'remote')) return true;
  return false;
}

function extractEligibilityLine(description: string, expLevel: ExperienceLevel): string {
  const lines = description
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 20 && l.length < 240);
  const expLine = lines.find((l) =>
    /\b(years?|experience|bachelor|degree|student|graduate|proficient|required|qualification|eligibility)\b/i.test(l)
  );
  if (expLine) return expLine;
  if (expLevel !== 'Not Specified') {
    return `Level: ${expLevel} (refer to full posting for exact eligibility)`;
  }
  return 'Refer to original employer posting for full eligibility criteria.';
}

function extractBullets(description: string): string[] {
  const lines = description
    .split('\n')
    .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
    .filter((l) => l.length >= 25 && l.length <= 220);
  return lines.slice(0, 4);
}

function extractCityAndState(location: string, mode: WorkMode): { city: string; state: string } {
  const clean = location.split(',')[0]?.trim() || (mode === 'Remote' ? 'Remote' : 'Unspecified');
  const statePart = location.split(',')[1]?.trim() || (isIndiaLocation(location) ? 'India' : 'Global');
  return { city: clean, state: statePart };
}

function computePriorityScore(op: Opportunity): number {
  let score = 0;
  if (isIndiaLocation(op.location)) score += 60;
  else if (op.mode === 'Remote' && /worldwide|anywhere|apac|india|remote/i.test(op.location)) score += 35;

  if (op.type === 'Internship') score += 28;
  else if (op.experienceLevel === 'Entry-Level / Fresher' || op.experienceLevel === 'Internship / Student') score += 20;

  if (op.verificationStatus === 'live_ats' || op.verificationStatus === 'verified_active') score += 12;

  if (op.postedDate) {
    const daysOld = Math.max(0, (Date.now() - Date.parse(op.postedDate)) / (1000 * 60 * 60 * 24));
    if (daysOld <= 3) score += 18;
    else if (daysOld <= 7) score += 12;
    else if (daysOld <= 14) score += 6;
  }
  return score;
}

function formatCurrencyRange(min: number | null | undefined, max: number | null | undefined, currency: string | null | undefined, period?: string): { label: string; numeric: number } {
  const cur = (currency || '').toUpperCase();
  const prefix = cur === 'INR' || cur === '₹' ? '₹' : cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : cur ? `${cur} ` : '$';
  const suffix = period ? ` / ${period}` : '';
  if (min && max && min > 0 && max >= min) {
    return {
      label: `${prefix}${Math.round(min).toLocaleString()} - ${prefix}${Math.round(max).toLocaleString()}${suffix}`,
      numeric: Math.round(max),
    };
  }
  if (min && min > 0) {
    return { label: `${prefix}${Math.round(min).toLocaleString()}+${suffix}`, numeric: Math.round(min) };
  }
  if (max && max > 0) {
    return { label: `Up to ${prefix}${Math.round(max).toLocaleString()}${suffix}`, numeric: Math.round(max) };
  }
  return { label: 'Not disclosed by employer', numeric: 0 };
}

function parseSalaryText(rawSalary: string | undefined | null): { label: string; numeric: number } {
  const clean = String(rawSalary || '').trim();
  if (!clean) return { label: 'Not disclosed by employer', numeric: 0 };
  const match = clean.match(/(\d[\d,]*)/);
  const num = match ? Number(match[1].replace(/,/g, '')) : 0;
  return { label: clean, numeric: Number.isFinite(num) ? num : 0 };
}

async function fetchWithTimeout(url: string, timeoutMs = 7500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'VrittiSiddhiCareerFinder/1.0',
        Accept: 'application/json',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

// 1. Adzuna India API (https://developer.adzuna.com/)
async function fetchAdzunaIndia(queryHint?: string): Promise<{ jobs: Opportunity[]; status: JobSourceStatus }> {
  const docsUrl = 'https://developer.adzuna.com/docs/search';
  const appId = process.env.ADZUNA_APP_ID?.trim();
  const appKey = process.env.ADZUNA_APP_KEY?.trim();
  if (!appId || !appKey) {
    return {
      jobs: [],
      status: {
        id: 'adzuna',
        name: 'Adzuna India API',
        status: 'unconfigured',
        count: 0,
        docsUrl,
        message: 'Set ADZUNA_APP_ID and ADZUNA_APP_KEY in Secrets to enable Adzuna India results.',
      },
    };
  }

  try {
    const what = encodeURIComponent(queryHint?.trim() || 'software developer intern');
    const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${encodeURIComponent(
      appId
    )}&app_key=${encodeURIComponent(appKey)}&results_per_page=25&what=${what}&sort_by=date&content-type=application/json`;

    const res = await fetchWithTimeout(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json: any = await res.json();
    const list: any[] = Array.isArray(json?.results) ? json.results : [];
    const nowIso = new Date().toISOString();

    const jobs: Opportunity[] = [];
    for (const item of list) {
      const applyUrl = sanitizeHttpUrl(item.redirect_url);
      if (!applyUrl) continue;
      const title = String(item.title || '').replace(/<\/?[^>]+>/g, '').trim();
      const company = String(item.company?.display_name || '').trim();
      if (!title || !company) continue;

      const description = stripHtml(item.description);
      const location = String(item.location?.display_name || 'India').trim();
      const mode = classifyWorkMode(undefined, undefined, location, `${title} ${description}`);
      const type = classifyOpportunityType(title, item.contract_time || '', [item.category?.label || '']);
      const experienceLevel = classifyExperienceLevel(title, '', description);
      const salary = formatCurrencyRange(item.salary_min, item.salary_max, 'INR', 'year');
      const postedDate = toIsoDate(item.created);
      const { city, state } = extractCityAndState(location, mode);

      jobs.push({
        id: makeSafeId('adzuna', item.id || title),
        title,
        company,
        logoBg: pickLogoColor(company),
        type,
        roleCategory: classifyRoleCategory(title, [], item.category?.label || ''),
        experienceLevel,
        mode,
        location,
        city,
        state,
        isIndiaPriority: true,
        stipend: salary.label,
        stipendNumeric: salary.numeric,
        duration: type === 'Internship' ? 'Internship' : 'Full-Time / Permanent',
        deadline: '',
        postedDate,
        industry: item.category?.label || 'Technology',
        skillsRequired: extractTechSkills(title, description),
        description: description || 'Open original Adzuna listing to view full role details.',
        responsibilities: extractBullets(description),
        eligibility: extractEligibilityLine(description, experienceLevel),
        perks: ['Source: Adzuna India'],
        providerType: 'Job Board',
        applyUrl,
        sourceName: 'Adzuna India',
        sourceUrl: 'https://www.adzuna.in/',
        verificationStatus: 'unverified',
        verificationNote: 'Fetched live from Adzuna India; employer availability not verified.',
        fetchedAt: nowIso,
      });
    }

    return {
      jobs,
      status: { id: 'adzuna', name: 'Adzuna India API', status: 'ok', count: jobs.length, docsUrl },
    };
  } catch (err: any) {
    return {
      jobs: [],
      status: {
        id: 'adzuna',
        name: 'Adzuna India API',
        status: 'error',
        count: 0,
        docsUrl,
        message: err?.message || 'Request failed',
      },
    };
  }
}

// 2. Greenhouse Public Career Boards (Razorpay, Groww)
async function fetchGreenhouseBoard(
  boardSlug: string,
  companyDisplayName: string,
  careersUrl: string
): Promise<{ jobs: Opportunity[]; status: JobSourceStatus }> {
  const docsUrl = 'https://developers.greenhouse.io/job-board.html';
  const id = `gh-${boardSlug}`;
  try {
    const res = await fetchWithTimeout(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardSlug)}/jobs?content=true`
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: any = await res.json();
    const list: any[] = Array.isArray(json?.jobs) ? json.jobs : [];
    const nowIso = new Date().toISOString();

    const jobs: Opportunity[] = [];
    for (const item of list) {
      const applyUrl = sanitizeHttpUrl(item.absolute_url);
      if (!applyUrl) continue;
      const title = String(item.title || '').trim();
      if (!title) continue;

      const description = stripHtml(item.content);
      const location = String(item.location?.name || 'India').trim();
      const mode = classifyWorkMode(undefined, undefined, location, `${title} ${description.slice(0, 400)}`);
      const dept = Array.isArray(item.departments)
        ? item.departments.map((d: any) => d?.name).filter(Boolean).join(', ')
        : '';
      const type = classifyOpportunityType(title, '', dept ? [dept] : []);
      const experienceLevel = classifyExperienceLevel(title, '', description);
      const { city, state } = extractCityAndState(location, mode);

      jobs.push({
        id: makeSafeId(id, item.id || title),
        title,
        company: companyDisplayName,
        logoBg: pickLogoColor(companyDisplayName),
        type,
        roleCategory: classifyRoleCategory(title, [], dept),
        experienceLevel,
        mode,
        location,
        city,
        state,
        isIndiaPriority: isIndiaOrRemoteAccessible(location, mode),
        stipend: 'Not disclosed by employer',
        stipendNumeric: 0,
        duration: type === 'Internship' ? 'Internship' : 'Full-Time',
        deadline: '',
        postedDate: toIsoDate(item.updated_at || item.first_published),
        industry: dept || 'Technology & Fintech',
        skillsRequired: extractTechSkills(title, description, dept ? [dept] : []),
        description: description || `Official career posting at ${companyDisplayName}.`,
        responsibilities: extractBullets(description),
        eligibility: extractEligibilityLine(description, experienceLevel),
        perks: ['Direct Company Career Portal'],
        providerType: 'Company ATS',
        applyUrl,
        sourceName: `${companyDisplayName} Careers (Greenhouse)`,
        sourceUrl: careersUrl,
        verificationStatus: 'live_ats',
        verificationNote: `Fetched live from ${companyDisplayName} official Greenhouse ATS.`,
        fetchedAt: nowIso,
      });
    }

    return {
      jobs,
      status: {
        id,
        name: `${companyDisplayName} Careers (Greenhouse)`,
        status: 'ok',
        count: jobs.length,
        docsUrl,
      },
    };
  } catch (err: any) {
    return {
      jobs: [],
      status: {
        id,
        name: `${companyDisplayName} Careers (Greenhouse)`,
        status: 'error',
        count: 0,
        docsUrl,
        message: err?.message || 'Request failed',
      },
    };
  }
}

// 3. Lever Public Postings Boards (Meesho, CRED)
async function fetchLeverBoard(
  siteSlug: string,
  companyDisplayName: string,
  careersUrl: string
): Promise<{ jobs: Opportunity[]; status: JobSourceStatus }> {
  const docsUrl = 'https://github.com/lever/postings-api';
  const id = `lever-${siteSlug}`;
  try {
    const res = await fetchWithTimeout(
      `https://api.lever.co/v0/postings/${encodeURIComponent(siteSlug)}?mode=json`
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const list: any[] = await res.json();
    if (!Array.isArray(list)) throw new Error('Invalid Lever response');
    const nowIso = new Date().toISOString();

    const jobs: Opportunity[] = [];
    for (const item of list) {
      const applyUrl = sanitizeHttpUrl(item.applyUrl || item.hostedUrl);
      if (!applyUrl) continue;
      const title = String(item.text || '').trim();
      if (!title) continue;

      const listBullets: string[] = Array.isArray(item.lists)
        ? item.lists.flatMap((l: any) =>
            stripHtml(l?.content || '')
              .split('\n')
              .map((s) => s.trim())
              .filter((s) => s.length > 20)
          )
        : [];
      const description =
        String(item.descriptionPlain || '').trim() ||
        stripHtml(item.description) ||
        listBullets.join('\n');
      const location = String(
        item.categories?.location || item.country || 'India'
      ).trim();
      const commitment = String(item.categories?.commitment || '').trim();
      const dept = String(item.categories?.department || item.categories?.team || '').trim();
      const mode = classifyWorkMode(undefined, item.workplaceType, location, title);
      const type = classifyOpportunityType(title, commitment, dept ? [dept] : []);
      const experienceLevel = classifyExperienceLevel(title, '', description);
      const { city, state } = extractCityAndState(location, mode);

      jobs.push({
        id: makeSafeId(id, item.id || title),
        title,
        company: companyDisplayName,
        logoBg: pickLogoColor(companyDisplayName),
        type,
        roleCategory: classifyRoleCategory(title, [], dept),
        experienceLevel,
        mode,
        location,
        city,
        state,
        isIndiaPriority: isIndiaOrRemoteAccessible(location, mode),
        stipend: 'Not disclosed by employer',
        stipendNumeric: 0,
        duration: commitment || (type === 'Internship' ? 'Internship' : 'Full-Time'),
        deadline: '',
        postedDate: toIsoDate(item.createdAt),
        industry: dept || 'Technology',
        skillsRequired: extractTechSkills(title, `${description}\n${listBullets.join('\n')}`),
        description: description || `Official career opening at ${companyDisplayName}.`,
        responsibilities:
          listBullets.length > 0 ? listBullets.slice(0, 4) : extractBullets(description),
        eligibility: extractEligibilityLine(description, experienceLevel),
        perks: ['Direct Company Career Portal'],
        providerType: 'Company ATS',
        applyUrl,
        sourceName: `${companyDisplayName} Careers (Lever)`,
        sourceUrl: careersUrl,
        verificationStatus: 'live_ats',
        verificationNote: `Fetched live from ${companyDisplayName} official Lever ATS.`,
        fetchedAt: nowIso,
      });
    }

    return {
      jobs,
      status: {
        id,
        name: `${companyDisplayName} Careers (Lever)`,
        status: 'ok',
        count: jobs.length,
        docsUrl,
      },
    };
  } catch (err: any) {
    return {
      jobs: [],
      status: {
        id,
        name: `${companyDisplayName} Careers (Lever)`,
        status: 'error',
        count: 0,
        docsUrl,
        message: err?.message || 'Request failed',
      },
    };
  }
}

// 4. Remotive API (https://remotive.com/api-documentation)
async function fetchRemotive(): Promise<{ jobs: Opportunity[]; status: JobSourceStatus }> {
  const docsUrl = 'https://remotive.com/api-documentation';
  try {
    const [devRes, internRes] = await Promise.allSettled([
      fetchWithTimeout('https://remotive.com/api/remote-jobs?category=software-dev&limit=25'),
      fetchWithTimeout('https://remotive.com/api/remote-jobs?search=intern&limit=15'),
    ]);

    const rawJobs: any[] = [];
    for (const r of [devRes, internRes]) {
      if (r.status === 'fulfilled' && r.value.ok) {
        const json: any = await r.value.json();
        if (Array.isArray(json?.jobs)) rawJobs.push(...json.jobs);
      }
    }
    if (rawJobs.length === 0) {
      throw new Error('No listings returned from Remotive');
    }

    const nowIso = new Date().toISOString();
    const seen = new Set<string>();
    const jobs: Opportunity[] = [];

    for (const item of rawJobs) {
      const uid = String(item.id || item.url || '');
      if (!uid || seen.has(uid)) continue;
      seen.add(uid);

      const applyUrl = sanitizeHttpUrl(item.url);
      if (!applyUrl) continue;
      const title = String(item.title || '').trim();
      const company = String(item.company_name || '').trim();
      if (!title || !company) continue;

      const description = stripHtml(item.description);
      const location = String(item.candidate_required_location || 'Remote / Worldwide').trim();
      const mode: WorkMode = 'Remote';
      const tags: string[] = Array.isArray(item.tags) ? item.tags : [];
      const type = classifyOpportunityType(title, item.job_type || '', tags);
      const experienceLevel = classifyExperienceLevel(title, '', description);
      const salary = parseSalaryText(item.salary);
      const { city, state } = extractCityAndState(location, mode);

      jobs.push({
        id: makeSafeId('remotive', item.id || title),
        title,
        company,
        companyLogo: sanitizeHttpUrl(item.company_logo_url || item.company_logo) || undefined,
        logoBg: pickLogoColor(company),
        type,
        roleCategory: classifyRoleCategory(title, tags, item.category || ''),
        experienceLevel,
        mode,
        location: location || 'Worldwide Remote',
        city,
        state,
        isIndiaPriority: isIndiaOrRemoteAccessible(location, mode),
        stipend: salary.label,
        stipendNumeric: salary.numeric,
        duration: item.job_type ? String(item.job_type).replace(/_/g, ' ') : 'Remote',
        deadline: '',
        postedDate: toIsoDate(item.publication_date),
        industry: item.category || 'Software Development',
        skillsRequired: extractTechSkills(title, description, tags),
        description: description || 'Visit Remotive posting for complete description.',
        responsibilities: extractBullets(description),
        eligibility: extractEligibilityLine(description, experienceLevel),
        perks: ['Remote Role', 'Source: Remotive'],
        providerType: 'Remote Tech',
        applyUrl,
        sourceName: 'Remotive',
        sourceUrl: 'https://remotive.com/',
        verificationStatus: 'unverified',
        verificationNote: 'Fetched live from Remotive; active close status not verified by source.',
        fetchedAt: nowIso,
      });
    }

    return {
      jobs,
      status: { id: 'remotive', name: 'Remotive Public API', status: 'ok', count: jobs.length, docsUrl },
    };
  } catch (err: any) {
    return {
      jobs: [],
      status: {
        id: 'remotive',
        name: 'Remotive Public API',
        status: 'error',
        count: 0,
        docsUrl,
        message: err?.message || 'Request failed',
      },
    };
  }
}

// 5. Arbeitnow Job Board API (https://www.arbeitnow.com/api/job-board-api)
async function fetchArbeitnow(): Promise<{ jobs: Opportunity[]; status: JobSourceStatus }> {
  const docsUrl = 'https://www.arbeitnow.com/api/job-board-api';
  try {
    const res = await fetchWithTimeout('https://www.arbeitnow.com/api/job-board-api');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: any = await res.json();
    const list: any[] = Array.isArray(json?.data) ? json.data : [];
    const nowIso = new Date().toISOString();

    const jobs: Opportunity[] = [];
    for (const item of list.slice(0, 35)) {
      const applyUrl = sanitizeHttpUrl(item.url);
      if (!applyUrl) continue;
      const title = String(item.title || '').trim();
      const company = String(item.company_name || '').trim();
      if (!title || !company) continue;

      const description = stripHtml(item.description);
      const tags: string[] = Array.isArray(item.tags) ? item.tags : [];
      const jobTypes: string[] = Array.isArray(item.job_types) ? item.job_types : [];
      const location = String(item.location || (item.remote ? 'Remote' : 'Europe / Remote')).trim();
      const mode = classifyWorkMode(Boolean(item.remote), undefined, location, title);
      const type = classifyOpportunityType(title, jobTypes.join(' '), tags);
      const experienceLevel = classifyExperienceLevel(title, jobTypes.join(' '), description);
      const { city, state } = extractCityAndState(location, mode);

      jobs.push({
        id: makeSafeId('arbeitnow', item.slug || title),
        title,
        company,
        logoBg: pickLogoColor(company),
        type,
        roleCategory: classifyRoleCategory(title, tags),
        experienceLevel,
        mode,
        location: item.remote && !/remote/i.test(location) ? `${location} (Remote)` : location,
        city,
        state,
        isIndiaPriority: isIndiaOrRemoteAccessible(location, mode),
        stipend: 'Not disclosed by employer',
        stipendNumeric: 0,
        duration: jobTypes[0] || (type === 'Internship' ? 'Internship' : 'Full-Time'),
        deadline: '',
        postedDate: toIsoDate(item.created_at),
        industry: tags[0] || 'Technology',
        skillsRequired: extractTechSkills(title, description, tags),
        description: description || 'Open listing on Arbeitnow to read full details.',
        responsibilities: extractBullets(description),
        eligibility: extractEligibilityLine(description, experienceLevel),
        perks: ['Source: Arbeitnow'],
        providerType: 'Job Board',
        applyUrl,
        sourceName: 'Arbeitnow',
        sourceUrl: 'https://www.arbeitnow.com/',
        verificationStatus: 'unverified',
        verificationNote: 'Fetched live from Arbeitnow; active status not verified by source.',
        fetchedAt: nowIso,
      });
    }

    return {
      jobs,
      status: { id: 'arbeitnow', name: 'Arbeitnow Job API', status: 'ok', count: jobs.length, docsUrl },
    };
  } catch (err: any) {
    return {
      jobs: [],
      status: {
        id: 'arbeitnow',
        name: 'Arbeitnow Job API',
        status: 'error',
        count: 0,
        docsUrl,
        message: err?.message || 'Request failed',
      },
    };
  }
}

// 6. Jobicy Remote Jobs API (https://jobicy.com/jobs-rss-feed / https://jobi.cy/apidocs)
async function fetchJobicy(): Promise<{ jobs: Opportunity[]; status: JobSourceStatus }> {
  const docsUrl = 'https://jobicy.com/jobs-rss-feed';
  try {
    const [indiaRes, globalRes] = await Promise.allSettled([
      fetchWithTimeout('https://jobicy.com/api/v2/remote-jobs?count=25&geo=india'),
      fetchWithTimeout('https://jobicy.com/api/v2/remote-jobs?count=25&geo=anywhere'),
    ]);

    const rawJobs: any[] = [];
    for (const r of [indiaRes, globalRes]) {
      if (r.status === 'fulfilled' && r.value.ok) {
        const json: any = await r.value.json();
        if (Array.isArray(json?.jobs)) rawJobs.push(...json.jobs);
      }
    }
    if (rawJobs.length === 0) throw new Error('No listings returned from Jobicy');

    const nowIso = new Date().toISOString();
    const seen = new Set<string>();
    const jobs: Opportunity[] = [];

    for (const item of rawJobs) {
      const uid = String(item.id || item.url || '');
      if (!uid || seen.has(uid)) continue;
      seen.add(uid);

      const applyUrl = sanitizeHttpUrl(item.url);
      if (!applyUrl) continue;
      const title = decodeHtmlEntities(String(item.jobTitle || '')).trim();
      const company = decodeHtmlEntities(String(item.companyName || '')).trim();
      if (!title || !company) continue;

      const deadline = toIsoDate(item.expiryDate);
      if (deadline && isExpiredDate(deadline)) continue;

      const description = stripHtml(item.jobDescription || item.jobExcerpt);
      const location = String(item.jobGeo || 'Remote / Anywhere').trim();
      const mode: WorkMode = 'Remote';
      const jobTypes: string[] = Array.isArray(item.jobType) ? item.jobType : [];
      const industries: string[] = Array.isArray(item.jobIndustry) ? item.jobIndustry : [];
      const type = classifyOpportunityType(title, jobTypes.join(' '), industries);
      const experienceLevel = classifyExperienceLevel(title, String(item.jobLevel || ''), description);
      const { city, state } = extractCityAndState(location, mode);
      const verificationStatus: VerificationStatus = deadline ? 'verified_active' : 'unverified';

      jobs.push({
        id: makeSafeId('jobicy', item.id || title),
        title,
        company,
        companyLogo: sanitizeHttpUrl(item.companyLogo) || undefined,
        logoBg: pickLogoColor(company),
        type,
        roleCategory: classifyRoleCategory(title, industries),
        experienceLevel,
        mode,
        location,
        city,
        state,
        isIndiaPriority: isIndiaOrRemoteAccessible(location, mode),
        stipend: 'Not disclosed by employer',
        stipendNumeric: 0,
        duration: jobTypes[0] || 'Remote',
        deadline,
        postedDate: toIsoDate(item.pubDate),
        industry: industries[0] || 'Remote Tech',
        skillsRequired: extractTechSkills(title, description, industries),
        description: description || 'Open Jobicy listing for complete details.',
        responsibilities: extractBullets(description),
        eligibility: extractEligibilityLine(description, experienceLevel),
        perks: ['Remote Role', 'Source: Jobicy'],
        providerType: 'Remote Tech',
        applyUrl,
        sourceName: 'Jobicy',
        sourceUrl: 'https://jobicy.com/',
        verificationStatus,
        verificationNote: deadline
          ? `Expiry date (${deadline}) checked from Jobicy feed.`
          : 'Fetched live from Jobicy; active status not verified by source.',
        fetchedAt: nowIso,
      });
    }

    return {
      jobs,
      status: { id: 'jobicy', name: 'Jobicy Remote API', status: 'ok', count: jobs.length, docsUrl },
    };
  } catch (err: any) {
    return {
      jobs: [],
      status: {
        id: 'jobicy',
        name: 'Jobicy Remote API',
        status: 'error',
        count: 0,
        docsUrl,
        message: err?.message || 'Request failed',
      },
    };
  }
}

// 7. Himalayas Public API (https://himalayas.app/api)
async function fetchHimalayas(): Promise<{ jobs: Opportunity[]; status: JobSourceStatus }> {
  const docsUrl = 'https://himalayas.app/jobs/api';
  try {
    const res = await fetchWithTimeout('https://himalayas.app/jobs/api?limit=30');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: any = await res.json();
    const list: any[] = Array.isArray(json?.jobs) ? json.jobs : [];
    const nowIso = new Date().toISOString();

    const jobs: Opportunity[] = [];
    for (const item of list) {
      const applyUrl = sanitizeHttpUrl(item.applicationLink || item.guid);
      if (!applyUrl) continue;
      const title = String(item.title || '').trim();
      const company = String(item.companyName || '').trim();
      if (!title || !company) continue;

      const deadline = toIsoDate(item.expiryDate);
      if (deadline && isExpiredDate(deadline)) continue;

      const locList: string[] = Array.isArray(item.locationRestrictions) ? item.locationRestrictions : [];
      const location =
        locList.length === 0
          ? 'Worldwide Remote'
          : locList.length <= 4
          ? locList.join(', ')
          : `${locList.slice(0, 3).join(', ')} (+${locList.length - 3} more)`;
      const description = stripHtml(item.description || item.excerpt);
      const cats: string[] = Array.isArray(item.categories) ? item.categories : [];
      const seniority: string[] = Array.isArray(item.seniority) ? item.seniority : [];
      const mode: WorkMode = 'Remote';
      const type = classifyOpportunityType(title, String(item.employmentType || ''), cats);
      const experienceLevel = classifyExperienceLevel(title, seniority.join(' '), description);
      const salary = formatCurrencyRange(item.minSalary, item.maxSalary, item.currency, item.salaryPeriod);
      const { city, state } = extractCityAndState(location, mode);
      const verificationStatus: VerificationStatus = deadline ? 'verified_active' : 'unverified';

      jobs.push({
        id: makeSafeId('himalayas', item.guid || `${company}-${title}`),
        title,
        company,
        companyLogo: sanitizeHttpUrl(item.companyLogo) || undefined,
        logoBg: pickLogoColor(company),
        type,
        roleCategory: classifyRoleCategory(title, cats, (item.parentCategories || []).join(' ')),
        experienceLevel,
        mode,
        location,
        city,
        state,
        isIndiaPriority: locList.length === 0 || isIndiaOrRemoteAccessible(location, mode),
        stipend: salary.label,
        stipendNumeric: salary.numeric,
        duration: item.employmentType || 'Remote',
        deadline,
        postedDate: toIsoDate(item.pubDate),
        industry: (item.parentCategories || [])[0] || 'Remote Tech',
        skillsRequired: extractTechSkills(title, description, cats),
        description: description || String(item.excerpt || '').trim(),
        responsibilities: extractBullets(description),
        eligibility: extractEligibilityLine(description, experienceLevel),
        perks: ['Remote Role', 'Source: Himalayas'],
        providerType: 'Remote Tech',
        applyUrl,
        sourceName: 'Himalayas',
        sourceUrl: 'https://himalayas.app/',
        verificationStatus,
        verificationNote: deadline
          ? `Expiry date (${deadline}) checked from Himalayas feed.`
          : 'Fetched live from Himalayas; active status not verified by source.',
        fetchedAt: nowIso,
      });
    }

    return {
      jobs,
      status: { id: 'himalayas', name: 'Himalayas Jobs API', status: 'ok', count: jobs.length, docsUrl },
    };
  } catch (err: any) {
    return {
      jobs: [],
      status: {
        id: 'himalayas',
        name: 'Himalayas Jobs API',
        status: 'error',
        count: 0,
        docsUrl,
        message: err?.message || 'Request failed',
      },
    };
  }
}

// 8. RemoteOK Public API (https://remoteok.com/api)
async function fetchRemoteOK(): Promise<{ jobs: Opportunity[]; status: JobSourceStatus }> {
  const docsUrl = 'https://remoteok.com/api';
  try {
    const res = await fetchWithTimeout('https://remoteok.com/api');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: any = await res.json();
    const list: any[] = Array.isArray(json) ? json.slice(1, 31) : [];
    const nowIso = new Date().toISOString();

    const jobs: Opportunity[] = [];
    for (const item of list) {
      const applyUrl = sanitizeHttpUrl(item.apply_url || item.url);
      if (!applyUrl) continue;
      const title = String(item.position || '').trim();
      const company = String(item.company || '').trim();
      if (!title || !company) continue;

      const description = stripHtml(item.description);
      const tags: string[] = Array.isArray(item.tags) ? item.tags : [];
      const location = String(item.location || 'Worldwide Remote').trim();
      const mode: WorkMode = 'Remote';
      const type = classifyOpportunityType(title, '', tags);
      const experienceLevel = classifyExperienceLevel(title, '', description);
      const salary = formatCurrencyRange(item.salary_min, item.salary_max, 'USD', 'year');
      const { city, state } = extractCityAndState(location, mode);

      jobs.push({
        id: makeSafeId('remoteok', item.id || title),
        title,
        company,
        companyLogo: sanitizeHttpUrl(item.company_logo || item.logo) || undefined,
        logoBg: pickLogoColor(company),
        type,
        roleCategory: classifyRoleCategory(title, tags),
        experienceLevel,
        mode,
        location: location || 'Worldwide Remote',
        city,
        state,
        isIndiaPriority: isIndiaOrRemoteAccessible(location, mode),
        stipend: salary.label,
        stipendNumeric: salary.numeric,
        duration: type === 'Internship' ? 'Internship' : 'Remote',
        deadline: '',
        postedDate: toIsoDate(item.date || item.epoch),
        industry: tags[0] || 'Remote Tech',
        skillsRequired: extractTechSkills(title, description, tags),
        description: description || 'Open RemoteOK listing for complete requirements.',
        responsibilities: extractBullets(description),
        eligibility: extractEligibilityLine(description, experienceLevel),
        perks: ['Remote Role', 'Source: RemoteOK'],
        providerType: 'Remote Tech',
        applyUrl,
        sourceName: 'RemoteOK',
        sourceUrl: 'https://remoteok.com/',
        verificationStatus: 'unverified',
        verificationNote: 'Fetched live from RemoteOK; active status not verified by source.',
        fetchedAt: nowIso,
      });
    }

    return {
      jobs,
      status: { id: 'remoteok', name: 'RemoteOK API', status: 'ok', count: jobs.length, docsUrl },
    };
  } catch (err: any) {
    return {
      jobs: [],
      status: {
        id: 'remoteok',
        name: 'RemoteOK API',
        status: 'error',
        count: 0,
        docsUrl,
        message: err?.message || 'Request failed',
      },
    };
  }
}

function deduplicateJobs(jobs: Opportunity[]): Opportunity[] {
  const bySignature = new Map<string, Opportunity>();
  const seenUrls = new Set<string>();

  for (const job of jobs) {
    const cleanUrl = job.applyUrl.split('?')[0].toLowerCase().replace(/\/+$/, '');
    const sig = `${job.company.toLowerCase().replace(/[^a-z0-9]/g, '')}::${job.title
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')}`;

    if (seenUrls.has(cleanUrl)) continue;
    const existing = bySignature.get(sig);
    if (!existing) {
      seenUrls.add(cleanUrl);
      bySignature.set(sig, job);
      continue;
    }

    // Prefer ATS / India / verified / richer description entries
    const scoreNew = computePriorityScore(job) + (job.stipendNumeric > 0 ? 5 : 0);
    const scoreOld = computePriorityScore(existing) + (existing.stipendNumeric > 0 ? 5 : 0);
    if (scoreNew > scoreOld) {
      seenUrls.add(cleanUrl);
      bySignature.set(sig, job);
    }
  }

  return Array.from(bySignature.values()).sort(
    (a, b) => computePriorityScore(b) - computePriorityScore(a)
  );
}

export async function getRealTimeJobs(options?: {
  forceRefresh?: boolean;
  queryHint?: string;
}): Promise<{
  jobs: Opportunity[];
  sources: JobSourceStatus[];
  fetchedAt: string;
  cached: boolean;
}> {
  const now = Date.now();
  const force = Boolean(options?.forceRefresh);

  if (feedCache && now < feedCache.expiresAt) {
    if (!force || now - lastForcedRefreshAt < FORCE_REFRESH_COOLDOWN_MS) {
      return {
        jobs: feedCache.jobs,
        sources: feedCache.sources,
        fetchedAt: feedCache.fetchedAt,
        cached: true,
      };
    }
  }

  if (force) {
    lastForcedRefreshAt = now;
  }

  const results = await Promise.allSettled([
    fetchAdzunaIndia(options?.queryHint),
    fetchGreenhouseBoard('razorpaysoftwareprivatelimited', 'Razorpay', 'https://razorpay.com/jobs/'),
    fetchGreenhouseBoard('groww', 'Groww', 'https://groww.in/careers'),
    fetchLeverBoard('meesho', 'Meesho', 'https://www.meesho.io/careers'),
    fetchLeverBoard('cred', 'CRED', 'https://careers.cred.club/'),
    fetchJobicy(),
    fetchRemotive(),
    fetchHimalayas(),
    fetchArbeitnow(),
    fetchRemoteOK(),
  ]);

  const allJobs: Opportunity[] = [];
  const sources: JobSourceStatus[] = [];

  for (const res of results) {
    if (res.status === 'fulfilled') {
      allJobs.push(...res.value.jobs);
      sources.push(res.value.status);
    }
  }

  const deduped = deduplicateJobs(allJobs);
  const fetchedAt = new Date().toISOString();

  // Only cache if at least 1 listing was fetched
  if (deduped.length > 0) {
    feedCache = {
      jobs: deduped,
      sources,
      fetchedAt,
      expiresAt: now + CACHE_TTL_MS,
    };
  }

  return {
    jobs: deduped,
    sources,
    fetchedAt,
    cached: false,
  };
}

export interface OpportunityIntegrationCapability {
  supportsDirectApi: boolean;
  prefillSupported: boolean;
  integrationMode: 'ats_board_redirect' | 'external_redirect_assisted';
  portalHost: string;
  capabilityNote: string;
}

export function detectOpportunityIntegrationCapability(
  op: Pick<Opportunity, 'applyUrl' | 'sourceName' | 'company'>
): OpportunityIntegrationCapability {
  let portalHost = 'external employer portal';
  try {
    if (op.applyUrl) {
      portalHost = new URL(op.applyUrl).hostname.replace(/^www\./, '');
    }
  } catch {
    portalHost = 'external employer portal';
  }

  const lowerHost = portalHost.toLowerCase();
  const isAtsBoard =
    lowerHost.includes('greenhouse.io') ||
    lowerHost.includes('lever.co') ||
    lowerHost.includes('ashbyhq.com') ||
    lowerHost.includes('workday') ||
    lowerHost.includes('smartrecruiters');

  if (isAtsBoard) {
    return {
      supportsDirectApi: false,
      prefillSupported: false,
      integrationMode: 'ats_board_redirect',
      portalHost,
      capabilityNote: `Listed on ${op.company}'s public ATS (${portalHost}). Public ATS boards do not expose unauthenticated write-submission APIs, so we prepare your mapped fields & resume for copy-assisted official submission without bypassing logins or CAPTCHAs.`,
    };
  }

  return {
    supportsDirectApi: false,
    prefillSupported: false,
    integrationMode: 'external_redirect_assisted',
    portalHost,
    capabilityNote: `Hosted externally at ${portalHost} (sourced via ${op.sourceName}). Direct auto-submission is unavailable without partner OAuth integration; use the copy-ready profile fields below and submit manually on the official portal.`,
  };
}

export async function getCachedOpportunityById(jobId: string): Promise<Opportunity | null> {
  const cleanId = String(jobId || '').trim();
  if (!cleanId) return null;
  if (!feedCache || feedCache.jobs.length === 0) {
    await getRealTimeJobs();
  }
  return feedCache?.jobs.find((j) => j.id === cleanId) || null;
}

export async function verifyCachedJobLink(jobId: string): Promise<{
  jobId: string;
  verificationStatus: VerificationStatus;
  verificationNote: string;
  httpStatus?: number;
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  const job = feedCache?.jobs.find((j) => j.id === jobId);
  if (!job) {
    return {
      jobId,
      verificationStatus: 'unverified',
      verificationNote: 'Job listing not found in active cache; refresh feed first.',
      checkedAt,
    };
  }

  const safeUrl = sanitizeHttpUrl(job.applyUrl);
  if (!safeUrl) {
    return {
      jobId,
      verificationStatus: 'possibly_closed',
      verificationNote: 'Invalid or unsafe employer application URL.',
      checkedAt,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    let res = await fetch(safeUrl, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'VrittiSiddhiLinkChecker/1.0' },
    });
    if (res.status === 405 || res.status === 501) {
      res = await fetch(safeUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'VrittiSiddhiLinkChecker/1.0', Range: 'bytes=0-1024' },
      });
    }

    let verificationStatus: VerificationStatus = 'unverified';
    let verificationNote = '';

    if (res.status >= 200 && res.status < 400) {
      verificationStatus = 'link_reachable';
      verificationNote = `Application URL responded HTTP ${res.status} at ${new Date(checkedAt).toLocaleTimeString()}.`;
    } else if (res.status === 404 || res.status === 410) {
      verificationStatus = 'possibly_closed';
      verificationNote = `Original URL returned HTTP ${res.status} — this vacancy may be closed.`;
    } else {
      verificationStatus = 'host_check_blocked';
      verificationNote = `Host returned HTTP ${res.status} (bot/HEAD checks may be restricted; click Apply Now to verify directly).`;
    }

    job.verificationStatus = verificationStatus;
    job.verificationNote = verificationNote;

    return {
      jobId,
      verificationStatus,
      verificationNote,
      httpStatus: res.status,
      checkedAt,
    };
  } catch {
    const note = 'Automated check timed out or blocked by employer host; click Apply Now to inspect directly.';
    job.verificationStatus = 'host_check_blocked';
    job.verificationNote = note;
    return {
      jobId,
      verificationStatus: 'host_check_blocked',
      verificationNote: note,
      checkedAt,
    };
  } finally {
    clearTimeout(timer);
  }
}
