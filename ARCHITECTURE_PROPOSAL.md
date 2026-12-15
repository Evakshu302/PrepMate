# PrepMate — Phase 1 Architecture Proposal

**Status:** Awaiting user approval  
**Phase:** Phase 1 — Product requirements and technical architecture  
**Date:** 2026-12-15  
**Project root:** `C:\Users\EVAKSHU PRATAP SINGH\OneDrive\Desktop\PrepMate`  
**Current repo state:** Empty (no commits). `.github/` contains unrelated template hooks.

---

## 1. Executive Summary

PrepMate is a full-stack interview and placement preparation platform (MERN stack: React + Vite frontend, Node.js + Express backend, MongoDB). This document captures the complete architecture proposal for Phase 1, including system design, database schema, API structure, external dependencies, security considerations, MVP scope, and an implementation plan aligned to the 18-phase roadmap.

No application code is written yet. Implementation begins only after this proposal is approved.

---

## 2. Product Vision (Recap)

A publicly deployable web app that helps college students, fresh graduates, and software engineering job seekers:
- Prepare for technical interviews
- Practice DSA problems
- Learn core CS subjects
- Explore company-specific preparation material
- Participate in mock interviews
- Monitor progress with analytics

---

## 3. High-Level System Architecture

### 3.1 Architecture Style

**Three-tier client-server architecture** (browser → REST API → MongoDB), stateless backend with JWT-based stateless authentication.

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENT LAYER (Browser)                   │
│  React 18 + Vite + Tailwind CSS                             │
│  React Router (SPA routing)                                 │
│  Axios (API client, request interceptors for auth)          │
│  React Hook Form + Zod/Yod (form validation)                │
│  Monaco Editor (code editor)                                │
│  Recharts (analytics dashboards)                            │
│  Framer Motion (subtle animations)                          │
└──────────────────┬──────────────────────────────────────────┘
                   │ HTTPS / JSON
└──────────────────┴──────────────────────────────────────────┐
│                    API LAYER (Node.js + Express)            │
│  JWT auth middleware, bcrypt password hashing               │
│  Centralized error handling                                 │
│  Rate limiting (express-rate-limit)                         │
│  CORS, helmet, mongo-sanitize                               │
│  Controllers → Services → Models (separation of concerns)   │
└──────────────────┬──────────────────────────────────────────┘
                   │ Mongoose (ODM)
└──────────────────┴──────────────────────────────────────────┐
│                    DATA LAYER (MongoDB)                     │
│  Collections: users, questions, submissions,                │
│  userProgress, bookmarks, subjects, mcqs, companies,        │
│  interviewExperiences, roadmaps, roadmapTasks,              │
│  mockInterviews, activities, notifications                  │
└─────────────────────────────────────────────────────────────┘
```

External service integrations:
- **Judge0** (or equivalent): secure code execution (sandboxed)
- **Cloudinary**: image/file uploads (profile pictures, interview screenshots)
- **Email service** (e.g., Resend/SendGrid/SMTP): verification, password reset, notifications
- **Optional AI API** (e.g., Anthropic/Claude): AI interview feedback, hint generation — post-MVP only

### 3.2 Directory Structure (proposed)

```
prepmate/
├── client/                      # React + Vite frontend
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   ├── api/                 # Axios instance + API client
│   │   ├── assets/
│   │   ├── components/          # Shared reusable UI components
│   │   │   ├── ui/              # Base UI (button, input, modal, card, badge)
│   │   │   ├── layout/          # Navbar, Sidebar, Footer, ProtectedRoute
│   │   │   ├── forms/           # Login, Register, ForgotPassword forms
│   │   │   └── common/          # Loader, EmptyState, ErrorState
│   │   ├── contexts/            # AuthContext, ThemeContext
│   │   ├── hooks/               # useAuth, useQuestions, useSubmissions...
│   │   ├── pages/               # Route page components
│   │   │   ├── auth/            # Login, Register, ForgotPassword, ResetPassword
│   │   │   ├── dashboard/       # Dashboard home
│   │   │   ├── dsa/             # Question list, question detail
│   │   │   ├── editor/          # Code editor + execution
│   │   │   ├── cs/              # Core CS subjects, MCQs
│   │   │   ├── companies/       # Company list, company detail
│   │   │   ├── roadmap/         # Roadmap list, roadmap detail
│   │   │   ├── progress/        # Progress tracking page
│   │   │   ├── bookmarks/       # Bookmark list
│   │   │   ├── mock/            # Mock interview
│   │   │   ├── admin/           # Admin dashboard
│   │   │   └── profile/         # User profile
│   │   ├── routes/              # React Router configuration
│   │   └── utils/               # Formatters, validators, constants
│   └── ...
├── server/                      # Node.js + Express backend
│   ├── src/
│   │   ├── config/              # DB connection, env config, cloudinary
│   │   ├── models/              # Mongoose schemas
│   │   ├── controllers/         # Request handlers (thin)
│   │   ├── services/            # Business logic (fat)
│   │   ├── routes/              # Express route definitions
│   │   ├── middleware/          # auth, errorHandler, validate, rateLimiter
│   │   ├── utils/               # jwt helpers, email sender, judge0 client
│   │   └── app.js               # Express app setup
│   ├── .env.example
│   ├── package.json
│   └── index.js                 # Entry point
├── .env.example                 # Root env template (no secrets committed)
├── .gitignore
├── README.md
└── package.json (optional workspace root)
```

### 3.3 Design Principles

1. **Separation of concerns:** Controllers handle HTTP, services contain business logic, models define data + validation.
2. **Stateless auth:** JWT in HttpOnly-only cookies (or Authorization header with secure storage). No sessions.
3. **No fake data:** All content (DSA questions, CS subjects, MCQs, companies) seeded from real, production-quality data — never placeholder/fake content.
4. **Security-first:** Helmet, CORS, rate limiting, input sanitization, bcrypt (salt ≥ 10), JWT secret from env only.
5. **Beginner-friendly:** Minimal abstraction layers, clear file naming, few comments but readable code.
6. **No unnecessary dependencies:** Only the stack listed in the project requirements.

---

## 4. Database Schema Design

MongoDB (Mongoose). Collections and relationships below. All schemas include `timestamps: true` (`createdAt`, `updatedAt`).

### 4.1 Users
Stores authentication + profile info.

| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| name | String | yes | | display name |
| email | String | yes | unique | lowercase, unique |
| password | String | yes | | bcrypt hash |
| role | Enum[user, admin] | yes | | default "user" |
| avatar | String | | | Cloudinary URL |
| skills | [String] | | | user self-declared skills |
| targetCompanies | [String] | | | companies user is prepping for |
| lastLoginAt | Date | | | |
| isEmailVerified | Boolean | | | default false |

Indexes: `email` (unique), `role`.

### 4.2 Topics (DSA topic taxonomy)
Hierarchical topic tree for DSA questions.

| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| name | String | yes | | e.g. "Arrays", "Trees" |
| slug | String | yes | unique | URL-friendly |
| description | String | | | |
| parentTopic | ObjectId → Topics | | | null for root topics |
| order | Number | | | display order |

Indexes: `slug` (unique), `parentTopic`.

### 4.3 Questions (DSA question bank)
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| title | String | yes | text | |
| slug | String | yes | unique | |
| description | String | yes | | problem statement (markdown-supported) |
| topic | ObjectId → Topics | yes | | |
| difficulty | Enum[easy, medium, hard] | yes | index | |
| companies | [String] | | | e.g. ["Amazon", "Google"] |
| tags | [String] | | | |
| constraints | String | | | |
| examples | Mixed | | | array of input/output examples |
| hints | [String] | | | |
| editorial | String | | | solution explanation |
| testCases | Mixed | | | hidden test cases for Judge0 |
| isActive | Boolean | | index | default true |
| createdBy | ObjectId → Users | | | admin who created |
| acceptedRate | Number | | | computed |

Indexes: `slug` (unique), `topic`, `difficulty`, text index on `title/description`.

### 4.4 Submissions
User code submissions with execution results.

| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| user | ObjectId → Users | yes | index | |
| question | ObjectId → Questions | yes | index | |
| language | String | yes | | e.g. "python", "cpp", "java", "javascript" |
| code | String | yes | | submitted source code |
| status | Enum[pending, accepted, wrong-answer, time-limit-exceeded, runtime-error, compile-error] | yes | index | |
| executionTime | Number | | | ms |
| memoryUsed | Number | | | KB |
| judge0Token | String | | | Judge0 submission token |
| testCasesPassed | Number | | | |
| totalTestCases | Number | | | |
| submittedAt | Date | | index | default now |

Indexes: `user`, `question`, `status`, `submittedAt`. Compound index: `{user: 1, question: 1}`.

### 4.5 UserProgress
Per-user progress per question/topic.

| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| user | ObjectId → Users | yes | index | |
| question | ObjectId → Questions | yes | index | |
| status | Enum[not-started, attempted, solved, bookmarked] | yes | | |
| solvedAt | Date | | | |
| attempts | Number | | | default 0 |
| bestSubmission | ObjectId → Submissions | | | |

Compound unique index: `{user: 1, question: 1}`.

### 4.6 Bookmarks
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| user | ObjectId → Users | yes | index | |
| itemType | Enum[question, topic, company, subject, roadmap] | yes | index | |
| itemId | ObjectId | yes | index | |
| createdAt | Date | | index | |

Compound unique index: `{user: 1, itemType: 1, itemId: 1}`.

### 4.7 Subjects (Core CS)
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| name | String | yes | | e.g. "Operating Systems" |
| slug | String | yes | unique | |
| description | String | | | |
| order | Number | | | |

Indexes: `slug` (unique), `order`.

### 4.8 MCQs
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| subject | ObjectId → Subjects | yes | index | |
| question | String | yes | | |
| options | [String] | yes | | exactly 4 |
| correctOptionIndex | Number | yes | | 0-3 |
| explanation | String | | | |
| difficulty | Enum[easy, medium, hard] | | | |

Indexes: `subject`, `difficulty`.

### 4.9 Companies
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| name | String | yes | unique | |
| slug | String | yes | unique | |
| description | String | | | |
| logo | String | | | Cloudinary URL |
| website | String | | | |
| isActive | Boolean | | index | default true |

Indexes: `slug` (unique), `isActive`.

### 4.10 InterviewExperiences
User-submitted or curated interview experiences.

| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| company | ObjectId → Companies | yes | index | |
| title | String | yes | | |
| role | String | | | e.g. "SDE Intern" |
| experience | String | yes | | full experience text |
| author | ObjectId → Users | | | anonymous if null |
| status | Enum[pending, approved, rejected] | yes | index | moderation |
| helpfulCount | Number | | | default 0 |
| createdAt | Date | | index | |

Indexes: `company`, `status`, `createdAt`.

### 4.11 Roadmaps
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| title | String | yes | | e.g. "DSA for Placements" |
| slug | String | yes | unique | |
| description | String | | | |
| isPublic | Boolean | | index | default true |
| createdBy | ObjectId → Users | | | admin |
| order | Number | | | |

Indexes: `slug` (unique), `isPublic`.

### 4.12 RoadmapTasks
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| roadmap | ObjectId → Roadmaps | yes | index | |
| title | String | yes | | e.g. "Complete Arrays" |
| type | Enum[topic, question, subject, mcq] | yes | index | |
| itemId | ObjectId | yes | | references topic/question/subject/mcq |
| order | Number | | | position in roadmap |
| isRequired | Boolean | | | default true |

Indexes: `roadmap`, `order`. Compound unique: `{roadmap: 1, order: 1}`.

### 4.13 MockInterviews
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| user | ObjectId → Users | yes | index | |
| interviewer | ObjectId → Users | | | null for AI/automated |
| status | Enum[scheduled, completed, cancelled] | yes | index | |
| scheduledAt | Date | | index | |
| duration | Number | | | minutes |
| feedback | String | | | post-interview notes |
| rating | Number | | | 1-5 |
| createdAt | Date | | index | |

Indexes: `user`, `status`, `scheduledAt`.

### 4.14 Activities
Activity feed (events for dashboard/recent activity).

| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| user | ObjectId → Users | yes | index | |
| type | Enum[solved, bookmarked, roadmap-completed, mock-completed, badge-earned] | yes | index | |
| referenceId | ObjectId | | | links to question/roadmap/etc |
| metadata | Mixed | | | extra context |
| createdAt | Date | | index | |

Indexes: `user`, `createdAt`.

### 4.15 Notifications
| Field | Type | Required | Index | Notes |
|-------|------|----------|-------|-------|
| user | ObjectId → Users | yes | index | |
| title | String | yes | | |
| message | String | yes | | |
| type | Enum[info, success, warning, error] | | | default info |
| isRead | Boolean | | index | default false |
| link | String | | | deep link to page |
| createdAt | Date | | index | |

Indexes: `user`, `isRead`, `createdAt`.

### 4.16 Relationship Summary (justification)

- **Users → Submissions / UserProgress / Bookmarks / MockInterviews / Activities / Notifications:** 1:N ownership. User owns their activity.
- **Topics → Questions:** 1:N. Questions belong to a topic; topics can nest (parentTopic).
- **Questions → Submissions / UserProgress:** 1:N. A question can have many submissions/progress records across users.
- **Subjects → MCQs:** 1:N.
- **Companies → InterviewExperiences:** 1:N.
- **Roadmaps → RoadmapTasks:** 1:N. RoadmapTasks polymorphically reference topic/question/subject/mcq via `type` + `itemId` (Mongoose `refPath` or manual type field).

**Why Mongoose:** ODM gives schema validation, middleware (pre-save password hashing), and clean relationships while keeping MongoDB's flexibility.

---

## 5. API Module Definitions

REST conventions: `GET` list/read, `POST` create, `PUT/PATCH` update, `DELETE` remove. Base path `/api/v1`.

| Module | Base Route | Key Endpoints | Auth | Role |
|--------|-----------|---------------|------|------|
| Auth | `/api/v1/auth` | `POST /register`, `POST /login`, `POST /logout`, `POST /forgot-password`, `POST /reset-password`, `GET /me` | Some public | Public/user |
| Users | `/api/v1/users` | `GET /me`, `PUT /me`, `GET /:id` (public profile) | User | User/admin |
| Topics | `/api/v1/topics` | `GET /`, `GET /:slug`, `POST /`, `PUT /:id`, `DELETE /:id` | GET public; mutations admin | Admin |
| Questions | `/api/v1/questions` | `GET /` (list + filter + paginate), `GET /:slug`, `POST /`, `PUT /:id`, `DELETE /:id` | GET public; mutations admin | Admin |
| Submissions | `/api/v1/submissions` | `POST /` (submit code → Judge0), `GET /:id`, `GET /` (my submissions), `GET /:questionId/history` | User | User |
| UserProgress | `/api/v1/progress` | `GET /` (my progress), `PUT /:questionId` (mark solved/attempted), `GET /stats` | User | User |
| Subjects | `/api/v1/subjects` | `GET /`, `GET /:slug`, `POST /`, `PUT /:id`, `DELETE /:id` | GET public; mutations admin | Admin |
| MCQs | `/api/v1/mcqs` | `GET /` (by subject), `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` | GET public; mutations admin | Admin |
| Companies | `/api/v1/companies` | `GET /`, `GET /:slug`, `POST /`, `PUT /:id`, `DELETE /:id` | GET public; mutations admin | Admin |
| InterviewExperiences | `/api/v1/experiences` | `GET /` (by company), `POST /`, `PUT /:id`, `DELETE /:id`, `POST /:id/approve` (admin) | User | User/admin |
| Roadmaps | `/api/v1/roadmaps` | `GET /`, `GET /:slug`, `POST /`, `PUT /:id`, `DELETE /:id` | GET public; mutations admin | Admin |
| RoadmapTasks | `/api/v1/roadmap-tasks` | `GET /:roadmapId`, `POST /`, `PUT /:id`, `DELETE /:id` | User | User/admin |
| Bookmarks | `/api/v1/bookmarks` | `GET /` (my bookmarks), `POST /`, `DELETE /:id` | User | User |
| MockInterviews | `/api/v1/mock-interviews` | `POST /` (schedule), `GET /` (my interviews), `PUT /:id` (feedback/rating) | User | User |
| Activities | `/api/v1/activities` | `GET /` (my feed) | User | User |
| Notifications | `/api/v1/notifications` | `GET /` (my notifications), `PATCH /:id/read`, `PATCH /read-all` | User | User |
| Admin | `/api/v1/admin` | `GET /dashboard-stats`, `GET /users`, `GET /submissions`, `POST /seed` (dev only) | Admin | Admin |
| Code Execution | `/api/v1/execute` | `POST /run` (proxy to Judge0), `POST /submit` | User | User |

### 5.1 Request/Response Shape

Every API response follows a consistent envelope:

```json
{
  "success": boolean,
  "data": any,
  "message": string,
  "error": string | null
}
```

Error responses include a `statusCode` and, for validation errors, a `details` array.

### 5.2 Pagination & Filtering

List endpoints support: `page`, `limit`, `sort`, `search`, plus domain-specific filters (e.g., `difficulty`, `topic`, `company`). Default limit 20, max 100.

### 5.3 Ownership & Authorization Rules

- Public: list/read questions, topics, subjects, companies, roadmaps, experiences (approved only).
- Authenticated user: own submissions, progress, bookmarks, mock interviews, activities, notifications, profile.
- Admin: create/update/delete reference data (topics, questions, subjects, mcqs, companies, roadmaps), moderate experiences, view all users/submissions, admin stats.
- Ownership check: `req.user.id === resource.userId` or `req.user.role === 'admin'`.

---

## 6. External Service Dependencies

| Service | Purpose | Env Vars Needed | Notes |
|---------|---------|-----------------|-------|
| MongoDB (Atlas or local) | Primary database | `MONGO_URI` | Connection pooling, indexes |
| Judge0 CE/SaaS | Secure sandboxed code execution | `JUDGE0_API_URL`, `JUDGE0_API_KEY` | Alternatives: Piston, local Docker sandbox (post-MVP) |
| Cloudinary | Image uploads (avatars, company logos) | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Signed uploads; frontend never sees secret |
| Email (SMTP / Resend / SendGrid) | Verification, password reset, notifications | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Template-based emails |
| AI API (Anthropic) | Optional: hints, interview feedback (post-MVP) | `AI_API_KEY` | Not used in MVP; gated behind feature flag |

All secrets live in `.env` (never committed). `.env.example` committed with placeholder keys.

---

## 7. Security Considerations

| Concern | Mitigation |
|---------|------------|
| Password storage | bcrypt with salt ≥ 10; never store plaintext |
| Auth | JWT signed with strong secret (`JWT_SECRET` env); short access-token expiry (15 min); optional refresh tokens in HttpOnly cookies |
| Route protection | Express middleware verifies JWT; role-based guards for admin |
| Input validation | Zod/Yup schemas on every request body/query |
| NoSQL injection | `express-mongo-sanitize` + Mongoose casting |
| XSS | Helmet CSP; sanitize user-generated content (interview experiences, problem statements) |
| CSRF | SameSite=Strict cookies if cookie-based auth; double-submit token for stateless |
| Rate limiting | `express-rate-limit` on auth (5 req/min), submissions (30 req/min), general API (100 req/min) |
| CORS | Restricted to frontend origin(s) from env |
| Code execution | Proxy through backend to Judge0; never expose Judge0 key to frontend; sandboxed execution, timeout/memory limits |
| Secrets | `.env` in `.gitignore`; `.env.example` only with placeholders |
| Error handling | Centralized error middleware; no stack traces leaked to client in production |

---

## 8. MVP Scope (First Releasable Version)

Per the MVP strategy, Phase 1–~Phase 11 deliverables:

| Module | MVP Included | Deferred (Post-MVP) |
|--------|--------------|---------------------|
| Authentication | Register, login, logout, password reset, JWT auth, protected routes | OAuth (Google/GitHub), email verification, 2FA |
| User Dashboard | Stats (solved count, streaks), recent activity, quick links | AI-generated insights, personalized recommendations |
| DSA Question Bank | CRUD (admin), list/filter/paginate, difficulty, topics, search | Video editorials, discussion forum, user-submitted questions |
| Code Editor + Execution | Monaco Editor, language selection, Judge0 execution, verdict display | Custom test cases, pairwise comparison, execution history charts |
| Core CS Preparation | Subjects list, MCQs with answers + explanations | Notes/articles, flashcards, spaced repetition |
| Company Preparation | Company list, company-specific questions, interview experiences (approved) | Company filters by role/location, referral network |
| Bookmarks | Bookmark questions/topics/companies/roadmaps, view bookmarks | Bookmark folders/tags, sharing |
| Progress Tracking | Per-question status (attempted/solved), basic stats, solved heatmap | Advanced analytics, skill radar charts, time-tracking |
| Roadmaps | Predefined roadmaps, task checklist, mark tasks complete | Custom roadmap builder, roadmap sharing |
| Mock Interviews | Scheduling, status, basic feedback text | Video/audio integration, AI interviewer, peer matching |
| Admin Dashboard | User management, question/subject/company CRUD, submission stats | Content moderation queue, email campaigns |
| Notifications | In-app notifications (unread/read), email for password reset | Push notifications, real-time WebSocket |

**Not in MVP:** AI features, real-time WebSocket, video interviews, OAuth, discussion forums, mobile app.

---

## 9. Missing Requirements / Identified Risks

| Item | Assessment | Recommended Handling |
|------|------------|----------------------|
| Code execution security | Judge0 key must never reach frontend; sandbox escape risk | Proxy all execution via backend; enforce time/memory limits; consider local Docker sandbox as fallback |
| User-generated content (interview experiences) | XSS/spam risk | Moderation queue (pending → approved), sanitize HTML |
| No "admin seeding" specified | Who creates initial questions/subjects/companies? | Admin seed script (dev only), admin creates content via API |
| No email provider chosen | SMTP vs Resend vs SendGrid | Decide at Phase 4 (auth implementation); support any SMTP via env |
| No Judge0 alternative specified | If Judge0 unavailable, execution falls back | Abstract execution behind a service interface so Piston/local Docker can be swapped in |
| Progress analytics definitions | "Streak", "skill strength" not precisely defined | Define metrics during Phase 6/13 implementation |
| Roadmap content source | Who creates roadmap tasks? | Admin-created seed roadmaps; user tasks reference existing questions/subjects |

---

## 10. Implementation Plan (Phased)

Work one phase at a time, per working rules. No code until approval of this document.

| Phase | Focus | Deliverables |
|-------|-------|--------------|
| 1 | Requirements & architecture | This document (ARCHITECTURE_PROPOSAL.md), approved |
| 2 | UI/UX design system | Tailwind config, color palette, typography, base UI components (button, input, card, modal, badge), light/dark theme |
| 3 | Frontend setup & routing | Vite + React app, React Router routes, protected route wrapper, Axios client, layout (Navbar/Sidebar) |
| 4 | Authentication & authorization | Register/login/password reset, JWT + bcrypt, AuthContext, protected frontend routes |
| 5 | Database models & backend API foundation | Mongoose models (users, topics, questions, etc.), centralized error handling, validation middleware, rate limiting, CORS |
| 6 | Dashboard | Dashboard page, stats cards, recent activity, progress summary |
| 7 | DSA question bank | Question list, filter by difficulty/topic, search, question detail page |
| 8 | Code editor & execution | Monaco Editor, language picker, Judge0 integration, run/submit, verdict display |
| 9 | Core CS preparation | Subjects, MCQ list, MCQ detail with explanation |
| 10 | Company preparation | Company list, company detail, questions by company, interview experiences |
| 11 | Bookmarks & progress tracking | Bookmark toggle, bookmark list, per-question progress, solved stats |
| 12 | Preparation roadmaps | Roadmap list, roadmap detail with task checklist, mark complete |
| 13 | Analytics | Charts (Recharts): solved by difficulty, activity heatmap, topic-wise progress |
| 14 | Mock interviews | Schedule mock, status tracking, feedback form |
| 15 | Admin dashboard | Admin stats, user management, content CRUD, submission review |
| 16 | Notifications | In-app notification list, mark read, email notifications |
| 17 | Testing, security & optimization | Unit/integration tests, security audit, performance tuning, production build |
| 18 | Production deployment | Deploy frontend (Vercel/Netlify) + backend (Render/Railway/AWS), MongoDB Atlas, env config, CI/CD |

Each phase ends with: working functionality, tested manually, README updated. No phase begins until the prior one is complete and approved.

---

## 11. Definition of Done (per phase)

- Code committed to `main` (or feature branch merged via PR)
- Feature works end-to-end in the running app (not just unit-tested)
- No fake data / non-functional buttons
- Responsive layout checked on mobile + desktop
- Light/dark theme consistent
- Errors and empty states handled
- No hardcoded secrets

---

## 12. Next Step

Once you review and approve this architecture proposal, I will:

1. Initialize the git repo with the project structure (`.gitignore`, `README.md`, `package.json` files, `.env.example`)
2. Begin **Phase 2: UI/UX design system**

Please review the proposal and let me know:
- Any changes to the schema, API routes, or module responsibilities
- Your preferred email provider and code execution service (Judge0 vs alternative)
- Whether to proceed with Phase 2
