"""Read the original university files and verify imported rows independently.

Usage: python scripts/verify_study_plan_sources.py --sources /path/to/uploads
Requires pdfplumber and openpyxl. Photographed plans require visual verification.
"""
import argparse
import json
import re
from pathlib import Path
import pdfplumber
import openpyxl

def clean(value):
    text = str(value or '').strip().upper()
    text = re.sub(r'([A-Z]+)(\d)', r'\1 \2', text)
    text = text.replace('CREDITS', '').replace('*', '')
    return re.sub(r'[\s,/:&()-]+', ' ', text).strip()

def title(value):
    text = clean(value)
    for before, after in [('INTORDUCTION','INTRODUCTION'), ('STATSTICS','STATISTICS'),
                          ('ENTERPRENURSHIP','ENTREPRENEURSHIP'), ('ANLYTICS','ANALYTICS'),
                          ('ELECIVE','ELECTIVE')]:
        text = text.replace(before, after)
    return re.sub(r'\b(?:I|II|III|IV)$', '', text).strip() if 'PROFESSIONAL ELECTIVE' in text else text

def verify(actual, expected, location):
    assert len(actual) == len(expected), f'{location}: row count {len(actual)} != {len(expected)}'
    for i, (a, e) in enumerate(zip(actual, expected), 1):
        for field in ('code','credits','prerequisites','corequisites','title'):
            normalize = title if field == 'title' else clean
            assert normalize(a.get(field)) == normalize(e.get(field)), f'{location}, row {i}, {field}: {a.get(field)!r} != source {e.get(field)!r}'

def split_pdf(plan, source):
    pdf = pdfplumber.open(source)
    table = pdf.pages[0].extract_tables()[0]
    year = 0
    expected = {}
    for row in table:
        offset = 1 if plan['majorCode'] == 'BSA' else 0
        first = row[offset] or ''
        if re.match(r'^(First|Second|Third|Fourth) Year:',first):
            year += 1
            expected[year*2-1] = []
            expected[year*2] = []
            continue
        if not year: continue
        for side in (0,1):
            start = offset + side*5
            cells = row[start:start+5]
            if len(cells) != 5 or not cells[2] or not str(cells[2]).isdigit(): continue
            if not cells[0] or cells[0] == 'Total': continue
            c, name, credits, pre, co = cells
            if c != 'PE' and not re.fullmatch(r'[A-Z]+\s*(?:\d{3}|[\dxX]{3})',c.strip()): continue
            if c == 'PE': c = None
            expected[year*2-1+side].append(dict(code=c,title=name,credits=int(credits),prerequisites=pre,corequisites=co))
    count=0
    for period in plan['periods']:
        if not period['id'].startswith('level-'): continue
        verify(period['requirements'],expected[period['level']],f"{plan['majorCode']} level {period['level']}")
        count += len(period['requirements'])
    return count

def se_pdf(plan, source):
    count=0
    for page in pdfplumber.open(source).pages[:2]:
        table = page.find_tables()[0]
        data = table.extract()
        for row, values in zip(table.rows, data):
            if not values[0] or not values[0].startswith('Level'): continue
            level=int(re.search(r'\d+',values[0]).group())
            # Dashed course borders are grouped into a level. Split using the credit centers.
            credit_box=row.cells[7]
            centers=sorted((w['top']+w['bottom'])/2 for w in page.extract_words()
                           if credit_box[0] < w['x0'] < credit_box[2] and
                           credit_box[1] < w['top'] < credit_box[3] and w['text'] in ('3','4'))
            expected=[]
            codes=re.findall(r'[A-Z]+\s+(?:\d{3}|xxx)',values[3])
            for i,center in enumerate(centers):
                low=row.cells[3][1] if i==0 else (centers[i-1]+center)/2
                high=row.cells[3][3] if i==len(centers)-1 else (center+centers[i+1])/2
                fields=[]
                for col in (3,4,7,6):
                    box=row.cells[col]
                    fields.append(page.crop((box[0],low,box[2],high)).extract_text() or '')
                c,name,credits,pre=fields
                c=codes[i]
                co=''
                if '(Corequisite)' in pre: co=pre.replace('(Corequisite)',''); pre=''
                if pre=='-': pre=''
                expected.append(dict(code=c,title=name,credits=int(credits),prerequisites=pre,corequisites=co))
            actual=next(p['requirements'] for p in plan['periods'] if p['id']==f'level-{level}')
            verify(actual,expected,f'SE level {level}')
            count+=len(actual)
    return count

def ai_excel(plan, source):
    sheet=openpyxl.load_workbook(source,data_only=True)[plan['sourceLocation']]
    count=0
    for side, col in enumerate((2,7)):
        year=0
        expected={}
        for row in sheet.iter_rows():
            n=row[0].row
            c=sheet.cell(n,col).value
            if not c: continue
            if 'Year:' in str(c):
                year+=1; expected[year*2-1+side]=[]
            elif re.match(r'^[A-Za-z]+\s*(?:\d|[xX])',str(c)):
                credits=sheet.cell(n,col+2).value
                if credits is None: credits=sheet.cell(n+1,col+2).value
                pre=sheet.cell(n,col+3).value
                co=sheet.cell(n,col+4).value
                if sheet.title=='Normal' and col==2 and n in (29,30,31): co=''
                expected[year*2-1+side].append(dict(code=c,title=sheet.cell(n,col+1).value,credits=int(credits),prerequisites=pre,corequisites=co))
        for level, rows in expected.items():
            actual=[dict(r) for p in plan['periods'] if p['level']==level and p['id'].startswith('level-') for r in p['requirements']]
            for r in actual:
                if r.get('alternatives'): r['code']='/'.join(r['alternatives'])
            verify(actual,rows,f"AI {sheet.title} level {level}")
            count+=len(actual)
    return count

def ihm_excel(plan, source):
    sheet=openpyxl.load_workbook(source,data_only=True)[plan['sourceLocation']]
    count=0
    for col in (1,7,13,19):
        course_col=col+1
        credit_rows=[n for n in range(5,53 if col==19 else sheet.max_row+1)
                     if isinstance(sheet.cell(n,col+3).value,(int,float))]
        level=(col-1)//6*2+1
        for i,n in enumerate(credit_rows):
            for prev in range(5,n+1):
                value=sheet.cell(prev,col).value
                if isinstance(value,str) and value.startswith('Level '): level=int(value.split()[-1])
            end=credit_rows[i+1] if i+1<len(credit_rows) else (53 if col==19 else sheet.max_row+1)
            parts=[str(sheet.cell(j,course_col).value) for j in range(n,end) if sheet.cell(j,course_col).value is not None]
            c=' '.join(parts).replace(' Elective','').strip()
            titles=[str(sheet.cell(j,col+2).value) for j in range(n,end) if sheet.cell(j,col+2).value is not None]
            expected=dict(code=c,title=' '.join(titles),credits=sheet.cell(n,col+3).value,prerequisites=sheet.cell(n,col+4).value,corequisites='')
            actual=next(r for p in plan['periods'] if p['level']==level for r in p['requirements'] if clean(r['code'])==clean(c))
            verify([actual],[expected],f'IHM source row {n}, column {course_col}')
            count+=1
    assert count==sum(len(p['requirements']) for p in plan['periods'])
    return count

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--sources',type=Path,required=True)
    args=parser.parse_args()
    plan_dir=Path(__file__).resolve().parents[1]/'main_project/src/data/studyPlans'
    count=0
    for file in sorted(plan_dir.glob('*.json')):
        plan=json.loads(file.read_text(encoding='utf-8'))
        source=args.sources/plan['source']
        assert source.is_file(), f'Missing source: {source}'
        if plan['majorCode']=='SE': verified=se_pdf(plan,source)
        elif plan['majorCode']=='AI': verified=ai_excel(plan,source)
        elif plan['majorCode']=='IHM': verified=ihm_excel(plan,source)
        elif source.suffix.lower()=='.pdf': verified=split_pdf(plan,source)
        else:
            print(f"VISUAL REVIEW REQUIRED: {plan['majorCode']} photographed plan")
            continue
        count+=verified
        print(f"PASS {plan['id']}: {verified} semester rows checked against original code, title, credits, prerequisite and co-requisite cells")
    print(f'PASS: {count} directly extracted source rows. Training, amendments, and image sources require separate visual review.')

if __name__=='__main__': main()
