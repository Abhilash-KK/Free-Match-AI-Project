# FreeMatch AI — Intelligent Freelance Marketplace & Project Management Platform

**FreeMatch AI** is a full-stack web application that brings together freelance talent discovery, proposal bidding, contract creation, milestone-based escrow tracking, Agile sprint management, identity/project verification, and automated PDF invoicing in one unified workspace for **Clients**, **Freelancers**, and **Administrators**.

Its purpose is to streamline the entire freelance project lifecycle—from project posting and administrative document vetting to hiring, task execution, and milestone payout—eliminating the need to switch between separate hiring platforms, task boards, and invoicing tools.

---

## 🌐 Live Website

- **Live Web Application (Frontend):** [https://free-match-ai-project.vercel.app](https://free-match-ai-project.vercel.app)
- **Backend API Base URL:** [https://freematch-ai-backend.onrender.com/api/](https://freematch-ai-backend.onrender.com/api/)

> **Note:** The backend API is hosted on Render's free tier and may take a few seconds to wake up on the initial request after periods of inactivity.

---

## ✨ Features

### 👤 Multi-Role Workspaces & Authentication
- **Role-Based Dashboards:** Dedicated portals and navigation views tailored for **Client**, **Freelancer**, and **Admin** roles (`AdminDashboard.jsx`, `ClientDashboard.jsx`, `FreelancerDashboard.jsx`).
- **Secure Authentication:** Case-insensitive Email ID or User ID login, client/freelancer signup, role validation, account self-deactivation/reactivation, and admin account suspension.
- **Optimized Password Hashing:** Custom `OptimizedPBKDF2PasswordHasher` (250,000 iterations) configured with single-query profile loading (`select_related`) and frontend pre-warming.

### 💼 Client Capabilities
- **Project Posting & Specification Uploads:** Create projects with budget limits, required skills, deadlines, milestone breakdowns, and downloadable PDF/image requirement attachments.
- **Proposal Review & Hiring:** Inspect incoming freelancer bids, cover letters, portfolios, and ratings; accept proposals to generate contracts and sprint tasks atomically without duplicates.
- **Hired & Saved Freelancers:** Bookmark preferred freelancers and manage active contracts.
- **Escrow Accounting & Milestone Approval:** Track wallet and escrow balances, review submitted work, release milestone payouts, and download PDF payment invoices.
- **Multi-Criteria Reviews:** Rate completed contracts across overall score, communication, code quality, and deadline adherence.

### 🛠️ Freelancer Capabilities
- **Marketplace Jobs Feed & Bidding:** Browse approved open projects, preview attached requirement PDFs in an inline/dedicated viewer (`documentViewer.js`), and submit custom bid proposals.
- **Rich Developer Profile:** Maintain skills, portfolio projects (including live demo & GitHub repository links), work experience, education, certifications, and uploaded resumes.
- **KYC Identity Verification:** Submit government-issued ID documents (`Aadhaar Card`, `PAN Card`, `Passport`, `Driving Licence`, `Voter ID`) for administrative verification.
- **Earnings & Withdrawals:** Monitor released milestone earnings, transaction history, bank withdrawal records, and download PDF invoices.

### 📊 Sprint Task Board (Kanban) & Messaging
- **Synchronized Agile Kanban Board (`KanbanBoard.jsx`):** Newly created contract tasks initialize in **To Do (0%)** and transition through **In Progress (30%)**, **Under Review (60%)**, and **Done (100%)**, automatically updating overall project progress.
- **Direct Messaging & Notifications:** Role-scoped chat (`MessagingCenter.jsx`) and event-driven notifications (`NotificationCenter.jsx`) for bids, hires, milestone releases, messages, and verifications.
- **Global Search & PDF Invoicing:** Unified user-scoped search endpoint (`/api/search/`) and on-demand PDF invoice generation powered by **ReportLab** (`/api/payments/<pk>/invoice/` and `/api/contracts/<pk>/invoice/`) with pure-Python PDF fallback.

### 🛡️ Admin Governance Console
- **Project & Document Verification Queues:** Review client projects and their attached specification documents in synchronized approval/rejection queues (`ProjectDocumentVerification`). Only approved projects enter the marketplace feed and document queue.
- **Freelancer KYC Moderation:** Preview/download KYC documents and approve, reject (with reason), or delete submissions.
- **Platform Moderation & Catalog Management:** Suspend/reactivate user accounts, manage skill categories & skills, inspect active contracts, review platform escrow/payment ledgers, and view audit logs.

---

## 🧰 Technology Stack

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Frontend** | React (`^19.2.8`), React DOM, Create React App (`react-scripts`), JavaScript (ES6+), Tailwind CSS (`^3.4.17`), PostCSS, Autoprefixer, Lucide React (`^1.31.0`) |
| **Backend** | Python 3, Django (`>=5.0`), Django REST Framework (`>=3.14`), `django-cors-headers`, ReportLab (`>=4.0.0`), Pillow (`>=10.0.0`), WhiteNoise (`>=6.6.0`), Gunicorn (`>=21.2.0`) |
| **Database & Storage** | PostgreSQL (`psycopg2-binary`, `dj-database-url`), Local File Storage / Optional Cloudinary (`cloudinary`, `django-cloudinary-storage`) |
| **Hosting & Deployment** | Vercel (Frontend SPA & API rewrites), Render (Backend WSGI Service), Cloud PostgreSQL (via `DATABASE_URL`) |
| **Testing & QA** | Selenium WebDriver + Pytest (`selenium_tests/`), Postman & Newman CLI (`postman_tests/`), React Testing Library |

---

## 📸 Screenshots

### Client Workspace & Project Hub Preview
![FreeMatch AI Client Workspace Dashboard](frontend/public/dashboard-bg.png)

### Landing Page Visual Showcase
![FreeMatch AI Hero Illustration](frontend/public/ai_matching_hero.jpg)

---

## 📂 Project Structure

```text
FREEMATCH AI/
├── backend/
│   ├── api/
│   │   ├── migrations/        # Django schema & data migrations (0001 - 0023)
│   │   ├── admin.py           # Customized Django Admin console configuration
│   │   ├── auth_backend.py    # CaseInsensitiveModelBackend for email/username login
│   │   ├── hashers.py         # Tuned OptimizedPBKDF2PasswordHasher (250k iterations)
│   │   ├── models.py          # Core ORM models (Project, Contract, SprintTask, Payment, KYC, etc.)
│   │   ├── urls.py            # REST API URL routing (/api/...)
│   │   └── views.py           # API views, escrow workflows, ReportLab PDF invoicing & verification
│   ├── backend_project/
│   │   ├── settings.py        # Django, CORS, PostgreSQL (DATABASE_URL/local), Cloudinary & hashers
│   │   ├── urls.py            # Root URL dispatcher & media serving
│   │   └── wsgi.py            # WSGI entry point for Gunicorn
│   ├── build.sh               # Render build script (install, collectstatic, migrate, restore data)
│   ├── manage.py              # Django CLI utility
│   ├── real_project_data.json # Fixture data for restoring users, projects & contracts
│   ├── requirements.txt       # Python package dependencies
│   ├── restore_local_backup.py# Script to cleanly load fixture data into PostgreSQL
│   └── seed_data.py           # Initial sample data seeding script
├── frontend/
│   ├── public/                # Static HTML template, icons, background & hero images
│   ├── src/
│   │   ├── assets/            # Packaged UI visual assets
│   │   ├── components/
│   │   │   ├── dashboards/
│   │   │   │   ├── AdminDashboard.jsx       # Admin moderation, KYC & escrow console
│   │   │   │   ├── ClientDashboard.jsx      # Client hiring, projects, contracts & payments hub
│   │   │   │   └── FreelancerDashboard.jsx  # Freelancer job feed, bids, earnings & workspace
│   │   │   ├── KanbanBoard.jsx              # Interactive 4-stage Agile Sprint Task Board
│   │   │   ├── LandingPage.jsx              # Public landing page & FAQ portal
│   │   │   ├── Login.jsx                    # Multi-role Sign In, Register & Password Reset
│   │   │   ├── MessagingCenter.jsx          # Real-time user-to-user messaging center
│   │   │   ├── NotificationCenter.jsx       # Notification bell & activity feed
│   │   │   └── ...                          # Profile, Settings, Reviews, Earnings & KYC views
│   │   ├── services/api.js    # Centralized backend URL & API helper functions
│   │   ├── utils/             # Document PDF viewer, currency, date, avatar & validation helpers
│   │   └── App.js             # Application entry, session persistence & top-level routing
│   ├── .env.example           # Example environment variables for React frontend
│   ├── .env.production        # Production backend URL variables for Vercel builds
│   ├── package.json           # Node.js dependencies and npm scripts
│   ├── tailwind.config.js     # Tailwind CSS setup
│   └── vercel.json            # Vercel SPA routing and /api rewrite rules
├── postman_tests/             # Postman API test collection and environment config
├── selenium_tests/            # 25 end-to-end Selenium + Pytest UI test scripts
├── FreeMatch_AI_Postman_API_Test_Report.html # Exported Newman/Postman API test report
└── README.md                  # Project documentation
```

---

## ⚙️ Installation & Setup (Local Development)

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **Python** (3.10+ recommended) and **pip**
- **PostgreSQL** (running locally on port `5432`, or a cloud PostgreSQL connection string)

### 1. Clone the Repository
```bash
git clone https://github.com/Abhilash-KK/Free-Match-AI-Project.git
cd Free-Match-AI-Project
```

### 2. Configure PostgreSQL Database
By default, `backend/backend_project/settings.py` checks for a `DATABASE_URL` environment variable. If unset, it connects to a local PostgreSQL database with these credentials:
- **Database Name:** `freematch_db`
- **User:** `freematch_user`
- **Password:** `kannan`
- **Host / Port:** `localhost:5432`

Create the database and user locally (or export `DATABASE_URL` with your PostgreSQL URI):
```sql
CREATE USER freematch_user WITH PASSWORD 'kannan';
CREATE DATABASE freematch_db OWNER freematch_user;
GRANT ALL PRIVILEGES ON DATABASE freematch_db TO freematch_user;
```

### 3. Backend Setup (Django REST Framework)
```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Apply database migrations
python manage.py migrate

# (Optional) Load sample or project fixture data
python seed_data.py
# OR load full project fixture data:
# python restore_local_backup.py

# Start the backend server
python manage.py runserver
```
The Django API will now be running at `http://localhost:8000/api/` (health check: `http://localhost:8000/api/health/`).

### 4. Frontend Setup (React + Tailwind CSS)
Open a new terminal window in the repository root:
```bash
cd frontend

# Install npm packages
npm install

# Start the React development server
npm start
```
The frontend will launch at `http://localhost:3000` and automatically connect to `http://localhost:8000` when running on `localhost`.

### 5. Running Automated Tests (Optional)
- **Django System Check:**
  ```bash
  cd backend
  python manage.py check
  ```
- **Selenium E2E UI Tests** *(requires Chrome WebDriver and both frontend & backend servers running)*:
  ```bash
  cd selenium_tests
  pytest
  ```
- **API Tests:** Import `postman_tests/FreeMatch_AI_API_Tests.postman_collection.json` and `postman_tests/FreeMatch_AI_Environment.postman_environment.json` into Postman or run via Newman CLI.

---

## 👨‍💻 Author

**Abhilash K K**
- **GitHub:** [@Abhilash-KK](https://github.com/Abhilash-KK)
- **Email:** kkabhilash30@gmail.com
- **Repository:** [Free-Match-AI-Project](https://github.com/Abhilash-KK/Free-Match-AI-Project)
