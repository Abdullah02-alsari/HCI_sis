/**
 * Ziyad upgrade: language detection, the translation round trip through the real assistant,
 * the server speech routes (with Groq / Azure mocked), lip-sync maths and avatar rig matching.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScriptFrom } from './helpers/loadTypeScript.mjs';
import { createZaidSession, closeZaid } from './helpers/zaidHarness.mjs';

const langs = await loadTypeScriptFrom('../src/services/ziyadLanguages.ts', import.meta.url);
const rig = await loadTypeScriptFrom('../src/components/ziyad/avatar/rigMap.ts', import.meta.url);
const lip = await loadTypeScriptFrom('../src/components/ziyad/avatar/lipsync.ts', import.meta.url);
const st = await loadTypeScriptFrom('../src/services/ziyadSpeechText.ts', import.meta.url);
const speech = await loadTypeScriptFrom('../src/server/ziyadSpeech.ts', import.meta.url);
const gateway = await loadTypeScriptFrom('../src/services/agentLlmGateway.ts', import.meta.url);

after(() => closeZaid());

test('detects each of the 14 languages from typical student messages', () => {
  const cases = [
    ['كم باقي لي عالتخرج؟', 'ar'],
    ['وش تنصحني آخذ الترم الجاي', 'ar'],
    ['How many credits do I have left to graduate?', 'en'],
    ['گریجویشن کے لیے کتنے کریڈٹ باقی ہیں؟', 'ur'],
    ['مجھے کون سے کورس لینے چاہئیں؟', 'ur'],
    ['Berapa SKS yang tersisa untuk lulus?', 'id'],
    ['Apakah saya bisa ambil AI 305 semester depan?', 'id'],
    ['Mezuniyete kaç kredim kaldı?', 'tr'],
    ['Hangi derslere öncelik vermeliyim?', 'tr'],
    ['আমার গ্র্যাজুয়েশনের জন্য আর কত ক্রেডিট বাকি?', 'bn'],
    ['چند واحد تا فارغ‌التحصیلی برایم مانده؟', 'fa'],
    ['کدام درس‌ها را اول بگیرم؟', 'fa'],
    ['Combien de crédits me reste-t-il pour obtenir mon diplôme ?', 'fr'],
    ['Quels cours dois-je prendre ?', 'fr'],
    ['ねえジヤード、私をどう助けてくれるか教えて。', 'ja'],
    ['Nē Jiyādo, watashi o dō tasukete kureru no ka oshite.', 'ja'],
    ['Konnichiwa, jikanwari o oshiete kudasai', 'ja'],
    ['졸업까지 몇 학점이 남았나요?', 'ko'],
    ['¿Cuántos créditos me faltan para graduarme?', 'es'],
    ['Сколько кредитов мне осталось?', 'ru'],
    ['我还差多少学分才能毕业？', 'zh'],
    ['ग्रेजुएट होने के लिए कितने क्रेडिट बाकी हैं?', 'hi'],
  ];
  for (const [text, expected] of cases) assert.equal(langs.detectZiyadLang(text, 'en'), expected, text);
});

test('a message with no language clue keeps the current language', () => {
  assert.equal(langs.detectZiyadLang('AI 305', 'ar'), 'ar');
  assert.equal(langs.detectZiyadLang('AI 305', 'ur'), 'ur');
  assert.equal(langs.detectZiyadLang('OK', 'tr'), 'tr');
  assert.equal(langs.detectZiyadLang('', 'fr'), 'fr');
});

test('Whisper language names map to Ziyad languages', () => {
  assert.equal(langs.langFromWhisper('urdu'), 'ur');
  assert.equal(langs.langFromWhisper('Arabic'), 'ar');
  assert.equal(langs.langFromWhisper('persian'), 'fa');
  assert.equal(langs.langFromWhisper('malay'), 'id');
  assert.equal(langs.langFromWhisper('german'), null);
  for (const l of langs.ZIYAD_LANGUAGES) assert.match(l.voice, new RegExp(`^${l.locale}-[A-Z][A-Za-z]+Neural$`), l.code);
});

test('Groq uses gpt-oss with a fallback model and short hidden reasoning', () => {
  assert.deepEqual(gateway.groqModelChain(), ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
  assert.deepEqual(gateway.groqModelChain('openai/gpt-oss-20b'), ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']);
  assert.deepEqual(gateway.groqModelChain('llama-3.1-8b-instant'), ['llama-3.1-8b-instant', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
  assert.deepEqual(gateway.groqReasoningOptions('openai/gpt-oss-120b'), { reasoning_effort: 'low', include_reasoning: false });
  assert.deepEqual(gateway.groqReasoningOptions('llama-3.1-8b-instant'), {});
  assert.match(gateway.ZAID_SYSTEM_INSTRUCTION, /You are Ziyad \(زياد\)/);
});

// ---------- the conversation layer with the real assistant engine ----------

function fakeTranslator(table) {
  const calls = [];
  const fetcher = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    const hit = table.find(([from, to, text]) => from === body.from && to === body.to && (typeof text === 'string' ? body.text === text : text.test(body.text)));
    if (!hit) return new Response(JSON.stringify({ code: 'RATE_LIMIT' }), { status: 429 });
    return new Response(JSON.stringify({ text: typeof hit[3] === 'function' ? hit[3](body.text) : hit[3] }), { status: 200 });
  };
  return { fetcher, calls };
}

test('an Urdu question is answered by the real engine and the reply comes back in Urdu', async () => {
  const session = await createZaidSession({ language: 'en' });
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  const { fetcher, calls } = fakeTranslator([
    ['ur', 'en', 'گریجویشن کے لیے کتنے کریڈٹ باقی ہیں؟', 'How many credits do I have left to graduate?'],
    ['en', 'ur', /67 of 132/, (t) => `[ur] ${t}`],
  ]);
  const turn = await convo.runZiyadTurn('گریجویشن کے لیے کتنے کریڈٹ باقی ہیں؟', 'auto', session.context, { fetcher, previous: 'en' });
  assert.equal(turn.lang, 'ur');
  assert.equal(turn.translationFailed, false);
  assert.match(turn.reply, /^\[ur\] .*67 of 132/s);
  assert.equal(calls.length, 2);
  assert.equal(convo.speechLangFor(turn), 'ur');
});

test('Japanese speech is answered in Japanese, not English or Arabic', async () => {
  const session = await createZaidSession({ language: 'ar' });
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  const q = '卒業まであと何単位ですか？';
  const { fetcher } = fakeTranslator([
    ['ja', 'en', q, 'How many credits do I have left to graduate?'],
    ['en', 'ja', /67 of 132/, (t) => `[ja] ${t}`],
  ]);
  const turn = await convo.runZiyadTurn(q, 'auto', session.context, { fetcher, previous: 'ar', detected: 'ja' });
  assert.equal(turn.lang, 'ja');
  assert.match(turn.reply, /^\[ja\] /);
  assert.equal(convo.speechLangFor(turn), 'ja');
});

test('a registration command in Turkish stages the same add as in English', async () => {
  const session = await createZaidSession({ language: 'en' });
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  const { fetcher } = fakeTranslator([
    ['tr', 'en', 'AI 305 dersini ekle', 'Add AI 305'],
    ['en', 'tr', /AI 305/, (t) => `[tr] ${t}`],
  ]);
  const turn = await convo.runZiyadTurn('AI 305 dersini ekle', 'tr', session.context, { fetcher });
  assert.equal(turn.lang, 'tr');
  assert.equal(turn.result.requiresConfirmation, true);
  assert.match(turn.reply, /^\[tr\] .*AI 305/s);
  assert.equal(session.state.enrolled.length, 0, 'nothing is registered before confirmation');
});

test('without translation the reply is English, says why, and is spoken in English', async () => {
  const session = await createZaidSession({ language: 'en' });
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  const { fetcher } = fakeTranslator([]);
  const turn = await convo.runZiyadTurn('Mezuniyete kaç kredim kaldı?', 'auto', session.context, { fetcher, previous: 'en' });
  assert.equal(turn.lang, 'tr');
  assert.equal(turn.translationFailed, true);
  assert.match(turn.reply, /Çeviri şu anda yapılamıyor/);
  assert.equal(convo.speechLangFor(turn), 'en');
});

test('Arabic and English go straight to the engine without translation calls', async () => {
  const session = await createZaidSession({ language: 'ar' });
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  const { fetcher, calls } = fakeTranslator([]);
  const ar = await convo.runZiyadTurn('كم باقي لي عالتخرج؟', 'auto', session.context, { fetcher, previous: 'ar' });
  assert.equal(ar.lang, 'ar');
  assert.match(ar.reply, /[؀-ۿ]/);
  assert.match(ar.reply, /65/);
  const en = await convo.runZiyadTurn('How many credits do I have left to graduate?', 'auto', session.context, { fetcher, previous: 'ar' });
  assert.equal(en.lang, 'en');
  assert.match(en.reply, /65/);
  assert.equal(calls.length, 0);
});

test('Ziyad separates earned credits from the current registration load in both languages', async () => {
  const session = await createZaidSession();
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  const earned = session.transcript.totalCreditsEarned;
  for (const [question, language, expected] of [
    ['How many credits have I completed?', 'en', new RegExp(`earned ${earned} credits`)],
    ['كم ساعة خلصت؟', 'ar', new RegExp(`اجتزت ${earned} ساعة`)],
    ['How many credits have I registered?', 'en', /0 registered credits/],
    ['كم عدد ساعاتي المسجلة؟', 'ar', /0 ساعة مسجلة/],
  ]) {
    const turn = await convo.runZiyadTurn(question, language, session.context);
    assert.match(turn.reply, expected);
  }
  const missing = await convo.runZiyadTurn('How many credits have I earned?', 'en', {
    ...session.context,
    transcript: null,
  });
  assert.equal(missing.result.success, false);
  assert.match(missing.reply, /does not show an earned credit total/);
});

test('Ziyad asks for clarification when Arabic or English text has no recognized meaning', async () => {
  const session = await createZaidSession();
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  for (const [question, language, expected] of [
    ['zxqv blrp qzzx', 'en', /Could you rephrase/],
    ['شسضظ غخضص نبظذ', 'ar', /إعادة صياغته/],
  ]) {
    const turn = await convo.runZiyadTurn(question, language, session.context);
    assert.equal(turn.result.intent, 'ask_clarification');
    assert.equal(turn.result.success, false);
    assert.match(turn.reply, expected);
  }
});

test('Ziyad uses the localized clarification tool reply when the model prose is in the wrong language', async () => {
  const session = await createZaidSession();
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  await withFetch(async () => Response.json({
    success: true,
    provider: 'groq',
    text: 'عذرًا، لم أفهم طلبك. Sorry, I did not understand.',
    toolCalls: [{
      name: 'ask_clarification',
      arguments: {
        questionEn: 'Could you rephrase your question?',
        questionAr: 'هل يمكنك إعادة صياغة سؤالك؟',
      },
    }],
  }), async () => {
    const en = await convo.runZiyadTurn('zxqv blrp qzzx', 'en', session.context);
    const ar = await convo.runZiyadTurn('شسضظ غخضص نبظذ', 'ar', session.context);
    assert.equal(en.reply, 'Could you rephrase your question?');
    assert.equal(ar.reply, 'هل يمكنك إعادة صياغة سؤالك؟');
  });
});

test('moods follow the outcome', async () => {
  const session = await createZaidSession();
  const convo = await session.z.load('/src/services/ziyadConversation.ts');
  assert.equal(convo.moodFor({ success: false, messageEn: '', messageAr: '', intent: 'unknown' }), 'concerned');
  assert.equal(convo.moodFor({ success: true, messageEn: '', messageAr: '', intent: 'add_course', actionBadge: { label: 'x', icon: 'enroll' } }), 'happy');
  assert.equal(convo.moodFor({ success: true, messageEn: '', messageAr: '', intent: 'add_course', requiresConfirmation: true }), 'neutral');
  assert.equal(convo.moodFor({ success: true, messageEn: '', messageAr: '', intent: 'x', actionBadge: { label: 'x', icon: 'alert' } }), 'concerned');
});

// ---------- server routes ----------

const req = (method, path, body = {}, query = '') => ({ method, path, query: new URLSearchParams(query), body: JSON.stringify(body), ip: 't' });

async function withFetch(mock, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try { return await fn(); } finally { globalThis.fetch = original; }
}

test('/api/stt sends the recording to Groq Whisper and maps the detected language', async () => {
  let sent;
  const res = await withFetch(async (url, init) => {
    sent = { url, init };
    return new Response(JSON.stringify({ text: ' AI 305 میرے شیڈول میں آتا ہے؟ ', language: 'urdu' }), { status: 200 });
  }, () => speech.handleStt(req('POST', '/api/stt', { audio: Buffer.from('fake-audio-bytes').toString('base64'), mimeType: 'audio/webm' }), { GROQ_API_KEY: 'k' }));
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(res.body), { text: 'AI 305 میرے شیڈول میں آتا ہے؟', language: 'ur', rawLanguage: 'urdu' });
  assert.equal(sent.url, 'https://api.groq.com/openai/v1/audio/transcriptions');
  assert.equal(sent.init.headers.Authorization, 'Bearer k');
  const form = sent.init.body;
  assert.equal(form.get('model'), 'whisper-large-v3-turbo');
  assert.equal(form.get('response_format'), 'verbose_json');
  assert.equal(form.get('language'), null, 'Whisper detects the language unless one is forced');
});

test('/api/stt refuses without a key or audio and passes rate limits through', async () => {
  assert.equal((await speech.handleStt(req('POST', '/api/stt', { audio: 'AAAA' }), {})).status, 503);
  assert.equal((await speech.handleStt(req('POST', '/api/stt', {}), { GROQ_API_KEY: 'k' })).status, 400);
  assert.equal((await speech.handleStt(req('POST', '/api/stt', { audio: 'A'.repeat(4_000_001) }), { GROQ_API_KEY: 'k' })).status, 413);
  const limited = await withFetch(async () => new Response('slow down', { status: 429 }),
    () => speech.handleStt(req('POST', '/api/stt', { audio: 'AAAA' }), { GROQ_API_KEY: 'k' }));
  assert.equal(limited.status, 429);
});

test('/api/translate uses gpt-oss-20b, falls back to 120b on a rate limit, and keeps codes in the prompt rules', async () => {
  const models = [];
  const res = await withFetch(async (url, init) => {
    const body = JSON.parse(init.body);
    models.push(body.model);
    assert.equal(body.include_reasoning, false);
    if (body.model === 'openai/gpt-oss-20b') return new Response('busy', { status: 429 });
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Ajoutez AI 305' } }] }), { status: 200 });
  }, () => speech.handleTranslate(req('POST', '/api/translate', { text: 'Add AI 305', to: 'fr', from: 'en' }), { GROQ_API_KEY: 'k' }));
  assert.equal(res.status, 200);
  assert.equal(JSON.parse(res.body).text, 'Ajoutez AI 305');
  assert.deepEqual(models, ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']);
  const prompt = speech.translationPrompt('ur', 'en');
  assert.match(prompt, /Urdu/);
  assert.match(prompt, /course codes/);
  assert.match(prompt, /never answer it/);
  assert.equal((await speech.handleTranslate(req('POST', '/api/translate', { text: 'x', to: 'de' }), { GROQ_API_KEY: 'k' })).status, 400);
  const same = await speech.handleTranslate(req('POST', '/api/translate', { text: 'Hello', to: 'en', from: 'en' }), { GROQ_API_KEY: 'k' });
  assert.equal(JSON.parse(same.body).text, 'Hello');
});

test('/api/tts uses Azure Speech with the language voice when a key is set', async () => {
  let sent;
  const res = await withFetch(async (url, init) => {
    sent = { url, init };
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  }, () => speech.handleTts(req('POST', '/api/tts', { text: '**Merhaba!** https://x.y kayıt 🎉', lang: 'tr' }), { AZURE_SPEECH_KEY: 'az', AZURE_SPEECH_REGION: 'uaenorth' }));
  assert.equal(res.status, 200);
  assert.equal(res.headers['Content-Type'], 'audio/mpeg');
  assert.equal(res.headers['X-Ziyad-Voice'], 'azure');
  assert.equal(sent.url, 'https://uaenorth.tts.speech.microsoft.com/cognitiveservices/v1');
  assert.match(sent.init.body, /<voice name="tr-TR-AhmetNeural">Merhaba! kayıt<\/voice>/);
});

test('/api/tts prefers the Fish Audio voice and falls through to Azure when it fails', async () => {
  let sent;
  const ok = await withFetch(async (url, init) => { sent = { url, init }; return new Response(new Uint8Array([9, 9]), { status: 200 }); },
    () => speech.handleTts(req('POST', '/api/tts', { text: 'Hello', lang: 'en' }), { FISH_API_KEY: 'fk', AZURE_SPEECH_KEY: 'az', AZURE_SPEECH_REGION: 'r' }));
  assert.equal(ok.headers['X-Ziyad-Voice'], 'fish');
  assert.equal(sent.url, 'https://api.fish.audio/v1/tts');
  assert.equal(JSON.parse(sent.init.body).reference_id, 'aa68dd7210074685af82e133b8b8a3e7');
  assert.equal(sent.init.headers.Authorization, 'Bearer fk');
  const calls = [];
  const fb = await withFetch(async url => { calls.push(String(url)); return String(url).includes('fish') ? new Response('x', { status: 402 }) : new Response(new Uint8Array([1]), { status: 200 }); },
    () => speech.handleTts(req('POST', '/api/tts', { text: 'A different sentence', lang: 'en' }), { FISH_API_KEY: 'fk', AZURE_SPEECH_KEY: 'az', AZURE_SPEECH_REGION: 'r' }));
  assert.equal(fb.headers['X-Ziyad-Voice'], 'azure');
  assert.equal(calls.length, 2);
});

test('/api/tts reports failure (so the browser speaks) when no voice service works', async () => {
  const res = await withFetch(async () => new Response('no', { status: 401 }),
    () => speech.handleTts(req('POST', '/api/tts', { text: 'Hello', lang: 'en' }), { AZURE_SPEECH_KEY: 'bad', AZURE_SPEECH_REGION: 'x', ZIYAD_EDGE_TTS: 'off' }));
  assert.equal(res.status, 502);
  assert.equal(JSON.parse(res.body).code, 'TTS_UNAVAILABLE');
  assert.equal((await speech.handleTts(req('GET', '/api/tts', {}, 'q='), {})).status, 400);
});

test('speakable text drops markdown, links and emoji', () => {
  assert.equal(speech.speakableText('**AI 305** fits ✅ see https://upm.edu.sa/x\n- item'), 'AI 305 fits see. item');
});

// ---------- avatar ----------

test('Avaturn / Ready-Player-Me style names are matched, prefixed or not', () => {
  const shapes = rig.matchNames(['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'viseme_aa', 'viseme_O', 'viseme_E', 'viseme_I', 'viseme_U', 'mouthSmileLeft'], rig.FACE_SHAPE_NAMES);
  assert.equal(shapes.blinkL, 'eyeBlinkLeft');
  assert.equal(shapes.visAA, 'viseme_aa');
  assert.equal(rig.lipSyncMode(shapes), 'visemes');
  assert.equal(rig.lipSyncMode(rig.matchNames(['jawOpen', 'mouthFunnel'], rig.FACE_SHAPE_NAMES)), 'arkit');
  assert.equal(rig.lipSyncMode({}), 'none');
  const bones = rig.matchNames(['mixamorig:Hips', 'mixamorig:Head', 'mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'Neck'], rig.BONE_NAMES);
  assert.equal(bones.head, 'mixamorig:Head');
  assert.equal(bones.armL, 'mixamorig:LeftArm');
  assert.equal(bones.foreArmL, 'mixamorig:LeftForeArm');
  assert.equal(bones.neck, 'Neck');
  assert.equal(bones.armR, undefined);
});

test('lip-sync opens the mouth for loud vowels and closes it in silence', () => {
  const sampleRate = 48000;
  const bins = 512;
  const silence = new Uint8Array(bins);
  assert.deepEqual(lip.visemesFromSpectrum(silence, sampleRate), lip.closedMouth());
  const binHz = sampleRate / 2 / bins;
  const vowel = new Uint8Array(bins).map((_, i) => (i * binHz > 150 && i * binHz < 900 ? 230 : 20));
  const v = lip.visemesFromSpectrum(vowel, sampleRate);
  assert.ok(v.aa > 0.5, `open vowel: ${JSON.stringify(v)}`);
  const hiss = new Uint8Array(bins).map((_, i) => (i * binHz > 2000 && i * binHz < 4000 ? 230 : 10));
  const h = lip.visemesFromSpectrum(hiss, sampleRate);
  assert.ok(h.ih + h.ee > h.aa, `front vowel/sibilant: ${JSON.stringify(h)}`);
});

test('spoken text has no punctuation noise: colons, dashes, quotes and brackets are not read out', () => {
  const out = st.speakableText('Degree Audit: You have "67" of 132 credits (51%) - 65 left; see AI-305, Sun-Thu 08:00-09:30 -> done.');
  assert.doesNotMatch(out, /[:"()\-;>]\s|["()]/);
  assert.match(out, /08:00 to 09:30/);
  assert.match(out, /AI 305/);
  assert.equal(st.speakableText('اسم: زياد - مساعد «الجامعة»'), 'اسم, زياد, مساعد الجامعة');
});

test('only the first few sentences are spoken and the first chunk is short', () => {
  const long = Array.from({ length: 12 }, (_, i) => `Sentence number ${i + 1} explains one more detail about your graduation plan.`).join(' ');
  const spoken = st.spokenExcerpt(long);
  assert.ok(spoken.length <= 330, `spoken ${spoken.length}`);
  const chunks = st.speechChunks(spoken);
  assert.ok(chunks.length >= 2 && chunks[0].length <= 150);
  assert.equal(chunks.join(' ').replace(/\s+/g, ' '), spoken.replace(/\s+/g, ' '));
  assert.equal(st.spokenExcerpt('Short answer.'), 'Short answer.');
});
