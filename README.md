# HCI_sis - Smart SIS Course Registration Portal 🎓

An interactive, human-centered Student Information System (SIS) course registration portal and automated schedule builder built for **Prince Mugrin University (UPM)**.

---

## 📁 Project Directory Structure

```text
c:\Users\3bood\Desktop\HCI_project\
├── AI418_M1_AdaptiveSIS.docx     # 📄 Official Milestone 1 Academic Resubmission Dossier
├── docs/                         # 📚 Academic reports, feedback, briefs & diagrams
│   ├── AI418_M1_AdaptiveSIS.docx # 📄 Final submission Word document
│   ├── M1_Resubmission_*.md      # 📝 Master academic markdown report
│   ├── AI418_M2_Assignment_*.pdf # 📋 Milestone 2 assignment brief
│   ├── G01_*_M1_Feedback.docx    # 🔍 Dr. Soufan's detailed evaluative feedback
│   ├── stakeholder_onion_diagram # 🖼️ High-res socio-technical onion model
│   └── study-plans.md            # 📖 Curriculum mapping documentation
├── coures it slef/               # 🎓 Official Course Materials (AI 418)
│   ├── 01_Syllabus/              # 📜 Course syllabus (Fall 2026, ABET SO1/SO3)
│   ├── 02_Textbook/              # 📘 Main HCI reference textbook
│   ├── 03_Lectures/              # 📊 Lecture slide decks categorized by week (W1–W5)
│   ├── 04_Labs/                  # 🔬 Lab workbooks (Labs 2, 3, 4 with raw fieldwork)
│   ├── 05_Full_Chat_Archive/     # 💬 Complete semester Gemini chat archive (276 pages)
│   └── 06_Milestone_Archives/    # 🗄️ Historical milestone submissions
├── evdens/                       # 📸 Raw empirical evidence screenshots (P1–P5)
├── transcripts/                  # 🎓 Mock student transcripts (PDF, CSV, TXT)
├── main_project/                 # 💻 Active React + TypeScript + Tailwind web prototype
├── data_Schedule/                # 🗃️ Raw course offerings JSON datasets by department
├── HCI_sis v2/                   # 📦 Raed's original prototype & archive
├── repos/                        # 🔍 Open-source reference repositories
└── scripts/                      # ⚙️ Conversion & data scraping automation pipelines
```

---

## 🌟 Key Features

- **Major study plans**: All nine majors from the uploaded university plans, with both AI worksheet versions, semester requirements, credits, prerequisites, co-requisites, elective slots, and co-op routes. Plan courses link to existing offered sections. Courses without current sections remain visible without fabricated registration data. See [curriculum sources and integration notes](docs/study-plans.md).

- **🏛️ Institutional Categorization**:
  - **⚙️ College of Engineering**: Electrical (`EE`), Mechanical (`ME`), Civil (`CE`), Architectural (`ARE`), and General Engineering (`GE`).
  - **💻 College of Computing & IT**: Software Engineering (`SE`), Computer Science (`CS`), Artificial Intelligence (`AI`), Cyber Security & Forensics (`FC`), and Information Systems (`IS`).
  - **🔬 Sciences & Preparatory Studies**: Mathematics (`MATH`), Physics (`PHYS`), Statistics (`STAT`), Chemistry (`CHEM`), and Preparatory Computer Skills (`PCOM`).
  - **📚 Core University General Education**: Arabic & Languages (`HAL`), Social Sciences (`SOC`), Diversity (`GED`), and Islamic Studies (`ISLM`).

- **⚡ Interactive Catalog & 1-Click Quick-Jump**:
  - Instant filtering across college categories with quick-jump pill buttons.
  - Live search by course code, title, instructor, or CRN.
  - Time-of-day filters (Morning, Afternoon, Evening) and credit sorting.

- **📅 Real-Time Calendar & Conflict Prevention**:
  - Weekly schedule grid with color-coded course blocks.
  - Zero-conflict validation preventing time overlap and duplicate sections.
  - Co-requisite Section Coupling (automatically pairs Math lectures with corresponding tutorials).

- **🔐 Institutional Authentication & Review Flow**:
  - Authentic UPM SIS Login portal with local session persistence.
  - Live Credit Limit Tracker (12–18 credits validation).
  - Schedule Verification & Confirmation modal with printable/downloadable summary.

- **🤖 Automated SIS Web Scraper Pipeline**:
  - Headless/Headed Playwright Chromium scraper for extracting live course offerings from the university portal.
  - Automated parser/normalizer translating raw data into standard frontend JSON schemas.
  - One-click browser console fallback script (`console_dump.js`).

---

## 🚀 Getting Started

### 1. Web Application (Frontend)

```bash
# Navigate to the frontend directory
cd main_project

# Install dependencies
npm install

# Start the development server
npm run dev

# Or start with network access enabled
npm run dev -- --host

# Run unit tests
npm test

# Build for production
npm run build
```

Open [http://localhost:5000/](http://localhost:5000/) in your browser.

---

### 2. Automated Web Scraper Pipeline

```bash
# Navigate to the scraper directory
cd scripts/scraper

# Install Python dependencies
pip install -r requirements.txt
playwright install chromium

# Copy and configure environment variables
cp .env.example .env

# Run the automated scraper
python scrape_sis.py

# Or scrape only Core General Education modules
python scrape_sis.py --gen-ed

# Parse and normalize any raw dump into the frontend data store
python parse_data.py
```

---

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React
- **Scraper & Data Pipeline**: Python 3.12, Playwright, Python-Dotenv
- **Architecture**: Modular schema-driven JSON data layer with Vite dynamic imports (`import.meta.glob`)
