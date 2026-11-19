// Web Speech API interfaces
import { avatarLipSyncService } from './avatarLipSyncService';
import { normalizeArabicDigits } from './cognitiveAgent';

interface IWindow extends Window {
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
}

export type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

class VoiceService {
  private recognition: any | null = null;
  private isListeningActive = false;
  private continuousMode = false;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private isSupportedBrowser = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private activeVoices: SpeechSynthesisVoice[] = [];
  private activeAudio: HTMLAudioElement | null = null;
  private audioQueue: string[] = [];
  private isAudioPlaying = false;
  private speechBuffer = '';
  private speechDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const win = window as unknown as IWindow;
      const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.isSupportedBrowser = true;
      }

      if (window.speechSynthesis) {
        this.activeVoices = window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = () => {
          this.activeVoices = window.speechSynthesis.getVoices();
        };
      }
    }
  }

  public isSupported(): boolean {
    return this.isSupportedBrowser;
  }

  public get activeUtterance(): SpeechSynthesisUtterance | null {
    return this.currentUtterance;
  }

  public get isListening(): boolean {
    return this.isListeningActive;
  }

  /**
   * Automatically detects whether text contains Arabic characters.
   */
  public detectLanguage(text: string): 'ar' | 'en' {
    const hasArabic = /[\u0600-\u06FF]/.test(text);
    return hasArabic ? 'ar' : 'en';
  }

  /**
   * Queries microphone permission status if supported by the browser.
   */
  public async checkMicrophonePermission(): Promise<'granted' | 'denied' | 'prompt'> {
    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      try {
        const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        return status.state;
      } catch {
        return 'prompt';
      }
    }
    return 'prompt';
  }

  /**
   * Initializes SpeechRecognition with target language and event callbacks
   */
  public startListening(options: {
    language: 'ar' | 'en';
    continuous?: boolean;
    onInterimResult?: (transcript: string) => void;
    onFinalResult?: (transcript: string, detectedLang?: 'ar' | 'en') => void;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (error: string, errorAr?: string) => void;
  }): boolean {
    if (typeof window === 'undefined') return false;

    const win = window as unknown as IWindow;
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      options.onError?.(
        'Speech recognition is not supported in this browser. Please use text input fallback.',
        'التعرف الصوتي غير مدعوم في هذا المتصفح. يرجى استخدام لوحة الكتابة بالأسفل.'
      );
      return false;
    }

    // Stop any existing instance
    this.stopListening();

    try {
      this.recognition = new SpeechRecognition();
      this.continuousMode = !!options.continuous;

      this.recognition.continuous = this.continuousMode;
      this.recognition.interimResults = true;
      // Precision BCP-47 language tag for high-accuracy Arabic / English recognition
      this.recognition.lang = options.language === 'ar' ? 'ar-SA' : 'en-US';
      this.recognition.maxAlternatives = 1;

      this.recognition.onstart = () => {
        this.isListeningActive = true;
        this.initAudioAnalyser();
        options.onStart?.();
      };

      this.recognition.onresult = (event: any) => {
        let interim = '';
        let final = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          const transcript = item[0]?.transcript || '';
          if (item.isFinal) {
            final += transcript;
          } else {
            interim += transcript;
          }
        }

        const combinedInterim = (this.speechBuffer + ' ' + interim).trim();
        if (combinedInterim && options.onInterimResult) {
          options.onInterimResult(combinedInterim);
        }

        if (final) {
          this.speechBuffer = (this.speechBuffer + ' ' + final).trim();
          if (this.speechDebounceTimer) {
            clearTimeout(this.speechDebounceTimer);
          }

          // Debounce 650ms to allow natural speech pauses without truncating user thoughts
          this.speechDebounceTimer = setTimeout(() => {
            if (this.speechBuffer && options.onFinalResult) {
              const consolidated = normalizeArabicDigits(this.speechBuffer.trim());
              this.speechBuffer = '';
              const detected = this.detectLanguage(consolidated);
              options.onFinalResult(consolidated, detected);
            }
          }, 650);
        }
      };

      this.recognition.onerror = (event: any) => {
        const errType = event.error;
        console.warn('SpeechRecognition error:', errType);
        if (errType === 'not-allowed') {
          options.onError?.(
            'Microphone access was denied. Please allow microphone permissions in your browser.',
            'تم رفض إذن الوصول للميكروفون. يرجى السماح بالإذن من شريط العنوان بالمتصفح.'
          );
        } else if (errType === 'no-speech') {
          // No speech detected, ignore or recover
        } else if (errType === 'network') {
          options.onError?.(
            'Voice recognition network error. Switched to fallback mode.',
            'حدث انقطاع في خدمة التعرف الصوتي. يمكنك كتابة الأمر مباشرة.'
          );
        } else if (errType !== 'aborted') {
          options.onError?.(
            `Speech recognition error: ${errType}`,
            `خطأ في التعرف الصوتي: ${errType}`
          );
        }
      };

      this.recognition.onend = () => {
        if (this.speechDebounceTimer) {
          clearTimeout(this.speechDebounceTimer);
          this.speechDebounceTimer = null;
        }
        if (this.speechBuffer && options.onFinalResult) {
          const consolidated = normalizeArabicDigits(this.speechBuffer.trim());
          this.speechBuffer = '';
          const detected = this.detectLanguage(consolidated);
          options.onFinalResult(consolidated, detected);
        }

        this.isListeningActive = false;
        this.cleanAudioAnalyser();
        options.onEnd?.();

        // If continuous mode was active and not intentionally stopped, restart
        if (this.continuousMode) {
          try {
            this.recognition?.start();
          } catch {
            // Restart prevented
          }
        }
      };

      this.recognition.start();
      return true;
    } catch (e: any) {
      console.error('Failed to start speech recognition:', e);
      options.onError?.(
        e.message || 'Failed to start microphone',
        'تعذر تشغيل الميكروفون'
      );
      return false;
    }
  }

  public stopListening(): void {
    this.continuousMode = false;
    this.isListeningActive = false;
    if (this.speechDebounceTimer) {
      clearTimeout(this.speechDebounceTimer);
      this.speechDebounceTimer = null;
    }
    this.speechBuffer = '';
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // Safe catch
      }
      this.recognition = null;
    }
    this.cleanAudioAnalyser();
  }

  /**
   * Reads text aloud using Web SpeechSynthesis with natural bilingual voice selection.
   * If local Arabic voice is available, uses native SpeechSynthesis.
   * If running on an OS without a local Arabic voice (e.g. Windows default),
   * seamlessly streams authentic spoken Arabic audio synchronized with robot lip-sync.
   * English always uses high-quality Web Speech API male voices.
   * NEVER plays tones, music, or random sounds.
   */
  public speak(
    text: string,
    language: 'ar' | 'en',
    onEnd?: () => void,
    onError?: (err: any) => void
  ): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined') {
        onEnd?.();
        resolve();
        return;
      }

      // Stop any ongoing speech or audio streaming
      this.stopSpeaking();

      // Clean text of markdown formatting before speaking
      const cleanedText = text
        .replace(/[*_#`~[\]()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!cleanedText) {
        onEnd?.();
        resolve();
        return;
      }

      // Automatically check if text contains Arabic characters to ensure correct voice
      const hasArabic = /[\u0600-\u06FF]/.test(cleanedText);
      const effectiveLang: 'ar' | 'en' = hasArabic || language === 'ar' ? 'ar' : 'en';

      const finish = () => {
        this.stopSpeaking();
        onEnd?.();
        resolve();
      };

      // Check available SpeechSynthesis voices
      const voices =
        (window.speechSynthesis && window.speechSynthesis.getVoices().length > 0)
          ? window.speechSynthesis.getVoices()
          : this.activeVoices;

      let targetVoice: SpeechSynthesisVoice | undefined;

      if (effectiveLang === 'ar') {
        // Find authentic Arabic voice in browser/OS
        targetVoice =
          voices.find(
            (v) =>
              v.lang.toLowerCase().startsWith('ar') &&
              /maged|tarik|naayf|hamed|shakir|salem|zariyah|male|رجل|ماجد|طارق|نايف/i.test(v.name)
          ) ||
          voices.find((v) => v.lang.toLowerCase() === 'ar-sa') ||
          voices.find((v) => v.lang.toLowerCase().startsWith('ar')) ||
          voices.find((v) => /arabic|عربي/i.test(v.name));

        if (targetVoice) {
          // System/browser has native Arabic voice
          this.speakViaSpeechSynthesis(cleanedText, targetVoice, 'ar', finish, onError);
        } else {
          // Windows / Chromium default without local Arabic pack:
          // Stream authentic spoken Arabic speech audio with synchronized avatar lip-sync
          this.playArabicAudioStream(
            cleanedText,
            finish,
            () => {
              // Graceful fallback to SpeechSynthesis with BCP-47 ar-SA tag
              this.speakViaSpeechSynthesis(cleanedText, undefined, 'ar', finish, onError);
            }
          );
        }
      } else {
        // Find natural English male voice
        targetVoice =
          voices.find(
            (v) =>
              v.lang.toLowerCase().startsWith('en') &&
              /natural.*male|david|guy|mark|george|ryan|arthur|daniel|oliver|matthew|james|michael/i.test(v.name)
          ) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en') && /\bmale\b/i.test(v.name)) ||
          voices.find((v) => v.lang.toLowerCase() === 'en-us' && /google|online|natural/i.test(v.name)) ||
          voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en'));

        this.speakViaSpeechSynthesis(cleanedText, targetVoice, 'en', finish, onError);
      }
    });
  }

  /**
   * Synthesizes speech via browser SpeechSynthesisUtterance
   */
  private speakViaSpeechSynthesis(
    text: string,
    targetVoice: SpeechSynthesisVoice | undefined,
    effectiveLang: 'ar' | 'en',
    finish: () => void,
    onError?: (err: any) => void
  ): void {
    if (!window.speechSynthesis) {
      finish();
      return;
    }

    let isFinished = false;
    let watchdogTimer: ReturnType<typeof setTimeout> | null = null;

    const safeFinish = () => {
      if (isFinished) return;
      isFinished = true;
      if (watchdogTimer) clearTimeout(watchdogTimer);
      this.currentUtterance = null;
      avatarLipSyncService.stopSpeech();
      finish();
    };

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      this.currentUtterance = utterance;

      utterance.lang = targetVoice ? targetVoice.lang : effectiveLang === 'ar' ? 'ar-SA' : 'en-US';
      if (targetVoice) utterance.voice = targetVoice;

      utterance.rate = effectiveLang === 'ar' ? 0.98 : 1.02;
      utterance.pitch = effectiveLang === 'ar' ? 0.94 : 0.96;

      // Watchdog timeout to prevent frozen speech synthesis state
      const wordCount = text.split(/\s+/).length;
      const maxDurationMs = Math.min(16000, Math.max(2500, wordCount * 450 + 1000));

      watchdogTimer = setTimeout(() => {
        if (!isFinished) {
          safeFinish();
        }
      }, maxDurationMs);

      utterance.onstart = () => {
        avatarLipSyncService.startSpeech(text, effectiveLang);
      };

      utterance.onboundary = (event) => {
        if (event.name === 'word' || typeof event.charIndex === 'number') {
          avatarLipSyncService.onSpeechBoundary(event.charIndex, text);
        }
      };

      utterance.onend = () => {
        safeFinish();
      };

      utterance.onerror = (err) => {
        console.warn('SpeechSynthesis error:', err);
        onError?.(err);
        safeFinish();
      };

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('SpeechSynthesis invocation failed:', err);
      safeFinish();
    }
  }

  /**
   * Plays authentic spoken Arabic audio via HTML5 Audio with queue and synchronized avatar lip-sync
   */
  private playArabicAudioStream(
    text: string,
    onEnd: () => void,
    onError?: (err: any) => void
  ): void {
    if (typeof window === 'undefined') {
      onEnd();
      return;
    }

    // Thoroughly clean text of symbols, bullets, markdown, and English tags
    const cleanSpoken = text
      .replace(/[*_#`~[\]()•:\-–—\n]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Take the leading core message (up to 160 characters) for snappy, natural speech
    const spokenSummary = cleanSpoken.slice(0, 160);

    // Split text into short, natural conversational phrases (< 70 chars) for smooth streaming
    const rawSegments = spokenSummary
      .split(/([.،!؟]+)/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const chunks: string[] = [];
    let buffer = '';
    for (const part of rawSegments) {
      if ((buffer + ' ' + part).trim().length <= 65) {
        buffer = (buffer + ' ' + part).trim();
      } else {
        if (buffer) chunks.push(buffer);
        if (part.length > 65) {
          const words = part.split(/\s+/);
          let sub = '';
          for (const w of words) {
            if ((sub + ' ' + w).trim().length <= 65) {
              sub = (sub + ' ' + w).trim();
            } else {
              if (sub) chunks.push(sub);
              sub = w;
            }
          }
          if (sub) chunks.push(sub);
          buffer = '';
        } else {
          buffer = part;
        }
      }
    }
    if (buffer) chunks.push(buffer);

    if (chunks.length === 0) {
      onEnd();
      return;
    }

    this.audioQueue = chunks;
    this.isAudioPlaying = true;
    let chunkIndex = 0;

    const playNext = () => {
      if (!this.isAudioPlaying || chunkIndex >= this.audioQueue.length) {
        this.isAudioPlaying = false;
        this.activeAudio = null;
        avatarLipSyncService.stopSpeech();
        onEnd();
        return;
      }

      const chunk = this.audioQueue[chunkIndex++];
      const encoded = encodeURIComponent(chunk);
      // Priority 1: Same-origin local proxy (/api/tts) to bypass cross-origin/ORB/sandbox blocks
      // Priority 2: Direct Google Translate TTS endpoint
      const proxyUrl = `/api/tts?lang=ar&q=${encoded}`;
      const directUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ar&client=tw-ob&q=${encoded}`;

      try {
        const audio = new Audio(proxyUrl);
        this.activeAudio = audio;

        audio.onplay = () => {
          avatarLipSyncService.startSpeech(chunk, 'ar');
        };

        audio.onended = () => {
          playNext();
        };

        audio.onerror = (e) => {
          console.warn('Arabic audio stream error, trying direct endpoint:', e);
          if (audio.src.includes('/api/tts')) {
            audio.src = directUrl;
            audio.play().catch(() => {
              if (chunkIndex >= this.audioQueue.length) {
                this.isAudioPlaying = false;
                this.activeAudio = null;
                avatarLipSyncService.stopSpeech();
                onError?.(e);
                onEnd();
              } else {
                playNext();
              }
            });
            return;
          }

          if (chunkIndex >= this.audioQueue.length) {
            this.isAudioPlaying = false;
            this.activeAudio = null;
            avatarLipSyncService.stopSpeech();
            onError?.(e);
            onEnd();
          } else {
            playNext();
          }
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch((err) => {
            console.warn('Audio playback prevented or blocked:', err);
            this.isAudioPlaying = false;
            this.activeAudio = null;
            avatarLipSyncService.stopSpeech();
            onError?.(err);
            onEnd();
          });
        }
      } catch (err) {
        console.warn('Audio construction failed:', err);
        this.isAudioPlaying = false;
        this.activeAudio = null;
        avatarLipSyncService.stopSpeech();
        onError?.(err);
        onEnd();
      }
    };

    playNext();
  }

  public stopSpeaking(): void {
    this.isAudioPlaying = false;
    this.audioQueue = [];
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {}
      this.activeAudio = null;
    }
    this.currentUtterance = null;
    avatarLipSyncService.stopSpeech();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }

  /**
   * Initializes audio analyzer to get real-time audio input volume for visualizer
   * Safely isolated so that any audio device failure never impacts speech recognition
   */
  private async initAudioAnalyser(): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        if (!this.mediaStream) {
          this.mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
        }
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx && !this.audioContext && this.mediaStream && this.mediaStream.active) {
          this.audioContext = new AudioCtx();
          const source = this.audioContext.createMediaStreamSource(this.mediaStream);
          this.analyser = this.audioContext.createAnalyser();
          this.analyser.fftSize = 64;
          source.connect(this.analyser);
        }
      }
    } catch (e) {
      // AudioContext / Mic stream visualizer optional fallback without breaking SpeechRecognition
      console.debug('Audio analyser visualizer optional fallback:', e);
    }
  }

  private cleanAudioAnalyser(): void {
    if (this.mediaStream) {
      try {
        this.mediaStream.getTracks().forEach((track) => {
          if (track.readyState === 'live') {
            track.stop();
          }
        });
      } catch {}
      this.mediaStream = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      try {
        this.audioContext.close();
      } catch {}
      this.audioContext = null;
    }
    this.analyser = null;
  }

  /**
   * Returns current audio amplitude (0 to 100) for UI waveforms
   */
  public getAudioFrequencyData(): Uint8Array | null {
    if (!this.analyser) return null;
    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(dataArray);
    return dataArray;
  }
}

export const voiceService = new VoiceService();
