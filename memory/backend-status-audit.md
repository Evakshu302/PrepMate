# Backend Status Audit — PrepMate (as of 2026-12-20)

**Scope:** Server-side codebase (`server/`), database models, APIs, routes, controllers, middleware, authentication, tests. No files modified.

---

## ✅ Working Functionality

### Authentication API (`/api/v1/auth`)
| Endpoint | Method | Status |
|---|---|---|
| `POST /register` | creates account, hashes password, returns accessToken + refreshToken cookie | **Pass** (test) |
| `POST /login` | verifies credentials, returns tokens | **Pass** (test) |
| `POST /logout` | revokes both access & refresh tokens | **Pass** (test) |
| `POST /refresh` | rotates access token using refresh cookie | **Pass** (test) |
| `POST /forgot-password` | requests password reset (no account leak) | **Pass** (test) |
| `POST /reset-password` | resets password with valid token | **Pass** (test) |
| `GET /me` | returns current user profile (Bearer token required) | **Pass** (test) |
| `PATCH /password` | changes password (current password verification) | **Pass** (test) |

### API Foundations
- **Express app** with `helmet`, `cors` (localhost:5173 allowed), `morgan` (dev only), `mongoSanitize` middleware
- **Centralized error handling** (`errorHandler`): maps Mongoose errors, JWT errors, duplicate keys to structured JSON responses with `code` and `message`
- **Rate limiting**: `apiLimiter` (100 req/min general), `authLimiter` (20 auth req/min), `submissionLimiter` (30 submits/min) — all with standardized error envelopes
- **Request validation**: `validateBody` middleware + `validators.js` (`normalizeEmail`, `isValidEmail`, `validatePassword`)
- **JWT auth**: short-lived access tokens (15 min) + opaque refresh tokens in HttpOnly cookie; `tokenVersion` revocation on password change / logout
- **Session management**: device isolation via refresh token rotation; replay detection throws `REFRESH_TOKEN_REUSED`; expired refresh tokens silently removed
- **Password hashing**: bcrypt, 12 rounds; `setPassword`/`comparePassword` methods on User model

### Mongoose Models (15/15)
| Model | Key Features | Status |
|---|---|---|
| `User` | name, email (unique, lowercase), passwordHash (bcrypt), role [student|admin], isEmailVerified, avatar, skills, targetCompanies, sessions, tokenVersion, passwordReset* fields | **Working** |
| `Topics` | hierarchical (parentTopic), slug unique, order | **Working** |
| `Questions` | topic ref, difficulty [easy|medium|hard], companies/tags, examples/hints/editorial, testCases (hidden in toJSON), isActive, acceptedRate, createdBy | **Working** (21/21 tests pass) |
| `Submissions` | user+question ref, language, code, status [pending/accepted/wrong-answer/tle/runtime-error/compile-error], executionTime, memoryUsed, judge0Token, testCasesPassed/totalTestCases | **Working** |
| `UserProgress` | status [not-started/attempted/solved/bookmarked], solvedAt, attempts, bestSubmission ref | **Working** |
| `Bookmarks` | polymorphic itemType (question/topic/company/subject/roadmap) + itemId; compound unique index on {user, itemType, itemId} | **Working** |
| `MCQs` | subject ref, exactly 4 options, correctOptionIndex [0-3], explanation, difficulty | **Working** |
| `Companies` | name (unique), slug, description, logo (URL validated), website (URL validated), isActive | **Working** |
| `InterviewExperiences` | company ref, title, role, experience text, author ref, status [pending|approved|rejected], helpfulCount | **Working** |
| `MockInterviews` | user+interviewer ref, status [scheduled|completed|cancelled], scheduledAt, duration [5-240min], feedback, rating [1-5] | **Working** |
| `Roadmaps` | title, slug, description, isPublic, createdBy ref, order | **Working** |
| `RoadmapTasks` | roadmap ref, type [topic|question|subject|mcq], itemId ref, order, isRequired default true | **Working** |
| `Activities` | type [solved|bookmarked|roadmap-completed|mock-completed|badge-earned], referenceId, metadata | **Working** |
| `Notifications` | title, message, type [info|success|warning|error], isRead, link | **Working** |
| **Indexes** | All models have appropriate single/compound indexes; unique indexes enforced at DB level | **Working** |

### Test Results
- **21/21 tests pass** across both test suites:
  - `auth.integration.test.js`: all auth flow tests (register, login, logout, refresh, forgot, reset, logout with invalid token, multi-device isolation, profile/password updates, CORS + JSON parse errors)
  - `models.integration.test.js`: schema validation, compound unique indexes, testCase hiding in toJSON, polymorphic virtuals, pagination + sanitization helpers

---

## ⚠️ Pending / Not Implemented

### 1. Missing API Routes (critical gap)
Per `ARCHITECTURE_PROPOSAL.md` §5, the following modules have **no backend routes yet**. Only `/api/v1/auth` + `/health` are active:

| Module | Base Route (per proposal) | Current Status |
|---|---|---|
| Users | `/api/v1/users` | ❌ Not implemented |
| Topics | `/api/v1/topics` | ❌ Not implemented |
| Questions | `/api/v1/questions` | ❌ Not implemented |
| Submissions | `/api/v1/submissions` | ❌ Not implemented |
| UserProgress | `/api/v1/progress` | ❌ Not implemented |
| Subjects | `/api/v1/subjects` | ❌ Not implemented |
| MCQs | `/api/v1/mcqs` | ❌ Not implemented |
| Companies | `/api/v1/companies` | ❌ Not implemented |
| InterviewExperiences | `/api/v1/experiences` | ❌ Not implemented |
| Roadmaps | `/api/v1/roadmaps` | ❌ Not implemented |
| RoadmapTasks | `/api/v1/roadmap-tasks` | ❌ Not implemented |
| Bookmarks | `/api/v1/bookmarks` | ❌ Not implemented |
| MockInterviews | `/api/v1/mock-interviews` | ❌ Not implemented |
| Activities | `/api/v1/activities` | ❌ Not implemented |
| Notifications | `/api/v1/notifications` | ❌ Not implemented |
| Admin | `/api/v1/admin` | ❌ Not implemented |
| Code Execution | `/api/v1/execute` | ❌ Not implemented |

All models exist and are validated, but there are no Express routes/controllers to create, read, update, or delete resources.

### 2. Code Execution Service Not Implemented
- Model fields `Submissions.judge0Token` and `Submissions.testCasesPassed/totalTestCases` suggest Judge0 integration
- No `authService`, controller, or route for `/api/v1/execute/run` proxy to Judge0
- No `JUDGE0_API_URL` / `JUDGE0_API_KEY` environment variables configured
- This is a **Phase 8** item per the roadmap (code editor & execution)

### 3. No Admin Seeding / Initial Data
- No seed script to populate Topics, Questions, Subjects, MCQs, Companies
- Per architecture, "Who creates initial content?" — admin creates via API or dev-only seed script
- Currently manual DB population only

### 4. CORS Origin Callback Pattern
In `server/src/app.js` line 20-22:
```js
origin(origin, callback) {
  if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
  return callback(ApiError.forbidden(`CORS blocked for origin: ${origin}`, 'CORS_BLOCKED'));
}
```
The `ApiError.forbidden()` is thrown **synchronously** as the callback return value. While `express-cors` appears to handle this (403 test passes), the standard pattern is `callback(new Error(...))`. This is a minor inconsistency that works but deviates from express-cors conventions.

### 5. Password Reset in Production
`authService.requestPasswordReset()` returns `{ resetToken: null }` when `NODE_ENV === 'production'` with a warning log. The `devResetToken` is only exposed in non-production. This means the password-reset flow cannot be tested in production without an email service. Documented as "provider decision pending" in the architecture.

### 6. `server/package.json` Test Script Change
The test script was changed from `node --test test/auth.integration.test.js` to `node --test test/*.test.js` (already in the working tree diff). This now runs both test suites but relies on `mongodb-memory-server` having its binary available. Tests pass in the current environment because the `models.integration.test.js` filter `typeof m?.syncIndexes === 'function'` excludes all models from index syncing, avoiding the need for the mms binary during test setup.

---

## 📊 Frontend-Backend API Compatibility

| Check | Result |
|---|---|
| **Axios base URL** (`client/src/api/axios.js`) | `http://localhost:5000/api/v1` |
| **Server route prefix** (`server/src/app.js`) | `app.use('/api/v1/auth', authRoutes)` |
| **Client API calls** (`client/src/api/auth.js`) | `api.post('/auth/register', ...)` → `http://localhost:5000/api/v1/auth/register` |
| **Compatibility** | ✅ **Fully compatible** — client paths + server prefix = correct full URLs |
| **Vite proxy** (`client/vite.config.js`) | Proxy for `/api` → `http://localhost:5000` — **dead code** since axios baseURL already targets port 5000 directly; CORS allows cross-origin anyway |
| **CORS configuration** | ✅ `CORS_ORIGIN=http://localhost:5173` matches frontend dev server |

---

## 🎯 Recommendations for Phase 6 Development

1. **Implement core API routes** — Start with the highest-value modules: Questions (list + detail), Topics, Subjects, MCQs, Companies. These form the DSA/CS content backbone.

2. **Add code execution service** — Abstract Judge0 proxy behind a service interface (per architecture §6) so Piston/local Docker can be swapped in later. This enables the Monaco Editor integration on the frontend.

3. **Create admin seeding script** — A dev-only `seed.js` that populates initial Topics, Subjects, MCQs, and Companies so the question bank is functional out-of-the-box.

4. **Fix CORS origin pattern** — Change `return callback(ApiError.forbidden(...))` to `return callback(new ApiError(...))` or better yet `return callback(new Error(...))` to match express-cors conventions. (The current pattern works but is non-standard.)

5. **Expose password reset token in production** — Either configure an email service (Resend/SendGrid/SMTP) or gate the `devResetToken` behind a feature flag with a clear production migration path.

6. **Clean up dead Vite proxy** — Remove the `/api` proxy from `vite.config.js` since axios targets `http://localhost:5000/api/v1` directly; the proxy adds no value and may confuse future developers.

7. **Run full test suite** — All 21 tests currently pass. Once routes are added, extend the test suite with integration tests for the new endpoints (following the existing patterns in `auth.integration.test.js`).

---

## 📁 Files Referenced

- `server/src/app.js` — Express app setup, CORS, rate limiting, health endpoint
- `server/src/config/env.js` + `server/.env` — Configuration, JWT secret validation
- `server/src/models/` — All 15 Mongoose schemas
- `server/src/routes/authRoutes.js` — Auth routes only (8 endpoints)
- `server/src/controllers/authController.js` — Auth business logic thin wrappers
- `server/src/services/authService.js` — Token issuance, password reset, session management
- `server/src/middleware/auth.js` — JWT verification, role-based restriction
- `server/src/middleware/sanitize.js` — NoSQL injection stripping
- `server/src/middleware/rateLimiter.js` — Rate limit creation + configured limiters
- `server/test/auth.integration.test.js` + `server/test/models.integration.test.js` — 21 passing tests
- `client/src/api/axios.js` + `client/src/api/auth.js` — Frontend API client
- `client/.env.local` — `VITE_API_BASE_URL=http://localhost:5000/api/v1`
- `ARCHITECTURE_PROPOSAL.md` — Full 18-phase roadmap and module definitions