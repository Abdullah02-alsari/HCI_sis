import { useState } from 'react';
import { GraduationCap, CalendarDays, CheckCircle2 } from 'lucide-react';
import type { StudentUser } from '../types/auth';
import { DEMO_STUDENTS, authService } from '../services/authService';
import { majorPrograms } from '../data/majorPrograms';
import type { Transcript } from '../types/transcript';
import { creditPolicy } from '../utils/creditPolicy';
import { TranscriptPanel } from './TranscriptPanel';

export function LoginPage({ onLogin, savedTranscripts = {}, onRemoveTranscript }: { onLogin: (user: StudentUser, transcript?: Transcript) => void; savedTranscripts?: Record<string, Transcript>; onRemoveTranscript?: (id: string) => void }) {
  const [studentId, setStudentId] = useState('');
  const [name, setName] = useState('');
  const [major, setMajor] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [uploaded, setUploaded] = useState<Transcript | null | undefined>(undefined);
  const transcript = uploaded === undefined ? savedTranscripts[studentId] ?? null : uploaded;
  const majors = majorPrograms;
  async function start() {
    if (importBusy) return;
    if (!/^\d{7,10}$/.test(studentId)) { setError('Enter your student ID (7–10 digits).'); return; }
    if (!transcript?.confirmed) { setError('Upload your transcript before opening your schedule.'); return; }
    if (!majors.some(item => item.code === major)) { setError('Select your actual major.'); return; }
    if (transcript.majorConflict || (transcript.programName && !transcript.majorCode)) { setError('The program in this transcript could not be matched safely. Use one transcript with a supported, clearly labeled major.'); return; }
    if (transcript.majorCode && transcript.majorCode !== major) { setError('The selected major does not match the program in the transcript.'); return; }
    if (transcript.studentIdConflict) { setError('The file contains more than one student ID. Upload one student transcript.'); return; }
    if (transcript.studentId && transcript.studentId !== studentId) { setError('The student ID in the transcript does not match this profile.'); return; }
    if (creditPolicy(transcript).maxCredits === null) { setError('Enter the cumulative GPA shown in your transcript.'); return; }
    const user: StudentUser = { id:studentId,name:name.trim()||`Student ${studentId}`,email:'',department:major,program:majors.find(plan=>plan.code===major)!.name,standing:'Local planning profile',enrolledSemester:'Fall 2026–2027' };
    try { onLogin(authService.createPlanningProfile(user), transcript); } catch { setError('This browser cannot save your profile. Enable local storage and try again.'); }
  }
  async function demo(user: StudentUser) { setBusy(true); setError(''); try { onLogin(await authService.loginDemo(user.id)); } catch { setError('This browser cannot save your profile. Enable local storage and try again.'); } finally {setBusy(false);} }
  return <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-5 sm:p-10">
    <div className="max-w-5xl w-full grid lg:grid-cols-2 gap-8 lg:gap-16 items-center">
      <section className="space-y-6"><div className="flex items-center gap-3"><GraduationCap className="size-9 text-emerald-700"/><span className="text-lg font-semibold">UPM Course Planner</span></div>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-tight">Your next semester,<br/><span className="text-emerald-700">made clear.</span></h1>
        <p className="text-slate-600 leading-relaxed max-w-md">Upload your transcript here, then open your planner. See what you’ve passed, what you can take next, and which class times fit.</p>
        <div className="space-y-3 text-sm"><p className="flex gap-2"><CheckCircle2 className="size-5 text-emerald-700"/>Completed courses and prerequisite checks</p><p className="flex gap-2"><CalendarDays className="size-5 text-emerald-700"/>Choose class times with a weekly preview</p></div>
        <p className="text-xs text-slate-500">Independent planning tool. Your planner profile is local to this browser. University sign-in and official registration remain in SIS.</p>
      </section>
      <section className="space-y-4"><div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"><h2 className="text-xl font-semibold">Start your schedule</h2>
        <div className="grid sm:grid-cols-2 gap-3"><label className="text-xs font-semibold">Student ID<input aria-label="Student ID" inputMode="numeric" value={studentId} onChange={event=>{ setStudentId(event.target.value); setUploaded(undefined); setMajor(''); setImportBusy(false); }} className="mt-1 block w-full border border-slate-300 rounded-lg p-2.5 text-sm" placeholder="Your university ID"/></label><label className="text-xs font-semibold">Name<input aria-label="Name" value={name} onChange={event=>setName(event.target.value)} className="mt-1 block w-full border border-slate-300 rounded-lg p-2.5 text-sm" placeholder="Your name"/></label></div>
        <label className="text-xs font-semibold block">Major<select aria-label="Your major" value={major} onChange={event=>setMajor(event.target.value)} className="mt-1 w-full border border-slate-300 rounded-lg p-2.5 text-sm"><option value="" disabled>Select your major</option>{majors.map(plan=><option key={plan.code} value={plan.code}>{plan.name}</option>)}</select></label>
      </div>
      <TranscriptPanel key={studentId} transcript={transcript} onImportStart={() => { setUploaded(null); setError(''); }} onBusyChange={setImportBusy}
        onChange={value => { setUploaded(value); if (!value) onRemoveTranscript?.(studentId); else if (value.majorCode && majors.some(item => item.code === value.majorCode)) setMajor(value.majorCode); else if (value.programName) setMajor(''); }}/>
      <p className="text-xs text-slate-500">The transcript reader has been updated. Re-upload your original file if you used an earlier version; old imports are not reused.</p>
      {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="button" disabled={busy || importBusy} onClick={()=>void start()} className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl p-3">Build my schedule</button>
      <details className="text-xs text-slate-500"><summary className="cursor-pointer">Explore demo profiles</summary><p className="my-2">Browse only. To use your own transcript, enter your student ID and upload above.</p><div className="flex flex-wrap gap-2">{DEMO_STUDENTS.map(user=><button type="button" disabled={busy} key={user.id} onClick={()=>void demo(user)} className="border rounded-lg p-2 bg-white">{user.name}</button>)}</div></details>
      </section>
    </div>
  </main>;
}
