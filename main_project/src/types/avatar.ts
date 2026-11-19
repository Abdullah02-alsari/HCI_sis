export type CartoonExpression = 'neutral' | 'happy' | 'thinking' | 'speaking';
export type AvatarState = 'neutral' | 'happy' | 'thinking' | 'speaking' | 'idle' | 'listening' | 'error';

export type AvatarEmotion =
  | 'neutral'
  | 'friendly'
  | 'thoughtful'
  | 'attentive'
  | 'happy'
  | 'celebrating'
  | 'concerned';

export type MouthViseme =
  | 'REST'        // Neutral friendly rest
  | 'A'           // Wide vowel (ah, a, aa)
  | 'E'           // Spread vowel (ee, eh)
  | 'I'           // In-between spread (ih, ay)
  | 'O'           // Round open vowel (oh, aw)
  | 'U'           // Round tight vowel (oo, w, ou)
  | 'M'           // Closed lips (m, b, p)
  | 'F'           // Labiodental (f, v)
  | 'L'           // Tongue behind teeth (l, t, d, n)
  | 'SMILE'       // Warm cheerful smile
  | 'CELEBRATE';  // Broad joyful celebratory grin

export interface AvatarRigParams {
  headYaw: number;        // -20 to 20 degrees
  headPitch: number;      // -15 to 15 degrees
  headRoll: number;       // -10 to 10 degrees
  eyeOpen: number;        // 0.0 (closed) to 1.0 (fully open)
  pupilX: number;         // -1.0 (left) to 1.0 (right)
  pupilY: number;         // -1.0 (up) to 1.0 (down)
  browLift: number;       // -0.5 to 1.0
  browInner: number;      // -0.5 to 1.0
  jawOpen: number;        // 0.0 to 1.0
  mouthWidth: number;     // 0.8 to 1.4
  mouthRound: number;     // 0.0 to 1.0
  lipSmile: number;       // 0.0 to 1.0
  breathCycle: number;    // 0.0 to 1.0
  nodOffset: number;      // Speech cadence nod
}

export interface AvatarCharacterProfile {
  nameEn: string;
  nameAr: string;
  titleEn: string;
  titleAr: string;
  departmentEn: string;
  departmentAr: string;
  statusTextEn: string;
  statusTextAr: string;
}

export interface AvatarSettings {
  showGlasses: boolean;
  enableGazeTracking: boolean;
  viewMode: 'companion_dock' | 'studio_stage' | 'minimized';
  voiceMuted: boolean;
}
