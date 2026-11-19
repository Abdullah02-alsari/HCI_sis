import React, { useMemo, useState, useEffect } from 'react';
import type { AvatarState, CartoonExpression } from '../types/avatar';
import { Sparkles, BrainCircuit, Volume2, Bot } from 'lucide-react';
import { avatarLipSyncService } from '../services/avatarLipSyncService';

interface InteractiveAiAvatarProps {
  state?: AvatarState;
  expression?: CartoonExpression;
  language?: 'ar' | 'en';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onClick?: () => void;
  subtitleText?: string;
  isSubtitleActive?: boolean;
}

/**
 * Robot Zaid - Official 2D Academic Robot Mascot (Prince Mugrin University)
 * An original, handcrafted 2D vector robot mascot faithfully recreating the visual language,
 * proportions, colors, and friendly charm of the reference design:
 * - Rounded rectangular white/light-slate chassis helmet with soft cool shadows
 * - Deep navy blue face visor screen with top gloss sheen
 * - Glowing vibrant cyan vertical capsule eyes
 * - Flanking dark navy ear modules
 * - Dark navy collar joint
 * - Rounded conical/bell-shaped white torso with curved panel seams
 * - Cute curved robotic arms with dark navy fingertip pads resting on the surface
 * - Dark navy spherical pedestal dome base with soft ground shadow
 *
 * Supports four distinct 2D visual expressions:
 * 1. Neutral (الوضع الطبيعي / روبوت ودود هادئ بعيون كبسولية سماوية متوهجة)
 * 2. Happy (سعيد واحتفال بنجاح الطالب بعيون مقوسة متوهجة ونجوم ذهبية)
 * 3. Thinking (يفكر ويراجع الأنظمة بعيون مائلة ومؤشر معالجة رقمي ومصباح التفكير)
 * 4. Speaking (يتحدث ويجيب بموجات صوتية رقمية متناغمة تنبض على الشاشة)
 */
export const InteractiveAiAvatar: React.FC<InteractiveAiAvatarProps> = ({
  state = 'idle',
  expression,
  language = 'ar',
  size = 'lg',
  onClick,
  subtitleText,
  isSubtitleActive = false,
}) => {
  const isAr = language === 'ar';

  // Map state to one of the four required expressions
  const currentExpression: CartoonExpression = useMemo(() => {
    if (expression) return expression;
    if (state === 'happy') return 'happy';
    if (state === 'thinking') return 'thinking';
    if (state === 'speaking') return 'speaking';
    return 'neutral';
  }, [expression, state]);

  // Speaking mouth/equalizer animation cycle (smooth 2D speech alternation)
  const [speakCycle, setSpeakCycle] = useState(0);
  const [visemeParams, setVisemeParams] = useState({ jawOpen: 0.08, nodOffset: 0 });

  useEffect(() => {
    const unsub = avatarLipSyncService.subscribe((params, nod) => {
      setVisemeParams({ jawOpen: params.jawOpen, nodOffset: nod });
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (currentExpression !== 'speaking') {
      setSpeakCycle(0);
      return;
    }
    const interval = setInterval(() => {
      setSpeakCycle((prev) => (prev + 1) % 4);
    }, 160);
    return () => clearInterval(interval);
  }, [currentExpression]);

  // Responsive size definitions
  const sizeMap = {
    sm: { container: 'w-32 h-44', badge: 'text-[10px] px-2 py-0.5' },
    md: { container: 'w-48 h-64', badge: 'text-xs px-2.5 py-1' },
    lg: { container: 'w-64 h-84 sm:w-76 sm:h-[420px]', badge: 'text-xs px-3 py-1' },
    xl: { container: 'w-80 h-96 sm:w-96 sm:h-[480px]', badge: 'text-sm px-3.5 py-1.5' },
  }[size];

  // Visual metadata for active expression
  const expressionMeta = useMemo(() => {
    switch (currentExpression) {
      case 'happy':
        return {
          glow: 'rgba(234, 179, 8, 0.45)',
          badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          borderColor: 'border-amber-500/60 shadow-amber-500/20',
          labelEn: 'Happy & Celebrating',
          labelAr: 'سعيد ويحتفل بنجاحك!',
          icon: Sparkles,
        };
      case 'thinking':
        return {
          glow: 'rgba(168, 85, 247, 0.45)',
          badgeBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
          borderColor: 'border-purple-500/60 shadow-purple-500/20',
          labelEn: 'Thinking & Consulting...',
          labelAr: 'يفكر ويراجع الأنظمة...',
          icon: BrainCircuit,
        };
      case 'speaking':
        return {
          glow: 'rgba(14, 165, 233, 0.45)',
          badgeBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
          borderColor: 'border-sky-500/60 shadow-sky-500/20',
          labelEn: 'Speaking to you',
          labelAr: 'يشرح ويجيبك الآن',
          icon: Volume2,
        };
      case 'neutral':
      default:
        return {
          glow: 'rgba(6, 182, 212, 0.4)',
          badgeBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
          borderColor: 'border-cyan-500/50 shadow-cyan-500/20',
          labelEn: 'Robot Zaid • Ready',
          labelAr: 'الروبوت زياد • في خدمتك',
          icon: Bot,
        };
    }
  }, [currentExpression]);

  const MetaIcon = expressionMeta.icon;

  return (
    <div
      onClick={onClick}
      className={`relative flex flex-col items-center select-none cursor-pointer group transition-transform duration-300 hover:scale-[1.01] ${sizeMap.container}`}
      title={isAr ? 'الروبوت الأكاديمي زياد' : 'Robot Zaid - Academic Robot Companion'}
    >
      {/* 2D Soft Ambient Glow Frame */}
      <div
        className="absolute -inset-1 rounded-3xl transition-all duration-500 blur-xl -z-10 pointer-events-none opacity-85"
        style={{
          background: `radial-gradient(circle, ${expressionMeta.glow} 0%, rgba(15, 23, 42, 0) 70%)`,
        }}
      />

      {/* Floating Subtitle / Speech Bubble */}
      {isSubtitleActive && subtitleText && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className={`absolute -top-16 z-30 max-w-xs sm:max-w-sm px-4 py-2 text-xs font-semibold rounded-2xl shadow-2xl backdrop-blur-md border transition-all ${
            currentExpression === 'speaking'
              ? 'bg-sky-950/95 text-sky-100 border-sky-400/60 shadow-sky-500/30'
              : 'bg-slate-900/95 text-slate-100 border-slate-700 shadow-black/50'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping flex-shrink-0" />
            <p className="line-clamp-2 leading-relaxed">{subtitleText}</p>
          </div>
          <div className="absolute left-1/2 -bottom-2 -translate-x-1/2 w-3 h-3 rotate-45 bg-inherit border-r border-b border-inherit" />
        </div>
      )}

      {/* =========================================================================
          ORIGINAL HANDCRAFTED 2D ROBOT MASCOT RIG (ViewBox: 0 0 400 460)
          Recreating the visual language, proportions, colors, and form of the reference.
      ========================================================================= */}
      <div
        className={`relative w-full flex-1 rounded-2xl overflow-hidden border-2 shadow-2xl bg-gradient-to-b from-slate-950 via-slate-900 to-[#070b14] transition-colors duration-300 ${expressionMeta.borderColor}`}
      >
        <svg
          viewBox="0 0 400 460"
          className="w-full h-full object-contain select-none"
        >
          <defs>
            {/* Robot Shell Gradients (Off-white / light slate ivory with soft cool shadowing) */}
            <linearGradient id="robotWhiteShell" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="35%" stopColor="#f1f5f9" />
              <stop offset="85%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>

            {/* Dark Navy Visor Screen Gradient */}
            <linearGradient id="robotScreenGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="25%" stopColor="#172554" />
              <stop offset="70%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#090d16" />
            </linearGradient>

            {/* Dark Navy Pedestal Base / Accents Gradient */}
            <linearGradient id="robotNavyAccent" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="40%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>

            {/* Cyan LED Glow for Eyes and Digital Interfaces */}
            <filter id="cyanLedGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="5" floodColor="#38bdf8" floodOpacity="0.85" />
              <feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#e0f2fe" floodOpacity="0.95" />
            </filter>

            {/* Soft Shadow Blur */}
            <filter id="softBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="6" />
            </filter>

            {/* Soft Drop Shadow for Head on Torso */}
            <linearGradient id="headCastShadow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0" />
            </linearGradient>

            {/* Subtle Studio Backdrop Grid */}
            <pattern id="studioGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#38bdf8" strokeWidth="0.5" strokeOpacity="0.08" />
            </pattern>
          </defs>

          {/* -----------------------------------------------------------
              1. STUDIO BACKDROP & SOFT AMBIENT LIGHT
          ------------------------------------------------------------ */}
          <rect width="400" height="460" fill="transparent" />
          <rect width="400" height="460" fill="url(#studioGrid)" />
          
          {/* Gentle Center Ambient Radial Light behind the robot */}
          <ellipse cx="200" cy="200" rx="160" ry="140" fill="#38bdf8" fillOpacity="0.06" filter="url(#softBlur)" />

          {/* -----------------------------------------------------------
              2. GROUND CONTACT DROP SHADOWS
          ------------------------------------------------------------ */}
          <g id="groundShadows">
            {/* Main Center Base Shadow */}
            <ellipse cx="200" cy="428" rx="110" ry="16" fill="#020617" opacity="0.65" filter="url(#softBlur)" />
            {/* Left Hand Pod Shadow */}
            <ellipse cx="85" cy="420" rx="35" ry="10" fill="#020617" opacity="0.5" filter="url(#softBlur)" />
            {/* Right Hand Pod Shadow */}
            <ellipse cx="315" cy="420" rx="35" ry="10" fill="#020617" opacity="0.5" filter="url(#softBlur)" />
          </g>

          {/* -----------------------------------------------------------
              3. LOWER TORSO BASE DOME (Bottom Rolling Pedestal)
          ------------------------------------------------------------ */}
          <g id="pedestalBase">
            <path
              d="M 160 388 C 160 422 240 422 240 388 Z"
              fill="url(#robotNavyAccent)"
              stroke="#0f172a"
              strokeWidth="2.5"
            />
            {/* Base Highlight Arc */}
            <path
              d="M 175 400 Q 200 412 225 400"
              stroke="#64748b"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
              opacity="0.6"
            />
          </g>

          {/* -----------------------------------------------------------
              4. ROBOT ARMS & HAND PODS (Extending Downward to Ground)
          ------------------------------------------------------------ */}
          <g id="robotArms">
            {/* --- LEFT ARM (Viewer's Left) --- */}
            {/* Shoulder Joint Socket */}
            <path
              d="M 115 240 C 95 245 88 265 92 280 C 102 275 118 265 125 248 Z"
              fill="#1e293b"
              stroke="#0f172a"
              strokeWidth="2"
            />

            {/* Left Arm White Casing */}
            <path
              d="M 116 244 C 92 270 60 325 58 375 C 57 395 72 405 92 402 C 112 398 122 360 126 315 C 128 290 125 265 116 244 Z"
              fill="url(#robotWhiteShell)"
              stroke="#94a3b8"
              strokeWidth="2"
            />
            {/* Left Arm Inner Shading */}
            <path
              d="M 98 275 C 84 315 80 360 88 395 C 102 388 114 360 118 320 Z"
              fill="#cbd5e1"
              opacity="0.5"
            />

            {/* Left Hand - Dark Navy Fingertip Pods (Touching Ground) */}
            <g id="leftHandPads">
              <ellipse cx="56" cy="385" rx="5.5" ry="11" transform="rotate(-25 56 385)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="68" cy="402" rx="5.5" ry="11" transform="rotate(-10 68 402)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="84" cy="410" rx="5.5" ry="11" transform="rotate(5 84 410)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="100" cy="404" rx="5.5" ry="11" transform="rotate(20 100 404)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
            </g>

            {/* --- RIGHT ARM (Viewer's Right) --- */}
            {/* Shoulder Joint Socket */}
            <path
              d="M 285 240 C 305 245 312 265 308 280 C 298 275 282 265 275 248 Z"
              fill="#1e293b"
              stroke="#0f172a"
              strokeWidth="2"
            />

            {/* Right Arm White Casing */}
            <path
              d="M 284 244 C 308 270 340 325 342 375 C 343 395 328 405 308 402 C 288 398 278 360 274 315 C 272 290 275 265 284 244 Z"
              fill="url(#robotWhiteShell)"
              stroke="#94a3b8"
              strokeWidth="2"
            />
            {/* Right Arm Inner Shading */}
            <path
              d="M 302 275 C 316 315 320 360 312 395 C 298 388 286 360 282 320 Z"
              fill="#cbd5e1"
              opacity="0.5"
            />

            {/* Right Hand - Dark Navy Fingertip Pods (Touching Ground) */}
            <g id="rightHandPads">
              <ellipse cx="344" cy="385" rx="5.5" ry="11" transform="rotate(25 344 385)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="332" cy="402" rx="5.5" ry="11" transform="rotate(10 332 402)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="316" cy="410" rx="5.5" ry="11" transform="rotate(-5 316 410)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
              <ellipse cx="300" cy="404" rx="5.5" ry="11" transform="rotate(-20 300 404)" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
            </g>
          </g>

          {/* -----------------------------------------------------------
              5. ROBOT TORSO & BODY PANELS (Cute Rounded Chibi Chassis)
          ------------------------------------------------------------ */}
          <g id="robotTorso">
            {/* Main Torso Pear Silhouette */}
            <path
              d="M 130 225 C 118 260 110 310 120 355 C 128 388 155 398 200 398 C 245 398 272 388 280 355 C 290 310 282 260 270 225 Z"
              fill="url(#robotWhiteShell)"
              stroke="#94a3b8"
              strokeWidth="2.5"
            />

            {/* Upper Chest Shadow cast by the large head */}
            <path
              d="M 130 225 Q 200 252 270 225 L 273 245 Q 200 274 127 245 Z"
              fill="#cbd5e1"
              opacity="0.75"
            />

            {/* Distinct Curved Horizontal Chest Seam Lines (Matching Reference) */}
            <path
              d="M 122 285 Q 200 312 278 285"
              stroke="#94a3b8"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
            {/* Lower Waist Seam Line */}
            <path
              d="M 132 355 Q 200 376 268 355"
              stroke="#94a3b8"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />

            {/* Subtle Center Chest Highlight */}
            <path
              d="M 140 295 Q 200 318 260 295 L 255 330 Q 200 350 145 330 Z"
              fill="#ffffff"
              opacity="0.25"
            />
          </g>

          {/* -----------------------------------------------------------
              6. DARK NAVY NECK JOINT
          ------------------------------------------------------------ */}
          <g id="neckJoint">
            <rect
              x="165"
              y="208"
              width="70"
              height="20"
              rx="8"
              fill="url(#robotNavyAccent)"
              stroke="#0f172a"
              strokeWidth="2"
            />
          </g>

          {/* -----------------------------------------------------------
              7. LARGE ROUNDED ROBOT HEAD (HELMET CASING & EARS)
          ------------------------------------------------------------ */}
          <g id="robotHead">
            {/* Left Ear Module */}
            <g id="leftEarModule">
              {/* Outer Navy Ring */}
              <rect
                x="64"
                y="82"
                width="34"
                height="88"
                rx="16"
                fill="url(#robotNavyAccent)"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              {/* Inner Cap Tone */}
              <rect
                x="70"
                y="94"
                width="20"
                height="64"
                rx="10"
                fill="#cbd5e1"
                opacity="0.9"
              />
            </g>

            {/* Right Ear Module */}
            <g id="rightEarModule">
              {/* Outer Navy Ring */}
              <rect
                x="302"
                y="82"
                width="34"
                height="88"
                rx="16"
                fill="url(#robotNavyAccent)"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              {/* Inner Cap Tone */}
              <rect
                x="310"
                y="94"
                width="20"
                height="64"
                rx="10"
                fill="#cbd5e1"
                opacity="0.9"
              />
            </g>

            {/* Main Outer Head Shell (Huge rounded box matching reference) */}
            <path
              d="M 88 95 C 88 50 135 40 200 40 C 265 40 312 50 312 95 L 312 165 C 312 210 265 220 200 220 C 135 220 88 210 88 165 Z"
              fill="url(#robotWhiteShell)"
              stroke="#94a3b8"
              strokeWidth="3"
            />

            {/* Soft Top Bevel / Forehead Highlight (Matching Reference) */}
            <path
              d="M 112 54 C 145 46 200 44 255 46 C 285 54 298 72 292 98 C 270 70 220 62 180 62 C 140 62 120 72 112 54 Z"
              fill="#e2e8f0"
              opacity="0.75"
            />

            {/* Inner Face Frame Bezel (Recessed border around the dark screen) */}
            <rect
              x="108"
              y="66"
              width="184"
              height="126"
              rx="40"
              fill="#cbd5e1"
              stroke="#94a3b8"
              strokeWidth="2"
            />

            {/* Deep Navy/Indigo Visor Face Screen */}
            <rect
              x="115"
              y="72"
              width="170"
              height="114"
              rx="34"
              fill="url(#robotScreenGrad)"
              stroke="#0f172a"
              strokeWidth="3.5"
            />

            {/* Top Gloss Reflection on Screen */}
            <path
              d="M 132 80 C 158 74 220 74 250 82 C 220 78 160 78 136 86 Z"
              fill="#ffffff"
              opacity="0.22"
            />
          </g>

          {/* -----------------------------------------------------------
              8. 2D EXPRESSIVE DIGITAL VISOR (4 DISTINCT EXPRESSIONS)
          ------------------------------------------------------------ */}
          <g id="visorExpressions">
            {currentExpression === 'happy' ? (
              /* ================= HAPPY STATE ================= */
              <g id="happyExpression">
                {/* Cheerful glowing cyan upward crescent arc eyes (^^) */}
                <path
                  d="M 148 132 C 152 102 180 102 184 132"
                  stroke="#38bdf8"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                  filter="url(#cyanLedGlow)"
                />
                <path
                  d="M 216 132 C 220 102 248 102 252 132"
                  stroke="#38bdf8"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                  filter="url(#cyanLedGlow)"
                />

                {/* Joyful digital smile arc on screen */}
                <path
                  d="M 188 154 Q 200 166 212 154"
                  stroke="#38bdf8"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                  filter="url(#cyanLedGlow)"
                />
              </g>
            ) : currentExpression === 'thinking' ? (
              /* ================= THINKING STATE ================= */
              <g id="thinkingExpression">
                {/* Left eye tilted inquisitively */}
                <g transform="rotate(-14 166 126)">
                  <rect
                    x="151"
                    y="95"
                    width="30"
                    height="62"
                    rx="15"
                    fill="#38bdf8"
                    filter="url(#cyanLedGlow)"
                  />
                  <rect
                    x="155"
                    y="99"
                    width="22"
                    height="54"
                    rx="11"
                    fill="#bae6fd"
                    opacity="0.85"
                  />
                </g>

                {/* Right eye slightly smaller / focused calculating eye */}
                <rect
                  x="221"
                  y="104"
                  width="28"
                  height="50"
                  rx="14"
                  fill="#38bdf8"
                  filter="url(#cyanLedGlow)"
                />
                <rect
                  x="225"
                  y="108"
                  width="20"
                  height="42"
                  rx="10"
                  fill="#bae6fd"
                  opacity="0.85"
                />

                {/* Visor digital processing query dots */}
                <g filter="url(#cyanLedGlow)">
                  <circle cx="188" cy="162" r="3" fill="#38bdf8" opacity="0.6" />
                  <circle cx="200" cy="162" r="3.5" fill="#38bdf8" className="animate-ping" />
                  <circle cx="212" cy="162" r="3" fill="#38bdf8" opacity="0.6" />
                </g>
              </g>
            ) : currentExpression === 'speaking' ? (
              /* ================= SPEAKING STATE ================= */
              <g id="speakingExpression">
                {/* Bright Alert Vertical Cyan Capsule Eyes */}
                {/* Left Eye */}
                <rect
                  x="150"
                  y="92"
                  width="30"
                  height="58"
                  rx="15"
                  fill="#38bdf8"
                  filter="url(#cyanLedGlow)"
                />
                <rect
                  x="154"
                  y="96"
                  width="22"
                  height="50"
                  rx="11"
                  fill="#bae6fd"
                  opacity="0.85"
                />

                {/* Right Eye */}
                <rect
                  x="220"
                  y="92"
                  width="30"
                  height="58"
                  rx="15"
                  fill="#38bdf8"
                  filter="url(#cyanLedGlow)"
                />
                <rect
                  x="224"
                  y="96"
                  width="22"
                  height="50"
                  rx="11"
                  fill="#bae6fd"
                  opacity="0.85"
                />

                {/* Animated Glowing Cyan Digital Equalizer Voice Bars synchronized with Lip-Sync */}
                <g id="voiceBars" filter="url(#cyanLedGlow)">
                  <line
                    x1="182"
                    y1={162 - Math.max(4, Math.round((speakCycle === 1 ? 9 : 4) * (0.6 + visemeParams.jawOpen)))}
                    x2="182"
                    y2={162 + Math.max(4, Math.round((speakCycle === 1 ? 9 : 4) * (0.6 + visemeParams.jawOpen)))}
                    stroke="#38bdf8"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1="191"
                    y1={162 - Math.max(5, Math.round((speakCycle === 0 ? 13 : 6) * (0.6 + visemeParams.jawOpen)))}
                    x2="191"
                    y2={162 + Math.max(5, Math.round((speakCycle === 0 ? 13 : 6) * (0.6 + visemeParams.jawOpen)))}
                    stroke="#38bdf8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <line
                    x1="200"
                    y1={162 - Math.max(6, Math.round((speakCycle === 2 ? 15 : 8) * (0.6 + visemeParams.jawOpen)))}
                    x2="200"
                    y2={162 + Math.max(6, Math.round((speakCycle === 2 ? 15 : 8) * (0.6 + visemeParams.jawOpen)))}
                    stroke="#22d3ee"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1="209"
                    y1={162 - Math.max(5, Math.round((speakCycle === 3 ? 12 : 5) * (0.6 + visemeParams.jawOpen)))}
                    x2="209"
                    y2={162 + Math.max(5, Math.round((speakCycle === 3 ? 12 : 5) * (0.6 + visemeParams.jawOpen)))}
                    stroke="#38bdf8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <line
                    x1="218"
                    y1={162 - Math.max(4, Math.round((speakCycle === 1 ? 9 : 4) * (0.6 + visemeParams.jawOpen)))}
                    x2="218"
                    y2={162 + Math.max(4, Math.round((speakCycle === 1 ? 9 : 4) * (0.6 + visemeParams.jawOpen)))}
                    stroke="#38bdf8"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </g>

                {/* Acoustic Voice Wave Pulses flanking the Robot Head */}
                <path
                  d="M 48 115 Q 40 126 48 138"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.85"
                  className="animate-pulse"
                />
                <path
                  d="M 352 115 Q 360 126 352 138"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.85"
                  className="animate-pulse"
                />
              </g>
            ) : (
              /* ================= NEUTRAL STATE (EXACT MATCH TO REFERENCE) ================= */
              <g id="neutralExpression">
                {/* Left Glowing Cyan Vertical Capsule Eye */}
                <rect
                  x="151"
                  y="95"
                  width="30"
                  height="64"
                  rx="15"
                  fill="#38bdf8"
                  filter="url(#cyanLedGlow)"
                />
                <rect
                  x="155"
                  y="99"
                  width="22"
                  height="56"
                  rx="11"
                  fill="#bae6fd"
                  opacity="0.85"
                />

                {/* Right Glowing Cyan Vertical Capsule Eye */}
                <rect
                  x="219"
                  y="95"
                  width="30"
                  height="64"
                  rx="15"
                  fill="#38bdf8"
                  filter="url(#cyanLedGlow)"
                />
                <rect
                  x="223"
                  y="99"
                  width="22"
                  height="56"
                  rx="11"
                  fill="#bae6fd"
                  opacity="0.85"
                />
              </g>
            )}
          </g>
        </svg>

        {/* Floating Celebratory Particles for Happy State */}
        {currentExpression === 'happy' && (
          <div className="absolute inset-0 pointer-events-none z-10">
            <span className="absolute top-4 left-6 text-xl animate-bounce">✨</span>
            <span className="absolute top-10 right-7 text-xl animate-ping">⭐</span>
            <span className="absolute bottom-24 left-6 text-lg animate-pulse">🌟</span>
            <span className="absolute top-3 right-14 text-base animate-spin">🎉</span>
          </div>
        )}

        {/* Floating Thought Bubble for Thinking State */}
        {currentExpression === 'thinking' && (
          <div className="absolute top-4 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-950/90 border border-purple-400/70 text-purple-200 text-[11px] font-bold shadow-lg shadow-purple-900/50 animate-bounce">
            <span className="text-amber-300">💡</span>
            <span>{isAr ? 'يراجع الأنظمة...' : 'Consulting...'}</span>
          </div>
        )}
      </div>

      {/* Expression Status Pill Underneath */}
      <div
        className={`mt-2 flex items-center gap-2 rounded-full border backdrop-blur-md shadow-lg transition-all ${sizeMap.badge} ${expressionMeta.badgeBg}`}
      >
        <MetaIcon className="w-3.5 h-3.5" />
        <span className="font-bold tracking-wide">
          {isAr ? expressionMeta.labelAr : expressionMeta.labelEn}
        </span>
      </div>
    </div>
  );
};
