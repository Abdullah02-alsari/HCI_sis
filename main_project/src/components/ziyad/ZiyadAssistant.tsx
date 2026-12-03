import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2, ChevronDown, Copy, Download, ExternalLink, FileText, Globe, Mail, Maximize2, Mic,
  Minimize2, Minus, Repeat, Search, Send, Square, User, UserRound, Volume2, VolumeX,
} from 'lucide-react';
import type { VoiceAgentAppContext } from '../../services/voiceAgentEngine';
import type { AcademicMaterial, VoiceActionResult } from '../../types/voiceAgent';
import { academicMaterialsService } from '../../services/academicMaterialsService';
import { runZiyadTurn, speechLangFor, type ZiyadMood } from '../../services/ziyadConversation';
import { ZIYAD_LANGUAGES, getZiyadLanguage, isZiyadLang, type ZiyadLang } from '../../services/ziyadLanguages';
import { UniversityServicesHub } from '../UniversityServicesHub';
import { ZiyadAvatar, type AvatarStatus } from './ZiyadAvatar';
import { ZiyadVoice } from './ziyadVoice';
import { ZIYAD_STRINGS } from './ziyadStrings';
import './ziyad.css';

type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';
type Tab = 'chat' | 'services' | 'files';

interface ChatMessage {
  id: string;
  from: 'user' | 'ziyad';
  text: string;
  lang: ZiyadLang;
  result?: VoiceActionResult;
}

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  appContext: VoiceAgentAppContext;
  /** The portal's own language (Arabic or English); Ziyad starts in it. */
  language: 'ar' | 'en';
}

function readSetting<T>(key: string, fallback: T, valid: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}
function writeSetting(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isLangSetting = (v: unknown): v is ZiyadLang | 'auto' => v === 'auto' || isZiyadLang(v);

/** Renders **bold** segments. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
      )}
    </>
  );
}

let idCounter = 0;
const nextId = (p: string) => `${p}-${Date.now()}-${++idCounter}`;

/**
 * Ziyad, the portal's assistant, as a floating voice orb (like Siri or Alexa) that opens into
 * a panel with his live 3D face, the conversation, and action cards.
 */
export function ZiyadAssistant({ isOpen, onOpenChange, appContext, language }: Props) {
  const voice = useMemo(() => new ZiyadVoice(), []);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [langSetting, setLangSetting] = useState<ZiyadLang | 'auto'>(() => readSetting('ziyad.lang', 'auto', isLangSetting));
  const [lastLang, setLastLang] = useState<ZiyadLang>(language);
  const [muted, setMuted] = useState(() => readSetting('ziyad.muted', false, isBool));
  const [avatarOn, setAvatarOn] = useState(() => readSetting('ziyad.avatar', !navigator.webdriver, isBool) /* automated browsers: no software-rendered 3D unless asked */);
  const [large, setLarge] = useState(false);
  const [tab, setTab] = useState<Tab>('chat');
  const [phase, setPhase] = useState<Phase>('idle');
  const [mood, setMood] = useState<ZiyadMood | 'listening'>('neutral');
  const [partial, setPartial] = useState('');
  const [caption, setCaption] = useState('');
  const [peek, setPeek] = useState('');
  const [handsFree, setHandsFree] = useState(() => readSetting('ziyad.handsfree', false, isBool));
  const handsFreeRef = useRef(handsFree);
  const sessionRef = useRef(0);
  const talkRef = useRef<() => void>(() => {});
  useEffect(() => { handsFreeRef.current = handsFree; writeSetting('ziyad.handsfree', handsFree); }, [handsFree]);
  const [notice, setNotice] = useState('');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [avatarStatus, setAvatarStatus] = useState<AvatarStatus>(avatarOn ? 'loading' : 'off');
  const [langMenu, setLangMenu] = useState(false);
  const [fileQuery, setFileQuery] = useState('');
  const busy = phase === 'thinking';

  // Follow the portal language until the user talks in (or picks) another one.
  useEffect(() => { if (messages.length === 0) setLastLang(language); }, [language, messages.length]);

  const uiLang: ZiyadLang = langSetting === 'auto' ? lastLang : langSetting;
  const s = ZIYAD_STRINGS[uiLang];
  const dir = getZiyadLanguage(uiLang).dir;

  useEffect(() => writeSetting('ziyad.lang', langSetting), [langSetting]);
  useEffect(() => writeSetting('ziyad.muted', muted), [muted]);
  useEffect(() => writeSetting('ziyad.avatar', avatarOn), [avatarOn]);
  useEffect(() => () => voice.dispose(), [voice]);
  useEffect(() => { if (import.meta.env.DEV) (window as any).__ziyadVoice = voice; }, [voice]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, partial, phase]);

  // Glow ring and orb follow the live loudness, written straight to a CSS variable so the
  // panel does not re-render every frame.
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (avatarStatus !== 'ready') voice.lipSync.update(dt);
      const level = phase === 'listening' ? voice.micLevel() : phase === 'speaking' ? voice.lipSync.level : 0;
      rootRef.current?.style.setProperty('--zy-level', level.toFixed(3));
      frame = requestAnimationFrame(loop);
    };
    if (phase === 'listening' || phase === 'speaking') frame = requestAnimationFrame(loop);
    else rootRef.current?.style.setProperty('--zy-level', '0');
    return () => cancelAnimationFrame(frame);
  }, [phase, avatarStatus, voice]);

  const stopAll = useCallback(() => {
    sessionRef.current += 1;
    voice.stopSpeaking();
    voice.cancelListening();
    setPartial('');
    setCaption('');
    setPhase('idle');
  }, [voice]);


  const send = useCallback(async (raw: string, detected?: ZiyadLang | null, viaVoice = false) => {
    const text = raw.trim();
    if (!text || busy) return;
    voice.stopSpeaking();
    setNotice('');
    setInput('');
    setPartial('');
    setTab('chat');
    const userLang = detected ?? (langSetting === 'auto' ? undefined : langSetting);
    setMessages(m => [...m, { id: nextId('u'), from: 'user', text, lang: userLang ?? uiLang }]);
    const session = sessionRef.current;
    setPhase('thinking');
    setMood('thinking');
    let again = false;
    try {
      const turn = await runZiyadTurn(text, langSetting, appContext, { detected: detected ?? null, previous: lastLang });
      setLastLang(turn.lang);
      setMessages(m => [...m, { id: nextId('z'), from: 'ziyad', text: turn.reply, lang: turn.lang, result: turn.result }]);
      setMood(turn.mood);
      if (!isOpen) setPeek(turn.reply);
      if (!muted && turn.reply) {
        setPhase('speaking');
        setCaption(turn.reply);
        await voice.speak(turn.reply, speechLangFor(turn));
        if (voice.voiceProblem) setNotice(`${uiLang === 'ar' ? 'تعذّر تشغيل الصوت' : 'Voice unavailable'}: ${voice.voiceProblem}`);
      }
      again = viaVoice && handsFreeRef.current && session === sessionRef.current;
    } catch (error) {
      console.error('[Ziyad] turn failed', error);
      setMood('concerned');
      setMessages(m => [...m, { id: nextId('e'), from: 'ziyad', text: ZIYAD_STRINGS[uiLang].error, lang: uiLang }]);
    } finally {
      setPhase(p => (p === 'listening' ? p : 'idle'));
      setCaption('');
      window.setTimeout(() => setMood(m => (m === 'thinking' || m === 'listening' ? m : 'neutral')), 3500);
      if (again) window.setTimeout(() => talkRef.current(), 250);
    }
  }, [appContext, busy, isOpen, langSetting, lastLang, muted, uiLang, voice]);

  const talk = useCallback(async () => {
    if (phase === 'listening') { voice.finishListening(); return; }
    if (busy) return;
    voice.stopSpeaking();
    setNotice('');
    setPhase('listening');
    setMood('listening');
    setPartial('');
    voice.fallbackLang = uiLang;
    const result = await voice.listen(langSetting === 'auto' ? null : langSetting, setPartial);
    setPartial('');
    if (result.ok) {
      setPhase('idle');
      await send(result.text, langSetting === 'auto' ? result.language : langSetting, true);
      return;
    }
    setPhase('idle');
    setMood('neutral');
    if (result.reason === 'denied') setNotice(s.micDenied);
    else if (result.reason === 'no-speech') setNotice(s.noSpeech);
    else if (result.reason === 'unsupported') setNotice(s.micDenied);
    else if (result.reason === 'error') setNotice(s.error);
  }, [busy, langSetting, phase, s, send, uiLang, voice]);
  useEffect(() => { talkRef.current = () => { void talk(); }; }, [talk]);

  // Escape stops Ziyad talking or listening, then closes the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        if (phase === 'listening' || phase === 'speaking') stopAll();
        else onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onOpenChange, phase, stopAll]);

  const openPanel = () => { setPeek(''); onOpenChange(true); window.setTimeout(() => inputRef.current?.focus(), 350); };

  const confirmWord = uiLang === 'ar' ? 'تأكيد' : 'Confirm';
  const download = async (mat: AcademicMaterial) => {
    if (await academicMaterialsService.downloadMaterial(mat)) appContext.showToast(`${s.download}: ${mat.fileName}`, 'success');
  };
  const files = useMemo(() => (tab === 'files' ? academicMaterialsService.searchMaterials(fileQuery) : []), [tab, fileQuery]);
  const isAr = uiLang === 'ar';
  const stateLabel = phase === 'listening' ? s.listening : phase === 'thinking' ? s.thinking : phase === 'speaking' ? s.speaking : s.idle;
  const avatarState = phase;
  const userName = appContext.currentUser?.name?.split(' ')[0];

  return (
    <div
      ref={rootRef}
      className="zy"
      data-open={isOpen ? 'true' : 'false'}
      data-large={large ? 'true' : 'false'}
      data-phase={phase}
      data-avatar={avatarStatus}
      data-side={language === 'ar' ? 'left' : 'right'}
      data-theme={appContext.darkTheme ? 'dark' : 'light'}
    >
      {!isOpen && phase !== 'idle' && (
        <div className="zy-mini" dir="auto" role="status" aria-live="polite">
          <button type="button" className="zy-mini-text" onClick={openPanel} title={s.open}>
            <span className="zy-peek-name">{stateLabel}</span>
            <span className="zy-peek-text">{(partial || caption || peek).replace(/\*\*/g, '').slice(0, 140)}</span>
          </button>
          <button type="button" className="zy-send" onClick={phase === 'listening' ? () => voice.finishListening() : stopAll} aria-label={s.stop} title={s.stop}><Square size={14} /></button>
        </div>
      )}
      {!isOpen && phase === 'idle' && handsFree && (
        <div className="zy-mini" dir="auto">
          <button type="button" className="zy-mini-text" onClick={openPanel} title={s.open}><span className="zy-peek-text">{s.talk}</span></button>
          <button type="button" className="zy-send" onClick={() => { void talk(); }} aria-label={s.talk} title={s.talk}><Mic size={15} /></button>
        </div>
      )}
      {!isOpen && phase === 'idle' && peek && (
        <button type="button" className="zy-peek" onClick={openPanel} dir="auto">
          <span className="zy-peek-name">{s.name}</span>
          <span className="zy-peek-text">{peek.replace(/\*\*/g, '').slice(0, 160)}{peek.length > 160 ? '…' : ''}</span>
        </button>
      )}

      <section className="zy-shell" aria-label={s.name} dir={dir}>
        {/* Stage: avatar + glow ring. Collapsed, it is the floating orb button. */}
        <div className="zy-stage">
          <div className="zy-ring" aria-hidden="true" />
          <ZiyadAvatar
            enabled={avatarOn}
            mood={mood}
            framing={isOpen ? 'bust' : 'face'}
            voice={voice}
            speaking={phase === 'speaking'}
            state={avatarState}
            onStatus={setAvatarStatus}
          />
          {!isOpen && (
            <button type="button" className="zy-orb-hit" onClick={openPanel} aria-label={s.open} title={s.open} />
          )}
          {isOpen && (
            <div className="zy-stage-top">
              <div className="zy-title">
                <span className="zy-name">{s.name}</span>
                <span className="zy-state" aria-live="polite"><span className="zy-dot" />{stateLabel}</span>
              </div>
              <div className="zy-tools">
                <div className="zy-lang">
                  <button type="button" className="zy-icon" onClick={() => setLangMenu(v => !v)} aria-haspopup="listbox" aria-expanded={langMenu} title={s.language}>
                    <Globe size={15} />
                    <span className="zy-lang-code">{langSetting === 'auto' ? 'AUTO' : langSetting.toUpperCase()}</span>
                    <ChevronDown size={12} />
                  </button>
                  {langMenu && (
                    <ul className="zy-lang-menu" role="listbox" aria-label={s.language}>
                      <li>
                        <button type="button" role="option" aria-selected={langSetting === 'auto'} onClick={() => { setLangSetting('auto'); setLangMenu(false); }}>
                          {s.auto}
                        </button>
                      </li>
                      {ZIYAD_LANGUAGES.map(l => (
                        <li key={l.code}>
                          <button type="button" role="option" aria-selected={langSetting === l.code} dir={l.dir}
                            onClick={() => { setLangSetting(l.code); setLastLang(l.code); setLangMenu(false); }}>
                            <span>{l.nativeName}</span><span className="zy-lang-en">{l.name}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button type="button" className="zy-icon" onClick={() => { if (!muted) voice.stopSpeaking(); setMuted(v => !v); }} title={muted ? s.unmute : s.mute} aria-pressed={muted}>
                  {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <button type="button" className="zy-icon" onClick={() => setHandsFree(v => !v)} title={uiLang === 'ar' ? 'محادثة متواصلة' : 'Hands-free conversation'} aria-pressed={handsFree}>
                  <Repeat size={15} />
                </button>
                <button type="button" className="zy-icon" onClick={() => setAvatarOn(v => !v)} title={avatarOn ? s.avatarOff : s.avatarOn} aria-pressed={!avatarOn}>
                  {avatarOn ? <UserRound size={15} /> : <User size={15} />}
                </button>
                <button type="button" className="zy-icon zy-hide-sm" onClick={() => setLarge(v => !v)} title={large ? s.shrink : s.expand}>
                  {large ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
                <button type="button" className="zy-icon" onClick={() => onOpenChange(false)} title={s.close} aria-label={s.close}>
                  <Minus size={16} />
                </button>
              </div>
            </div>
          )}
          {isOpen && caption && phase === 'speaking' && (
            <p className="zy-caption" dir="auto">{caption.replace(/\*\*/g, '')}</p>
          )}
        </div>

        {isOpen && (
          <div className="zy-body">
            <nav className="zy-tabs" role="tablist">
              {(['chat', 'services', 'files'] as Tab[]).map(t => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className="zy-tab" onClick={() => setTab(t)}>
                  {t === 'chat' ? s.chat : t === 'services' ? s.services : s.files}
                </button>
              ))}
            </nav>

            {tab === 'chat' && (
              <div className="zy-list" ref={listRef} aria-live="polite">
                <div className="zy-msg zy-msg-ziyad" dir={dir}>
                  <div className="zy-bubble"><RichText text={s.welcome(userName)} /></div>
                </div>
                {messages.map(msg => (
                  <MessageView key={msg.id} msg={msg} s={s} uiLang={uiLang}
                    onConfirm={() => send(confirmWord, uiLang)}
                    onDownload={download}
                    onServices={() => setTab('services')}
                    appContext={appContext} />
                ))}
                {partial && (
                  <div className="zy-msg zy-msg-user"><div className="zy-bubble zy-partial">{partial}…</div></div>
                )}
                {phase === 'thinking' && (
                  <div className="zy-msg zy-msg-ziyad"><div className="zy-bubble zy-typing" aria-label={s.thinking}><i /><i /><i /></div></div>
                )}
                {messages.length === 0 && (
                  <div className="zy-prompts">
                    {s.prompts.map(p => (
                      <button key={p} type="button" className="zy-chip" onClick={() => send(p, uiLang)}>{p}</button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'services' && (
              <div className="zy-pane zy-services">
                <UniversityServicesHub appContext={appContext} language={isAr ? 'ar' : 'en'} />
              </div>
            )}

            {tab === 'files' && (
              <div className="zy-pane">
                <label className="zy-search">
                  <Search size={14} />
                  <input value={fileQuery} onChange={e => setFileQuery(e.target.value)} placeholder={s.searchFiles} />
                </label>
                <div className="zy-files">
                  {files.length === 0 && <p className="zy-empty">{s.noFiles}</p>}
                  {files.slice(0, 60).map(mat => (
                    <div key={mat.id} className="zy-file">
                      <FileText size={16} />
                      <div className="zy-file-meta">
                        <strong>{mat.courseCode || mat.subjectCode}</strong>
                        <span>{isAr && mat.titleAr ? mat.titleAr : mat.title}</span>
                      </div>
                      <button type="button" className="zy-btn" onClick={() => download(mat)}><Download size={13} />{s.download}</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {notice && <p className="zy-notice" role="status">{notice}</p>}

            <form className="zy-composer" onSubmit={e => { e.preventDefault(); void send(input); }}>
              <button
                type="button"
                className="zy-mic"
                data-active={phase === 'listening' ? 'true' : 'false'}
                onClick={() => void talk()}
                disabled={busy}
                aria-label={phase === 'listening' ? s.stop : s.talk}
                title={phase === 'listening' ? s.stop : s.talk}
              >
                {phase === 'listening' ? <Square size={16} /> : <Mic size={18} />}
              </button>
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={s.placeholder}
                aria-label={s.placeholder}
                dir="auto"
              />
              {phase === 'speaking' ? (
                <button type="button" className="zy-send" onClick={stopAll} aria-label={s.stop} title={s.stop}><Square size={14} /></button>
              ) : (
                <button type="submit" className="zy-send" disabled={!input.trim() || busy} aria-label={s.send} title={s.send}><Send size={15} /></button>
              )}
            </form>
          </div>
        )}
      </section>
    </div>
  );
}

function MessageView({ msg, s, uiLang, onConfirm, onDownload, onServices, appContext }: {
  msg: ChatMessage;
  s: (typeof ZIYAD_STRINGS)[ZiyadLang];
  uiLang: ZiyadLang;
  onConfirm: () => void;
  onDownload: (m: AcademicMaterial) => void;
  onServices: () => void;
  appContext: VoiceAgentAppContext;
}) {
  const r = msg.result;
  const isAr = uiLang === 'ar';
  const dir = getZiyadLanguage(msg.lang).dir;
  const draft = r?.generatedDraft;
  const guide = r?.procedureGuide;
  const draftCourse = draft ? (draft.bodyEn.match(/\b[A-Z]{2,4}\s?\d{3}\b/)?.[0] ?? '') : '';
  return (
    <div className={`zy-msg zy-msg-${msg.from}`} dir={dir}>
      <div className="zy-bubble">
        <p dir="auto"><RichText text={msg.text} /></p>

        {r && (r.requiresConfirmation || r.actionBadge?.icon === 'confirm') && (
          <div className="zy-card zy-card-confirm">
            <span><CheckCircle2 size={14} />{r.actionBadge?.label}</span>
            <button type="button" className="zy-btn zy-btn-primary" onClick={onConfirm}>{s.confirm}</button>
          </div>
        )}

        {r?.downloadedMaterial && (
          <div className="zy-card">
            <span><FileText size={14} />{r.downloadedMaterial.fileName}</span>
            <button type="button" className="zy-btn" onClick={() => onDownload(r.downloadedMaterial!)}><Download size={13} />{s.download}</button>
          </div>
        )}

        {guide && (
          <div className="zy-card zy-card-col">
            <strong>{isAr ? guide.titleAr : guide.titleEn}</strong>
            <span className="zy-card-text">{isAr ? guide.officialPolicyAr : guide.officialPolicyEn}</span>
            <div className="zy-card-actions">
              <button type="button" className="zy-btn" onClick={onServices}>{s.viewProcedure}</button>
              {guide.officialPortalUrl && (
                <a className="zy-btn" href={guide.officialPortalUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />{s.openPortal}</a>
              )}
            </div>
          </div>
        )}

        {draft && (
          <div className="zy-card zy-card-col">
            <strong>{isAr ? draft.titleAr : draft.titleEn}</strong>
            <pre className="zy-draft">{isAr ? draft.bodyAr : draft.bodyEn}</pre>
            <div className="zy-card-actions">
              <button type="button" className="zy-btn" onClick={() => {
                void navigator.clipboard?.writeText(isAr ? draft.bodyAr : draft.bodyEn);
                appContext.showToast(s.copied, 'success');
              }}><Copy size={13} />{s.copy}</button>
              {draft.type === 'COURSE_OVERRIDE_PETITION' && appContext.onOpenOverrideModal ? (
                <button type="button" className="zy-btn zy-btn-primary" onClick={() => appContext.onOpenOverrideModal?.(draftCourse)}>{s.submitPetition}</button>
              ) : draft.recipientEmail ? (
                <a className="zy-btn zy-btn-primary" href={`mailto:${draft.recipientEmail}?subject=${encodeURIComponent(isAr ? draft.subjectAr : draft.subjectEn)}&body=${encodeURIComponent(isAr ? draft.bodyAr : draft.bodyEn)}`}>
                  <Mail size={13} />{s.openMail}
                </a>
              ) : null}
            </div>
          </div>
        )}

        {r?.portalUrl && !draft && !guide && (
          <div className="zy-card">
            <span className="zy-card-url">{r.portalUrl}</span>
            <a className="zy-btn" href={r.portalUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />{s.openPortal}</a>
          </div>
        )}
      </div>
    </div>
  );
}
