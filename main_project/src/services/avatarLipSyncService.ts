import type { MouthViseme } from '../types/avatar';

interface VisemeMorphTarget {
  viseme: MouthViseme;
  jawOpen: number;     // 0 to 1
  mouthWidth: number;  // 0.8 to 1.3
  mouthRound: number;  // 0 to 1
  lipSmile: number;    // 0 to 1
}

const VISEME_TARGETS: Record<MouthViseme, VisemeMorphTarget> = {
  REST: {
    viseme: 'REST',
    jawOpen: 0.08,
    mouthWidth: 1.0,
    mouthRound: 0.1,
    lipSmile: 0.35, // pleasant friendly baseline
  },
  A: {
    viseme: 'A',
    jawOpen: 0.85,
    mouthWidth: 1.08,
    mouthRound: 0.3,
    lipSmile: 0.2,
  },
  E: {
    viseme: 'E',
    jawOpen: 0.45,
    mouthWidth: 1.25,
    mouthRound: 0.05,
    lipSmile: 0.6,
  },
  I: {
    viseme: 'I',
    jawOpen: 0.35,
    mouthWidth: 1.2,
    mouthRound: 0.05,
    lipSmile: 0.5,
  },
  O: {
    viseme: 'O',
    jawOpen: 0.7,
    mouthWidth: 0.85,
    mouthRound: 0.9,
    lipSmile: 0.05,
  },
  U: {
    viseme: 'U',
    jawOpen: 0.35,
    mouthWidth: 0.75,
    mouthRound: 0.95,
    lipSmile: 0.0,
  },
  M: {
    viseme: 'M',
    jawOpen: 0.02,
    mouthWidth: 0.95,
    mouthRound: 0.1,
    lipSmile: 0.3,
  },
  F: {
    viseme: 'F',
    jawOpen: 0.2,
    mouthWidth: 1.05,
    mouthRound: 0.2,
    lipSmile: 0.35,
  },
  L: {
    viseme: 'L',
    jawOpen: 0.4,
    mouthWidth: 1.05,
    mouthRound: 0.15,
    lipSmile: 0.4,
  },
  SMILE: {
    viseme: 'SMILE',
    jawOpen: 0.15,
    mouthWidth: 1.25,
    mouthRound: 0.0,
    lipSmile: 0.85,
  },
  CELEBRATE: {
    viseme: 'CELEBRATE',
    jawOpen: 0.55,
    mouthWidth: 1.35,
    mouthRound: 0.0,
    lipSmile: 0.98,
  },
};

class AvatarLipSyncService {
  private currentTarget: VisemeMorphTarget = { ...VISEME_TARGETS.REST };
  private currentParams: VisemeMorphTarget = { ...VISEME_TARGETS.REST };
  private isSpeaking = false;
  private animFrameId: number | null = null;
  private listeners: Set<(params: VisemeMorphTarget, nodOffset: number) => void> = new Set();
  private speechSequenceTimeout: ReturnType<typeof setTimeout> | null = null;
  private nodOffset = 0;
  private wordIndex = 0;

  constructor() {
    this.startInterpolationLoop();
  }

  /**
   * Subscribe to real-time viseme parameter updates (60fps smoothed)
   */
  public subscribe(listener: (params: VisemeMorphTarget, nodOffset: number) => void): () => void {
    this.listeners.add(listener);
    listener(this.currentParams, this.nodOffset);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Called when speech starts. Analyzes text and schedules natural mouth visemes.
   */
  public startSpeech(text: string, language: 'ar' | 'en' = 'en') {
    this.isSpeaking = true;
    this.wordIndex = 0;
    this.clearSequence();

    // Tokenize words and generate viseme keyframes
    const words = text
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0);

    if (words.length === 0) {
      this.setTarget('REST');
      return;
    }

    const keyframes = this.generateKeyframesFromText(words, language);
    this.playKeyframes(keyframes, 0);
  }

  /**
   * Called on SpeechSynthesisUtterance boundary event for fine synchronization
   */
  public onSpeechBoundary(charIndex: number, text: string) {
    if (!this.isSpeaking) return;
    const sub = text.slice(charIndex, charIndex + 8).trim();
    if (sub.length > 0) {
      const viseme = this.charToViseme(sub[0]);
      this.setTarget(viseme);
      // Trigger a subtle speech emphasis nod on prominent words
      if (this.wordIndex % 3 === 0) {
        this.nodOffset = 2.5; // degrees of nod
      }
      this.wordIndex++;
    }
  }

  /**
   * Called when speech finishes. Returns avatar to friendly rest position.
   */
  public stopSpeech() {
    this.isSpeaking = false;
    this.clearSequence();
    this.setTarget('SMILE');
    setTimeout(() => {
      if (!this.isSpeaking) {
        this.setTarget('REST');
      }
    }, 800);
  }

  public setViseme(viseme: MouthViseme) {
    this.setTarget(viseme);
  }

  private setTarget(viseme: MouthViseme) {
    this.currentTarget = { ...VISEME_TARGETS[viseme] };
  }

  private clearSequence() {
    if (this.speechSequenceTimeout) {
      clearTimeout(this.speechSequenceTimeout);
      this.speechSequenceTimeout = null;
    }
  }

  /**
   * Generates a realistic timing sequence of mouth shapes matching natural speech cadence
   */
  private generateKeyframesFromText(
    words: string[],
    _language: 'ar' | 'en'
  ): Array<{ viseme: MouthViseme; durationMs: number }> {
    const frames: Array<{ viseme: MouthViseme; durationMs: number }> = [];

    for (let w = 0; w < words.length; w++) {
      const word = words[w];
      const chars = Array.from(word);

      // Add visemes per syllable/prominent letter in the word
      for (let i = 0; i < chars.length; i += 2) {
        const char = chars[i];
        const viseme = this.charToViseme(char);
        const duration = Math.floor(Math.random() * 40) + 110; // 110 - 150ms per syllable
        frames.push({ viseme, durationMs: duration });
      }

      // Small natural inter-word closure or reduction
      frames.push({
        viseme: w % 2 === 0 ? 'REST' : 'M',
        durationMs: 70,
      });
    }

    return frames;
  }

  /**
   * Maps an individual character (English or Arabic) to a visual mouth viseme
   */
  private charToViseme(char: string): MouthViseme {
    const c = char.toLowerCase();

    // Arabic Character Phonetics
    if (/[\u0600-\u06FF]/.test(c)) {
      if (/[اأإآىَ]/.test(c)) return 'A';
      if (/[وُ]/.test(c)) return 'U';
      if (/[يِ]/.test(c)) return 'E';
      if (/[مبپ]/.test(c)) return 'M';
      if (/[ف]/.test(c)) return 'F';
      if (/[لتدنرطض]/.test(c)) return 'L';
      if (/[سشصز]/.test(c)) return 'I';
      if (/[عغخحقكه]/.test(c)) return 'O';
      return 'A';
    }

    // English Character Phonetics
    if (/[aáàâä]/.test(c)) return 'A';
    if (/[eéèêë]/.test(c)) return 'E';
    if (/[iíìîï]/.test(c)) return 'I';
    if (/[oóòôö]/.test(c)) return 'O';
    if (/[uúùûüw]/.test(c)) return 'U';
    if (/[mbp]/.test(c)) return 'M';
    if (/[fv]/.test(c)) return 'F';
    if (/[ltdn]/.test(c)) return 'L';
    if (/[szcjkxy]/.test(c)) return 'E';
    if (/[rqgh]/.test(c)) return 'O';

    return 'REST';
  }

  private playKeyframes(
    frames: Array<{ viseme: MouthViseme; durationMs: number }>,
    index: number
  ) {
    if (!this.isSpeaking || index >= frames.length) {
      if (this.isSpeaking) {
        // Loop back or hold rest while waiting for speech onend
        this.setTarget('A');
        this.speechSequenceTimeout = setTimeout(() => {
          if (this.isSpeaking) this.setTarget('REST');
        }, 120);
      }
      return;
    }

    const currentFrame = frames[index];
    this.setTarget(currentFrame.viseme);

    // Natural head nod on certain syllables
    if (index % 4 === 0) {
      this.nodOffset = 2.0;
    }

    this.speechSequenceTimeout = setTimeout(() => {
      this.playKeyframes(frames, index + 1);
    }, currentFrame.durationMs);
  }

  /**
   * 60fps smoothing loop using spring/lerp interpolation
   */
  private startInterpolationLoop() {
    const lerp = (start: number, end: number, factor: number) => start + (end - start) * factor;

    const tick = () => {
      const smoothing = 0.22; // Responsive yet smooth blend

      this.currentParams.jawOpen = lerp(this.currentParams.jawOpen, this.currentTarget.jawOpen, smoothing);
      this.currentParams.mouthWidth = lerp(this.currentParams.mouthWidth, this.currentTarget.mouthWidth, smoothing);
      this.currentParams.mouthRound = lerp(this.currentParams.mouthRound, this.currentTarget.mouthRound, smoothing);
      this.currentParams.lipSmile = lerp(this.currentParams.lipSmile, this.currentTarget.lipSmile, smoothing);
      this.currentParams.viseme = this.currentTarget.viseme;

      // Decay nod offset back to 0
      this.nodOffset = lerp(this.nodOffset, 0, 0.12);

      // Broadcast to active components
      for (const listener of this.listeners) {
        listener(this.currentParams, this.nodOffset);
      }

      this.animFrameId = requestAnimationFrame(tick);
    };

    if (typeof window !== 'undefined') {
      this.animFrameId = requestAnimationFrame(tick);
    }
  }

  public destroy() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.clearSequence();
    this.listeners.clear();
  }
}

export const avatarLipSyncService = new AvatarLipSyncService();
