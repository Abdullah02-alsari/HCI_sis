import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadTypeScriptFrom } from './helpers/loadTypeScript.mjs';

const load = (path) => loadTypeScriptFrom(path, import.meta.url);

// Minimal browser storage for modules that persist to localStorage.
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear(),
};

const {
  parsePrerequisiteGroups, prerequisiteCodes, prerequisiteDisplayList, evaluatePrerequisiteGroups,
} = await load('../src/utils/prerequisiteExpression.ts');
const { getPairedSection, getMissingCompanionComponents, checkCoupledSectionConflict } = await load('../src/utils/conflictDetector.ts');
const { DEMO_PASSWORD } = await load('../src/data/demoAccounts.ts');
const { authService, parseLoginResponse } = await load('../src/services/authService.ts');
const { handleApiRequest } = await load('../src/server/apiHandlers.ts');
const { petitionService } = await load('../src/services/petitionService.ts');

const json = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const courseOf = async (dept, code) => (await json(`../src/data/json/${dept}.json`)).find((c) => c.courseCode === code);
const enroll = (course, section) => ({ ...section, courseCode: course.courseCode, courseName: course.courseName, credits: course.credits, department: course.department });

// ---------------------------------------------------------------- prerequisites (issue 3)

test('prerequisites: "or" and "/" are alternatives, "," and "&" are all required', () => {
  assert.deepEqual(parsePrerequisiteGroups('ENGG 203 or CE 201'), [['ENGG 203', 'CE 201']]);
  assert.deepEqual(parsePrerequisiteGroups('STAT 311 / BSA 201'), [['STAT 311', 'BSA 201']]);
  assert.deepEqual(parsePrerequisiteGroups('AI 381, SE 262'), [['AI 381'], ['SE 262']]);
  assert.deepEqual(parsePrerequisiteGroups('FIN 202 & MKT 212'), [['FIN 202'], ['MKT 212']]);
  assert.deepEqual(parsePrerequisiteGroups('Senior Standing'), []);
});

test('prerequisites: bare numbers inherit the subject ("HOSP 101, 102")', () => {
  assert.deepEqual(prerequisiteCodes('HOSP 101, 102, 103'), ['HOSP 101', 'HOSP 102', 'HOSP 103']);
});

test('prerequisites: display keeps alternatives together and keeps non-course text', () => {
  assert.deepEqual(prerequisiteDisplayList('Senior Status >= 98 credits, AE 411'), ['Senior Status >= 98 credits', 'AE 411']);
  assert.deepEqual(prerequisiteDisplayList('ENGG 203 or CE 201'), ['ENGG 203 or CE 201']);
});

test('prerequisites: either alternative satisfies an "or" requirement', () => {
  const groups = parsePrerequisiteGroups('ENGG 203 or CE 201');
  assert.equal(evaluatePrerequisiteGroups(groups, (code) => code === 'CE 201').isMet, true);
  assert.equal(evaluatePrerequisiteGroups(groups, (code) => code === 'ENGG 203').isMet, true);
  assert.deepEqual(evaluatePrerequisiteGroups(groups, () => false).missingGroups, [['ENGG 203', 'CE 201']]);
});

// ---------------------------------------------------------------- section pairing (issue 4)

test('pairing: one-to-one lecture/lab numbering couples sections outside MATH (AI 305 L01 <-> LB01)', async () => {
  const course = await courseOf('AI', 'AI 305');
  const lecture = course.sections.find((s) => s.section === 'L01-LEC');
  assert.equal(getPairedSection(lecture, course)?.section, 'LB01-LAB');
  const lab = course.sections.find((s) => s.section === 'LB01-LAB');
  assert.equal(getPairedSection(lab, course)?.section, 'L01-LEC');
});

test('pairing: MATH tutorials and ME tutorials still couple by number', async () => {
  const math = await courseOf('MATH', 'MATH 102');
  assert.equal(getPairedSection(math.sections.find((s) => s.section.startsWith('L04')), math)?.section.slice(0, 3), 'T04');
  const me = await courseOf('ME', 'ME 201');
  assert.equal(getPairedSection(me.sections.find((s) => s.section.startsWith('L01')), me)?.section.slice(0, 3), 'T01');
});

test('pairing: no forced pair when labs are not numbered one-to-one; missing lab is reported', async () => {
  const course = await courseOf('CS', 'CS 112'); // 2 lectures, 4 labs
  const lecture = course.sections.find((s) => s.type === 'Lecture');
  assert.equal(getPairedSection(lecture, course), undefined);
  const enrolled = [enroll(course, lecture)];
  assert.deepEqual(getMissingCompanionComponents(course, enrolled), ['lab']);
  const lab = course.sections.find((s) => s.type === 'Lab' && !checkCoupledSectionConflict(s, course, enrolled).hasConflict);
  if (lab) assert.deepEqual(getMissingCompanionComponents(course, [...enrolled, enroll(course, lab)]), []);
});

// ---------------------------------------------------------------- sign-in (issues 1 and 5)

test('login response: both server shapes are understood', () => {
  const nested = parseLoginResponse({ status: 'success', user: { id: '441019283', name: 'Sarah Al-Harbi', department: 'AI' } });
  assert.equal(nested.id, '441019283');
  assert.equal(nested.name, 'Sarah Al-Harbi');
  const flat = parseLoginResponse({ status: 'success', student_id: '4310001', student_name: 'Tariq Al-Mansoor', department: 'EE' });
  assert.equal(flat.id, '4310001');
  assert.equal(flat.department, 'EE');
  assert.equal(parseLoginResponse({ status: 'success' }), null);
});

function mockFetch(handler) {
  globalThis.fetch = async (url, init) => handler(url, init);
}
const jsonResponse = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('login: a server success is used (the live path no longer silently falls back)', async () => {
  store.clear();
  mockFetch(() => jsonResponse(200, { status: 'success', student_id: '4310001', student_name: 'Tariq Al-Mansoor', department: 'EE' }));
  const user = await authService.login({ emailOrId: '4310001', password: DEMO_PASSWORD });
  assert.equal(user.name, 'Tariq Al-Mansoor');
  assert.equal(JSON.parse(store.get('upm_auth_user')).id, '4310001');
});

test('login: a 401 from the server is final', async () => {
  mockFetch(() => jsonResponse(401, { detail: 'Invalid student ID or password' }));
  await assert.rejects(authService.login({ emailOrId: '4310001', password: 'wrong' }), /Invalid student ID or password/);
});

test('login offline: demo accounts need the demo password', async () => {
  store.clear();
  mockFetch(() => new Response('offline', { status: 503 }));
  await assert.rejects(authService.login({ emailOrId: '441019283', password: 'anything', language: 'en' }), /Invalid password for demo account/);
  const user = await authService.login({ emailOrId: 's441019283@upm.edu.sa', password: DEMO_PASSWORD });
  assert.equal(user.id, '441019283');
});

test('login offline: an arbitrary well-formed ID is rejected unless its transcript was uploaded', async () => {
  store.clear();
  mockFetch(() => new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
  await assert.rejects(authService.login({ emailOrId: '123456789', password: 'x', language: 'en' }), /cannot be verified/);

  // A generated sample transcript does not count as an upload.
  store.set('upm_transcript_123456789', JSON.stringify({ studentId: '123456789', studentName: 'Student 123456789', department: 'AI', terms: [], source: 'synthetic' }));
  await assert.rejects(authService.login({ emailOrId: '123456789', password: 'x', language: 'en' }), /cannot be verified/);

  store.set('upm_transcript_123456789', JSON.stringify({ studentId: '123456789', studentName: 'Noura Test', department: 'SE', academicStanding: 'Good Standing', terms: [], source: 'upload' }));
  const user = await authService.login({ emailOrId: '123456789', password: 'x' });
  assert.equal(user.name, 'Noura Test');
  assert.equal(user.profileMode, 'local');
});

// ---------------------------------------------------------------- API handlers (issue 2)

const api = (path, method = 'GET', body = '', ip = '10.0.0.1') =>
  handleApiRequest({ method, path, query: new URLSearchParams(), body, ip }, {});

test('api: demo sign-in succeeds with the demo password and returns the user object', async () => {
  const res = await api('/api/sis-login', 'POST', JSON.stringify({ username: '442005511', password: DEMO_PASSWORD }), 'ip-a');
  assert.equal(res.status, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.user.id, '442005511');
  assert.equal(body.student_id, '442005511');
});

test('api: wrong demo password is 401, unknown account is 404 (not verifiable here)', async () => {
  assert.equal((await api('/api/sis-login', 'POST', JSON.stringify({ username: '442005511', password: 'nope' }), 'ip-b')).status, 401);
  assert.equal((await api('/api/sis-login', 'POST', JSON.stringify({ username: '555555555', password: 'x' }), 'ip-b')).status, 404);
});

test('api: sign-in is rate limited to 5 attempts a minute per address', async () => {
  const statuses = [];
  for (let i = 0; i < 6; i++) statuses.push((await api('/api/sis-login', 'POST', JSON.stringify({ username: '442005511', password: 'nope' }), 'ip-c')).status);
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429]);
});

test('api: status reports deterministic mode without keys; unknown routes are 404; non-API paths are ignored', async () => {
  const status = await api('/api/agent/status');
  assert.equal(JSON.parse(status.body).activeMode, 'deterministic-fallback');
  const chat = JSON.parse((await api('/api/agent/chat', 'POST', '{}')).body);
  assert.equal(chat.code, 'NO_API_KEY');
  assert.equal((await api('/api/nope')).status, 404);
  assert.equal(await api('/index.html'), null);
});

// ---------------------------------------------------------------- petition (issue 6)

test('petition: saved locally with a sequential reference and an email draft, no random token', () => {
  store.clear();
  const base = { studentId: '441019283', studentName: 'Sarah Al-Harbi', department: 'AI', courseCode: 'AI 418', courseTitle: 'HCI', crn: '2163', reason: 'graduating-senior', statement: 'Please allow one seat.' };
  const first = petitionService.save(base);
  const second = petitionService.save(base);
  assert.equal(first.reference, 'PET-441019283-001');
  assert.equal(second.reference, 'PET-441019283-002');
  assert.equal(petitionService.list('441019283').length, 2);
  const link = petitionService.mailtoLink(first, 'Graduating senior');
  assert.match(link, /^mailto:\?subject=/);
  assert.match(decodeURIComponent(link), /PET-441019283-001/);
});
