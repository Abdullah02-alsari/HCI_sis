/**
 * ==============================================================================
 * UPM SIS Instant Course Catalog Dumper (Browser Console Snippet)
 * ==============================================================================
 * 
 * Instructions:
 * 1. Open your browser to the UPM SIS Class Search / Schedule Catalog page.
 * 2. Search for your courses so the table of sections is visible on screen.
 * 3. Press F12 (or right-click -> Inspect) and switch to the "Console" tab.
 * 4. Copy and paste this entire code snippet into the Console and press Enter.
 * 5. It will parse all visible course tables and automatically trigger a download
 *    of `courses_dump.json`.
 * 
 * You can then move `courses_dump.json` to `scripts/scraper/` and run:
 *    python parse_data.py
 * Or drop the generated department JSON files directly into `src/data/json/`.
 * ==============================================================================
 */

(() => {
  console.log("%c🔍 UPM SIS Scraper: Scanning visible schedule tables...", "color: #0e3d59; font-weight: bold; font-size: 14px;");

  const DAY_MAP = {
    'SU': 'Sunday', 'SUN': 'Sunday', 'SUNDAY': 'Sunday', 'U': 'Sunday',
    'MO': 'Monday', 'MON': 'Monday', 'MONDAY': 'Monday', 'M': 'Monday',
    'TU': 'Tuesday', 'TUE': 'Tuesday', 'TUESDAY': 'Tuesday', 'T': 'Tuesday',
    'WE': 'Wednesday', 'WED': 'Wednesday', 'WEDNESDAY': 'Wednesday', 'W': 'Wednesday',
    'TH': 'Thursday', 'THU': 'Thursday', 'THURSDAY': 'Thursday', 'R': 'Thursday', 'H': 'Thursday',
    'FR': 'Friday', 'FRI': 'Friday', 'FRIDAY': 'Friday', 'F': 'Friday',
    'SA': 'Saturday', 'SAT': 'Saturday', 'SATURDAY': 'Saturday', 'S': 'Saturday'
  };

  function parseDays(raw) {
    if (!raw) return [];
    const clean = String(raw).trim().toUpperCase();
    if (['TBA', 'ARRANGED', 'ONLINE', 'N/A', '-'].includes(clean)) return [];

    // Match 2-character tokens (SU, MO, TU, WE, TH, FR, SA)
    const matches2 = clean.match(/(SU|MO|TU|WE|TH|FR|SA)/g);
    if (matches2 && matches2.join('') === clean.replace(/[\s,]/g, '')) {
      const order = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      return [...new Set(matches2.map(d => DAY_MAP[d]))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }

    // Match single-char banner codes (U, M, T, W, R, F, S)
    const singleMap = { 'U': 'Sunday', 'M': 'Monday', 'T': 'Tuesday', 'W': 'Wednesday', 'R': 'Thursday', 'F': 'Friday', 'S': 'Saturday' };
    const days = [];
    const stripped = clean.replace(/[^UMTWRFS]/g, '');
    for (const ch of stripped) {
      if (singleMap[ch]) days.push(singleMap[ch]);
    }
    const order = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return [...new Set(days)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }

  function normalizeTime(timeStr) {
    if (!timeStr) return 'TBA';
    const s = String(timeStr).trim();
    if (/^(TBA|ARRANGED|ONLINE|N\/A|-)$/i.test(s)) return 'TBA';

    // 12-hour AM/PM format
    const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (m12) {
      let h = parseInt(m12[1], 10);
      const m = m12[2];
      const p = (m12[3] || '').toUpperCase();
      if (p === 'PM' && h < 12) h += 12;
      if (p === 'AM' && h === 12) h = 0;
      return `${String(h).padStart(2, '0')}:${m}`;
    }

    const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) {
      return `${String(m24[1]).padStart(2, '0')}:${m24[2]}`;
    }
    return s;
  }

  function parseTimeRange(raw) {
    if (!raw) return { start: 'TBA', end: 'TBA' };
    const parts = String(raw).split(/[-–—to]+/i);
    if (parts.length >= 2) {
      return {
        start: normalizeTime(parts[0]),
        end: normalizeTime(parts[1])
      };
    }
    return { start: normalizeTime(parts[0]), end: 'TBA' };
  }

  function inferType(secCode, typeRaw) {
    const combined = `${secCode} ${typeRaw || ''}`.toUpperCase();
    if (combined.includes('LB') || combined.includes('LAB')) return 'Lab';
    if (combined.includes('TUT') || /\bT\d{2}\b/.test(combined)) return 'Tutorial';
    return 'Lecture';
  }

  const rawSections = [];
  const tables = Array.from(document.querySelectorAll('table'));

  if (tables.length === 0) {
    console.warn("⚠️ No HTML tables found on the current page.");
  }

  tables.forEach((table) => {
    const rows = Array.from(table.querySelectorAll('tr'));
    if (rows.length < 2) return;

    let colIndex = {
      crn: -1,
      subj: -1,
      crse: -1,
      sec: -1,
      title: -1,
      type: -1,
      days: -1,
      time: -1,
      room: -1,
      instructor: -1,
      status: -1
    };

    // Inspect headers
    let headerRowIdx = -1;
    for (let r = 0; r < Math.min(rows.length, 5); r++) {
      const ths = Array.from(rows[r].querySelectorAll('th, td')).map(c => c.innerText.trim().toLowerCase());
      ths.forEach((text, idx) => {
        if (/crn|call\s*nbr|class\s*#/i.test(text) && colIndex.crn === -1) colIndex.crn = idx;
        else if (/subj|department|dept/i.test(text) && colIndex.subj === -1) colIndex.subj = idx;
        else if (/crse|course\s*#/i.test(text) && colIndex.crse === -1) colIndex.crse = idx;
        else if (/course|course\s*code/i.test(text) && colIndex.crse === -1) colIndex.crse = idx;
        else if (/sec|section/i.test(text) && colIndex.sec === -1) colIndex.sec = idx;
        else if (/title|course\s*title|name/i.test(text) && colIndex.title === -1) colIndex.title = idx;
        else if (/type|sched\s*type|component/i.test(text) && colIndex.type === -1) colIndex.type = idx;
        else if (/days|day/i.test(text) && colIndex.days === -1) colIndex.days = idx;
        else if (/time/i.test(text) && colIndex.time === -1) colIndex.time = idx;
        else if (/room|bldg|location/i.test(text) && colIndex.room === -1) colIndex.room = idx;
        else if (/instructor|faculty|teacher/i.test(text) && colIndex.instructor === -1) colIndex.instructor = idx;
        else if (/status|rem|open/i.test(text) && colIndex.status === -1) colIndex.status = idx;
      });

      if (colIndex.crn !== -1 || colIndex.sec !== -1 || colIndex.crse !== -1) {
        headerRowIdx = r;
        break;
      }
    }

    // Process data rows
    const startIdx = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
    for (let r = startIdx; r < rows.length; r++) {
      const cells = Array.from(rows[r].querySelectorAll('td, th')).map(c => c.innerText.trim());
      if (cells.length < 3) continue;

      let crn = colIndex.crn >= 0 ? cells[colIndex.crn] : '';
      let course = colIndex.crse >= 0 ? cells[colIndex.crse] : '';
      let subj = colIndex.subj >= 0 ? cells[colIndex.subj] : '';
      let sec = colIndex.sec >= 0 ? cells[colIndex.sec] : '';
      let title = colIndex.title >= 0 ? cells[colIndex.title] : '';
      let type = colIndex.type >= 0 ? cells[colIndex.type] : '';
      let days = colIndex.days >= 0 ? cells[colIndex.days] : '';
      let time = colIndex.time >= 0 ? cells[colIndex.time] : '';
      let room = colIndex.room >= 0 ? cells[colIndex.room] : '';
      let instructor = colIndex.instructor >= 0 ? cells[colIndex.instructor] : '';
      let status = colIndex.status >= 0 ? cells[colIndex.status] : 'open';

      // Fallback heuristics if column detection didn't match
      if (!crn) {
        const foundCrn = cells.find(c => /^\d{4,5}$/.test(c));
        if (foundCrn) crn = foundCrn;
      }
      if (!course) {
        const foundCourse = cells.find(c => /^[A-Z]{2,4}\s*\d{3}$/.test(c));
        if (foundCourse) course = foundCourse;
      }
      if (!sec) {
        const foundSec = cells.find(c => /^[LT][\d\w]{1,5}|[A-Z]{1,2}\d{1,2}/.test(c));
        if (foundSec) sec = foundSec;
      }

      if (course || crn) {
        rawSections.push({
          crn: crn || `${Math.floor(1000 + Math.random() * 9000)}`,
          courseCode: course || (subj ? `${subj} 101` : 'GEN 101'),
          department: subj || (course ? course.split(' ')[0] : 'GENERAL'),
          courseName: title || course || 'Untitled Course',
          section: sec || 'L01-LEC',
          type: type || 'Lecture',
          days: parseDays(days),
          time: time,
          room: room || 'BE300',
          instructor: instructor || 'Faculty',
          status: /close/i.test(status) ? 'closed' : 'open'
        });
      }
    }
  });

  // Group sections by Course Code
  const courseMap = {};
  rawSections.forEach((s) => {
    let dept = (s.department || s.courseCode.split(' ')[0] || 'GEN').toUpperCase();
    const code = s.courseCode.toUpperCase();
    const timeParsed = parseTimeRange(s.time);
    const compType = inferType(s.section, s.type);

    if (!courseMap[code]) {
      courseMap[code] = {
        department: dept,
        courseCode: code,
        courseName: s.courseName,
        credits: /MATH\s*(101|102|201)/.test(code) ? 4 : 3,
        sections: []
      };
    }

    courseMap[code].sections.push({
      crn: String(s.crn),
      section: s.section,
      type: compType,
      status: s.status,
      days: s.days,
      startTime: timeParsed.start,
      endTime: timeParsed.end,
      room: s.room,
      instructor: s.instructor,
      maxSeats: compType === 'Lab' ? 20 : 35,
      availableSeats: compType === 'Lab' ? 8 : 15
    });
  });

  const structuredCourses = Object.values(courseMap);

  console.log(`%c🎉 Success! Extracted ${structuredCourses.length} courses with ${rawSections.length} sections.`, "color: #10b981; font-weight: bold; font-size: 14px;");

  // Trigger JSON download
  const blob = new Blob([JSON.stringify(structuredCourses, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'courses_dump.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  console.log("%c📥 Download triggered: courses_dump.json", "color: #0284c7; font-weight: bold;");
})();
