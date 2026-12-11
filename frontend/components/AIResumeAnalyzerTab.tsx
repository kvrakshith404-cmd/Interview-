import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ResumeRecord } from '../../shared/types';
import {
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Zap,
  ArrowRight,
  Upload,
  Trash2,
  ExternalLink,
  Plus,
  History,
  Loader2,
} from 'lucide-react';

export const AIResumeAnalyzerTab: React.FC = () => {
  const {
    user,
    resumes,
    resumeText: globalResumeText,
    setResumeText: setGlobalResumeText,
    uploadAndAnalyzeResume,
    deleteResumeRecord,
    addSkill,
  } = useApp();

  const defaultSampleResume = `Name: ${user.name || 'Candidate'}
Institution: ${user.college || 'University'}
Field of Study: ${user.branch || 'Computer Science'} | Expected Completion: ${user.graduationYear || '2027'}
Email: ${user.email || ''}

Target Career Role: ${user.targetRole || 'Software Engineer'}
Location: ${user.location || 'India'}

TECHNICAL SKILLS:
- ${user.skills.map((s) => s.name).join(', ') || 'JavaScript, React, SQL, Git'}

EXPERIENCE & PROJECTS:
${(user.projects || []).length > 0 ? (user.projects || []).map((p, i) => `${i + 1}. ${p.title} (${p.techStack})\n   - ${p.description}`).join('\n') : 'Add your real projects or upload a PDF / DOCX resume above.'}`;

  const [resumeDraftText, setResumeDraftText] = useState(globalResumeText || defaultSampleResume);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [importedMsg, setImportedMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeRecord, setActiveRecord] = useState<ResumeRecord | null>(resumes[0] || null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!activeRecord && resumes.length > 0) {
      setActiveRecord(resumes[0]);
      if (resumes[0].extractedText) {
        setResumeDraftText(resumes[0].extractedText);
      }
    }
  }, [resumes, activeRecord]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Resume file must be smaller than 10 MB.');
      return;
    }
    setAnalyzing(true);
    try {
      const saved = await uploadAndAnalyzeResume({
        file,
        targetRole: user.targetRole,
      });
      setActiveRecord(saved);
      if (saved.extractedText) {
        setResumeDraftText(saved.extractedText);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload & analyze resume.');
    } finally {
      setAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const runResumeAnalysis = async () => {
    if (!resumeDraftText.trim()) return;
    setErrorMsg('');
    setAnalyzing(true);
    try {
      setGlobalResumeText(resumeDraftText);
      const saved = await uploadAndAnalyzeResume({
        resumeText: resumeDraftText,
        targetRole: user.targetRole,
      });
      setActiveRecord(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error analyzing resume text.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleImportExtractedSkills = () => {
    if (!activeRecord?.extractedSkills?.length) return;
    activeRecord.extractedSkills.forEach((skillName) => {
      addSkill({
        name: skillName,
        level: 'Intermediate',
        category: 'Core CS',
      });
    });
    setImportedMsg(`Added ${activeRecord.extractedSkills.length} extracted skills to your Candidate Profile.`);
    setTimeout(() => setImportedMsg(''), 3000);
  };

  const handleCopySummary = () => {
    if (activeRecord?.improvedSummaryDraft) {
      navigator.clipboard.writeText(activeRecord.improvedSummaryDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              AI Resume Intelligence & ATS Engine
            </h1>
            <span className="text-xs px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-semibold">
              Firebase Storage + Gemini
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Upload PDF or DOCX resumes to Firebase Storage, extract grounded skills and real experience, and save evaluations automatically.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={analyzing}
            className="px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-sm transition disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Upload PDF / DOCX</span>
          </button>

          <button
            type="button"
            onClick={runResumeAnalysis}
            disabled={analyzing}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-sm transition disabled:opacity-50 cursor-pointer"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{analyzing ? 'Analyzing...' : 'Analyze Text'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {importedMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{importedMsg}</span>
        </div>
      )}

      {/* Editor & Results Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Resume Input + History */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-slate-500" />
                Resume Text / Parsed Content
              </label>
              <button
                type="button"
                onClick={() => setResumeDraftText(defaultSampleResume)}
                className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Load from Profile
              </button>
            </div>
            <textarea
              value={resumeDraftText}
              onChange={(e) => setResumeDraftText(e.target.value)}
              rows={15}
              className="w-full p-3 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
              placeholder="Upload a PDF/DOCX file above or paste your resume text here..."
            />

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>
                Target Role: <strong>{user.targetRole}</strong>
              </span>
              <button
                type="button"
                onClick={runResumeAnalysis}
                disabled={analyzing}
                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
              >
                Save & Evaluate <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Saved Resume History from Firestore */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <History className="w-4 h-4 text-indigo-500" />
              Saved Resume Analyses ({resumes.length})
            </h3>
            {resumes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No resume analyses saved yet. Upload a PDF/DOCX or click Analyze Text to store your first report.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {resumes.map((rec) => {
                  const isSelected = activeRecord?.resumeId === rec.resumeId;
                  return (
                    <div
                      key={rec.resumeId}
                      onClick={() => {
                        setActiveRecord(rec);
                        if (rec.extractedText) setResumeDraftText(rec.extractedText);
                      }}
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 cursor-pointer transition ${
                        isSelected
                          ? 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-700'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {rec.fileName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                          <span>Score: {rec.resumeScore}/100</span>
                          <span>·</span>
                          <span>{rec.extractedSkills.length} skills</span>
                          {rec.fileURL && (
                            <a
                              href={rec.fileURL}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(ev) => ev.stopPropagation()}
                              className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>File</span>
                            </a>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          deleteResumeRecord(rec.resumeId);
                          if (isSelected) setActiveRecord(null);
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Delete resume record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: AI ATS Analysis */}
        <div className="space-y-4">
          {analyzing ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
              <div className="w-10 h-10 rounded-full border-4 border-indigo-200 border-t-indigo-600 animate-spin mx-auto" />
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                Parsing resume & saving to Firebase...
              </h3>
              <p className="text-xs text-slate-500">
                Extracting real skills, experience entries, and ATS keyword coverage.
              </p>
            </div>
          ) : activeRecord ? (
            <div className="space-y-4">
              {/* ATS Score Card */}
              <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 border border-indigo-800/40 rounded-2xl p-5 text-white shadow-lg flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                    ATS Compatibility Score · {activeRecord.fileName}
                  </span>
                  <div className="text-3xl font-extrabold text-white mt-0.5">
                    {activeRecord.resumeScore} / 100
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{activeRecord.verdict}</p>
                </div>
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center font-bold text-xl text-indigo-300">
                  {activeRecord.resumeScore}%
                </div>
              </div>

              {/* Extracted Skills & Sync */}
              {activeRecord.extractedSkills && activeRecord.extractedSkills.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
                      Extracted Technical Skills ({activeRecord.extractedSkills.length})
                    </h4>
                    <button
                      type="button"
                      onClick={handleImportExtractedSkills}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Sync to Profile</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeRecord.extractedSkills.map((sk, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900/40"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Extracted Experience */}
              {activeRecord.extractedExperience && activeRecord.extractedExperience.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2.5">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Extracted Experience & Projects
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {activeRecord.extractedExperience.map((exp, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-indigo-500 font-bold">•</span>
                        <span>{exp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Strengths */}
              {activeRecord.keyStrengths && activeRecord.keyStrengths.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2.5">
                  <h4 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Key Strengths Detected
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {activeRecord.keyStrengths.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-500 font-bold">•</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Missing Keywords */}
              {activeRecord.criticalMissingKeywords && activeRecord.criticalMissingKeywords.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2.5">
                  <h4 className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5 uppercase tracking-wider">
                    <AlertCircle className="w-4 h-4 text-rose-500" />
                    Missing Critical Keywords
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {activeRecord.criticalMissingKeywords.map((kw, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-md text-xs font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40"
                      >
                        + {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Actionable Tips */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2.5">
                <h4 className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 uppercase tracking-wider">
                  <Zap className="w-4 h-4 text-amber-500" />
                  Actionable Recommendations
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {activeRecord.suggestions.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-amber-500 font-bold">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Improved Summary Draft */}
              {activeRecord.improvedSummaryDraft && (
                <div className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900/50 rounded-2xl p-5 shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      AI-Optimized Professional Summary
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 flex items-center gap-1 font-medium cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl italic leading-relaxed">
                    &ldquo;{activeRecord.improvedSummaryDraft}&rdquo;
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
              <Sparkles className="w-10 h-10 text-indigo-400 mx-auto" />
              <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                Upload a PDF / DOCX Resume or Analyze Text
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Your file uploads securely to Firebase Storage and your skill extraction & ATS scores persist automatically across devices.
              </p>
              <button
                type="button"
                onClick={runResumeAnalysis}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-sm transition"
              >
                Scan Resume Now
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
