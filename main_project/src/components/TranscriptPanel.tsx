import { useState } from 'react';
import type { Transcript, CourseOutcome } from '../types/transcript';
import { readTranscriptFile } from '../services/transcriptFile';
import { completedCredits } from '../utils/transcript';

export function TranscriptPanel({ transcript, onChange }: { transcript: Transcript | null; onChange: (value: Transcript | null) => void }) {
  const [draft, setDraft] = useState<Transcript | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const working = draft ?? transcript;
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true); setError('');
    try { setDraft({ entries: await readTranscriptFile(file), sourceName: file.name, confirmed: false }); setShowReview(true); }
    catch (problem) { setError(problem instanceof Error ? problem.message : 'Unable to read transcript'); }
    finally { setBusy(false); }
  }
  return <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 space-y-3" aria-label="Academic transcript">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Your academic transcript</h2>
      {transcript?.confirmed && <span className="text-emerald-800 text-xs">{transcript.entries.filter(item => item.outcome === 'passed').length} passed attempts · {completedCredits(transcript)} completed credits</span>}</div>
    <p className="text-xs text-slate-600">Upload a PDF, CSV, TSV, or text file. Review the extracted grades before using them. Files stay in this browser; no upload to SIS.</p>
    <label className="block text-xs font-medium">Upload transcript<input aria-label="Upload transcript" type="file" accept=".pdf,.csv,.tsv,.txt" disabled={busy} onChange={event => { void upload(event.target.files?.[0]); event.target.value = ''; }} className="block mt-2 w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold" /></label>
    {busy && <p role="status">Reading transcript…</p>}{error && <p role="alert" className="text-red-700">{error}</p>}
    {transcript && !draft && <div className="flex gap-3 text-xs"><button type="button" onClick={() => setShowReview(!showReview)} className="underline">Review {transcript.sourceName}</button><button type="button" onClick={() => { onChange(null); setShowReview(false); }} className="text-red-700 underline">Remove transcript</button></div>}
    {working && showReview && <div className="space-y-3">
      <p className="text-xs">Confirm each result. Unknown grades do not count as passed. For repeated courses, any confirmed passed attempt satisfies the course requirement.</p>
      <div className="max-h-64 overflow-auto rounded-lg border border-slate-200"><table className="w-full text-xs"><thead className="sticky top-0 bg-slate-100"><tr><th className="p-2 text-left">Course</th><th>Grade</th><th>Credits</th><th>Result</th></tr></thead><tbody>
        {working.entries.map((entry, index) => <tr key={index} className="border-t border-slate-100"><td className="p-2 font-mono">{entry.courseCode}<span className="block font-sans text-slate-500 max-w-40 truncate" title={entry.title}>{entry.title}</span></td><td className="p-1">{entry.grade || '?'}</td><td className="p-1"><input aria-label={`Credits for ${entry.courseCode} attempt ${index + 1}`} type="number" min="0" max="30" step="0.5" value={entry.credits ?? ''} className="w-12 border rounded p-1" onChange={event => { setDraft({ ...working, confirmed: false, entries: working.entries.map((item, i) => i === index ? { ...item, credits: event.target.value === '' ? null : Math.max(0, Math.min(30, Number(event.target.value))) } : item) }); }} /></td><td className="p-1"><select aria-label={`Result for ${entry.courseCode} attempt ${index + 1}`} value={entry.outcome} className="border rounded p-1 max-w-28" onChange={event => setDraft({ ...working, confirmed: false, entries: working.entries.map((item, i) => i === index ? { ...item, outcome: event.target.value as CourseOutcome } : item) })}>{['passed','failed','in-progress','withdrawn','unknown'].map(value => <option key={value} value={value}>{value}</option>)}</select></td></tr>)}
      </tbody></table></div>
      <button type="button" onClick={() => { onChange({ ...working, confirmed: true }); setDraft(null); setShowReview(false); }} className="rounded-lg bg-slate-900 text-white px-4 py-2 text-xs font-semibold">Confirm transcript results</button>
      {draft && <button type="button" onClick={() => { setDraft(null); setShowReview(false); }} className="ml-3 text-xs underline">Cancel import</button>}
    </div>}
  </section>;
}
