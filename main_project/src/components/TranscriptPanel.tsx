import { useEffect, useRef, useState } from 'react';
import type { Transcript, CourseOutcome } from '../types/transcript';
import { readTranscriptFile } from '../services/transcriptFile';
import { completedCredits } from '../utils/transcript';

export function TranscriptPanel({ transcript, onChange, onImportStart, onBusyChange }: { transcript: Transcript | null; onChange: (value: Transcript | null) => void; onImportStart?: () => void; onBusyChange?: (busy: boolean) => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  useEffect(() => () => { generation.current++; }, []);
  async function upload(file?: File) {
    if (!file) return;
    const request = ++generation.current;
    setBusy(true); onBusyChange?.(true); onImportStart?.(); setError('');
    try { const value = await readTranscriptFile(file); if (request === generation.current) onChange(value); }
    catch (problem) { if (request === generation.current) setError(problem instanceof Error ? problem.message : 'Unable to read transcript'); }
    finally { if (request === generation.current) { setBusy(false); onBusyChange?.(false); } }
  }
  function correct(index: number, change: Partial<Transcript['entries'][number]>) {
    if (transcript) onChange({ ...transcript, confirmed: true, entries: transcript.entries.map((item, i) => i === index ? { ...item, ...change } : item) });
  }
  return <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 space-y-3" aria-label="Academic transcript">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Your academic transcript</h2>
      {transcript && <span className="text-emerald-800 text-xs">{completedCredits(transcript)} completed credits</span>}</div>
    <p className="text-xs text-slate-600">Upload a PDF, CSV, TSV, or text file. Your plan updates automatically. Files are processed in this browser.</p>
    <label className="block text-xs font-medium">Upload transcript<input aria-label="Upload transcript" type="file" accept=".pdf,.csv,.tsv,.txt" disabled={busy} onChange={event => { void upload(event.target.files?.[0]); event.target.value = ''; }} className="block mt-2 w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold" /></label>
    {busy && <p role="status">Reading transcript…</p>}{error && <p role="alert" className="text-red-700">{error}</p>}
    {transcript && <>
      <p role="status" className="text-xs text-emerald-800">Applied {transcript.sourceName} · {transcript.entries.length} course attempts</p>
      {transcript.metadataWarning && <p className="text-xs text-amber-800">{transcript.metadataWarning}</p>}
      {transcript.programName && <p className="text-xs text-slate-700">Program in transcript: {transcript.programName}</p>}
      {transcript.importWarnings?.map(warning => <p key={warning} className="text-xs text-amber-800">{warning}</p>)}
      {transcript.parserVersion !== 2 && <p className="text-xs text-amber-800">This is an older import. Re-upload the original transcript to use the improved reader.</p>}
      <label className="block text-xs font-semibold">Cumulative GPA / المعدل التراكمي
        <input aria-label="Cumulative GPA" type="number" min="0" max="5" step="0.01" value={transcript.cumulativeGpa ?? ''} readOnly={transcript.gpaSource === 'transcript'}
          onChange={event => onChange({ ...transcript, cumulativeGpa: event.target.value === '' ? undefined : Number(event.target.value), gpaSource: 'student' })} className="mt-1 block w-full border rounded-lg p-2" />
      </label>
      <p className="text-xs text-slate-600">{transcript.gpaSource === 'transcript' ? 'GPA read from the transcript.' : 'GPA was not read from the file. Enter the exact cumulative GPA from your transcript; it will be marked as student-provided.'}</p>
      {transcript.cumulativeGpa !== undefined && transcript.cumulativeGpa < 2 && <p dir="rtl" className="text-xs font-semibold text-amber-900">معدلك أقل من 2: الحد الأعلى 11 ساعة. لطلب أكثر من ذلك راجع القبول والتسجيل.</p>}
      <details className="text-xs"><summary className="cursor-pointer font-semibold">View or correct extracted results</summary>
        <p className="my-2 text-slate-600">Unknown grades do not count as passed. Corrections update your plan immediately.</p>
        <div className="max-h-64 overflow-auto rounded-lg border border-slate-200"><table className="w-full text-xs"><thead className="sticky top-0 bg-slate-100"><tr><th className="p-2 text-left">Course</th><th>Grade</th><th>Credits</th><th>Result</th></tr></thead><tbody>
          {transcript.entries.map((entry, index) => <tr key={index} className="border-t border-slate-100"><td className="p-2 font-mono">{entry.courseCode}<span className="block font-sans text-slate-500 max-w-40 truncate" title={entry.title}>{entry.title}</span></td><td className="p-1">{entry.grade || '?'}</td><td className="p-1"><input aria-label={`Credits for ${entry.courseCode} attempt ${index + 1}`} type="number" min="0" max="30" step="0.5" value={entry.credits ?? ''} className="w-12 border rounded p-1" onChange={event => correct(index, { credits: event.target.value === '' ? null : Math.max(0, Math.min(30, Number(event.target.value))) })} /></td><td className="p-1"><select aria-label={`Result for ${entry.courseCode} attempt ${index + 1}`} value={entry.outcome} className="border rounded p-1 max-w-28" onChange={event => correct(index, { outcome: event.target.value as CourseOutcome })}>{['passed','failed','in-progress','withdrawn','unknown'].map(value => <option key={value} value={value}>{value}</option>)}</select></td></tr>)}
        </tbody></table></div>
      </details>
      <button type="button" onClick={() => onChange(null)} className="text-red-700 underline text-xs">Remove transcript</button>
    </>}
  </section>;
}
