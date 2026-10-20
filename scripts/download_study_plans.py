import requests
import json
import os
import re
from urllib.parse import unquote
import urllib3

urllib3.disable_warnings()

s = requests.Session()
s.verify = False
headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
}
s.headers.update(headers)

with open('docs/upm_official_study_plans/upm_departments_and_plans.json', 'r', encoding='utf-8') as f:
    dept_data = json.load(f)

download_dir = 'docs/upm_official_study_plans/downloaded_pdfs'
os.makedirs(download_dir, exist_ok=True)

# List of distinct PDFs to download
pdf_tasks = [
    ("FC_Current_Study_Plan.pdf", "https://www.upm.edu.sa/sites/default/files/2026-09/CSFC-Current-Study-Plan.pdf"),
    ("FC_StudyPlan_V7.7_Fall2023.pdf", "https://www.upm.edu.sa/sites/default/files/2026-09/CSFC-StudyPlanV7.7-Fall2023-Standard.pdf"),
    ("FC_Program_Handbook_v2_Current.pdf", "https://www.upm.edu.sa/sites/default/files/2026-09/Program%20Handbook%20for%20CSFC%20V2.0%20%28Current%20Plan%29.pdf"),
    ("FC_Program_Handbook_v3_New.pdf", "https://www.upm.edu.sa/sites/default/files/2026-09/Program%20Handbook%20for%20CSFC%20V3.0%20%28New%20Plan%29.pdf"),
    ("SE_Program_Bulletin_AY2025_26.pdf", "https://www.upm.edu.sa/sites/default/files/2025-10/SE_Program_Bulletin_AY_2025-26.pdf"),
    ("SE_Program_Brochure_AY2025_26.pdf", "https://www.upm.edu.sa/sites/default/files/2025-11/SE%20Program%20Brochure_AY%202025-26.pdf"),
    ("AI_Program_Brochure.pdf", "https://www.upm.edu.sa/sites/default/files/2025-11/ai%20-brochure-EN.pdf"),
    ("CE_Course_Description.pdf", "https://www.upm.edu.sa/themes/upm/pdf/coe/cd/Course-Description-CE.pdf"),
    ("EE_Course_Description.pdf", "https://www.upm.edu.sa/themes/upm/pdf/coe/cd/Course-Description-EE-Dept.pdf"),
    ("AE_Course_Description.pdf", "https://www.upm.edu.sa/themes/upm/pdf/coe/cd/Course-Description-AE.pdf"),
    ("INTD_Program_Handbook.pdf", "https://dev-upmpds.pantheonsite.io/sites/default/files/2025-12/UPM%20INTD%20Program%20Handbook%20%281%29.pdf"),
    ("ACCT_Course_Description.pdf", "https://www.upm.edu.sa/sites/default/files/2025-01/ACCT%20-%20Description%20of%20the%20Courses.pdf"),
    ("FIN_Course_Description.pdf", "https://www.upm.edu.sa/sites/default/files/2025-01/Finance%20-%20Description%20of%20the%20Courses.pdf"),
]

downloaded = []
for fname, url in pdf_tasks:
    dest = os.path.join(download_dir, fname)
    if os.path.exists(dest) and os.path.getsize(dest) > 1000:
        print(f"[EXISTS] {fname} ({os.path.getsize(dest)} bytes)")
        downloaded.append((fname, url, os.path.getsize(dest)))
        continue
    try:
        r = s.get(url, timeout=30)
        if r.status_code == 200 and len(r.content) > 1000:
            with open(dest, 'wb') as f:
                f.write(r.content)
            print(f"[DOWNLOADED] {fname}: {len(r.content):,} bytes")
            downloaded.append((fname, url, len(r.content)))
        else:
            print(f"[FAIL] {fname}: status {r.status_code}, len {len(r.content)}")
    except Exception as e:
        print(f"[ERR] {fname}: {e}")

print(f"\nSuccessfully downloaded {len(downloaded)} PDFs to {download_dir}")
