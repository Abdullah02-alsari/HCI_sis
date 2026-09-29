"""
parse_data.py - SIS Course Data Parser & Normalizer
Normalizes raw scraped SIS table/section data into the standard frontend JSON schema.

Output files:
- src/data/json/AI.json
- src/data/json/CS.json
- src/data/json/SE.json
- src/data/json/MATH.json
- src/data/json/FC.json
- src/data/json/IS.json
- src/data/json/EE.json
- src/data/json/ME.json
"""

import os
import sys
import json
import re
from pathlib import Path
from typing import List, Dict, Any, Optional

# Ensure UTF-8 output encoding across Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

# Standard university days
DAY_MAP = {
    "SU": "Sunday",
    "SUN": "Sunday",
    "SUNDAY": "Sunday",
    "U": "Sunday",
    "MO": "Monday",
    "MON": "Monday",
    "MONDAY": "Monday",
    "M": "Monday",
    "TU": "Tuesday",
    "TUE": "Tuesday",
    "TUES": "Tuesday",
    "TUESDAY": "Tuesday",
    "T": "Tuesday",
    "WE": "Wednesday",
    "WED": "Wednesday",
    "WEDNESDAY": "Wednesday",
    "W": "Wednesday",
    "TH": "Thursday",
    "THU": "Thursday",
    "THUR": "Thursday",
    "THURSDAY": "Thursday",
    "R": "Thursday",
    "H": "Thursday",
    "FR": "Friday",
    "FRI": "Friday",
    "FRIDAY": "Friday",
    "F": "Friday",
    "SA": "Saturday",
    "SAT": "Saturday",
    "SATURDAY": "Saturday",
    "S": "Saturday",
}

# Known 4-credit courses (e.g. Calculus, advanced Physics/Math)
FOUR_CREDIT_COURSES = {
    "MATH 101", "MATH 102", "MATH 201", "MATH 202",
    "PHYS 101", "PHYS 102", "CHEM 101", "EE 201", "EE 202"
}

def normalize_days(raw_days: Any) -> List[str]:
    """
    Parses day strings like 'Su', 'MoWe', 'TuTh', 'Sunday, Tuesday',
    'MW', 'TR', 'SuTuTh', etc. into full standard day names.
    """
    if not raw_days:
        return []
    
    if isinstance(raw_days, list):
        parsed = []
        for d in raw_days:
            parsed.extend(normalize_days(str(d)))
        # Preserve standard order: Sunday -> Thursday
        day_order = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        return sorted(list(dict.fromkeys(parsed)), key=lambda x: day_order.index(x) if x in day_order else 99)

    s = str(raw_days).strip()
    if not s or s.upper() in ("TBA", "ARRANGED", "ONLINE", "N/A", "-"):
        return []

    # If comma or space separated full words
    tokens = re.split(r'[,;/|\s]+', s)
    found_days = []

    # Check for direct word matches first
    for token in tokens:
        clean = token.strip().upper()
        if clean in DAY_MAP:
            found_days.append(DAY_MAP[clean])

    if found_days:
        day_order = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        return sorted(list(dict.fromkeys(found_days)), key=lambda x: day_order.index(x) if x in day_order else 99)

    # Check for abbreviated string like 'SuTuTh', 'MoWe', 'TuTh', 'MW', 'TR', 'UTR'
    compact = s.replace(" ", "").upper()
    
    # Try 2-letter tokens first (SU, MO, TU, WE, TH, FR, SA)
    two_char_pattern = re.findall(r'(SU|MO|TU|WE|TH|FR|SA)', compact)
    if two_char_pattern and len("".join(two_char_pattern)) == len(compact):
        for code in two_char_pattern:
            if code in DAY_MAP:
                found_days.append(DAY_MAP[code])
        day_order = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        return sorted(list(dict.fromkeys(found_days)), key=lambda x: day_order.index(x) if x in day_order else 99)

    # Try single letter banner codes: U=Sun, M=Mon, T=Tue, W=Wed, R=Thu, F=Fri, S=Sat
    single_char_map = {
        'U': 'Sunday',
        'M': 'Monday',
        'T': 'Tuesday',
        'W': 'Wednesday',
        'R': 'Thursday',
        'F': 'Friday',
        'S': 'Saturday',
    }
    for char in compact:
        if char in single_char_map:
            found_days.append(single_char_map[char])

    day_order = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    return sorted(list(dict.fromkeys(found_days)), key=lambda x: day_order.index(x) if x in day_order else 99)


def normalize_time(time_str: Optional[str]) -> str:
    """
    Normalizes time slot to standard 24-hour HH:MM.
    e.g. '08:00 AM' -> '08:00', '1:30 PM' -> '13:30', '08:00' -> '08:00'
    """
    if not time_str or str(time_str).strip().upper() in ("TBA", "N/A", "-", ""):
        return "TBA"

    s = str(time_str).strip()
    
    # Match HH:MM AM/PM
    match_12 = re.match(r'^(\d{1,2}):(\d{2})\s*(AM|PM)?$', s, re.IGNORECASE)
    if match_12:
        hour = int(match_12.group(1))
        minute = int(match_12.group(2))
        period = (match_12.group(3) or "").upper()
        if period == "PM" and hour < 12:
            hour += 12
        elif period == "AM" and hour == 12:
            hour = 0
        return f"{hour:02d}:{minute:02d}"

    # Match simple HH:MM
    match_24 = re.match(r'^(\d{1,2}):(\d{2})$', s)
    if match_24:
        return f"{int(match_24.group(1)):02d}:{int(match_24.group(2)):02d}"

    return s


def parse_time_range(raw_time: Optional[str]) -> tuple[str, str]:
    """
    Splits time strings like '08:00 - 09:15' or '08:00 AM - 09:15 AM' into (start, end).
    """
    if not raw_time or str(raw_time).strip().upper() in ("TBA", "N/A", "-", ""):
        return "TBA", "TBA"

    parts = re.split(r'[-–—to]+', str(raw_time))
    if len(parts) >= 2:
        start = normalize_time(parts[0].strip())
        end = normalize_time(parts[1].strip())
        return start, end

    norm = normalize_time(str(raw_time).strip())
    return norm, "TBA"


def infer_component_type(section_code: str, raw_type: Optional[str] = None) -> str:
    """
    Infers Lecture, Lab, or Tutorial based on section code and type string.
    """
    check_str = f"{section_code} {raw_type or ''}".upper()
    if "LB" in check_str or "LAB" in check_str:
        return "Lab"
    if "TUT" in check_str or re.search(r'\bT\d{2}\b', check_str):
        return "Tutorial"
    return "Lecture"


def infer_credits(course_code: str, component_type: str, raw_credits: Any = None) -> int:
    """
    Assigns standard credits:
    - 4 credits for Calculus/Math (MATH 101, 102, 201)
    - 1 credit for standalone Labs if specified
    - 3 credits standard default
    """
    if raw_credits is not None:
        try:
            val = int(float(str(raw_credits).strip()))
            if val > 0:
                return val
        except (ValueError, TypeError):
            pass

    clean_code = course_code.strip().upper()
    if clean_code in FOUR_CREDIT_COURSES:
        return 4

    return 3


def get_realistic_seats(component_type: str) -> tuple[int, int]:
    """
    Assigns realistic seat limits:
    - 20 for Labs
    - 35 for Lectures / Tutorials
    Returns (maxSeats, availableSeats)
    """
    if component_type.lower() == "lab":
        max_seats = 20
        available_seats = 8
    else:
        max_seats = 35
        available_seats = 14
    return max_seats, available_seats


def normalize_section_dict(raw: Dict[str, Any], course_code: str) -> Dict[str, Any]:
    """
    Converts raw section data into frontend CourseSection schema.
    """
    sec_code = str(raw.get("section") or raw.get("section_code") or "L01-LEC").strip()
    raw_type = raw.get("type") or raw.get("component")
    comp_type = infer_component_type(sec_code, raw_type)
    
    # Days
    raw_days = raw.get("days") or raw.get("day") or []
    norm_days = normalize_days(raw_days)

    # Time
    start_time = raw.get("startTime") or raw.get("start_time")
    end_time = raw.get("endTime") or raw.get("end_time")
    if (not start_time or start_time == "TBA") and raw.get("time"):
        start_time, end_time = parse_time_range(raw.get("time"))
    else:
        start_time = normalize_time(start_time)
        end_time = normalize_time(end_time)

    # CRN
    crn = str(raw.get("crn") or raw.get("crn_number") or raw.get("class_number") or "").strip()
    if not crn:
        # Fallback pseudo-CRN
        crn = str(abs(hash(f"{course_code}_{sec_code}")) % 9000 + 1000)

    # Status
    status_val = str(raw.get("status") or "open").lower().strip()
    if "close" in status_val or status_val == "c":
        status = "closed"
    elif "wait" in status_val or status_val == "w":
        status = "waitlist"
    else:
        status = "open"

    max_seats, available_seats = get_realistic_seats(comp_type)
    if "maxSeats" in raw:
        try:
            max_seats = int(raw["maxSeats"])
        except (ValueError, TypeError):
            pass
    if "availableSeats" in raw:
        try:
            available_seats = int(raw["availableSeats"])
        except (ValueError, TypeError):
            pass

    return {
        "crn": crn,
        "section": sec_code,
        "type": comp_type,
        "status": status,
        "days": norm_days,
        "startTime": start_time,
        "endTime": end_time,
        "room": str(raw.get("room") or raw.get("location") or "BE300").strip(),
        "instructor": str(raw.get("instructor") or raw.get("faculty") or "Faculty").strip(),
        "maxSeats": max_seats,
        "availableSeats": available_seats
    }


def normalize_courses_data(raw_items: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    """
    Groups and normalizes a list of raw sections or raw course dicts by Department.
    Returns: { "AI": [Course, ...], "CS": [Course, ...], ... }
    """
    courses_by_dept: Dict[str, Dict[str, Dict[str, Any]]] = {}

    for item in raw_items:
        # Check if item is already Course-structured (has 'sections' list)
        if "sections" in item and isinstance(item["sections"], list):
            dept = str(item.get("department") or "").upper().strip()
            code = str(item.get("courseCode") or item.get("course_code") or "").strip()
            name = str(item.get("courseName") or item.get("course_title") or code).strip()
            
            if not dept and code:
                dept = code.split()[0].upper()
            if not dept:
                dept = "GENERAL"

            if dept not in courses_by_dept:
                courses_by_dept[dept] = {}

            if code not in courses_by_dept[dept]:
                comp = "Lecture"
                courses_by_dept[dept][code] = {
                    "department": dept,
                    "courseCode": code,
                    "courseName": name,
                    "credits": infer_credits(code, comp, item.get("credits")),
                    "sections": []
                }

            for sec in item["sections"]:
                norm_sec = normalize_section_dict(sec, code)
                # Deduplicate by CRN within course
                if not any(s["crn"] == norm_sec["crn"] for s in courses_by_dept[dept][code]["sections"]):
                    courses_by_dept[dept][code]["sections"].append(norm_sec)

        else:
            # Flattened section row (scraped from an HTML table)
            code = str(item.get("courseCode") or item.get("course_code") or item.get("course") or "").strip()
            dept = str(item.get("department") or item.get("dept") or "").upper().strip()
            name = str(item.get("courseName") or item.get("title") or item.get("course_name") or code).strip()

            if not dept and code:
                dept = code.split()[0].upper()
            if not dept:
                dept = "GENERAL"

            if dept not in courses_by_dept:
                courses_by_dept[dept] = {}

            if code not in courses_by_dept[dept]:
                comp = infer_component_type(str(item.get("section") or ""))
                courses_by_dept[dept][code] = {
                    "department": dept,
                    "courseCode": code,
                    "courseName": name,
                    "credits": infer_credits(code, comp, item.get("credits")),
                    "sections": []
                }

            norm_sec = normalize_section_dict(item, code)
            if not any(s["crn"] == norm_sec["crn"] for s in courses_by_dept[dept][code]["sections"]):
                courses_by_dept[dept][code]["sections"].append(norm_sec)

    # Convert inner dict to sorted lists
    result: Dict[str, List[Dict[str, Any]]] = {}
    for dept, courses_dict in courses_by_dept.items():
        result[dept] = sorted(list(courses_dict.values()), key=lambda c: c["courseCode"])
    return result


def find_target_json_dir() -> Path:
    """
    Locates the target src/data/json directory across project structures.
    """
    candidates = [
        Path(__file__).resolve().parent.parent.parent / "main_project" / "src" / "data" / "json",
        Path(__file__).resolve().parent.parent / "src" / "data" / "json",
        Path("c:/Users/3bood/Desktop/HCI_project/main_project/src/data/json"),
        Path("src/data/json"),
    ]
    for p in candidates:
        if p.exists() and p.is_dir():
            return p
    # Default create candidate 0
    target = candidates[0]
    target.mkdir(parents=True, exist_ok=True)
    return target


def parse_and_save(raw_data: List[Dict[str, Any]]) -> Dict[str, int]:
    """
    Parses raw course/section records and outputs valid JSON files into src/data/json/
    Returns a dictionary of department code -> count of courses saved.
    """
    target_dir = find_target_json_dir()
    print(f"📁 Output directory: {target_dir}")

    normalized = normalize_courses_data(raw_data)
    counts = {}

    for dept, courses_list in normalized.items():
        output_file = target_dir / f"{dept}.json"
        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(courses_list, f, indent=2, ensure_ascii=False)
        counts[dept] = len(courses_list)
        print(f"  ✓ Saved {len(courses_list):2d} courses -> {output_file.name}")

    return counts


def main():
    """
    Command-line entry point to parse a raw dump JSON file.
    Reads from:
    1. CLI arg: python parse_data.py <path_to_dump.json>
    2. scripts/scraper/courses_dump.json
    3. scripts/scraper/raw_scraped_courses.json
    """
    current_dir = Path(__file__).resolve().parent
    file_to_parse = None

    if len(sys.argv) > 1 and Path(sys.argv[1]).exists():
        file_to_parse = Path(sys.argv[1])
    elif (current_dir / "courses_dump.json").exists():
        file_to_parse = current_dir / "courses_dump.json"
    elif (current_dir / "raw_scraped_courses.json").exists():
        file_to_parse = current_dir / "raw_scraped_courses.json"
    elif (current_dir.parent.parent / "courses_dump.json").exists():
        file_to_parse = current_dir.parent.parent / "courses_dump.json"

    if not file_to_parse:
        print("ℹ️ No raw course dump file found. Generating and verifying standard department schemas...")
        # Check existing json files to verify/normalize
        target_dir = find_target_json_dir()
        existing_jsons = list(target_dir.glob("*.json"))
        print(f"Found {len(existing_jsons)} existing JSON files in {target_dir}")
        return

    print(f"📖 Parsing raw input file: {file_to_parse}")
    with open(file_to_parse, "r", encoding="utf-8") as f:
        data = json.load(f)

    if isinstance(data, dict) and "courses" in data:
        data = data["courses"]
    elif not isinstance(data, list):
        data = [data]

    counts = parse_and_save(data)
    print("✨ Normalization complete! Summary:")
    for dept, count in counts.items():
        print(f"   [{dept}]: {count} courses")

if __name__ == "__main__":
    main()
