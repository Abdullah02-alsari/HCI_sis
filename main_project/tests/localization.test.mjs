import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/i18n/translator.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { makeTranslator } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const localeDir = path.join(root, 'src/i18n/locales');
const rows = fs.readdirSync(localeDir).filter(file => file.endsWith('.json'))
  .flatMap(file => JSON.parse(fs.readFileSync(path.join(localeDir, file), 'utf8')));
const english = makeTranslator(rows, 'en');
const arabic = makeTranslator(rows, 'ar');

test('all portal translation resources contain both languages and preserve interpolation tokens', () => {
  assert.ok(rows.length > 0);
  for (const row of rows) {
    assert.ok(row.source.trim(), 'source key is required');
    for (const language of ['en', 'ar']) {
      assert.ok(row[language].trim(), `${language} copy missing: ${row.source}`);
      const tokens = value => [...new Set(value.match(/\{\d+\}/g) ?? [])].sort();
      assert.deepEqual(tokens(row[language]), tokens(row.source), `${language} placeholders: ${row.source}`);
    }
  }
});
test('interface labels translate in both directions without changing their source', () => {
  const title = 'Academic Transcript';
  assert.equal(arabic(title), 'السجل الأكاديمي');
  assert.equal(english(arabic(title)), title);
  assert.equal(title, 'Academic Transcript');
});
test('academic identifiers, CRNs, IDs, and emails stay unchanged', () => {
  for (const identifier of ['AI 305', '441019283', '2163', 's441019283@upm.edu.sa', 'LOCAL-2026F-441019283-1234']) {
    assert.equal(arabic(identifier), identifier);
    assert.equal(english(identifier), identifier);
  }
});
test('translated templates retain their dynamic course and section values', () => {
  const translate = makeTranslator([
    { source: 'Successfully added {0} ({1})', en: 'Successfully added {0} ({1})', ar: 'تمت إضافة {0} ({1}) بنجاح' },
  ], 'ar');
  assert.equal(translate('Successfully added AI 305 (L01)'), 'تمت إضافة AI 305 (L01) بنجاح');
});
test('presentation whitespace and unknown user-entered content are preserved', () => {
  assert.equal(arabic(' Academic Transcript '), ' السجل الأكاديمي ');
  assert.equal(arabic('My own academic question 12345'), 'My own academic question 12345');
});
test('translations never mutate their resource records', () => {
  const snapshot = JSON.stringify(rows);
  arabic('Degree Study Plan (Full Matrix)');
  english('الذكاء الاصطناعي');
  assert.equal(JSON.stringify(rows), snapshot);
});
