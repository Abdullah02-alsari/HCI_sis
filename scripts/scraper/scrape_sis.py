#!/usr/bin/env python3
"""
scrape_sis.py - Automated SIS Web Scraper for Prince Mugrin University (UPM)
Uses Playwright with Chromium (headless=False) to authenticate, navigate class search,
and scrape all course sections across target departments:
["AI", "CS", "SE", "MATH", "FC", "IS", "EE", "ME"]

Includes safe 1.5s throttling between departmental queries.
"""

import os
import sys
import time
import json
import re
from pathlib import Path

# Ensure UTF-8 output encoding across Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

# Load environment variables (.env)
def load_env_vars():
    env_file = Path(__file__).resolve().parent / ".env"
    if not env_file.exists():
        env_file = Path(__file__).resolve().parent / ".env.example"
    
    # Try python-dotenv first
    try:
        from dotenv import load_dotenv
        load_dotenv(env_file)
    except ImportError:
        pass

    # Manual fallback for .env
    if env_file.exists():
        with open(env_file, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    k = k.strip()
                    v = v.strip().strip('"').strip("'")
                    if k not in os.environ:
                        os.environ[k] = v

load_env_vars()

# Import parse_data normalizer
try:
    from parse_data import parse_and_save, parse_time_range, infer_component_type, normalize_days
except ImportError:
    # If invoked from another directory
    sys.path.append(str(Path(__file__).resolve().parent))
    from parse_data import parse_and_save, parse_time_range, infer_component_type, normalize_days

GENERAL_EDUCATION_SUBJECTS = [
    {"code": "HAL",  "name": "Humanities Arts and Languages"},
    {"code": "SOC",  "name": "General Education - Social Sc"},
    {"code": "GED",  "name": "General Education - Diversity"},
    {"code": "ISLM", "name": "General Education - Islamic"}
]

UPM_SUBJECTS = [
    {"code": "ACCT", "name": "Accounting"},
    {"code": "ARE",  "name": "Architectural Engineering"},
    {"code": "AI",   "name": "Artificial Intelligence"},
    {"code": "CHEM", "name": "Chemistry"},
    {"code": "CE",   "name": "Civil Engineering"},
    {"code": "CS",   "name": "Computer Science"},
    {"code": "ECON", "name": "Economics"},
    {"code": "EE",   "name": "Electrical Engineering"},
    {"code": "ENG",  "name": "English"},
    {"code": "ENTR", "name": "Entrepreneurship"},
    {"code": "FIN",  "name": "Finance"},
    {"code": "FC",   "name": "Forensic Computing & Cyber Se"},
    {"code": "GED",  "name": "General Education - Diversity"},
    {"code": "ISLM", "name": "General Education - Islamic"},
    {"code": "SOC",  "name": "General Education - Social Sc"},
    {"code": "GE",   "name": "General Engineering"},
    {"code": "GEOL", "name": "Geology"},
    {"code": "HMGT", "name": "HMGT"},
    {"code": "HOSP", "name": "Hospitality Management"},
    {"code": "HAL",  "name": "Humanities Arts and Languages"},
    {"code": "IDES", "name": "Interior Design"},
    {"code": "PHSC", "name": "Intro. to Physical Science"},
    {"code": "MIS",  "name": "Management Info System"},
    {"code": "MGT",  "name": "Management"},
    {"code": "MKT",  "name": "Marketing"},
    {"code": "MATH", "name": "Mathematics"},
    {"code": "ME",   "name": "Mechanical Engineering"},
    {"code": "PHYS", "name": "Physics"},
    {"code": "PCOM", "name": "Preparatory Computer Skills"},
    {"code": "SE",   "name": "Software Engineering"},
    {"code": "STAT", "name": "Statistics"}
]

TARGET_DEPARTMENTS = [s["code"] for s in UPM_SUBJECTS]
SAFE_THROTTLE_SECONDS = 1.5


def print_banner(mode: str = "ALL"):
    print("=" * 70)
    print("🎓  UPM SIS AUTOMATED COURSE CATALOG SCRAPER")
    print("=" * 70)
    print("📚 Core University General Education Subjects:")
    for g in GENERAL_EDUCATION_SUBJECTS:
        print(f"   • [{g['code']:4s}] {g['name']}")
    print("-" * 70)
    if mode == "GEN_ED":
        print(f"Target Mode: Core General Education Only ({len(GENERAL_EDUCATION_SUBJECTS)} subjects)")
    else:
        print(f"Target Mode: All University Subjects ({len(UPM_SUBJECTS)} total)")
    print(f"Throttling Interval: {SAFE_THROTTLE_SECONDS}s between queries")
    print("=" * 70)


def extract_table_rows_from_page(page, dept_code: str):
    """
    Extracts structured course sections from visible tables or schedule elements on the page.
    """
    print(f"  🔍 Parsing schedule table for department: {dept_code}...")

    # JavaScript helper to extract table rows
    extract_script = r"""
    () => {
        const rowsData = [];
        const tables = Array.from(document.querySelectorAll('table'));
        
        tables.forEach(table => {
            const trs = Array.from(table.querySelectorAll('tr'));
            if (trs.length < 2) return;

            let colIndex = {
                crn: -1, subj: -1, crse: -1, sec: -1, title: -1,
                type: -1, days: -1, time: -1, room: -1, instructor: -1, status: -1
            };

            // Detect header columns
            for (let r = 0; r < Math.min(trs.length, 5); r++) {
                const cells = Array.from(trs[r].querySelectorAll('th, td')).map(c => c.innerText.trim().toLowerCase());
                cells.forEach((text, idx) => {
                    if (/crn|class\s*#|call\s*nbr/i.test(text) && colIndex.crn === -1) colIndex.crn = idx;
                    else if (/subj|department/i.test(text) && colIndex.subj === -1) colIndex.subj = idx;
                    else if (/crse|course\s*#/i.test(text) && colIndex.crse === -1) colIndex.crse = idx;
                    else if (/course/i.test(text) && colIndex.crse === -1) colIndex.crse = idx;
                    else if (/sec|section/i.test(text) && colIndex.sec === -1) colIndex.sec = idx;
                    else if (/title|name/i.test(text) && colIndex.title === -1) colIndex.title = idx;
                    else if (/type|sched|comp/i.test(text) && colIndex.type === -1) colIndex.type = idx;
                    else if (/days|day/i.test(text) && colIndex.days === -1) colIndex.days = idx;
                    else if (/time/i.test(text) && colIndex.time === -1) colIndex.time = idx;
                    else if (/room|bldg|location/i.test(text) && colIndex.room === -1) colIndex.room = idx;
                    else if (/instructor|faculty/i.test(text) && colIndex.instructor === -1) colIndex.instructor = idx;
                    else if (/status|open|rem/i.test(text) && colIndex.status === -1) colIndex.status = idx;
                });
            }

            trs.forEach(row => {
                const cells = Array.from(row.querySelectorAll('td')).map(c => c.innerText.trim());
                if (cells.length < 3) return;

                let crn = colIndex.crn >= 0 ? cells[colIndex.crn] : '';
                let course = colIndex.crse >= 0 ? cells[colIndex.crse] : '';
                let sec = colIndex.sec >= 0 ? cells[colIndex.sec] : '';
                let title = colIndex.title >= 0 ? cells[colIndex.title] : '';
                let type = colIndex.type >= 0 ? cells[colIndex.type] : '';
                let days = colIndex.days >= 0 ? cells[colIndex.days] : '';
                let time = colIndex.time >= 0 ? cells[colIndex.time] : '';
                let room = colIndex.room >= 0 ? cells[colIndex.room] : '';
                let instructor = colIndex.instructor >= 0 ? cells[colIndex.instructor] : '';
                let status = colIndex.status >= 0 ? cells[colIndex.status] : 'open';

                // Heuristic regex fallbacks
                if (!crn) {
                    const match = cells.find(c => /^\\d{4,5}$/.test(c));
                    if (match) crn = match;
                }
                if (!course) {
                    const match = cells.find(c => /^[A-Z]{2,4}\\s*\\d{3}$/.test(c));
                    if (match) course = match;
                }
                if (!sec) {
                    const match = cells.find(c => /^[LT][\\d\\w]{1,5}|[A-Z]{1,2}\\d{1,2}/.test(c));
                    if (match) sec = match;
                }

                if (crn || course) {
                    rowsData.push({
                        crn, courseCode: course, section: sec, courseName: title,
                        type, days, time, room, instructor, status
                    });
                }
            });
        });

        return rowsData;
    }
    """
    try:
        raw_rows = page.evaluate(extract_script)
        return raw_rows
    except Exception as e:
        print(f"  ⚠️ Error executing DOM extraction on page: {e}")
        return []


def run_scraper():
    gen_ed_only = any(arg.lower() in ("--gen-ed", "--gened", "-g") for arg in sys.argv)
    target_list = GENERAL_EDUCATION_SUBJECTS if gen_ed_only else UPM_SUBJECTS
    print_banner(mode="GEN_ED" if gen_ed_only else "ALL")

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("\n❌ Playwright is not installed.")
        print("Please install required packages:")
        print("   pip install -r requirements.txt")
        print("   playwright install chromium")
        return

    login_url = os.getenv("SIS_LOGIN_URL", "https://sis.upm.edu.sa/")
    student_id = os.getenv("STUDENT_ID", "")
    password = os.getenv("PASSWORD", "")

    if not student_id:
        student_id = input("👤 Enter your UPM Student ID: ").strip()
    if not password:
        import getpass
        password = getpass.getpass("🔑 Enter your UPM Password: ").strip()

    print(f"\n🌐 Launching Chromium browser (headless=False) to: {login_url}")

    all_scraped_sections = []

    with sync_playwright() as p:
        # Launch Chromium with headless=False so user can observe or complete verification
        browser = p.chromium.launch(headless=False, slow_mo=100)
        context = browser.new_context(viewport={"width": 1280, "height": 800})
        page = context.new_page()

        try:
            print("🚀 Navigating to SIS portal...")
            page.goto(login_url, wait_until="domcontentloaded", timeout=60000)

            # Step 1: Attempt automated login
            print("🔑 Attempting automated credentials fill...")
            time.sleep(1)

            # Try username/ID field
            user_selectors = [
                'input[name*="user" i]', 'input[id*="user" i]',
                'input[name*="student" i]', 'input[id*="student" i]',
                'input[name*="email" i]', '#username', '#userNameInput',
                'input[type="text"]'
            ]
            for sel in user_selectors:
                if page.locator(sel).first.is_visible():
                    page.locator(sel).first.fill(student_id)
                    print(f"  ✓ Filled Student ID into '{sel}'")
                    break

            # Try password field
            pass_selectors = [
                'input[type="password"]', 'input[name*="pass" i]',
                '#password', '#passwordInput'
            ]
            for sel in pass_selectors:
                if page.locator(sel).first.is_visible():
                    page.locator(sel).first.fill(password)
                    print(f"  ✓ Filled Password into '{sel}'")
                    break

            # Submit button
            submit_selectors = [
                'button[type="submit"]', 'input[type="submit"]',
                'button:has-text("Sign in")', 'button:has-text("Login")',
                'button:has-text("تسجيل الدخول")', '#submitButton'
            ]
            for sel in submit_selectors:
                if page.locator(sel).first.is_visible():
                    print(f"  ✓ Clicking login button: '{sel}'")
                    page.locator(sel).first.click()
                    break

            # Allow user to handle 2FA / OTP / redirect
            print("\n⏳ Browser opened. If OTP / 2FA is required, please complete it in the browser window.")
            print("   The scraper will wait until you reach the Schedule / Class Search page...")
            page.wait_for_load_state("networkidle", timeout=30000)

            # Step 2: Navigate to Class Search / Schedule Catalog
            print("\n🔍 Looking for Schedule / Class Search...")
            schedule_links = [
                'a:has-text("Look Up Classes")',
                'a:has-text("Class Search")',
                'a:has-text("Schedule")',
                'a:has-text("Registration")',
                'a:has-text("Course Catalog")',
                'a:has-text("البحث عن الشعب")',
                'a:has-text("الجدول الدراسي")'
            ]
            for link in schedule_links:
                if page.locator(link).first.is_visible():
                    print(f"  ✓ Navigating via: '{link}'")
                    page.locator(link).first.click()
                    page.wait_for_load_state("domcontentloaded")
                    break

            # Step 3: Iterate across target college departments
            print(f"\n📚 Beginning departmental iteration across {len(target_list)} subjects...")
            for idx, subject in enumerate(target_list, 1):
                dept = subject["code"]
                name = subject["name"]
                print(f"\n--- [{idx}/{len(target_list)}] Subject: {dept} - {name} ---")

                # Try selecting department in dropdown
                dept_selectors = ['select[name*="subj" i]', 'select[id*="subj" i]', 'select[name*="dept" i]']
                selected_ok = False
                for sel in dept_selectors:
                    locator = page.locator(sel).first
                    if locator.is_visible():
                        # 1. Try selecting by value (e.g. "ACCT")
                        try:
                            locator.select_option(value=dept)
                            selected_ok = True
                            print(f"  ✓ Selected subject '{dept}' by value in '{sel}'")
                            break
                        except Exception:
                            pass

                        # 2. Try selecting by label prefix (e.g. "ACCT - Accounting")
                        try:
                            locator.select_option(label=re.compile(rf"^\s*{re.escape(dept)}\b", re.I))
                            selected_ok = True
                            print(f"  ✓ Selected subject '{dept}' by code prefix in '{sel}'")
                            break
                        except Exception:
                            pass

                        # 3. Try selecting by subject name
                        try:
                            locator.select_option(label=re.compile(re.escape(name), re.I))
                            selected_ok = True
                            print(f"  ✓ Selected subject '{name}' by name in '{sel}'")
                            break
                        except Exception:
                            pass

                # If select dropdown was found, click Search button
                if selected_ok:
                    search_btn = page.locator('input[type="submit"][value*="Search" i], button:has-text("Search"), button:has-text("Class Search")').first
                    if search_btn.is_visible():
                        search_btn.click()
                        page.wait_for_load_state("networkidle")

                # Extract table data
                rows = extract_table_rows_from_page(page, dept)
                if rows:
                    print(f"  ✓ Found {len(rows)} sections for {dept}")
                    for r in rows:
                        if not r.get("department"):
                            r["department"] = dept
                        if not r.get("courseCode") and dept:
                            r["courseCode"] = f"{dept} 101"
                        all_scraped_sections.append(r)
                else:
                    print(f"  ℹ️ No sections found for {dept} on current page.")

                # Safe throttling
                print(f"  ⏱️ Throttling {SAFE_THROTTLE_SECONDS}s to avoid university rate limits...")
                time.sleep(SAFE_THROTTLE_SECONDS)

        except Exception as e:
            print(f"\n⚠️ Encountered an issue during navigation: {e}")
            print("Checking if any tables are currently visible on screen...")
            fallback_rows = extract_table_rows_from_page(page, "VISIBLE")
            all_scraped_sections.extend(fallback_rows)

        finally:
            print("\n💾 Closing browser session...")
            browser.close()

    # Step 4: Save raw scraped sections
    raw_file = Path(__file__).resolve().parent / "raw_scraped_courses.json"
    with open(raw_file, "w", encoding="utf-8") as f:
        json.dump(all_scraped_sections, f, indent=2, ensure_ascii=False)
    print(f"\n📁 Saved raw scraped sections ({len(all_scraped_sections)} items) to: {raw_file}")

    # Step 5: Normalize and format into frontend JSON files
    print("\n⚙️ Normalizing data into frontend schema files (src/data/json/*.json)...")
    counts = parse_and_save(all_scraped_sections)
    print("\n🎉 Pipeline Execution Completed Successfully!")
    for dept, c in counts.items():
        print(f"   [{dept}]: {c} courses generated.")


if __name__ == "__main__":
    run_scraper()
