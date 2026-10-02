import type { EnrolledSection } from '../types/course';
import { timeToMinutes } from './conflictDetector';
const DAY_MAP: Record<string, { code: string; index: number }> = { Sunday:{code:'SU',index:0},Monday:{code:'MO',index:1},Tuesday:{code:'TU',index:2},Wednesday:{code:'WE',index:3},Thursday:{code:'TH',index:4},Friday:{code:'FR',index:5},Saturday:{code:'SA',index:6} };
const escape = (value: string) => value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const stamp = (date: Date) => date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
function dateRange(value?: string) {
  const match = /^(\d{4})\/(\d{1,2})\/(\d{1,2})\s*-\s*(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(value ?? '');
  return match ? [new Date(Date.UTC(+match[1],+match[2]-1,+match[3])),new Date(Date.UTC(+match[4],+match[5]-1,+match[6]))] : [new Date(Date.UTC(2026,7,30)),new Date(Date.UTC(2026,11,17))];
}
/** Actual SIS meeting dates and every meeting pattern, exported as Riyadh times converted to UTC. */
export function generateIcsCalendar(sections: EnrolledSection[]): string {
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//UPM Course Planner//Schedule//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:UPM Fall 2026-2027','X-WR-TIMEZONE:Asia/Riyadh'];
  for(const section of sections) (section.meetings?.length ? section.meetings : [section]).forEach((meeting,index)=>{
    const start=timeToMinutes(meeting.startTime),end=timeToMinutes(meeting.endTime);
    const days=meeting.days.map(day=>DAY_MAP[day]).filter(Boolean).sort((a,b)=>a.index-b.index);
    if(start<0||end<=start||!days.length) return;
    const [first,last]=dateRange(meeting.dates ?? section.dates);
    const offsets=days.map(day=>(day.index-first.getUTCDay()+7)%7);
    const dayOffset=Math.min(...offsets);
    const at=(minutes:number)=>new Date(first.getTime()+dayOffset*86400000+(minutes-180)*60000);
    const until=new Date(last.getTime()+(24*60-1-180)*60000);
    lines.push('BEGIN:VEVENT',`UID:upm-${section.crn}-${index}-2621@planner.local`,`DTSTAMP:${stamp(new Date())}`,`DTSTART:${stamp(at(start))}`,`DTEND:${stamp(at(end))}`,`RRULE:FREQ=WEEKLY;BYDAY=${days.map(day=>day.code).join(',')};UNTIL=${stamp(until)}`,`SUMMARY:${escape(`${section.courseCode} - ${section.section} (${section.type})`)}`,`LOCATION:${escape(meeting.room||'TBA')}`,`DESCRIPTION:${escape(`${section.courseName}\nInstructor: ${meeting.instructor}\nCRN: ${section.crn}\nCredits: ${section.credits} Cr`)}`,'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  // RFC 5545: fold UTF-8 content lines without splitting a Unicode character.
  const encoder=new TextEncoder();
  return lines.map(line=>{let result='',current='',bytes=0;for(const character of line){const size=encoder.encode(character).length;if(bytes+size>75){result+=current+'\r\n';current=' ';bytes=1;}current+=character;bytes+=size;}return result+current;}).join('\r\n')+'\r\n';
}
export function downloadIcsFile(sections: EnrolledSection[], filename='schedule_fall2026.ics'): void {
  const url=URL.createObjectURL(new Blob([generateIcsCalendar(sections)],{type:'text/calendar;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
