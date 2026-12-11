import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  FileText,
  Brain,
  Code2,
  Video,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Upload,
  ArrowRight,
  Clock,
  RefreshCw,
  Play,
  Send,
  RotateCcw,
  Terminal,
  Mic,
  MicOff,
  VideoOff,
  Volume2,
  VolumeX,
  MessageSquare,
  Award,
  TrendingUp,
  Plus,
} from 'lucide-react';
import {
  AptitudeQuestion,
  CodingEvaluationResult,
  CodingProblem,
  MockInterviewDifficulty,
  MockInterviewStage,
  VideoAnswerEvaluation,
  VideoMockQuestion,
} from '../../shared/types';

const APTITUDE_STORAGE_KEY = 'youth_aptitude_asked_questions';
const CODING_SEEN_KEY = 'youth_coding_seen_titles';

export const MockInterviewTab: React.FC = () => {
  const {
    user,
    addSkill,
    mockInterviewStage,
    setMockInterviewStage,
    resumeText,
    setResumeText,
    resumeSkills,
    setResumeSkills,
    videoInterviewRole,
    setVideoInterviewRole,
    interviewHistory,
    saveCompletedInterviewSession,
  } = useApp();

  // =========================================================================
  // STAGE 1: RESUME ATS CHECKER
  // =========================================================================
  const defaultSampleResume = `Name: ${user.name}
Institution: ${user.college}
Field of Study: ${user.branch} | Expected Graduation: ${user.graduationYear}
Email: ${user.email}

Target Career Role: ${user.targetRole}
Location: ${user.location}

TECHNICAL SKILLS:
- Languages & Frameworks: ${user.skills.map((s) => s.name).join(', ')}
- Interests: ${user.interests.join(', ')}

PROJECTS:
1. Career & Skill Acceleration Platform (Full Stack Web Application)
   - Built with React, TypeScript, Tailwind CSS, Express backend, and automated evaluation.
   - Designed interactive skill-gap analysis engine and application pipeline tracker.

2. Cloud-Deployed Web Service
   - Designed relational SQL database schemas with normalized tables.
   - Implemented REST APIs with structured error handling and automated tests.

EDUCATION:
- ${user.educationLevel} in ${user.branch} (${user.graduationYear})
  ${user.college}`;

  const [localResumeText, setLocalResumeText] = useState(resumeText || defaultSampleResume);
  const [analyzingResume, setAnalyzingResume] = useState(false);
  const [resumeResult, setResumeResult] = useState<any>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [syncedSkillsNote, setSyncedSkillsNote] = useState('');
  const resumeFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (localResumeText.trim()) {
      setResumeText(localResumeText);
    }
  }, [localResumeText, setResumeText]);

  const handleResumeFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.trim()) {
        setLocalResumeText(content);
      }
    };
    reader.readAsText(file);
  };

  const runResumeAnalysis = async () => {
    if (!localResumeText.trim()) return;
    setAnalyzingResume(true);
    setSyncedSkillsNote('');
    try {
      const response = await fetch('/api/ai/resume-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeText: localResumeText,
          targetRole: user.targetRole,
        }),
      });
      if (!response.ok) throw new Error('Resume analysis failed');
      const json = await response.json();
      if (json.success && json.data) {
        setResumeResult(json.data);
        if (Array.isArray(json.data.extractedSkills) && json.data.extractedSkills.length > 0) {
          setResumeSkills(json.data.extractedSkills);
        }
      }
    } catch (err) {
      console.error('Error analyzing resume:', err);
    } finally {
      setAnalyzingResume(false);
    }
  };

  const handleSyncExtractedToProfile = () => {
    const extracted: string[] = resumeResult?.extractedSkills || [];
    extracted.forEach((skillName) => {
      addSkill({
        name: skillName,
        level: 'Intermediate',
        category: 'Core CS',
      });
    });
    setSyncedSkillsNote(`Synced ${extracted.length} skills to your profile and HR Interview rounds.`);
  };

  // =========================================================================
  // STAGE 2: APTITUDE ASSESSMENT (10 NON-REPEATING QUESTIONS)
  // =========================================================================
  const [aptFocus, setAptFocus] = useState<'Mixed' | 'Quantitative' | 'Logical Reasoning' | 'Verbal Ability'>('Mixed');
  const [aptQuestions, setAptQuestions] = useState<AptitudeQuestion[]>([]);
  const [aptLoading, setAptLoading] = useState(false);
  const [aptAnswers, setAptAnswers] = useState<Record<string, number>>({});
  const [aptCurrentIndex, setAptCurrentIndex] = useState(0);
  const [aptSubmitted, setAptSubmitted] = useState(false);
  const [aptSecondsLeft, setAptSecondsLeft] = useState(600);
  const [seenAptitudeCount, setSeenAptitudeCount] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(APTITUDE_STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved.length : 0;
    } catch {
      return 0;
    }
  });

  const loadAptitudeQuestions = async (focusOverride?: typeof aptFocus) => {
    const focus = focusOverride || aptFocus;
    setAptLoading(true);
    setAptSubmitted(false);
    setAptAnswers({});
    setAptCurrentIndex(0);
    setAptSecondsLeft(600);

    let previousQuestions: string[] = [];
    try {
      const saved = JSON.parse(localStorage.getItem(APTITUDE_STORAGE_KEY) || '[]');
      if (Array.isArray(saved)) previousQuestions = saved;
    } catch {
      previousQuestions = [];
    }

    try {
      const response = await fetch('/api/ai/aptitude-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ previousQuestions, focusArea: focus }),
      });
      const json = await response.json();
      if (json.success && Array.isArray(json.data?.questions)) {
        const fetched: AptitudeQuestion[] = json.data.questions;
        setAptQuestions(fetched);
        const updatedSeen = Array.from(
          new Set([...previousQuestions, ...fetched.map((q) => q.question)])
        ).slice(-120);
        localStorage.setItem(APTITUDE_STORAGE_KEY, JSON.stringify(updatedSeen));
        setSeenAptitudeCount(updatedSeen.length);
      }
    } catch (err) {
      console.error('Error loading aptitude questions:', err);
    } finally {
      setAptLoading(false);
    }
  };

  useEffect(() => {
    if (mockInterviewStage === 'aptitude' && aptQuestions.length === 0 && !aptLoading) {
      loadAptitudeQuestions();
    }
  }, [mockInterviewStage]);

  useEffect(() => {
    if (mockInterviewStage !== 'aptitude' || aptQuestions.length === 0 || aptSubmitted) return;
    const timer = setInterval(() => {
      setAptSecondsLeft((prev) => {
        if (prev <= 1) {
          setAptSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [mockInterviewStage, aptQuestions.length, aptSubmitted]);

  const aptScore = aptQuestions.reduce(
    (sum, q) => sum + (aptAnswers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  // =========================================================================
  // STAGE 3: TECHNICAL CODING ROUND (SPLIT-SCREEN IDE, 3 LOGIC QUESTIONS)
  // =========================================================================
  type CodingLanguage = 'Python' | 'JavaScript' | 'Java' | 'C++';
  const [codingLang, setCodingLang] = useState<CodingLanguage>('Python');
  const [codingProblems, setCodingProblems] = useState<CodingProblem[]>([]);
  const [codingLoading, setCodingLoading] = useState(false);
  const [activeProblemIdx, setActiveProblemIdx] = useState(0);
  const [codeByProblem, setCodeByProblem] = useState<Record<string, string>>({});
  const [codingRunning, setCodingRunning] = useState(false);
  const [codingResult, setCodingResult] = useState<CodingEvaluationResult | null>(null);
  const [solvedProblemIds, setSolvedProblemIds] = useState<string[]>([]);
  const [seenCodingCount, setSeenCodingCount] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CODING_SEEN_KEY) || '[]');
      return Array.isArray(saved) ? saved.length : 0;
    } catch {
      return 0;
    }
  });

  const loadCodingProblems = async (langOverride?: CodingLanguage) => {
    const lang = langOverride || codingLang;
    setCodingLoading(true);
    setCodingResult(null);

    let savedTitles: string[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(CODING_SEEN_KEY) || '[]');
      if (Array.isArray(parsed)) savedTitles = parsed;
    } catch {
      savedTitles = [];
    }

    const combinedAvoidTitles = Array.from(
      new Set([...savedTitles, ...codingProblems.map((p) => p.title)])
    ).slice(-60);

    try {
      const response = await fetch('/api/ai/coding-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang,
          targetRole: user.targetRole,
          previousTitles: combinedAvoidTitles,
        }),
      });
      const json = await response.json();
      if (json.success && Array.isArray(json.data?.problems)) {
        const problems: CodingProblem[] = json.data.problems;
        setCodingProblems(problems);
        setActiveProblemIdx(0);
        const initialCodes: Record<string, string> = {};
        problems.forEach((p) => {
          initialCodes[p.id] = p.starterCode?.[lang] || p.starterCode?.Python || '';
        });
        setCodeByProblem(initialCodes);

        const updatedSeen = Array.from(
          new Set([...combinedAvoidTitles, ...problems.map((p) => p.title)])
        ).slice(-60);
        localStorage.setItem(CODING_SEEN_KEY, JSON.stringify(updatedSeen));
        setSeenCodingCount(updatedSeen.length);
      }
    } catch (err) {
      console.error('Error loading coding problems:', err);
    } finally {
      setCodingLoading(false);
    }
  };

  useEffect(() => {
    if (mockInterviewStage === 'coding' && codingProblems.length === 0 && !codingLoading) {
      loadCodingProblems();
    }
  }, [mockInterviewStage]);

  const currentProblem = codingProblems[activeProblemIdx];
  const currentCode = currentProblem ? codeByProblem[currentProblem.id] ?? '' : '';

  const handleLanguageChange = (nextLang: CodingLanguage) => {
    setCodingLang(nextLang);
    setCodingResult(null);
    const updated: Record<string, string> = {};
    codingProblems.forEach((p) => {
      updated[p.id] = p.starterCode?.[nextLang] || codeByProblem[p.id] || '';
    });
    setCodeByProblem(updated);
  };

  const handleRunOrSubmitCode = async (mode: 'run' | 'submit') => {
    if (!currentProblem || !currentCode.trim()) return;
    setCodingRunning(true);
    try {
      const response = await fetch('/api/ai/coding-evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemTitle: currentProblem.title,
          problemDescription: currentProblem.description,
          language: codingLang,
          code: currentCode,
          testCases: currentProblem.testCases,
          mode,
        }),
      });
      const json = await response.json();
      if (json.success && json.data) {
        setCodingResult(json.data);
        if (mode === 'submit' && json.data.allPassed) {
          setSolvedProblemIds((prev) =>
            prev.includes(currentProblem.id) ? prev : [...prev, currentProblem.id]
          );
        }
      }
    } catch (err) {
      console.error('Error evaluating code:', err);
    } finally {
      setCodingRunning(false);
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = currentCode.substring(0, start) + '  ' + currentCode.substring(end);
      if (currentProblem) {
        setCodeByProblem((prev) => ({ ...prev, [currentProblem.id]: nextValue }));
      }
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  };

  // =========================================================================
  // STAGE 4: LIVE HR & TECHNICAL VIDEO INTERVIEW (VOICE, VIDEO & TEXT)
  // =========================================================================
  const combinedInterviewSkills = Array.from(
    new Set([...resumeSkills, ...user.skills.map((s) => s.name)])
  );

  interface HrChatMessage {
    id: string;
    sender: 'hr' | 'candidate';
    text: string;
    meta?: string;
  }

  const [interviewDifficulty, setInterviewDifficulty] = useState<MockInterviewDifficulty>('Intermediate');
  const [interviewQuestions, setInterviewQuestions] = useState<VideoMockQuestion[]>([]);
  const [loadingInterviewQ, setLoadingInterviewQ] = useState(false);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [followUpCount, setFollowUpCount] = useState(0);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [cameraAvailable, setCameraAvailable] = useState(false);
  const [micAvailable, setMicAvailable] = useState(false);
  const [mediaPermissionState, setMediaPermissionState] = useState<'ready' | 'requesting' | 'partial' | 'blocked'>('requesting');
  const [audioLevel, setAudioLevel] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isEvaluatingAnswer, setIsEvaluatingAnswer] = useState(false);
  const [answerEvaluation, setAnswerEvaluation] = useState<VideoAnswerEvaluation | null>(null);
  const [sessionResults, setSessionResults] = useState<
    Array<{ question: VideoMockQuestion; answer: string; eval: VideoAnswerEvaluation }>
  >([]);
  const [interviewComplete, setInterviewComplete] = useState(false);
  const [earlyConcluded, setEarlyConcluded] = useState(false);
  const [hrVoiceEnabled, setHrVoiceEnabled] = useState(true);
  const [hrSpeaking, setHrSpeaking] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [voiceModeLabel, setVoiceModeLabel] = useState<'speech' | 'live_ai' | ''>('');
  const [hrMessages, setHrMessages] = useState<HrChatMessage[]>([]);
  const savedInterviewSessionRef = useRef(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const shouldKeepListeningRef = useRef(false);
  const speechErroredRef = useRef(false);
  const speechRestartTimerRef = useRef<number | null>(null);
  const speechWatchdogTimerRef = useRef<number | null>(null);
  const liveSpeechWordsCountRef = useRef(0);
  const finalTranscriptRef = useRef('');
  const sessionBaseTranscriptRef = useRef('');
  const interimTranscriptRef = useRef('');
  const [hrVoiceRate, setHrVoiceRate] = useState<number>(0.82);
  const speechQueueTokenRef = useRef(0);
  const hrAudioRef = useRef<HTMLAudioElement | null>(null);
  const hrAudioObjectUrlRef = useRef<string | null>(null);
  const audioUnlockedRef = useRef(false);
  const pendingHrSpeechRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Rolling 16kHz Mono PCM WAV live-transcription engine refs (works across iOS, Android, & Desktop)
  const pcmStreamRef = useRef<MediaStream | null>(null);
  const pcmCtxRef = useRef<AudioContext | null>(null);
  const pcmProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmSamplesRef = useRef<Int16Array[]>([]);
  const pcmSampleCountRef = useRef(0);
  const pcmPeakRmsRef = useRef(0);
  const pcmFlushTimerRef = useRef<number | null>(null);
  const pcmInFlightRef = useRef<Promise<void> | null>(null);
  const isPcmRecordingRef = useRef(false);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [hrMessages, isEvaluatingAnswer]);

  // Preload browser speech synthesis voices & prepare persistent mobile audio element
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hrAudioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      (audio as any).playsInline = true;
      audio.setAttribute('playsinline', 'true');
      hrAudioRef.current = audio;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      const handleVoicesChanged = () => {
        window.speechSynthesis.getVoices();
      };
      window.speechSynthesis.addEventListener?.('voiceschanged', handleVoicesChanged);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', handleVoicesChanged);
      };
    }
  }, []);

  const stopAllHrVoice = () => {
    speechQueueTokenRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (hrAudioRef.current) {
      try {
        hrAudioRef.current.pause();
        hrAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (hrAudioObjectUrlRef.current) {
      try {
        URL.revokeObjectURL(hrAudioObjectUrlRef.current);
      } catch {
        // ignore
      }
      hrAudioObjectUrlRef.current = null;
    }
    setHrSpeaking(false);
  };

  // Must be called synchronously inside a user tap handler so iOS Safari / Android Chrome unlock audio playback
  const unlockAudioPlayback = (playPendingAfterUnlock = false) => {
    if (typeof window === 'undefined') return;
    if (!hrAudioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      (audio as any).playsInline = true;
      audio.setAttribute('playsinline', 'true');
      hrAudioRef.current = audio;
    }
    if (!audioUnlockedRef.current && hrAudioRef.current) {
      try {
        const audio = hrAudioRef.current;
        if (audio.paused) {
          audio.src =
            'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
          audio.volume = 0.01;
          const p = audio.play();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              audio.pause();
              audio.volume = 1;
              audioUnlockedRef.current = true;
              setNeedsAudioUnlock(false);
              if (playPendingAfterUnlock && pendingHrSpeechRef.current) {
                const queued = pendingHrSpeechRef.current;
                pendingHrSpeechRef.current = null;
                void speakHRText(queued, true);
              }
            }).catch(() => {
              audio.volume = 1;
            });
          }
        } else {
          audioUnlockedRef.current = true;
          setNeedsAudioUnlock(false);
        }
      } catch {
        // ignore
      }
    } else {
      setNeedsAudioUnlock(false);
      if (playPendingAfterUnlock && pendingHrSpeechRef.current) {
        const queued = pendingHrSpeechRef.current;
        pendingHrSpeechRef.current = null;
        void speakHRText(queued, true);
      }
    }
  };

  const pickIndianFemaleVoice = (voices: SpeechSynthesisVoice[]) => {
    const isIndian = (v: SpeechSynthesisVoice) =>
      /en[-_]in/i.test(v.lang) ||
      /\b(india|indian|neerja|heera|veena|raveena|aditi|lekha|priya|kanya|swara)\b/i.test(v.name);
    const isMale = (v: SpeechSynthesisVoice) =>
      /\b(ravi|hemant|prabhat|madhur|male|man|daniel|david|mark|alex|arjun|rahul)\b/i.test(v.name);
    const isFemale = (v: SpeechSynthesisVoice) =>
      /\b(neerja|heera|veena|raveena|aditi|lekha|priya|kanya|swara|female|woman|samantha|aria|karen|serena|zira|hazel)\b/i.test(
        v.name
      );

    return (
      voices.find((v) => isIndian(v) && isFemale(v)) ||
      voices.find((v) => isIndian(v) && !isMale(v)) ||
      voices.find((v) => isIndian(v)) ||
      voices.find((v) => /^en/i.test(v.lang) && isFemale(v) && !isMale(v)) ||
      voices.find((v) => /^en/i.test(v.lang) && !isMale(v)) ||
      voices.find((v) => /^en/i.test(v.lang))
    );
  };

  const speakWithBrowserSynthesis = (cleanText: string, myToken: number, rateToUse: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setHrSpeaking(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = pickIndianFemaleVoice(voices);

      const chunks = cleanText
        .split(/(?<=[.!?])\s+/)
        .map((c) => c.trim())
        .filter(Boolean);
      const sentences = chunks.length > 0 ? chunks : [cleanText];

      let index = 0;
      const speakNext = () => {
        if (myToken !== speechQueueTokenRef.current) {
          setHrSpeaking(false);
          return;
        }
        if (index >= sentences.length) {
          setHrSpeaking(false);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(sentences[index]);
        if (preferredVoice) {
          utterance.voice = preferredVoice;
          utterance.lang = preferredVoice.lang || 'en-IN';
        } else {
          utterance.lang = 'en-IN';
        }
        utterance.rate = rateToUse;
        utterance.pitch = 1.0;

        utterance.onstart = () => {
          if (myToken === speechQueueTokenRef.current) setHrSpeaking(true);
        };
        utterance.onend = () => {
          if (myToken !== speechQueueTokenRef.current) return;
          index += 1;
          if (index < sentences.length) {
            setTimeout(speakNext, 120);
          } else {
            setHrSpeaking(false);
          }
        };
        utterance.onerror = () => {
          if (myToken === speechQueueTokenRef.current) setHrSpeaking(false);
        };

        window.speechSynthesis.speak(utterance);
      };

      speakNext();
    } catch {
      setHrSpeaking(false);
    }
  };

  const speakHRText = async (text: string, forceVoice = false, customRate?: number) => {
    if (!hrVoiceEnabled && !forceVoice) return;
    if (typeof window === 'undefined') return;
    const cleanText = String(text || '').trim();
    if (!cleanText) return;

    stopAllHrVoice();
    const myToken = speechQueueTokenRef.current;
    const rateToUse = customRate ?? hrVoiceRate;
    const paceKey = rateToUse <= 0.77 ? 'very_slow' : rateToUse >= 0.9 ? 'normal' : 'slow';

    try {
      const response = await fetch('/api/ai/hr-tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, pace: paceKey }),
      });
      if (myToken !== speechQueueTokenRef.current) return;

      const json = await response.json();
      if (json.success && json.audioBase64) {
        const binaryStr = window.atob(json.audioBase64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: json.mimeType || 'audio/wav' });
        const objectUrl = URL.createObjectURL(blob);

        if (myToken !== speechQueueTokenRef.current) {
          URL.revokeObjectURL(objectUrl);
          return;
        }

        if (!hrAudioRef.current) {
          const a = new Audio();
          a.preload = 'auto';
          (a as any).playsInline = true;
          hrAudioRef.current = a;
        }
        const audio = hrAudioRef.current;
        if (hrAudioObjectUrlRef.current) {
          URL.revokeObjectURL(hrAudioObjectUrlRef.current);
        }
        hrAudioObjectUrlRef.current = objectUrl;
        audio.src = objectUrl;
        audio.volume = 1;
        audio.playbackRate = rateToUse <= 0.77 ? 0.88 : rateToUse >= 0.9 ? 1.0 : 0.94;

        audio.onplay = () => {
          if (myToken === speechQueueTokenRef.current) {
            audioUnlockedRef.current = true;
            setNeedsAudioUnlock(false);
            pendingHrSpeechRef.current = null;
            setHrSpeaking(true);
          }
        };
        audio.onended = () => {
          if (myToken === speechQueueTokenRef.current) setHrSpeaking(false);
        };
        audio.onerror = () => {
          if (myToken === speechQueueTokenRef.current) {
            speakWithBrowserSynthesis(cleanText, myToken, rateToUse);
          }
        };

        try {
          await audio.play();
          audioUnlockedRef.current = true;
          setNeedsAudioUnlock(false);
          pendingHrSpeechRef.current = null;
          return;
        } catch {
          // Mobile browser blocked autoplay prior to user gesture — show tap-to-hear button
          pendingHrSpeechRef.current = cleanText;
          setNeedsAudioUnlock(true);
          setHrSpeaking(false);
          return;
        }
      }
    } catch {
      // Fallback to browser synthesis
    }

    if (myToken === speechQueueTokenRef.current) {
      speakWithBrowserSynthesis(cleanText, myToken, rateToUse);
    }
  };

  const fallbackAudioStreamRef = useRef<MediaStream | null>(null);

  const cleanupPcmRecorderNodes = () => {
    isPcmRecordingRef.current = false;
    if (pcmFlushTimerRef.current) {
      window.clearInterval(pcmFlushTimerRef.current);
      pcmFlushTimerRef.current = null;
    }
    if (pcmProcessorRef.current) {
      try {
        pcmProcessorRef.current.disconnect();
      } catch {
        // ignore
      }
      pcmProcessorRef.current.onaudioprocess = null;
      pcmProcessorRef.current = null;
    }
    if (pcmCtxRef.current) {
      pcmCtxRef.current.close().catch(() => {});
      pcmCtxRef.current = null;
    }
    if (pcmStreamRef.current) {
      pcmStreamRef.current.getTracks().forEach((t) => t.stop());
      pcmStreamRef.current = null;
    }
  };

  const stopAudioTracksOnly = () => {
    if (speechRestartTimerRef.current) {
      window.clearTimeout(speechRestartTimerRef.current);
      speechRestartTimerRef.current = null;
    }
    if (speechWatchdogTimerRef.current) {
      window.clearTimeout(speechWatchdogTimerRef.current);
      speechWatchdogTimerRef.current = null;
    }
    cleanupPcmRecorderNodes();
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (fallbackAudioStreamRef.current) {
      fallbackAudioStreamRef.current.getTracks().forEach((t) => t.stop());
      fallbackAudioStreamRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach((t) => {
        t.stop();
        mediaStreamRef.current?.removeTrack(t);
      });
    }
    setAudioLevel(0);
  };

  const stopMediaTracks = () => {
    stopAudioTracksOnly();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  };

  const ensureCameraActive = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    const existingLive =
      mediaStreamRef.current &&
      mediaStreamRef.current.getVideoTracks().some((t) => t.readyState === 'live');
    if (existingLive) return;

    const candidates: MediaTrackConstraints[] = [
      { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 360 } },
      { facingMode: 'user' },
    ];
    let vStream: MediaStream | null = null;
    for (const vc of candidates) {
      try {
        vStream = await navigator.mediaDevices.getUserMedia({ video: vc });
        break;
      } catch {
        vStream = null;
      }
    }
    if (!vStream) {
      try {
        vStream = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch {
        vStream = null;
      }
    }
    if (vStream) {
      mediaStreamRef.current = vStream;
      if (videoRef.current) {
        videoRef.current.srcObject = vStream;
        videoRef.current.play().catch(() => {});
      }
      setCameraAvailable(true);
      setIsCameraOn(true);
    }
  };

  const enableMediaDevices = async (fromUserGesture = false): Promise<boolean> => {
    if (fromUserGesture) unlockAudioPlayback(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraAvailable(false);
      setMicAvailable(Boolean(recognitionRef.current));
      setMediaPermissionState('blocked');
      return false;
    }

    setMediaPermissionState('requesting');
    if (fromUserGesture) setSpeechNotice('');

    // Keep live video track intact if already open & healthy
    let videoStream: MediaStream | null = null;
    const existingVideoLive =
      mediaStreamRef.current &&
      mediaStreamRef.current.getVideoTracks().some((t) => t.readyState === 'live');
    if (existingVideoLive && mediaStreamRef.current) {
      videoStream = mediaStreamRef.current;
    } else {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getVideoTracks().forEach((t) => t.stop());
      }
      const videoCandidates: MediaTrackConstraints[] = [
        { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 360 } },
        { facingMode: 'user' },
      ];
      for (const vc of videoCandidates) {
        try {
          videoStream = await navigator.mediaDevices.getUserMedia({ video: vc });
          break;
        } catch {
          videoStream = null;
        }
      }
      if (!videoStream) {
        try {
          videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
        } catch {
          videoStream = null;
        }
      }
    }

    let micReady = false;
    if (fromUserGesture) {
      try {
        // Trigger/confirm microphone permission, then release immediately so SpeechRecognition
        // or the PCM streamer can claim clean mic access without collision.
        const probeAudio = await navigator.mediaDevices.getUserMedia({ audio: true });
        micReady = probeAudio.getAudioTracks().length > 0;
        probeAudio.getTracks().forEach((t) => t.stop());
      } catch {
        micReady = false;
      }
    } else {
      try {
        if (navigator.permissions?.query) {
          const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          micReady = perm.state === 'granted' || perm.state === 'prompt';
        } else {
          micReady = true;
        }
      } catch {
        micReady = true;
      }
    }

    if (videoStream) {
      mediaStreamRef.current = videoStream;
      if (videoRef.current) {
        videoRef.current.srcObject = videoStream;
        videoRef.current.play().catch(() => {});
      }
    }

    const hasVideo = Boolean(videoStream && videoStream.getVideoTracks().length > 0);
    setCameraAvailable(hasVideo);
    setIsCameraOn(hasVideo);
    setMicAvailable(micReady);
    setIsMicOn(micReady);

    if (!hasVideo && !micReady && fromUserGesture) {
      setMediaPermissionState('blocked');
      setSpeechNotice(
        'Browser blocked camera/mic access. Allow permissions in your browser settings/address bar, or type your response below.'
      );
      return false;
    }

    setMediaPermissionState(hasVideo && micReady ? 'ready' : hasVideo || micReady ? 'partial' : 'blocked');
    return hasVideo || micReady;
  };

  const loadTailoredInterviewQuestions = async (
    roleOverride?: string,
    difficultyOverride?: MockInterviewDifficulty
  ) => {
    const resolvedRole = roleOverride || videoInterviewRole || user.targetRole;
    const resolvedDifficulty = difficultyOverride || interviewDifficulty;
    savedInterviewSessionRef.current = false;
    setLoadingInterviewQ(true);
    setInterviewComplete(false);
    setEarlyConcluded(false);
    setSessionResults([]);
    setAnswerEvaluation(null);
    setTranscript('');
    setInterimText('');
    finalTranscriptRef.current = '';
    sessionBaseTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    setCurrentQIdx(0);
    setFollowUpCount(0);
    setHrMessages([]);
    try {
      const response = await fetch('/api/ai/mock-interview-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetRole: resolvedRole,
          difficulty: resolvedDifficulty,
          resumeSkills,
          profileSkills: user.skills.map((s) => s.name),
          resumeText: localResumeText,
        }),
      });
      const json = await response.json();
      if (json.success && Array.isArray(json.data?.questions) && json.data.questions.length > 0) {
        const qs: VideoMockQuestion[] = json.data.questions;
        setInterviewQuestions(qs);
        const firstName = user.name.trim().split(' ')[0] || 'there';
        const introText = `Hi ${firstName}, welcome! I'm Meera Kapoor, Senior HR Partner. I've gone through your resume for this ${resolvedRole} role, and we'll have a relaxed, natural chat. Let's begin: ${qs[0].question}`;
        setHrMessages([
          {
            id: `hr-intro-${Date.now()}`,
            sender: 'hr',
            text: introText,
            meta: `Question 1 · ${qs[0].type}`,
          },
        ]);
        void speakHRText(introText);
      }
    } catch (err) {
      console.error('Error loading tailored mock interview questions:', err);
    } finally {
      setLoadingInterviewQ(false);
    }
  };

  useEffect(() => {
    if (mockInterviewStage === 'interview' && interviewQuestions.length === 0 && !loadingInterviewQ) {
      loadTailoredInterviewQuestions();
    }
  }, [mockInterviewStage]);

  // Camera & microphone lifecycle tied strictly to Stage 4
  useEffect(() => {
    if (mockInterviewStage !== 'interview') {
      shouldKeepListeningRef.current = false;
      stopMediaTracks();
      if (isListening && recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        setIsListening(false);
        setVoiceModeLabel('');
      }
      stopAllHrVoice();
      return;
    }

    let cancelled = false;
    enableMediaDevices(false).then(() => {
      if (cancelled) stopMediaTracks();
    });

    return () => {
      cancelled = true;
      shouldKeepListeningRef.current = false;
      stopMediaTracks();
      stopAllHrVoice();
    };
  }, [mockInterviewStage]);

  // Re-bind videoRef whenever cameraAvailable or isCameraOn becomes true
  useEffect(() => {
    if (videoRef.current && mediaStreamRef.current && isCameraOn && cameraAvailable) {
      if (videoRef.current.srcObject !== mediaStreamRef.current) {
        videoRef.current.srcObject = mediaStreamRef.current;
      }
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraOn, cameraAvailable, interviewComplete, loadingInterviewQ]);

  const mergeTranscriptSegments = (existingText: string, addition: string) => {
    const cleanExisting = existingText.trim();
    const cleanAdd = addition.trim();
    if (!cleanAdd) return cleanExisting;
    if (!cleanExisting) return cleanAdd;
    return `${cleanExisting} ${cleanAdd}`.replace(/\s+/g, ' ').trim();
  };

  // Encode float/int16 16kHz mono PCM chunks into a universally supported 44-byte RIFF WAV Blob
  const encodeInt16ToWavBlob = (chunks: Int16Array[], totalSamples: number, sampleRate = 16000): Blob => {
    const buffer = new ArrayBuffer(44 + totalSamples * 2);
    const view = new DataView(buffer);
    const writeString = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + totalSamples * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // byte rate
    view.setUint16(32, 2, true); // block align
    view.setUint16(34, 16, true); // bits per sample
    writeString(36, 'data');
    view.setUint32(40, totalSamples * 2, true);

    let offset = 44;
    for (const chunk of chunks) {
      for (let i = 0; i < chunk.length; i++) {
        view.setInt16(offset, chunk[i], true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  };

  const downsampleTo16kInt16 = (input: Float32Array, inputSampleRate: number): { int16: Int16Array; rms: number } => {
    let sumSq = 0;
    for (let i = 0; i < input.length; i++) {
      sumSq += input[i] * input[i];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, input.length));

    const targetRate = 16000;
    if (inputSampleRate === targetRate) {
      const out = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
        const s = Math.max(-1, Math.min(1, input[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return { int16: out, rms };
    }
    const ratio = inputSampleRate / targetRate;
    const newLength = Math.max(1, Math.round(input.length / ratio));
    const out = new Int16Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = input[Math.min(idx, input.length - 1)] || 0;
      const s1 = input[Math.min(idx + 1, input.length - 1)] || s0;
      const sample = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
      out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    return { int16: out, rms };
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read recorded audio'));
      reader.readAsDataURL(blob);
    });

  const transcribeAudioBlob = async (blob: Blob): Promise<string> => {
    const audioBase64 = await blobToBase64(blob);
    const response = await fetch('/api/ai/transcribe-audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType: blob.type || 'audio/wav',
      }),
    });
    const json = await response.json();
    if (!response.ok || !json.success) {
      throw new Error(json?.error || 'Could not transcribe voice recording.');
    }
    return String(json.transcript || '').trim();
  };

  const flushPendingPcmSegment = async (forceFinal = false): Promise<string> => {
    if (pcmInFlightRef.current) {
      await pcmInFlightRef.current;
    }
    const sampleCount = pcmSampleCountRef.current;
    const peakRms = pcmPeakRmsRef.current;
    const minSamples = forceFinal ? 3600 : 19200; // ~0.22s on final flush, ~1.2s during rolling speech
    const minEnergy = forceFinal ? 0.005 : 0.011;

    if (sampleCount < minSamples || peakRms < minEnergy || pcmSamplesRef.current.length === 0) {
      if (forceFinal) {
        pcmSamplesRef.current = [];
        pcmSampleCountRef.current = 0;
        pcmPeakRmsRef.current = 0;
      }
      return finalTranscriptRef.current;
    }

    const chunksToUpload = pcmSamplesRef.current;
    pcmSamplesRef.current = [];
    pcmSampleCountRef.current = 0;
    pcmPeakRmsRef.current = 0;

    const wavBlob = encodeInt16ToWavBlob(chunksToUpload, sampleCount, 16000);
    const task = (async () => {
      try {
        const words = await transcribeAudioBlob(wavBlob);
        if (words) {
          liveSpeechWordsCountRef.current += words.split(/\s+/).length;
          const updated = mergeTranscriptSegments(finalTranscriptRef.current, words);
          finalTranscriptRef.current = updated;
          sessionBaseTranscriptRef.current = updated;
          setTranscript(updated);
          setInterimText('');
          interimTranscriptRef.current = '';
          setSpeechNotice('');
        }
      } catch (err: any) {
        if (forceFinal && !finalTranscriptRef.current) {
          setSpeechNotice(
            err?.message || 'Voice capture could not convert speech right now. You can type your response below.'
          );
        }
      }
    })();

    pcmInFlightRef.current = task;
    await task;
    pcmInFlightRef.current = null;
    return finalTranscriptRef.current;
  };

  // Universal Live PCM WAV Recorder (runs whenever Web Speech API is absent, blocked, or silent on mobile/iframe)
  const startLivePcmStreamingEngine = async (): Promise<boolean> => {
    if (isPcmRecordingRef.current) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      setIsListening(false);
      setVoiceModeLabel('');
      setSpeechNotice('Microphone is unavailable in this browser. Please type your response below.');
      return false;
    }

    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      pcmStreamRef.current = audioStream;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        audioStream.getTracks().forEach((t) => t.stop());
        setIsListening(false);
        setSpeechNotice('Audio processing unavailable in this browser. Please type your response below.');
        return false;
      }

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      pcmCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(audioStream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      pcmSamplesRef.current = [];
      pcmSampleCountRef.current = 0;
      pcmPeakRmsRef.current = 0;
      isPcmRecordingRef.current = true;

      processor.onaudioprocess = (ev) => {
        if (!isPcmRecordingRef.current) return;
        const input = ev.inputBuffer.getChannelData(0);
        const { int16, rms } = downsampleTo16kInt16(input, ctx.sampleRate || 44100);
        pcmSamplesRef.current.push(int16);
        pcmSampleCountRef.current += int16.length;
        if (rms > pcmPeakRmsRef.current) pcmPeakRmsRef.current = rms;
        const meter = Math.min(100, Math.round(rms * 550));
        setAudioLevel(meter);
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);
      pcmProcessorRef.current = processor;

      if (pcmFlushTimerRef.current) window.clearInterval(pcmFlushTimerRef.current);
      pcmFlushTimerRef.current = window.setInterval(() => {
        if (isPcmRecordingRef.current && !pcmInFlightRef.current) {
          void flushPendingPcmSegment(false);
        }
      }, 2200);

      setMicAvailable(true);
      setIsMicOn(true);
      setIsListening(true);
      setVoiceModeLabel('live_ai');
      return true;
    } catch {
      cleanupPcmRecorderNodes();
      setIsListening(false);
      setVoiceModeLabel('');
      setMicAvailable(false);
      setSpeechNotice('Please allow microphone access in your browser or phone settings to use live voice-to-text.');
      return false;
    }
  };

  // Setup Web Speech API with en-IN & duplicate-safe Android/Desktop handling + auto-handoff to live PCM AI transcription
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const isMobileBrowser = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const rec = new SpeechRecognition();
    rec.continuous = !isMobileBrowser;
    rec.interimResults = true;
    rec.lang = 'en-IN';

    rec.onresult = (event: any) => {
      if (speechWatchdogTimerRef.current) {
        window.clearTimeout(speechWatchdogTimerRef.current);
        speechWatchdogTimerRef.current = null;
      }

      let sessionFinals = '';
      let sessionInterim = '';
      let lastFinalNorm = '';

      for (let i = 0; i < event.results.length; i++) {
        const piece = String(event.results[i]?.[0]?.transcript || '').trim();
        if (!piece) continue;
        if (event.results[i].isFinal) {
          const norm = piece.toLowerCase();
          if (norm !== lastFinalNorm) {
            sessionFinals = sessionFinals ? `${sessionFinals} ${piece}` : piece;
            lastFinalNorm = norm;
          }
        } else {
          sessionInterim = sessionInterim ? `${sessionInterim} ${piece}` : piece;
        }
      }

      if (sessionFinals || sessionInterim) {
        liveSpeechWordsCountRef.current += Math.max(
          1,
          `${sessionFinals} ${sessionInterim}`.trim().split(/\s+/).length
        );
      }

      const fullCommitted = mergeTranscriptSegments(sessionBaseTranscriptRef.current, sessionFinals);
      finalTranscriptRef.current = fullCommitted;
      setTranscript(fullCommitted);
      interimTranscriptRef.current = sessionInterim;
      setInterimText(sessionInterim);
    };

    rec.onerror = (e: any) => {
      if (e?.error === 'no-speech') {
        return;
      }
      if (speechWatchdogTimerRef.current) {
        window.clearTimeout(speechWatchdogTimerRef.current);
        speechWatchdogTimerRef.current = null;
      }
      if (e?.error === 'not-allowed' || e?.error === 'permission-denied') {
        speechErroredRef.current = true;
        shouldKeepListeningRef.current = false;
        setIsListening(false);
        setVoiceModeLabel('');
        setMicAvailable(false);
        setSpeechNotice(
          'Microphone permission was denied. Allow microphone access in your browser/phone settings or type your response below.'
        );
        return;
      }
      // On mobile/iframe SpeechRecognition failure (network/audio-capture/service-not-allowed/aborted), switch seamlessly to live PCM AI transcription
      speechErroredRef.current = true;
      shouldKeepListeningRef.current = false;
      try {
        rec.stop();
      } catch {
        // ignore
      }
      void startLivePcmStreamingEngine();
    };

    rec.onend = () => {
      const committed = mergeTranscriptSegments(
        finalTranscriptRef.current,
        interimTranscriptRef.current
      );
      if (committed) {
        finalTranscriptRef.current = committed;
        sessionBaseTranscriptRef.current = committed;
        setTranscript(committed);
      }
      interimTranscriptRef.current = '';
      setInterimText('');

      if (shouldKeepListeningRef.current && !speechErroredRef.current) {
        if (speechRestartTimerRef.current) window.clearTimeout(speechRestartTimerRef.current);
        speechRestartTimerRef.current = window.setTimeout(() => {
          if (!shouldKeepListeningRef.current || speechErroredRef.current) return;
          try {
            rec.start();
          } catch {
            speechErroredRef.current = true;
            shouldKeepListeningRef.current = false;
            void startLivePcmStreamingEngine();
          }
        }, 140);
      }
    };

    recognitionRef.current = rec;
  }, []);

  const toggleMic = async () => {
    unlockAudioPlayback(false);
    if (!micAvailable) {
      await enableMediaDevices(true);
      return;
    }
    if (isListening && isMicOn) {
      await stopVoiceRecordingAndFinalize();
      setIsMicOn(false);
      return;
    }
    setIsMicOn((prev) => !prev);
  };

  const toggleCamera = async () => {
    unlockAudioPlayback(false);
    if (!cameraAvailable) {
      await enableMediaDevices(true);
      return;
    }
    setIsCameraOn((prev) => {
      const next = !prev;
      mediaStreamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
      if (next && videoRef.current && mediaStreamRef.current) {
        videoRef.current.srcObject = mediaStreamRef.current;
        videoRef.current.play().catch(() => {});
      }
      return next;
    });
  };

  const stopVoiceRecordingAndFinalize = async (): Promise<string> => {
    shouldKeepListeningRef.current = false;
    if (speechRestartTimerRef.current) {
      window.clearTimeout(speechRestartTimerRef.current);
      speechRestartTimerRef.current = null;
    }
    if (speechWatchdogTimerRef.current) {
      window.clearTimeout(speechWatchdogTimerRef.current);
      speechWatchdogTimerRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }

    // Commit any live Web Speech interim text immediately
    let combined = mergeTranscriptSegments(
      finalTranscriptRef.current,
      interimTranscriptRef.current || interimText
    );
    finalTranscriptRef.current = combined;
    sessionBaseTranscriptRef.current = combined;
    setTranscript(combined);
    interimTranscriptRef.current = '';
    setInterimText('');

    if (isPcmRecordingRef.current) {
      setIsTranscribingVoice(true);
      try {
        combined = await flushPendingPcmSegment(true);
      } finally {
        setIsTranscribingVoice(false);
      }
    }

    stopAudioTracksOnly();
    setIsListening(false);
    setVoiceModeLabel('');
    return combined.trim();
  };

  const toggleSpeechRecognition = async () => {
    unlockAudioPlayback(false);
    setSpeechNotice('');
    if (isListening) {
      await stopVoiceRecordingAndFinalize();
      return;
    }

    if (!cameraAvailable) {
      void ensureCameraActive();
    }

    // Silence HR voice before candidate begins speaking
    stopAllHrVoice();
    stopAudioTracksOnly();

    const startingText = transcript.trim();
    finalTranscriptRef.current = startingText;
    sessionBaseTranscriptRef.current = startingText;
    interimTranscriptRef.current = '';
    setInterimText('');
    liveSpeechWordsCountRef.current = 0;
    speechErroredRef.current = false;

    if (recognitionRef.current) {
      shouldKeepListeningRef.current = true;
      try {
        recognitionRef.current.start();
        setMicAvailable(true);
        setIsMicOn(true);
        setIsListening(true);
        setVoiceModeLabel('speech');

        // Safety watchdog: if browser/mobile SpeechRecognition stays silent or blocked for 3.2s without producing words,
        // automatically switch to our rolling 16kHz PCM WAV AI streamer so words appear live on any device!
        if (speechWatchdogTimerRef.current) window.clearTimeout(speechWatchdogTimerRef.current);
        speechWatchdogTimerRef.current = window.setTimeout(() => {
          if (
            shouldKeepListeningRef.current &&
            !speechErroredRef.current &&
            liveSpeechWordsCountRef.current === 0 &&
            !isPcmRecordingRef.current
          ) {
            speechErroredRef.current = true;
            shouldKeepListeningRef.current = false;
            try {
              recognitionRef.current?.stop();
            } catch {
              // ignore
            }
            void startLivePcmStreamingEngine();
          }
        }, 3200);
        return;
      } catch {
        shouldKeepListeningRef.current = false;
      }
    }

    // Browser lacks SpeechRecognition (e.g. iOS Safari) -> start live rolling PCM WAV AI transcription
    await startLivePcmStreamingEngine();
  };

  const currentInterviewQ = interviewQuestions[currentQIdx];

  const handleSendInterviewResponse = async () => {
    unlockAudioPlayback(false);
    if (!currentInterviewQ || isTranscribingVoice || isEvaluatingAnswer) return;
    const combinedAnswer = isListening
      ? await stopVoiceRecordingAndFinalize()
      : mergeTranscriptSegments(transcript, interimText);
    if (!combinedAnswer) {
      setSpeechNotice('No voice text was captured yet. Speak clearly into your mic or type your answer below.');
      return;
    }

    const candidateMsg: HrChatMessage = {
      id: `cand-${Date.now()}`,
      sender: 'candidate',
      text: combinedAnswer,
      meta: `${user.name}`,
    };
    setHrMessages((prev) => [...prev, candidateMsg]);
    setTranscript('');
    setInterimText('');
    finalTranscriptRef.current = '';
    sessionBaseTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    setIsEvaluatingAnswer(true);

    const nextQ =
      currentQIdx + 1 < interviewQuestions.length ? interviewQuestions[currentQIdx + 1] : null;
    const updatedHistory = [...hrMessages, candidateMsg].map((m) => ({
      sender: m.sender,
      text: m.text,
    }));

    try {
      const response = await fetch('/api/ai/hr-interview-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidateName: user.name,
          targetRole: videoInterviewRole || user.targetRole,
          difficulty: interviewDifficulty,
          skills: combinedInterviewSkills,
          resumeText: localResumeText,
          questionType: currentInterviewQ.type,
          currentQuestion: currentInterviewQ.question,
          candidateAnswer: combinedAnswer,
          nextQuestion: nextQ,
          followUpCount,
          questionsAskedCount: currentQIdx + 1,
          maxQuestions: 5,
          conversationHistory: updatedHistory,
          priorScores: sessionResults.map((r) => r.eval.score),
        }),
      });
      const json = await response.json();
      if (json.success && json.data) {
        const reply = json.data;
        const evalPayload: VideoAnswerEvaluation = {
          score: Number(reply.score || 70),
          confidenceRating: String(reply.confidenceRating || 'Good'),
          relevance: Number(reply.relevance ?? reply.score ?? 70),
          technicalAccuracy: Number(reply.technicalAccuracy || reply.score || 70),
          completeness: Number(reply.completeness ?? reply.score ?? 70),
          communicationClarity: Number(reply.communicationClarity || reply.score || 72),
          positiveFeedback: String(reply.positiveFeedback || ''),
          areasForImprovement: String(reply.areasForImprovement || ''),
          recommendedAnswerAddition: String(reply.recommendedAnswerAddition || ''),
        };

        setAnswerEvaluation(evalPayload);
        const nextSessionResults = [
          ...sessionResults.filter((item) => item.question.id !== currentInterviewQ.id),
          { question: currentInterviewQ, answer: combinedAnswer, eval: evalPayload },
        ];
        setSessionResults(nextSessionResults);

        const hrCombinedText = `${reply.hrReaction} ${reply.followUpOrTransition}`.trim();
        const action = String(
          reply.interviewAction || (reply.shouldAdvance ? (nextQ ? 'next_question' : 'complete') : 'follow_up')
        );
        const isConcluding =
          Boolean(reply.interviewComplete) || action === 'conclude_early' || action === 'complete';
        const shouldAdvance = Boolean(reply.shouldAdvance) && action !== 'follow_up';

        const resolvedNextQuestion: VideoMockQuestion | null =
          !isConcluding &&
          shouldAdvance &&
          reply.nextQuestionObj &&
          typeof reply.nextQuestionObj.question === 'string' &&
          reply.nextQuestionObj.question.trim()
            ? {
                id: String(reply.nextQuestionObj.id || `mq-dyn-${currentQIdx + 2}`),
                type: reply.nextQuestionObj.type || nextQ?.type || 'Resume Deep-Dive',
                question: reply.nextQuestionObj.question.trim(),
                contextHint: String(
                  reply.nextQuestionObj.contextHint ||
                    nextQ?.contextHint ||
                    'Give a specific, resume-backed example.'
                ),
                expectedKeywords: Array.isArray(reply.nextQuestionObj.expectedKeywords)
                  ? reply.nextQuestionObj.expectedKeywords
                  : nextQ?.expectedKeywords || combinedInterviewSkills.slice(0, 3),
                durationSeconds: Number(reply.nextQuestionObj.durationSeconds || 120),
              }
            : nextQ;

        if (shouldAdvance && !isConcluding && resolvedNextQuestion) {
          setInterviewQuestions((prev) => {
            const copy = [...prev];
            copy[currentQIdx + 1] = resolvedNextQuestion;
            return copy;
          });
        }

        setHrMessages((prev) => [
          ...prev,
          {
            id: `hr-${Date.now()}`,
            sender: 'hr',
            text: hrCombinedText,
            meta: isConcluding
              ? action === 'conclude_early'
                ? 'Interview Concluded Early'
                : 'Interview Closing'
              : shouldAdvance && resolvedNextQuestion
              ? `Question ${currentQIdx + 2} · ${resolvedNextQuestion.type}`
              : `Follow-up · ${currentInterviewQ.type}`,
          },
        ]);

        speakHRText(hrCombinedText);

        const finalizeInterviewAndPersist = (endedEarly: boolean) => {
          setFollowUpCount(0);
          setEarlyConcluded(endedEarly);
          setInterviewComplete(true);
          if (!savedInterviewSessionRef.current && nextSessionResults.length > 0) {
            savedInterviewSessionRef.current = true;
            const totalScore = Math.round(
              nextSessionResults.reduce((acc, item) => acc + item.eval.score, 0) /
                nextSessionResults.length
            );
            const summaryFeedback = nextSessionResults
              .map((item, i) => `Q${i + 1}: ${item.eval.areasForImprovement || item.eval.positiveFeedback}`)
              .filter(Boolean)
              .slice(0, 3)
              .join(' | ');
            void saveCompletedInterviewSession({
              interviewId: `int-${Date.now()}`,
              jobRole: videoInterviewRole || user.targetRole || 'Full Stack Developer',
              difficulty: interviewDifficulty,
              questions: nextSessionResults.map((r) => r.question.question),
              answers: nextSessionResults.map((r) => r.answer),
              individualScores: nextSessionResults.map((r, idx) => ({
                questionIndex: idx,
                questionType: r.question.type,
                score: r.eval.score,
                relevance: r.eval.relevance,
                technicalAccuracy: r.eval.technicalAccuracy,
                completeness: r.eval.completeness,
                communicationClarity: r.eval.communicationClarity,
              })),
              totalScore,
              feedback: summaryFeedback || `Completed ${nextSessionResults.length} interview rounds.`,
              createdAt: new Date().toISOString(),
            });
          }
        };

        if (isConcluding) {
          finalizeInterviewAndPersist(
            action === 'conclude_early' || Boolean(reply.earlyConcluded)
          );
        } else if (shouldAdvance) {
          setFollowUpCount(0);
          if (resolvedNextQuestion) {
            setCurrentQIdx((prev) => prev + 1);
          } else {
            finalizeInterviewAndPersist(false);
          }
        } else {
          setFollowUpCount((prev) => prev + 1);
        }
      }
    } catch (err) {
      console.error('Error getting HR response:', err);
    } finally {
      setIsEvaluatingAnswer(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const stages: Array<{ id: MockInterviewStage; label: string; step: string; icon: any }> = [
    { id: 'resume', label: 'Resume ATS Checker', step: '01', icon: FileText },
    { id: 'aptitude', label: 'Aptitude Assessment', step: '02', icon: Brain },
    { id: 'coding', label: 'Technical Coding Round', step: '03', icon: Code2 },
    { id: 'interview', label: 'HR & Video Interview', step: '04', icon: Video },
  ];

  const avgInterviewScore =
    sessionResults.length > 0
      ? Math.round(sessionResults.reduce((acc, r) => acc + r.eval.score, 0) / sessionResults.length)
      : 0;

  return (
    <div className="space-y-6 pb-10">
      {/* Unified Hub Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Mock Interview & Placement Readiness Hub
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Complete all 4 rounds in one workspace: Resume ATS scan, non-repeating Aptitude test, Coding IDE, and Voice/Video HR interview tailored to your resume skills.
            </p>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 font-medium shrink-0">
            Target Role: <strong className="text-slate-900 dark:text-white">{user.targetRole}</strong>
          </div>
        </div>

        {/* 4-Stage Segmented Stepper */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          {stages.map((st) => {
            const Icon = st.icon;
            const active = mockInterviewStage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setMockInterviewStage(st.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
                <div className="min-w-0">
                  <div className={`text-[10px] font-mono tabular-nums ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                    Stage {st.step}
                  </div>
                  <div className="text-xs font-semibold truncate">{st.label}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* STAGE 1: RESUME ATS CHECKER                                           */}
      {/* ===================================================================== */}
      {mockInterviewStage === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                Resume Text & Upload
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => resumeFileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .txt/.md</span>
                </button>
                <input
                  ref={resumeFileInputRef}
                  type="file"
                  accept=".txt,.md,.csv"
                  onChange={handleResumeFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => setLocalResumeText(defaultSampleResume)}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium cursor-pointer"
                >
                  Reset Template
                </button>
              </div>
            </div>

            <textarea
              value={localResumeText}
              onChange={(e) => setLocalResumeText(e.target.value)}
              rows={16}
              placeholder="Paste your resume text here to check ATS score and extract skills..."
              className="w-full p-3.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed"
            />

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Extracted skills automatically personalize Stage 4 HR & Video Interview.
              </span>
              <button
                type="button"
                onClick={runResumeAnalysis}
                disabled={analyzingResume || !localResumeText.trim()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Sparkles className={`w-4 h-4 ${analyzingResume ? 'animate-spin' : ''}`} />
                <span>{analyzingResume ? 'Analyzing...' : 'Check ATS Score'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            {analyzingResume ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
                <div className="w-9 h-9 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin mx-auto" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Scanning resume for ATS compatibility & skills...
                </p>
              </div>
            ) : resumeResult ? (
              <div className="space-y-4">
                <div className="bg-slate-900 text-white rounded-2xl p-5 flex items-center justify-between border border-slate-800">
                  <div>
                    <div className="text-xs text-blue-300 font-semibold">ATS Compatibility Score</div>
                    <div className="text-3xl font-bold tabular-nums mt-0.5">{resumeResult.atsScore} / 100</div>
                    <p className="text-xs text-slate-300 mt-1">{resumeResult.verdict}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      loadTailoredInterviewQuestions();
                      setMockInterviewStage('interview');
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <span>Interview on Skills</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Extracted Resume Skills */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Extracted Resume Skills ({resumeResult.extractedSkills?.length || 0})
                    </h3>
                    <button
                      type="button"
                      onClick={handleSyncExtractedToProfile}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to Profile Skills</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {resumeResult.extractedSkills?.map((skill: string) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                  {syncedSkillsNote && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{syncedSkillsNote}</p>
                  )}
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                  <h3 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Key Strengths
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {resumeResult.keyStrengths?.map((s: string, idx: number) => (
                      <li key={idx}>• {s}</li>
                    ))}
                  </ul>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5 mb-2">
                      <AlertCircle className="w-4 h-4" />
                      Missing Critical Keywords
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {resumeResult.criticalMissingKeywords?.join(' · ') || 'None detected'}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-1.5">
                      Actionable Improvements
                    </h4>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {resumeResult.actionableTips?.map((tip: string, idx: number) => (
                        <li key={idx}>• {tip}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {resumeResult.improvedSummaryDraft && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        AI-Optimized Professional Summary
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(resumeResult.improvedSummaryDraft);
                          setCopiedSummary(true);
                          setTimeout(() => setCopiedSummary(false), 2000);
                        }}
                        className="text-xs text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedSummary ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {resumeResult.improvedSummaryDraft}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
                <FileText className="w-10 h-10 text-blue-500 mx-auto" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Scan Your Resume for ATS Readiness
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Check keyword alignment, optimize your summary, and extract verified skills to tailor your HR & Video Interview questions.
                </p>
                <button
                  type="button"
                  onClick={runResumeAnalysis}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Run ATS Resume Scan
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STAGE 2: APTITUDE ASSESSMENT (10 NON-REPEATING QUESTIONS)             */}
      {/* ===================================================================== */}
      {mockInterviewStage === 'aptitude' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Brain className="w-5 h-5 text-blue-600" />
                Aptitude Assessment (10 Unique Questions)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                AI-controlled non-repeating question bank · {seenAptitudeCount} unique questions served across sessions
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={aptFocus}
                onChange={(e) => {
                  const next = e.target.value as typeof aptFocus;
                  setAptFocus(next);
                  loadAptitudeQuestions(next);
                }}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="Mixed">Mixed Topics</option>
                <option value="Quantitative">Quantitative</option>
                <option value="Logical Reasoning">Logical Reasoning</option>
                <option value="Verbal Ability">Verbal Ability</option>
              </select>

              <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                <span>{formatTimer(aptSecondsLeft)}</span>
              </div>

              <button
                type="button"
                onClick={() => loadAptitudeQuestions()}
                disabled={aptLoading}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${aptLoading ? 'animate-spin' : ''}`} />
                <span>New 10 Questions</span>
              </button>
            </div>
          </div>

          {aptLoading ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-9 h-9 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Generating 10 fresh non-repeating aptitude questions...
              </p>
            </div>
          ) : aptQuestions.length > 0 ? (
            <div className="space-y-6">
              {/* Result Summary if Submitted */}
              {aptSubmitted && (
                <div className="p-5 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-blue-300 font-semibold">Assessment Completed</div>
                    <div className="text-2xl font-bold tabular-nums mt-0.5">
                      Score: {aptScore} / {aptQuestions.length} ({Math.round((aptScore / aptQuestions.length) * 100)}%)
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      Review step-by-step explanations below, or generate 10 brand-new questions with zero repeats.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => loadAptitudeQuestions()}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Try 10 Fresh Questions
                    </button>
                    <button
                      type="button"
                      onClick={() => setMockInterviewStage('coding')}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Next: Coding Round
                    </button>
                  </div>
                </div>
              )}

              {/* Question Navigator 1-10 */}
              <div className="flex flex-wrap items-center gap-1.5">
                {aptQuestions.map((q, idx) => {
                  const answered = aptAnswers[q.id] !== undefined;
                  const isCorrect = aptAnswers[q.id] === q.correctIndex;
                  const isCurrent = idx === aptCurrentIndex;
                  let btnStyle = 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
                  if (aptSubmitted) {
                    btnStyle = isCorrect
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-rose-600 text-white border-rose-600';
                  } else if (isCurrent) {
                    btnStyle = 'bg-blue-600 text-white border-blue-600';
                  } else if (answered) {
                    btnStyle = 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800';
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setAptCurrentIndex(idx)}
                      className={`w-9 h-9 rounded-lg border text-xs font-bold tabular-nums transition cursor-pointer ${btnStyle}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {/* Active Question or Full Review List */}
              {!aptSubmitted ? (
                (() => {
                  const activeQ = aptQuestions[aptCurrentIndex];
                  return (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          Question {aptCurrentIndex + 1} of {aptQuestions.length} · {activeQ.category}
                        </span>
                        <span className="tabular-nums">
                          {Object.keys(aptAnswers).length} / {aptQuestions.length} answered
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-relaxed">
                        {activeQ.question}
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {activeQ.options.map((opt, oIdx) => {
                          const selected = aptAnswers[activeQ.id] === oIdx;
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() =>
                                setAptAnswers((prev) => ({ ...prev, [activeQ.id]: oIdx }))
                              }
                              className={`p-3.5 rounded-xl border text-left text-xs font-medium transition cursor-pointer flex items-center gap-3 ${
                                selected
                                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-600 text-blue-900 dark:text-blue-200 font-semibold'
                                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span
                                className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                  selected
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {String.fromCharCode(65 + oIdx)}
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setAptCurrentIndex((i) => Math.max(0, i - 1))}
                          disabled={aptCurrentIndex === 0}
                          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                        >
                          Previous
                        </button>

                        <div className="flex items-center gap-2">
                          {aptCurrentIndex < aptQuestions.length - 1 ? (
                            <button
                              type="button"
                              onClick={() => setAptCurrentIndex((i) => i + 1)}
                              className="px-4 py-2 bg-slate-900 dark:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              Next Question
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => setAptSubmitted(true)}
                            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            Submit Assessment
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {aptQuestions.map((q, idx) => {
                    const userChoice = aptAnswers[q.id];
                    const isCorrect = userChoice === q.correctIndex;
                    return (
                      <div key={q.id} className="pt-4 first:pt-0 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            Q{idx + 1}. {q.question}
                          </span>
                          <span
                            className={`font-semibold shrink-0 ${
                              isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isCorrect ? 'Correct' : 'Incorrect'}
                          </span>
                        </div>
                        <div className="text-slate-600 dark:text-slate-300">
                          Your answer: <strong>{userChoice !== undefined ? q.options[userChoice] : 'Skipped'}</strong>
                          {' · '}
                          Correct answer: <strong className="text-emerald-600 dark:text-emerald-400">{q.options[q.correctIndex]}</strong>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg">
                          Explanation: {q.explanation}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* ===================================================================== */}
      {/* STAGE 3: TECHNICAL CODING ROUND (SPLIT-SCREEN IDE, 3 LOGIC QUESTIONS) */}
      {/* ===================================================================== */}
      {mockInterviewStage === 'coding' && (
        <div className="space-y-4">
          {/* Top Coding Toolbar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {codingProblems.map((prob, idx) => {
                const isActive = idx === activeProblemIdx;
                const isSolved = solvedProblemIds.includes(prob.id);
                return (
                  <button
                    key={prob.id}
                    type="button"
                    onClick={() => {
                      setActiveProblemIdx(idx);
                      setCodingResult(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>Problem {idx + 1}</span>
                    {isSolved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Language:
              </label>
              <select
                value={codingLang}
                onChange={(e) => handleLanguageChange(e.target.value as CodingLanguage)}
                className="px-3 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white cursor-pointer"
              >
                <option value="Python">Python</option>
                <option value="JavaScript">JavaScript</option>
                <option value="Java">Java</option>
                <option value="C++">C++</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  if (currentProblem) {
                    setCodeByProblem((prev) => ({
                      ...prev,
                      [currentProblem.id]: currentProblem.starterCode?.[codingLang] || '',
                    }));
                    setCodingResult(null);
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={() => loadCodingProblems()}
                disabled={codingLoading}
                title={`Generates 3 brand-new problems avoiding all ${seenCodingCount} previously shown questions`}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${codingLoading ? 'animate-spin' : ''}`} />
                <span>Create New Questions</span>
              </button>
            </div>
          </div>

          {codingLoading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
              <div className="w-9 h-9 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Preparing 3 logic-based coding problems for {codingLang}...
              </p>
            </div>
          ) : currentProblem ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* LEFT SIDE: Problem Statement + Code Editor */}
              <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
                <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {activeProblemIdx + 1}. {currentProblem.title}
                    </h2>
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {currentProblem.difficulty}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {currentProblem.description}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {currentProblem.examples?.slice(0, 2).map((ex, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px] font-mono space-y-0.5"
                      >
                        <div className="text-slate-500">Input: <span className="text-slate-900 dark:text-slate-100">{ex.input}</span></div>
                        <div className="text-slate-500">Output: <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{ex.output}</span></div>
                      </div>
                    ))}
                  </div>
                  {currentProblem.constraints?.length > 0 && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Constraints: {currentProblem.constraints.join(' · ')}
                    </div>
                  )}
                </div>

                {/* Code Editor Area */}
                <div className="flex-1 flex flex-col space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-blue-600" />
                      Write Code ({codingLang})
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Tab supported · {currentCode.split('\n').length} lines
                    </span>
                  </div>
                  <textarea
                    value={currentCode}
                    onChange={(e) =>
                      setCodeByProblem((prev) => ({
                        ...prev,
                        [currentProblem.id]: e.target.value,
                      }))
                    }
                    onKeyDown={handleEditorKeyDown}
                    rows={14}
                    spellCheck={false}
                    className="w-full flex-1 p-4 text-xs font-mono bg-slate-950 text-slate-100 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed resize-y"
                    placeholder={`Write your ${codingLang} solution here...`}
                  />
                </div>
              </div>

              {/* RIGHT SIDE: Run Code, Output Console & Test Cases */}
              <div className="lg:col-span-5 bg-slate-950 text-slate-100 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Terminal className="w-4 h-4 text-emerald-400" />
                      <span>Execution & Test Runner</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRunOrSubmitCode('run')}
                        disabled={codingRunning}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{codingRunning ? 'Running...' : 'Run Code'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRunOrSubmitCode('submit')}
                        disabled={codingRunning}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Submit</span>
                      </button>
                    </div>
                  </div>

                  {codingRunning ? (
                    <div className="py-14 text-center space-y-2">
                      <div className="w-8 h-8 rounded-full border-3 border-slate-700 border-t-emerald-400 animate-spin mx-auto" />
                      <p className="text-xs text-slate-400">
                        Compiling & executing test cases in {codingLang}...
                      </p>
                    </div>
                  ) : codingResult ? (
                    <div className="space-y-4">
                      {/* Status Banner */}
                      <div
                        className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
                          codingResult.allPassed
                            ? 'bg-emerald-950/50 border-emerald-700 text-emerald-300'
                            : 'bg-rose-950/50 border-rose-700 text-rose-300'
                        }`}
                      >
                        <div className="font-bold">
                          {codingResult.compiled
                            ? codingResult.allPassed
                              ? `Accepted (${codingResult.passedCount}/${codingResult.totalCount} Passed)`
                              : `${codingResult.passedCount}/${codingResult.totalCount} Test Cases Passed`
                            : 'Compilation / Syntax Error'}
                        </div>
                        <span className="font-mono text-[11px] tabular-nums">
                          {codingResult.runtimeMs} ms
                        </span>
                      </div>

                      {codingResult.errorMessage && (
                        <pre className="p-3 rounded-lg bg-rose-950/40 border border-rose-800 text-[11px] font-mono text-rose-200 whitespace-pre-wrap">
                          {codingResult.errorMessage}
                        </pre>
                      )}

                      {/* Test Cases Breakdown */}
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          Test Case Output
                        </div>
                        {codingResult.testResults?.map((tc, i) => (
                          <div
                            key={i}
                            className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400">Case {i + 1}</span>
                              <span
                                className={
                                  tc.passed ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                                }
                              >
                                {tc.passed ? 'PASSED' : 'FAILED'}
                              </span>
                            </div>
                            <div className="text-slate-300 truncate">Input: {tc.input}</div>
                            <div className="text-slate-400">
                              Expected: <span className="text-slate-200">{tc.expectedOutput}</span>
                              {' · '}
                              Output: <span className={tc.passed ? 'text-emerald-400' : 'text-rose-400'}>{tc.actualOutput}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Console Output & AI Complexity Review */}
                      <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Console Output</span>
                          <span className="font-mono text-blue-400">{codingResult.complexity}</span>
                        </div>
                        <p className="font-mono text-[11px] text-slate-300 whitespace-pre-wrap">
                          {codingResult.stdout}
                        </p>
                        <p className="text-xs text-slate-300 pt-1.5 border-t border-slate-800">
                          {codingResult.feedback}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="py-10 space-y-4">
                      <div className="text-xs text-slate-400 space-y-2">
                        <p className="font-semibold text-slate-200">Sample Test Cases Ready:</p>
                        {currentProblem.testCases.map((tc, i) => (
                          <div key={i} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px]">
                            Case {i + 1}: Input = {tc.input} → Expected = {tc.expectedOutput}
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-slate-500">
                        Write your solution on the left and click <strong>Run Code</strong> to execute test cases and inspect output here.
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400 tabular-nums">
                    Solved: {solvedProblemIds.length} / {codingProblems.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMockInterviewStage('interview')}
                    className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>Proceed to HR & Video Interview</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* ===================================================================== */}
      {/* STAGE 4: LIVE HR & VIDEO INTERVIEW (VOICE, VIDEO & TEXT CONVERSATION) */}
      {/* ===================================================================== */}
      {mockInterviewStage === 'interview' && (
        <div className="space-y-4">
          {/* Header Banner */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-blue-600" />
                Live HR & Technical Video Interview
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Conversational screening tailored to your skills:{' '}
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {combinedInterviewSkills.slice(0, 8).join(', ') || 'Software Engineering'}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={videoInterviewRole || user.targetRole}
                onChange={(e) => {
                  setVideoInterviewRole(e.target.value);
                  void loadTailoredInterviewQuestions(e.target.value, interviewDifficulty);
                }}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white cursor-pointer"
              >
                <option value="Full Stack Developer">Full Stack Developer</option>
                <option value="Data Scientist">Data Scientist</option>
                <option value="Cloud & DevOps Engineer">Cloud & DevOps Engineer</option>
                <option value="Cybersecurity Analyst">Cybersecurity Analyst</option>
                <option value="Mobile App Developer">Mobile App Developer</option>
                <option value="AI/ML Engineer">AI/ML Engineer</option>
                <option value="UI/UX Designer">UI/UX Designer</option>
              </select>

              <select
                aria-label="Interview Difficulty"
                value={interviewDifficulty}
                onChange={(e) => {
                  const nextDiff = e.target.value as MockInterviewDifficulty;
                  setInterviewDifficulty(nextDiff);
                  void loadTailoredInterviewQuestions(
                    videoInterviewRole || user.targetRole,
                    nextDiff
                  );
                }}
                className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white cursor-pointer"
              >
                <option value="Beginner">Difficulty: Beginner</option>
                <option value="Intermediate">Difficulty: Intermediate</option>
                <option value="Hard">Difficulty: Hard</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  const nextVal = !hrVoiceEnabled;
                  setHrVoiceEnabled(nextVal);
                  if (nextVal) {
                    unlockAudioPlayback(false);
                    const lastHr = [...hrMessages].reverse().find((m) => m.sender === 'hr');
                    if (lastHr) void speakHRText(lastHr.text, true);
                  } else {
                    stopAllHrVoice();
                  }
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  hrVoiceEnabled
                    ? 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {hrVoiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{hrVoiceEnabled ? 'HR Voice On' : 'HR Voice Muted'}</span>
              </button>

              <select
                aria-label="HR Voice Speed"
                value={String(hrVoiceRate)}
                onChange={(e) => {
                  const nextRate = Number(e.target.value);
                  setHrVoiceRate(nextRate);
                }}
                className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="0.75">Pace: Very Slow</option>
                <option value="0.82">Pace: Slow & Clear</option>
                <option value="0.92">Pace: Normal</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  unlockAudioPlayback(false);
                  loadTailoredInterviewQuestions();
                }}
                disabled={loadingInterviewQ}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingInterviewQ ? 'animate-spin' : ''}`} />
                <span>Restart Interview</span>
              </button>
            </div>
          </div>

          {needsAudioUnlock && hrVoiceEnabled && (
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 text-xs flex flex-wrap items-center justify-between gap-3">
              <span>Tap once to enable live HR interviewer audio on this device.</span>
              <button
                type="button"
                onClick={() => {
                  const lastHr = [...hrMessages].reverse().find((m) => m.sender === 'hr');
                  if (lastHr && !pendingHrSpeechRef.current) {
                    pendingHrSpeechRef.current = lastHr.text;
                  }
                  unlockAudioPlayback(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Tap to Hear HR Voice</span>
              </button>
            </div>
          )}

          {speechNotice && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between gap-3">
              <span>{speechNotice}</span>
              <button
                type="button"
                onClick={() => enableMediaDevices(true)}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold shrink-0 cursor-pointer"
              >
                Retry Camera & Mic
              </button>
            </div>
          )}

          {loadingInterviewQ ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
              <div className="w-9 h-9 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Connecting you with your HR interviewer and tailoring questions to your profile...
              </p>
            </div>
          ) : interviewComplete ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="text-center space-y-2">
                <div className={`w-14 h-14 rounded-full border flex items-center justify-center mx-auto ${
                  earlyConcluded
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800'
                    : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800'
                }`}>
                  <Award className={`w-7 h-7 ${earlyConcluded ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {earlyConcluded
                    ? `Interview Wrapped Up After ${sessionResults.length} Questions`
                    : `4-Stage Mock Interview Complete — Great Effort, ${user.name}`}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
                  {earlyConcluded
                    ? 'The interviewer concluded this round early so you can focus on accuracy, resume-backed examples, and clearer depth before retaking.'
                    : `Here is your complete readiness summary across all 4 stages and specific areas where ${user.name.split(' ')[0]} should focus next.`}
                </p>
              </div>

              {/* Overall 4-Stage Scorecard */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Stage 01 · Resume ATS
                  </div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {resumeResult ? `${resumeResult.atsScore} / 100` : 'Pending'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {resumeResult
                      ? `${resumeResult.criticalMissingKeywords?.length || 0} missing keywords`
                      : 'Run Stage 1 to score resume'}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Stage 02 · Aptitude
                  </div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {aptSubmitted && aptQuestions.length > 0
                      ? `${aptScore} / ${aptQuestions.length}`
                      : 'Pending'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {aptSubmitted && aptQuestions.length > 0
                      ? `${Math.round((aptScore / aptQuestions.length) * 100)}% accuracy`
                      : 'Submit Stage 2 to evaluate'}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Stage 03 · Coding Round
                  </div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {codingProblems.length > 0
                      ? `${solvedProblemIds.length} / ${codingProblems.length} Solved`
                      : 'Pending'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {codingProblems.length > 0
                      ? codingResult?.complexity || 'Submit code tests'
                      : 'Open Stage 3 IDE'}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1">
                  <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    Stage 04 · HR Interview
                  </div>
                  <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {avgInterviewScore} / 100
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    {sessionResults.length} questions answered
                  </div>
                </div>
              </div>

              {/* Actionable 4-Stage "Where to Improve" Summary */}
              <div className="p-5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/70 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Key Areas Where You Should Improve
                </h3>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {resumeResult?.criticalMissingKeywords?.length > 0 && (
                    <li>
                      • <strong>Resume (Stage 1):</strong> Add missing role keywords ({resumeResult.criticalMissingKeywords.slice(0, 4).join(', ')}) and quantify project impact.
                    </li>
                  )}
                  {!resumeResult && (
                    <li>
                      • <strong>Resume (Stage 1):</strong> Run the ATS Resume Checker first so your projects and keywords are verified before real interviews.
                    </li>
                  )}
                  {aptSubmitted && aptQuestions.length > 0 && aptScore < aptQuestions.length && (
                    <li>
                      • <strong>Aptitude (Stage 2):</strong> You missed {aptQuestions.length - aptScore} of {aptQuestions.length} questions — focus on{' '}
                      {Array.from(
                        new Set(
                          aptQuestions
                            .filter((q) => aptAnswers[q.id] !== q.correctIndex)
                            .map((q) => q.category)
                        )
                      ).join(', ') || 'timed problem accuracy'}.
                    </li>
                  )}
                  {(!aptSubmitted || aptQuestions.length === 0) && (
                    <li>
                      • <strong>Aptitude (Stage 2):</strong> Complete the 10-question Aptitude round to benchmark Quantitative, Logical, and Verbal speed.
                    </li>
                  )}
                  {codingProblems.length > 0 && solvedProblemIds.length < codingProblems.length && (
                    <li>
                      • <strong>Technical Coding (Stage 3):</strong> Revisit unsolved problems ({codingProblems.filter((p) => !solvedProblemIds.includes(p.id)).map((p) => p.title).join(', ')}) to strengthen edge-case handling.
                    </li>
                  )}
                  {sessionResults.map((r, i) => (
                    <li key={`imp-${i}`}>
                      • <strong>HR Q{i + 1} ({r.question.type}):</strong> {r.eval.areasForImprovement}{' '}
                      <span className="text-slate-500 dark:text-slate-400">({r.eval.recommendedAnswerAddition})</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Per-Question HR Breakdown */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  HR Question-by-Question Evaluation
                </h3>
                {sessionResults.map((res, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">
                        Q{idx + 1} · {res.question.type}
                      </span>
                      <span className={`font-bold tabular-nums ${
                        res.eval.score >= 70
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}>
                        {res.eval.score} / 100 · Rel {res.eval.relevance ?? res.eval.score}% · Tech {res.eval.technicalAccuracy}% · Comp {res.eval.completeness ?? res.eval.score}%
                      </span>
                    </div>
                    <p className="text-slate-900 dark:text-slate-100 font-medium">{res.question.question}</p>
                    <p className="text-emerald-700 dark:text-emerald-400 text-[11px]">
                      <strong>Strength:</strong> {res.eval.positiveFeedback}
                    </p>
                    <p className="text-amber-700 dark:text-amber-300 text-[11px]">
                      <strong>Improve:</strong> {res.eval.areasForImprovement}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMockInterviewStage('resume')}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Review Resume & Earlier Stages
                </button>
                <button
                  type="button"
                  onClick={() => loadTailoredInterviewQuestions()}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Start New HR Session</span>
                </button>
              </div>
            </div>
          ) : currentInterviewQ ? (
            <div className="space-y-4">
              {/* ZONE 1 (FIXED ABOVE): AI HR INTERVIEWER + CANDIDATE CAMERA STUDIO */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Left 7 cols: AI HR Live Card + Active Question Prompt */}
                <div className="lg:col-span-7 bg-slate-900 text-white border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center font-bold text-sm shrink-0 transition-all ${
                          hrSpeaking ? 'ring-4 ring-blue-400/50 animate-pulse' : ''
                        }`}
                      >
                        MK
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">Meera Kapoor</div>
                        <div className="text-[11px] text-blue-300">Senior HR & Talent Partner · Indian English</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                          hrSpeaking
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {hrSpeaking ? 'HR Speaking...' : 'Listening to You'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          unlockAudioPlayback(false);
                          const lastHr = [...hrMessages].reverse().find((m) => m.sender === 'hr');
                          void speakHRText(lastHr ? lastHr.text : currentInterviewQ.question, true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Replay Voice</span>
                      </button>
                    </div>
                  </div>

                  {/* Current Active HR Question Pinned Above */}
                  <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold uppercase tracking-wider text-blue-300">
                        Question {currentQIdx + 1} · {currentInterviewQ.type}
                      </span>
                      <span className="text-slate-400">Resume-connected HR screening</span>
                    </div>
                    <p className="text-sm text-white font-medium leading-relaxed">
                      {currentInterviewQ.question}
                    </p>
                    <p className="text-[11px] text-slate-300">
                      Tip: {currentInterviewQ.contextHint}
                    </p>
                  </div>
                </div>

                {/* Right 5 cols: Candidate Live Camera & Audio Controls */}
                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-col justify-between gap-3">
                  <div className="relative bg-slate-950 rounded-xl overflow-hidden aspect-video border border-slate-800">
                    {cameraAvailable && isCameraOn ? (
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        onLoadedMetadata={(e) => {
                          e.currentTarget.play().catch(() => {});
                        }}
                        className="w-full h-full object-cover scale-x-[-1]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 p-4 text-center space-y-2">
                        <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-base text-white">
                          {user.name.charAt(0)}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-white">
                            {micAvailable ? 'Audio Studio Ready' : 'Candidate Studio'}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {mediaPermissionState === 'blocked'
                              ? 'Allow browser camera/mic or type below'
                              : cameraAvailable
                              ? 'Camera paused'
                              : 'Voice & text live mode'}
                          </div>
                        </div>
                        {(!cameraAvailable || !micAvailable) && (
                          <button
                            type="button"
                            onClick={() => enableMediaDevices(true)}
                            className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Enable Camera & Mic
                          </button>
                        )}
                      </div>
                    )}
                    <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-black/75 text-white text-[11px] font-medium flex items-center gap-2">
                      <span>{user.name}</span>
                      {((micAvailable && isMicOn) || isListening) && (
                        <span className="flex items-end gap-0.5 h-3">
                          <span
                            className={`w-0.5 bg-emerald-400 rounded-full transition-all ${isListening && audioLevel === 0 ? 'animate-pulse' : ''}`}
                            style={{ height: `${Math.max(isListening ? 55 : 25, audioLevel)}%` }}
                          />
                          <span
                            className={`w-0.5 bg-emerald-400 rounded-full transition-all ${isListening && audioLevel === 0 ? 'animate-pulse' : ''}`}
                            style={{ height: `${Math.max(isListening ? 85 : 35, Math.min(100, audioLevel * 1.2))}%` }}
                          />
                          <span
                            className={`w-0.5 bg-emerald-400 rounded-full transition-all ${isListening && audioLevel === 0 ? 'animate-pulse' : ''}`}
                            style={{ height: `${Math.max(isListening ? 45 : 20, Math.round(audioLevel * 0.8))}%` }}
                          />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleMic}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        micAvailable && isMicOn
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {micAvailable && isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                      <span>{!micAvailable ? 'Allow Mic' : isMicOn ? 'Mic Active' : 'Mic Muted'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleCamera}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        cameraAvailable && isCameraOn
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cameraAvailable && isCameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                      <span>{!cameraAvailable ? 'Allow Cam' : isCameraOn ? 'Cam Active' : 'Cam Off'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* ZONE 2 (FIXED DIRECTLY BELOW AI): LIVE CHAT TRANSCRIPT + MIC & INPUT COMPOSER */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-blue-600" />
                    Live HR & Candidate Interaction
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Key focus: {currentInterviewQ.expectedKeywords.join(' · ')}
                  </span>
                </div>

                {/* Fixed-height Scrollable Conversation History so the Mic & Composer below NEVER move */}
                <div
                  ref={chatScrollRef}
                  className="space-y-3 h-[230px] overflow-y-auto pr-1"
                >
                  {hrMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.sender === 'candidate' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed space-y-1 ${
                          msg.sender === 'hr'
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                            : 'bg-blue-600 text-white'
                        }`}
                      >
                        {msg.meta && (
                          <div
                            className={`text-[10px] font-semibold uppercase tracking-wider ${
                              msg.sender === 'hr' ? 'text-blue-600 dark:text-blue-400' : 'text-blue-100'
                            }`}
                          >
                            {msg.sender === 'hr' ? `Meera Kapoor (HR) · ${msg.meta}` : msg.meta}
                          </div>
                        )}
                        <p>{msg.text}</p>
                      </div>
                    </div>
                  ))}

                  {isEvaluatingAnswer && (
                    <div className="flex justify-start">
                      <div className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-300">
                        Meera Kapoor is listening and preparing her reply...
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Mic & Response Bar (Always Fixed Directly Below Chat) */}
                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <span>Your Live Response (Mic or Chat)</span>
                      {isListening && (
                        <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          {voiceModeLabel === 'live_ai'
                            ? 'Listening live via mic... your spoken words appear below'
                            : 'Listening live... speak naturally, words appear as you talk'}
                        </span>
                      )}
                      {isTranscribingVoice && (
                        <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                          Finalizing voice text...
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={toggleSpeechRecognition}
                      disabled={isTranscribingVoice}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60 ${
                        isListening
                          ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                          : 'bg-blue-600 hover:bg-blue-500 text-white'
                      }`}
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>
                        {isTranscribingVoice
                          ? 'Finalizing...'
                          : isListening
                          ? 'Stop Listening'
                          : 'Speak Answer'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
                    <textarea
                      value={interimText ? `${transcript} ${interimText}`.trim() : transcript}
                      onChange={(e) => {
                        finalTranscriptRef.current = e.target.value;
                        sessionBaseTranscriptRef.current = e.target.value;
                        interimTranscriptRef.current = '';
                        setTranscript(e.target.value);
                        setInterimText('');
                      }}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                          e.preventDefault();
                          handleSendInterviewResponse();
                        }
                      }}
                      rows={2}
                      placeholder="Click 'Speak Answer' to talk via microphone, or type your response here..."
                      className="flex-1 p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed"
                    />

                    <button
                      type="button"
                      onClick={handleSendInterviewResponse}
                      disabled={
                        isEvaluatingAnswer ||
                        isTranscribingVoice ||
                        (!isListening && !`${transcript} ${interimText}`.trim())
                      }
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {isTranscribingVoice
                          ? 'Transcribing...'
                          : isEvaluatingAnswer
                          ? 'HR Reviewing...'
                          : isListening
                          ? 'Stop Mic & Send'
                          : 'Send Response'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* ZONE 3 (ALWAYS BELOW LIVE CHAT & MIC): RESPONSE FEEDBACK CHECK PANEL */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <span className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-500" />
                    Response Evaluation & Coaching Notes ({interviewDifficulty})
                  </span>
                  {answerEvaluation ? (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
                      <span className="text-blue-600 dark:text-blue-400">
                        Score: {answerEvaluation.score}/100
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        Relevance: {answerEvaluation.relevance ?? answerEvaluation.score}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        Technical: {answerEvaluation.technicalAccuracy}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        Completeness: {answerEvaluation.completeness ?? answerEvaluation.score}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        Clarity: {answerEvaluation.communicationClarity}%
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      Live evaluation updates below after each reply
                    </span>
                  )}
                </div>

                {answerEvaluation ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 space-y-1">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">What Worked Well</div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {answerEvaluation.positiveFeedback}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-1">
                      <div className="font-semibold text-amber-700 dark:text-amber-400">Where to Improve</div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {answerEvaluation.areasForImprovement}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 space-y-1">
                      <div className="font-semibold text-blue-700 dark:text-blue-400">Suggested Addition</div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {answerEvaluation.recommendedAnswerAddition}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 dark:text-slate-400">
                    Answer the introduction above using voice or text. Your detailed answer score and coaching notes will stay neatly here below the live chat without moving your microphone controls.
                  </p>
                )}
              </div>
            </div>
          ) : null}

          {/* Past Mock Interview Sessions History (Firestore) */}
          {interviewHistory.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  Past Mock Interview History ({interviewHistory.length})
                </h3>
                <span className="text-[11px] text-slate-400">Saved automatically to Firebase</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {interviewHistory.slice(0, 6).map((item) => (
                  <div
                    key={item.interviewId}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {item.jobRole}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] shrink-0">
                        {item.totalScore}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 font-semibold">
                        {item.difficulty}
                      </span>
                      <span>{item.questions.length} Questions</span>
                      {item.createdAt && (
                        <span>· {new Date(item.createdAt).toLocaleDateString()}</span>
                      )}
                    </div>
                    {item.feedback && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                        {item.feedback}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
