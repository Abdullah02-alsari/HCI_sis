import requests
import re
import json
import os
from urllib.parse import urljoin
import urllib3

urllib3.disable_warnings()

s = requests.Session()
s.verify = False
headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
}
s.headers.update(headers)

dept_urls = [
    ('Preparatory Year', 'https://www.upm.edu.sa/en/preparatory-year-program'),
    ('Artificial Intelligence', 'https://www.upm.edu.sa/en/department-of-artificial-intelligence'),
    ('Software Engineering', 'https://www.upm.edu.sa/en/department-of-software-engineering'),
    ('Cybersecurity & Forensic Computing', 'https://www.upm.edu.sa/en/department-of-cybersecurity-and-forensic-computing'),
    ('Computer Science', 'https://www.upm.edu.sa/en/computer-science-department'),
    ('Civil Engineering', 'https://www.upm.edu.sa/en/department-of-civil-engineering'),
    ('Electrical Engineering', 'https://www.upm.edu.sa/en/department-of-electrical-engineering'),
    ('Architectural Engineering', 'https://www.upm.edu.sa/en/department-of-architectural-engineering'),
    ('Interior Design', 'https://www.upm.edu.sa/en/department-of-interior-design'),
    ('Accounting', 'https://www.upm.edu.sa/en/department-of-accounting'),
    ('Finance', 'https://www.upm.edu.sa/en/department-of-finance'),
    ('Marketing', 'https://www.upm.edu.sa/en/department-of-marketing'),
    ('Business Analytics', 'https://www.upm.edu.sa/en/department-of-business-analytics-program'),
    ('Digital Marketing & E-Commerce', 'https://www.upm.edu.sa/en/department-of-digital-marketing-and-ecommerce-program'),
    ('Hospitality Management', 'https://www.upm.edu.sa/en/department-of-hospitality-management'),
]

os.makedirs('docs/upm_official_study_plans', exist_ok=True)

dept_data = {}

for dept_name, u in dept_urls:
    try:
        r = s.get(u, timeout=20)
        html = r.text
        
        # Extract title
        m_title = re.search(r'<h1[^>]*>(.*?)</h1>', html, re.S)
        title_text = re.sub(r'<[^>]+>', '', m_title.group(1)).strip() if m_title else dept_name
        
        # PDFs
        pdf_matches = re.findall(r'href=[\'"]([^\'"]+?\.pdf)[\'"]', html, re.I)
        pdf_urls = [urljoin(u, p) for p in set(pdf_matches)]
        
        # Tables
        tables = re.findall(r'<table[^>]*>(.*?)</table>', html, re.S)
        
        # Headings
        headings = [re.sub(r'<[^>]+>', '', h).strip() for h in re.findall(r'<h[2-4][^>]*>(.*?)</h[2-4]>', html, re.S)]
        clean_headings = [h for h in headings if h and not any(k in h.lower() for k in ['menu', 'nav', 'foot', 'address', 'campus'])]
        
        # Text sections
        paragraphs = [re.sub(r'<[^>]+>', '', p).strip() for p in re.findall(r'<p[^>]*>(.*?)</p>', html, re.S)]
        clean_p = [p for p in paragraphs if len(p) > 30 and not any(k in p.lower() for k in ['cookie', 'javascript', 'rights reserved'])]
        
        # Check for study plan text or table content
        has_study_plan = any('study plan' in h.lower() or 'curriculum' in h.lower() or 'course' in h.lower() for h in clean_headings)
        
        dept_data[dept_name] = {
            'title': title_text,
            'url': u,
            'headings': clean_headings,
            'paragraphs': clean_p[:8],
            'pdfs': pdf_urls,
            'tables_count': len(tables),
            'tables_html': tables[:5]
        }
        print(f"[OK] {dept_name}: {len(pdf_urls)} PDFs, {len(tables)} tables, {len(clean_headings)} headings")
        
    except Exception as e:
        print(f"[ERR] {dept_name}: {e}")

output_file = 'docs/upm_official_study_plans/upm_departments_and_plans.json'
with open(output_file, 'w', encoding='utf-8') as f:
    json.dump(dept_data, f, ensure_ascii=False, indent=2)

print(f"\nSaved department analysis to {output_file}")
