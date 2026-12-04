# SafeSpeak system manual

SafeSpeak is the College of Computing Studies (CCS) concern portal. Students submit and track concerns, coordinators manage the queue, assigned personnel handle cases, and administrators manage accounts and system configuration. This manual describes the application in the repository as of December 3, 2026. The [Word user manual](USER_MANUAL.docx) provides a shorter screen-by-screen orientation.

## Contents

1. [System architecture](#1-system-architecture)
2. [Roles and access](#2-roles-and-access)
3. [Account and shared workflows](#3-account-and-shared-workflows)
4. [Student workflows](#4-student-workflows)
5. [Case handling and referrals](#5-case-handling-and-referrals)
6. [Administrative workflows](#6-administrative-workflows)
7. [HTTP API](#7-http-api)
8. [Database and storage](#8-database-and-storage)
9. [Security and data handling](#9-security-and-data-handling)
10. [Installation and deployment](#10-installation-and-deployment)
11. [Backups and recovery](#11-backups-and-recovery)
12. [Testing and troubleshooting](#12-testing-and-troubleshooting)

## 1. System architecture

The React single-page application sends same-origin requests to `/api/v1`. Vite forwards `/api` to Express in development. In a hosted installation, an HTTPS reverse proxy serves the frontend build and forwards `/api` to Express. Express validates requests, checks the session and record access, calls the relevant service, and uses PostgreSQL for persistent records. The backend stores uploaded file bytes in a private filesystem directory.

~~~mermaid
flowchart LR
    Browser["Browser<br/>React workspace and local drafts"]
    Proxy["Vite development proxy<br/>or hosted HTTPS reverse proxy"]
    API["Node.js and Express<br/>session, validation, routes and services"]
    DB[("PostgreSQL<br/>application records")]
    Files[("Private upload directory<br/>attachment files")]
    Browser -->|"Same-origin /api/v1"| Proxy
    Proxy --> API
    API --> DB
    API --> Files
~~~

| Area | Implementation and entry points |
| --- | --- |
| Frontend | React 19, React Router 7, Vite 8, Tailwind CSS 4, Axios, and Lucide icons. [App routing](../frontend/src/App.jsx) mounts session and notification providers and routes to the three dashboards. |
| Workspaces | `/dashboard/student`, `/dashboard/personnel`, and `/dashboard/admin`. The coordinator uses the personnel dashboard. `/login` and `/register` are the signed-out screens. Dashboards use query parameters such as `concern`, `referral`, `profile`, and `notifications` where supported. |
| Frontend state | [AccountGate](../frontend/src/app/AccountGate.jsx) checks the authenticated role. [AuthProvider](../frontend/src/context/AuthProvider.jsx) maintains the session view, [API client](../frontend/src/services/api.js) wraps Axios, and [useApiList](../frontend/src/hooks/useApiList.js) loads module data and supports reloads. |
| Backend | Node.js ES modules, Express 5, `pg` 8, Zod 4, Multer 2, bcryptjs, jsonwebtoken, Helmet, CORS, and express-rate-limit. [server.js](../backend/server.js) verifies database connectivity and starts the HTTP listener. [app.js](../backend/app.js) mounts the routers. |
| Request processing | `backend/routes/` defines endpoint contracts. `backend/middleware/` provides session, origin, role, validation, and error handling. `backend/services/` contains permissions and persistence for each domain. |
| Persistence | PostgreSQL 18 is the repository setup target. The connection pool allows up to 10 connections per process with a five-second connection timeout. SQL in `backend/database/` defines the schema and runtime grants. Uploaded file metadata refers to files in `UPLOAD_DIR`. |
| Dependency versions | The committed lockfiles record the installable versions and transitive dependencies. [Backend lockfile](../backend/package-lock.json) and [frontend lockfile](../frontend/package-lock.json). |

## 2. Roles and access

| Role | Case access | Responsibilities |
| --- | --- | --- |
| Student | Own concerns, own case attachments, public replies, and public status history | Submit a concern, save drafts locally, track the reference, reply while the case is open, and read outcomes. |
| Personnel | Cases with their own current assignment, plus referral records they requested | Handle assigned cases, start work, reply to the student, request a handoff, and resolve cases. |
| Coordinator | All concern records, attachments, personnel history, and referral records | Review intake, assign or reassign, correct categories, reject unassigned intake, review referrals, and close resolved cases. Starting or resolving a case requires holding its current assignment. |
| Admin | Aggregate reports and allowed audit events | Manage users, personnel eligibility, coordinator permission, categories, FAQs, and portal settings. Case details, attachments, messaging, and case actions require the applicable student or personnel permissions. |

The database roles for users are `student`, `personnel`, and `admin`. Coordinator is the `is_intake_coordinator` flag on an active personnel account. A category grant makes personnel eligible to receive an assignment in that active category. Case visibility is based on ownership, current assignment, or coordinator permission. Existing case access follows the current assignment until that assignment ends. [Access rules](../backend/services/user-access.js), [concern workflow](../backend/services/concern-workflow.js), and [attachment authorization](../backend/routes/concerns.js).

## 3. Account and shared workflows

### Registration, sign-in, and sign-out

1. In the standard provisioned workflow, ask an administrator for an account and sign in with its email and password.
2. In a loopback development installation with test registration enabled, open `/register` and choose Student, Personnel, or Admin. Use fictional details for testing. Registration returns the new account to the sign-in flow.
3. Enter a first name, last name, optional single-letter middle initial, valid email, and a password of 12 or more characters and at most 72 UTF-8 bytes. Students also supply BSIT or BSCS, student number in the form `234-12345M`, year level 1–4, and section.
4. Open the account menu and choose **Sign out** to revoke the current session. Sign in again if access changes revoke existing sessions or if the eight-hour session expires.

Emails are trimmed, lowercased, and unique regardless of case. Non-null student numbers are unique and are normalized to uppercase at entry. SafeSpeak starts with zero accounts. Hosted registration is closed by configuration, and the repository has no end-user password reset or change-password flow. [Account routes](../backend/routes/auth.js), [account storage](../backend/services/accounts.js), and [admin user routes](../backend/routes/users.js).

### Profile

Open the account menu, select **Profile**, and save changes to your full name or email. Enter your current password when changing your email. Student details, account status, role, and category eligibility are maintained in **Users & access**. Changes to name or email create a `profile.updated` audit event. [Profile service](../backend/services/profile.js).

### Help desk and notifications

- Open **Help desk & FAQ** from the student or personnel workspace to search published answers and view the configured contact email, office hours, and support message.
- Open the bell to see recent updates and the unread count. Use **View all notifications** for the full list, filter for unread items, or mark items as read. Opening a linked notification checks current access to the target before marking it as read.
- Notifications are stored in PostgreSQL and delivered in-app. The frontend refreshes on focus or return to the tab and polls every 30 seconds while the tab is visible. The bell fetches five recent items. Notifications whose targets are no longer accessible show a generic message without a record link.
- Active coordinators receive supported concern and referral events except their own actions. Submitting a new concern alerts coordinators. Later transitions can alert the student and current handler, and public replies alert relevant recipients. Referral decisions notify the requester when eligible. On approval, the student and new handler can also receive a case-linked update. Recipients never include the actor. Internal notes and category corrections do not generate standalone notifications. A category correction can generate a referral cancellation notification if it cancels a pending referral.

[Help Desk](../frontend/src/pages/shared/HelpDesk.jsx), [notification provider](../frontend/src/context/NotificationProvider.jsx), and [notification service](../backend/services/notifications.js).

## 4. Student workflows

### Submit a concern

1. Go to **Submit a concern** and enter a title of up to 200 characters, an active category, and a description of up to 5,000 characters. Choose **Use my real name** or **Submit anonymously**. For anonymous cases, coordinators and handlers see **Anonymous student** on the case and its replies, and the app shows them generic attachment names. The account stays linked for tracking and administrator audit logs. Students should check their text and attachments for identifying details before submitting.
   For the **Faculty** category, **Faculty member (optional)** lists active Personnel accounts with Faculty eligibility. Selecting a name records it in the concern description. The coordinator assigns the concern separately.
2. Attach up to three optional PDF, JPEG, or PNG files, each up to 5 MiB (5,242,880 bytes, displayed as 5 MB). For JPEG, use `.jpg` or `.jpeg`.
3. Choose **Submit concern** and **Confirm submission**. Keep the receipt reference and open **View concern** to track the case. PostgreSQL generates a reference such as `SS-2026-000001`. The initial status is **Submitted** and the case has no handler until assigned.
4. If the response is interrupted, retry the same submission from the form. The server uses the student ID, the form's UUID, and a SHA-256 fingerprint of normalized form fields and the ordered files. An exact retry returns the original receipt. Reusing the UUID with changed content produces a conflict.

When intake is paused, the form displays the administrator's explanation. The server blocks new submissions while still accepting exact retries of records already created. Existing case access and browser drafts remain available. [Submission screen](../frontend/src/pages/student/SubmitConcern.jsx) and [submission service](../backend/services/concerns.js).

### Save drafts and follow a case

- Choose **Save draft** for unfinished work. **Saved drafts in this browser** lets you reopen or discard a draft. Drafts store title, category ID, description, identity choice, identifiers, version, and timestamp in local storage scoped to the signed-in account. Files must be selected again after reopening. Drafts stay with that browser profile and do not sync across devices. Browser storage can remain after sign-out, so discard sensitive drafts on a shared device if you no longer need them.
- Open **My concerns**, filter or search by reference or title, and select **Details**. The details page shows the submitted content, handler name when present, attachments, public status timeline, conversation, and any resolution summary. A rejection reason appears in the history.
- Use the conversation to reply while the case is submitted, under review, assigned, or in progress. Messages are read-only after resolution, rejection, or closure. The original concern is read-only after submission. The coordinator has a separate category correction action.
- Open image attachments for inline preview, zoom, and reset. Download the original for an offline copy. PDF attachments are download links.

[Draft storage](../frontend/src/services/drafts.js), [case details screen](../frontend/src/pages/shared/ConcernDetails.jsx), and [attachment component](../frontend/src/components/ConcernAttachment.jsx).

## 5. Case handling and referrals

### Concern lifecycle

~~~mermaid
flowchart LR
    Start([Student confirms]) --> Submitted
    Submitted -->|"Coordinator starts review"| UnderReview["Under review"]
    UnderReview -->|"Coordinator assigns eligible handler"| Assigned
    Assigned -->|"Current handler starts work"| InProgress["In progress"]
    InProgress -->|"Current handler submits resolution"| Resolved
    Resolved -->|"Coordinator closes case"| Closed
    Submitted -->|"Coordinator records rejection reason"| Rejected
    UnderReview -->|"Coordinator records rejection reason"| Rejected
~~~

| From | Action and actor | Result and requirements |
| --- | --- | --- |
| New form | Student confirms submission | `submitted`. A case, initial status event, audit entry, and applicable notifications are created. |
| `submitted` | Coordinator selects **Update status** and starts review | `under_review`. The coordinator can ask for clarification through a student-visible reply. |
| `under_review` | Coordinator uses **Assign Personnel**, searches by name, and confirms the selection | `assigned`. The target must be another active personnel member with eligibility for the active category. |
| `assigned` | Current handler uses **Update status** and starts work | `in_progress`. |
| `assigned` or `in_progress` | Coordinator reassigns or approves a referral | Status stays the same. The old assignment ends and a new one begins. Manual reassignment requires a reason. |
| `in_progress` | Current handler records and confirms a resolution | `resolved`. A written resolution is required and visible to the student. A pending referral is cancelled. |
| `resolved` | Coordinator confirms closure | `closed`. The case retains its prior history and resolution. |
| `submitted` or `under_review` | Coordinator uses **Reject concern** | `rejected`. The case must have no assignment history and the student receives the written reason in case history. |

Coordinators review incoming cases in **Concern queue**. Use the status shortcuts to find submitted concerns, cases under review, or resolved cases awaiting closure. **My assignments** is always available to regular personnel and appears for a coordinator when that coordinator has an assigned case. Lists support search and applicable status, category, date, or assignee filters. Coordinators can use **Correct category** on an open case with a reason. The destination category must be active. If a handler is assigned, that handler must be eligible for the destination category before the correction. Recategorization cancels a pending referral. [Case action UI](../frontend/src/pages/shared/ConcernDetails.jsx) and [server transition rules](../backend/services/concern-workflow.js).

Use `student_visible` for student conversation and `internal` for notes restricted to authorized personnel. Students see status history, including written resolution and rejection reasons. Staff also see assignment, category, and referral activity. Status notes other than resolution and rejection are staff-only. Resolution, rejection, and closure end messaging. The workflow provides no transition that reopens a closed or rejected concern.

### Referral workflow

1. The current handler opens an assigned or in-progress case, selects **Refer this concern**, chooses another eligible active person in the current category, and enters a reason.
2. A pending request retains the current handler and stores the assignment and category it was based on. Only one request can be pending for a case.
3. The coordinator opens **Referrals**, reviews the request, and approves or declines. Approval revalidates the case status, original assignment and category, requester activity, and target eligibility. It ends the original assignment and transfers the case immediately in the same transaction. The request becomes `completed`. A decline requires a reason and becomes `declined`.
4. The requester may withdraw their own pending request with a reason. This records `cancelled`. Resolution, manual reassignment, or a category correction automatically cancels the pending request. The former handler loses case access after transfer but can still view referrals they requested.

The API and schema accept the legacy `accepted` value for existing records. The current approval operation writes `completed` directly. The proposed handler gains access through the assignment created on approval. [Referrals workspace](../frontend/src/pages/personnel/Referrals.jsx), [referral service](../backend/services/referrals.js), and [referral event handling](../backend/services/referral-events.js).

## 6. Administrative workflows

| Workspace | Procedure and rules |
| --- | --- |
| **Overview** | Review active account counts, personnel, total concern records, published FAQs, and recent audit events. |
| **Users & access** | Find a user by name, email, or student number and filter by role or active status. Create accounts with an initial password. Edit identity, student details, role, activation, coordinator permission, or personnel category eligibility. Role, activity, category scope, and coordinator changes revoke the affected user's existing sessions. |
| **Category Management** | Add or rename categories, edit descriptions, and activate or deactivate. Names are unique after trim and case normalization. Delete an unused category after confirmation. If a concern or personnel eligibility uses the category, deactivate it to keep its history. |
| **FAQ Management** | Add, edit, or remove answers in the editable list and select **SAVE FAQ** to publish the retained set. Omitted existing rows are deleted on that save. Sidebar navigation preserves pending edits. Save before signing out or reloading. After a revision conflict, reload the saved set after preserving any edits you plan to reapply. |
| **Reports** | Use **Show filters** to narrow results by inclusive Manila submission dates, current status, category, or current handler. Inspect status, category, personnel, and submission-date breakdowns. Personnel groups use the current assignment and include an unassigned group when applicable. |
| **Audit Logs** | Search supported action records, filter by action, actor, or Manila date, and open an event to inspect its recorded details. |
| **System Settings** | Toggle acceptance of new concerns and edit the closed message, Help Desk email, office hours, and support message. Supply a student-visible explanation when pausing submissions, then save and confirm. Defaults are open submissions and blank contact fields. |

An administrator cannot deactivate or demote their own account. At least one active administrator must remain. Before changing a personnel account to another role, reassign its nonterminal cases. Review current assignments before deactivating personnel so active work has a handler. Category eligibility and coordinator permission apply only to personnel. User records are maintained through edits and activation controls.

Reports count cases by their **current** status. **Awaiting review** combines submitted and under review, **In progress** combines assigned and in progress, **Resolved** combines resolved and closed, and **Rejected** counts rejected cases. The personnel breakdown is based on the latest active assignment record, including a retained assignment on a resolved or closed case. It does not measure historical workload.

In the FAQ API, individual creation produces an unpublished draft. The collection save publishes every retained row, deletes omitted rows, and uses a revision that changes when individual APIs modify the collection. FAQ changes and their audit records commit together.

[Admin dashboard](../frontend/src/pages/admin/AdminDashboard.jsx), [users](../backend/services/users.js), [categories](../backend/services/categories.js), [FAQs and audit](../backend/routes/faqs.js), [reports](../backend/services/reports.js), and [portal settings](../backend/services/portal-settings.js).

## 7. HTTP API

All paths below are relative to `/api/v1`. The frontend sends the same-origin session cookie automatically. Mutations require the configured `Origin`. Send JSON for `POST`, `PATCH`, and `PUT` unless the endpoint specifies multipart. For JSON routes with no fields, send `{}`. Identifiers are UUIDs and dates in filters use `YYYY-MM-DD`.

Most resource responses wrap records in `{ data }` and lists with pagination include `{ pagination: { page, pageSize, total } }`. The common defaults are page 1 and 20 rows, with a maximum page size of 100. Many lists allow up to page 1,000,000. Authentication uses `{ user }`, `{ allowedRoles }`, or `{ message }`, while the public endpoints add a `success` field. Resource creation commonly returns `201`, the exact concern replay returns `200`, and successful logout and some deletes return `204` without a body. Errors on the routed API generally use `{ message }`.

### Public and account endpoints

| Method and path | Access | Contract |
| --- | --- | --- |
| `GET /health` | Public | Queries database time. Returns `success`, `message`, and `databaseTime` on success, or `503` on query failure. |
| `GET /categories` | Public | Returns active categories with `id`, `name`, `description`, and `sortOrder` in display order. |
| `GET /auth/registration` | Public | Returns allowed self-registration roles or an empty array. |
| `POST /auth/register` | Local test mode | Accepts JSON or multipart text fields. Send `role`, `firstName`, `lastName`, optional `middleInitial`, `email`, and `password`. Student registration also sends `course`, `studentNumber`, `yearLevel` as a string, and `section`. |
| `POST /auth/login` | Public | Send `email` and `password`. Returns the user identity and sets a session cookie. |
| `GET /auth/me` | Signed in | Returns current session user and refreshes the browser cookie attributes and expiration. Server-side session expiry stays anchored to sign-in. |
| `POST /auth/logout` | Configured origin | Revokes the presented session and clears its cookie. |
| `GET /access/me` | Signed in | Returns effective role, coordinator flag, and active personnel category eligibility. |
| `GET /profile` | Signed in | Returns own profile, student fields where relevant, and `updatedAt`. |
| `PATCH /profile` | Signed in | Send `updatedAt`, `fullName`, and `email`. Supply `currentPassword` for an email change. |
| `GET /settings` | Signed in | Returns student-facing and Help Desk settings without a revision. |
| `GET /faqs` | Signed in | Lists published FAQs. Supports `search` and paging. |

### Concerns, referrals, and notifications

| Method and path | Access | Contract |
| --- | --- | --- |
| `GET /categories?facultyPersonnelFor=<category ID>` | Student | Returns the IDs and names of active Personnel accounts eligible for the active Faculty category. |
| `POST /concerns` | Student | Multipart `clientSubmissionId`, `title`, `categoryId`, `description`, optional `facultyPersonnelId` for Faculty concerns, optional `isAnonymous` (`true` or `false`, default `false`), and optional repeated `attachments` parts. Returns `id`, `referenceNumber`, `status`, `createdAt`, and `repeated`. |
| `GET /concerns` | Scoped student or personnel | Filters include `view=mine\|queue\|assigned`, `search`, `status`, `categoryId`, `from`, `to`, and paging. Coordinator only for queue and `assigneeId`. Staff search also includes student name. |
| `GET /concerns/summary` | Scoped student or personnel | Returns `total`, `awaitingReview`, `inProgress`, `resolved`, and `assignedToYou` for the caller's scope. |
| `GET /concerns/:id` | Case access | Returns details, case revision in `updatedAt`, attachment metadata, and action flags. |
| `GET /concerns/:id/history` | Case access | Paged status history and authorized activity. |
| `GET /concerns/:id/messages` | Case access | Paged conversation with visibility enforced by role. |
| `POST /concerns/:id/messages` | Case access while open | Send `message` and optional `visibility`. Default is `student_visible`. Internal notes require personnel access. |
| `GET /concerns/:id/eligible-personnel` | Coordinator or active case handler | Search and page through eligible personnel. Non-coordinator handlers must hold an assigned or in-progress case. |
| `POST /concerns/:id/assignments` | Coordinator | Send `updatedAt`, `assignedTo`, and `reason` when reassigning. |
| `PATCH /concerns/:id/status` | Coordinator or current handler, by transition | Send `updatedAt` and target `status`. Include `reason` for rejection or `resolutionSummary` for resolution. Other supported transitions can accept an optional reason. |
| `PATCH /concerns/:id/category` | Coordinator | Send `updatedAt`, destination `categoryId`, and `reason`. |
| `GET /concerns/attachments/:id` | Case access | Downloads by attachment ID. `?preview=1` streams authorized PNG/JPEG images inline. |
| `POST /concerns/:id/referrals` | Current handler | Send case `updatedAt`, `referredTo`, and `reason`. |
| `GET /referrals` | Personnel | Coordinators see all referrals, other personnel see their own requests. Supports `status`, `search`, and paging. |
| `GET /referrals/:id` | Coordinator or requester | Returns details, decision permissions, and referral and case revisions where accessible. |
| `PATCH /referrals/:id` | Coordinator or requester, by action | Send `updatedAt`, `concernUpdatedAt`, and `action=approve\|decline\|withdraw`. A reason is required for decline or withdrawal. |
| `GET /notifications` | Signed in | Lists the caller's notifications. Supports `unread=true` and paging. |
| `GET /notifications/unread-count` | Signed in | Returns `data.count`. |
| `GET /notifications/:id` | Notification owner | Returns the record with its current, permission-checked target. |
| `PATCH /notifications/:id/read` | Notification owner | Marks that notification as read. |
| `POST /notifications/read-all` | Signed in | Marks the caller's notifications as read. |

Workflow message, decision, assignment-reason, and resolution text is trimmed and limited to 5,000 characters. Concern/referral search text is limited to 200 characters. Concern creation accepts only the stated multipart fields and three allowed files, while the other concern write routes use a 32 KB JSON limit. [Concern routes](../backend/routes/concerns.js) and [referral and notification routes](../backend/routes/referrals-notifications.js).

### Admin endpoints

| Method and path | Contract |
| --- | --- |
| `GET /admin/users/summary` | Active account count and active personnel count. |
| `GET /admin/users` | Supports `search`, `role`, `status`, and paging. |
| `GET /admin/users/:id` | User identity, student fields, category scope, and revision. |
| `POST /admin/users` | Create with names, email, initial password, role, and relevant student/access fields. `isActive` defaults to true and `categoryIds` to an empty list. Student creation requires course, student number, numeric year level, and section. |
| `PATCH /admin/users/:id` | Send `updatedAt` and changed identity, role, active state, coordinator flag, category IDs, or student fields. |
| `GET /admin/categories` | Supports `search` and `status=all\|active\|inactive`. Returns usage counts. |
| `POST /admin/categories` | Send `name`, optional `description`, and optional `isActive`. Name up to 100 characters and description up to 2,000. |
| `PATCH /admin/categories/:id` | Send `updatedAt` and changed category fields. |
| `DELETE /admin/categories/:id` | Send a JSON body containing `updatedAt`. Returns `204` on deletion. |
| `GET /admin/faqs` | Supports `publication=all\|published\|draft`, `search`, and paging. |
| `GET /admin/faqs/workspace` | Returns the full editable collection and its SHA-256 `revision`. |
| `PUT /admin/faqs` | Send `revision` and `faqs` with existing IDs where applicable. Accepts up to 500 entries and a 20 MB JSON body. |
| `POST /admin/faqs` | Create an unpublished draft with `question` and `answer`. |
| `PATCH /admin/faqs/:id` | Edit `question`, `answer`, or `isPublished`. |
| `DELETE /admin/faqs/:id` | Delete the selected FAQ and retain its audit record. |
| `GET /admin/audit-logs` | Supports `action`, `actor`, `search`, `from`, `to`, and paging. |
| `GET /admin/reports/summary` | Total concerns. |
| `GET /admin/reports/options` | Available categories and personnel filter options. |
| `GET /admin/reports` | Filters `from`, `to`, `categoryId`, `personnelId`, and `status`. Returns summary plus `byStatus`, `byCategory`, `byPersonnel`, and `byDate`. The latter three support independent `categoryPage`, `personnelPage`, and `datePage` values and share `pageSize`. |
| `GET /admin/settings` | Returns portal settings and SHA-256 `revision`. |
| `PATCH /admin/settings` | Send `revision`, boolean `acceptSubmissions`, `closedMessage`, `helpEmail`, `officeHours`, and `supportMessage`. Limits are 500, 255, 300, and 2,000 characters respectively for the text fields. A nonempty help email must be valid. |

FAQ questions allow up to 300 characters and answers up to 10,000. Other module JSON limits are 8 KB for authentication, 16 KB for categories and reports/profile/settings, 32 KB for user, concern workflow, and referral/notification requests, and 64 KB for standard FAQ routes. [Users](../backend/routes/users.js), [categories](../backend/routes/categories.js), [FAQ and audit](../backend/routes/faqs.js), and [reports, profile, and settings](../backend/routes/reports-profile-settings.js).

## 8. Database and storage

### Data model

The current schema has 15 application tables in `public`. Most primary keys are UUIDs. Session hashes, the settings key, and the composite personnel-category key are exceptions.

| Table | Main data and relationships |
| --- | --- |
| `users` | Identity, case-insensitive unique email, password hash, role, active state, coordinator flag, student course/number/year/section, and timestamps. |
| `auth_sessions` | Primary key `token_hash`, user foreign key, and expiration. Indexed by user and expiry. |
| `concern_categories` | Unique normalized name, description, activity state, sort order, and timestamps. |
| `personnel_category_access` | Many-to-many eligibility between personnel user ID and category ID, with a composite primary key. |
| `concerns` | Owning student, category, reference, title, description, status, resolution summary, timestamps, client submission UUID, and content hash. `is_anonymous` stores the student's chosen identity display. |
| `concern_attachments` | Concern and uploader references, original name, storage key, MIME type, byte count, and timestamp. |
| `concern_assignments` | Concern, assigned user, assigning user, note, assignment time, and end time. A partial unique index permits a single row with `ended_at IS NULL` per concern. |
| `concern_status_history` | Concern, old and new status, actor, reason, and timestamp. |
| `concern_activity` | Staff timeline for assignment, category, and referral activity with an actor and JSONB details. |
| `concern_messages` | Concern, author, text, visibility, and timestamp. |
| `concern_referrals` | Concern, requester, proposed handler, original assignment/category, reason, status, reviewer, decision reason, and timestamps. A partial unique index permits one pending request per concern. |
| `notifications` | Recipient, optional concern/referral target, event ID, event type, message, read state, and timestamp. The source-event/recipient pair prevents duplicate fan-out. |
| `faqs` | Question, answer, publication flag, author, and timestamps. |
| `audit_logs` | Actor, action, entity type/ID, JSONB details, and timestamp. The application role can read and append audit rows. |
| `system_settings` | Configuration by key. `portal` stores the configuration as JSONB with author and last update. |

PostgreSQL generates reference numbers with `concern_reference_seq` and enforces uniqueness. Foreign keys protect linked history, and the concern/status/category/time indexes support lists and reporting. SQL comparisons use bound values. Concern history and list reads, referrals, notification lists, and report reads use repeatable-read transactions where the service needs multiple queries to agree. Concern submission sets an initial status row. Later transitions write status history only when status changes. Assignment, category, and referral activity remain traceable through their separate records.

Critical writes use transactions and explicit locking. Concern and referral services check revisions after locking the case and use database-side timestamp triggers that advance `updated_at`. Access and category management share advisory lock ordering with case mutations. Submission locks on student and client submission ID for duplicate protection. Portal settings and submission share a coordination lock so intake toggles and new submissions are ordered consistently. FAQ workspace saves lock the FAQ table and validate the collection revision. [Baseline schema](../backend/database/000_initial_schema.sql), [concern workflow migration](../backend/database/010_concern_workflow.sql), and [referral migration](../backend/database/011_referrals_notifications.sql).

### Attachment storage

Multer holds the upload in memory for validation. The service checks byte signature, MIME type, extension, and size. A UUID is used as the stored filename, and the original basename is saved as metadata. Files are written under the private upload directory with exclusive creation and a requested file mode of `0600`, subject to host filesystem semantics. Failed transactions attempt to remove files written during the request. Upload files are served only through the authenticated attachment endpoint after it checks current case access. The download uses the original filename and an attachment disposition. Image previews are limited to PNG and JPEG. File validation in this checkout is signature and metadata checking. A malware scanner or external object storage is a separate deployment component.

Use `UPLOAD_DIR` to point to private, persistent storage and give the backend process read/write access. If multiple backend processes serve the same database, each must resolve attachment keys to the same files. Archive or restore the upload directory together with the database. [Upload implementation](../backend/services/concerns.js) and [download implementation](../backend/routes/concerns.js).

## 9. Security and data handling

- **Passwords.** bcryptjs uses cost 12. Sign-in compares a dummy hash for a nonexistent account and returns the same invalid-credentials message for a failed sign-in. Each sign-in window is 15 minutes with a limit of 30 attempts per IP and 10 per normalized email. Registration has a 15-per-IP limit in the same window. Limit counters are per Express process.
- **Sessions.** The backend issues an HS256 JWT with issuer `safespeak`, audience `safespeak-session`, a random JWT ID, and eight-hour expiry. PostgreSQL stores the SHA-256 token hash, user ID, and expiry. Each protected request looks up an unexpired session and active user. Legacy opaque tokens can be accepted if a matching unexpired session exists. A successful sign-in replaces the presented session. Sign-out and access changes revoke sessions as described above.
- **Cookies and transport.** Loopback development uses `safespeak_session`. Hosted use uses `__Host-safespeak_session`. Cookies are HttpOnly, SameSite Lax, and path `/`, with Secure enabled outside local development. Use an HTTPS site origin for hosted traffic and forward API requests under the same origin.
- **Request controls.** Helmet supplies security headers. CORS is configured for the client origin. Protected mutation routers validate the request origin and expected content type. Protected modules send `Cache-Control: no-store`. Zod checks IDs, fields, date filters, and limits. The backend enforces access even if a request bypasses frontend navigation.
- **Case data and audit.** Student content is scoped to the owner and authorized personnel. Case audit records contain workflow metadata such as reference, status, category, handler, and message identifiers. The administrator audit feed covers supported concern, referral, admin, settings, and profile actions. FAQ snapshots include question and answer. User and profile snapshots can include identity and email. Treat database dumps, uploads, and audit exports from the database as sensitive.
- **Revision conflicts.** For resources with a revision, submit the value from the most recent GET. A conflict returns `409`. Reload the current state and reapply the intended change. Referral decisions require both the referral revision and the concern revision. An identical submission retry uses the existing receipt.

[Authentication configuration](../backend/config/auth.js), [session service](../backend/services/sessions.js), [request middleware](../backend/middleware/api.js), and [audit query](../backend/routes/faqs.js).

## 10. Installation and deployment

### Fresh local installation

1. Install Node.js 22.14 or newer with npm, PostgreSQL 18 with `psql`, and Git. Check out the repository and open its root folder in PowerShell. The [root setup guide](../README.md) includes the clone commands and Windows terminal instructions.
2. Connect as your local PostgreSQL administrator using the first command below. At the interactive `psql` prompt, create the database and runtime role if they do not already exist. Set a unique password at the prompt.

~~~powershell
psql -h localhost -U postgres -d postgres -W
~~~

~~~sql
CREATE DATABASE safespeak_db;
CREATE ROLE safespeak_app LOGIN;
\password safespeak_app
\q
~~~

3. From PowerShell at the repository root, apply the schema and grants to the fresh, empty database, copy the backend environment template, and install locked dependencies.

~~~powershell
psql -h localhost -U postgres -d safespeak_db -W -f backend/database/setup.sql
Copy-Item backend/.env.example backend/.env
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
~~~

4. Set `DB_PASSWORD` in `backend/.env` to the runtime role password. Generate a persistent signing key with the following command and place the generated value in `JWT_SECRET`. Keep both values out of source control.

~~~powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

5. From the repository root, run `npm.cmd --prefix backend run dev` in one terminal and `npm.cmd --prefix frontend run dev` in another. Open `http://localhost:5173`. Check the proxy and database together with `Invoke-RestMethod http://localhost:5173/api/v1/health`.
6. For a local demonstration, register and sign in with test accounts. In **Users & access**, enable one personnel account as coordinator and grant a second personnel account access to a test category. Use a different account or browser profile for each role when working across the flow. A role or access change takes effect after the affected person signs in again.

### Runtime configuration

The backend loads `backend/.env` by its absolute path relative to the config module, regardless of the launch directory. Explicit process environment values take precedence. [Backend environment template](../backend/.env.example), [database configuration](../backend/config/db.js), and [Vite proxy](../frontend/vite.config.js).

| Variable | Local example or code default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | HTTP listener port. |
| `HOST` | `127.0.0.1` | Express listen address. Use a loopback listener if trusting a loopback reverse proxy. |
| `CLIENT_URL` | `http://localhost:5173` | Public frontend origin for CORS and mutation checks. The browser URL, scheme, and port must match. |
| `DB_HOST`, `DB_PORT` | `localhost`, `5432` | PostgreSQL address and port. |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | `safespeak_db`, `safespeak_app`, secret | PostgreSQL credentials. Run the service using the granted runtime role and apply migrations using the schema owner. |
| `NODE_ENV` | `development` | Local signup and HTTP cookies require loopback development. Set `production` on a hosted service. |
| `JWT_SECRET` | Generated random value | Persistent session signing key. Use at least 32 random bytes. Startup rejects a missing, blank, or shorter-than-five-byte value. Keep the same key across backend instances that share sessions. |
| `ENABLE_TEST_REGISTRATION` | `true` in the local template | Enables local self-registration. The dev command also passes `--local-signup`. To run locally with registration closed, set this to `false` and use `npm start`. |
| `TRUST_LOOPBACK_PROXY` | `false` | Trusts a loopback reverse proxy for client address handling. Enabling it requires a loopback listener and disables the supported test-registration configuration. |
| `UPLOAD_DIR` | `storage/uploads` relative to `backend` | Private filesystem directory for attachment contents. Absolute directory paths are supported. |
| `SAFESPEAK_API_TARGET` | `http://127.0.0.1:5000` | Optional process variable for Vite development/preview proxying. Set it before launching Vite when the backend is on another port. The frontend client itself uses relative `/api/v1` requests. |

No frontend environment file is required. `VITE_API_URL` in the frontend example is unused by the current API client and Vite proxy.

### Database migrations and upgrades

Use `backend/database/setup.sql` for fresh installations. When upgrading, record the checked-out version and currently applied migrations, back up the database and uploads, install locked dependencies, and have the schema owner apply only the pending SQL files in order. Start `psql` from the repository root with `-v ON_ERROR_STOP=1`. Use `\i backend/database/<file>` inside `psql` or `-f backend/database/<file>` in PowerShell. The repository setup file orders the migration chain as follows.

| Order | File | What it provides |
| --- | --- | --- |
| 1 | `000_initial_schema.sql` | Schema-only baseline with core tables, sequence, constraints, indexes, and triggers. |
| 2 | `001_auth_sessions.sql` | Session table/index support for existing installations. |
| 3 | `auth_runtime_grants.sql` | Runtime role access to login, sessions, and active categories. |
| 4 | `002_registration_details.sql` | Student profile fields and registration grants. |
| 5 | `003_faq_audit_permissions.sql` | Runtime access to manage FAQs and append audit entries. |
| 6 | `004_user_access.sql` | Personnel category eligibility and account-management grants. |
| 7 | `005_concern_categories.sql` | Activates Faculty, Student/s, Environment, Student Government, Outside the School Premises, and Other. Deactivates other existing category names. Apply once during rollout of the initial category policy. |
| 8 | `006_coordinator_access.sql` | Personnel coordinator flag and related access. Existing personnel start without the flag. |
| 9 | `007_category_management.sql` | Category sort order, normalized uniqueness, and admin edit grants. |
| 10 | `008_concern_submission.sql` | Client submission ID and content hash, retry uniqueness, and submission and attachment grants. |
| 11 | `009_category_deletion.sql` | Runtime permission for guarded category deletion. |
| 12 | `010_concern_workflow.sql` | Case activity, concern revision trigger, and workflow grants. |
| 13 | `011_referrals_notifications.sql` | Referral handoff linkage, one pending referral per case, notification event deduplication, and grants. Stops if duplicate pending legacy requests exist. |
| 14 | `012_reports_profile_settings.sql` | Grants used by reporting and portal settings. |
| 15 | `013_anonymous_concerns_grant.sql` | Runtime read access to the existing anonymity flag. |

Migrations are applied manually and the Node process does not run them on startup. If a migration fails, identify the failing file and resolve it before continuing. Deploy matching backend and frontend versions after applying their schema changes. Re-running `005` can overwrite managed category activation, and the schema baseline assumes an empty database. [Migration entry point](../backend/database/setup.sql), [database update walkthrough](../README.md), and [backend rollout notes](../backend/README.md).

### Hosted deployment procedure

1. Create or upgrade the PostgreSQL database and grant the runtime role using the steps above. Give Express a private persistent upload path. Configure production secrets independently from local development.
2. Set `NODE_ENV=production`, `ENABLE_TEST_REGISTRATION=false`, `CLIENT_URL` to the public HTTPS origin, and the correct database and storage values. Use `npm start` from `backend`. The application uses the configured host and port and checks `SELECT 1` before listening.
3. Run `npm.cmd ci --prefix frontend` and `npm.cmd --prefix frontend run build`. Serve `frontend/dist` behind HTTPS. Proxy `/api` to Express without dropping the API prefix. Return `index.html` for frontend routes such as `/dashboard/student`, and pass API error responses through as API responses.
4. If the same-host proxy is trusted, have it replace incoming `X-Forwarded-For` with the verified client address and set `TRUST_LOOPBACK_PROXY=true` with Express on loopback. Configure request size limits to accommodate the application limits, including up to three 5 MiB uploads with multipart overhead and up to 20 MB for a batch FAQ save.
5. On a fresh hosted database, a trusted operator must provision the first administrator before the admin UI can create other accounts. The repository provides the `createAccount` service in `backend/services/accounts.js` for a controlled one-time process with `role: 'admin'`, approved identity, and a securely supplied initial password. It stores a bcrypt hash. Pass normalized, validated inputs as described in [registration](#registration-sign-in-and-sign-out), since field validation normally happens in the route. After that administrator signs in, use **Users & access** for routine provisioning.
6. Verify the HTTPS homepage and direct dashboard URLs, health endpoint, closed self-registration, all role sign-ins, case assignment permissions, and upload/download with test data. Verify alerts and data backups in the target environment.

This repository supplies the application and setup scripts. HTTPS termination, service supervision, storage mounting, and backup scheduling depend on the hosting environment. The repository does not define a provider-specific deployment. [Hosted configuration notes](../backend/README.md) and [account service](../backend/services/accounts.js).

## 11. Backups and recovery

1. Take a consistent recovery point for both PostgreSQL and `UPLOAD_DIR`. Before an upgrade, pause writes or stop the application while capturing both. The intake switch alone leaves existing-case updates available.
2. Create a PostgreSQL custom-format dump and copy the private upload directory with the same backup timestamp. Record the application revision, applied migrations, and upload path with the backup. Store environment secrets separately in the deployment's secure configuration.
3. Restore first into an isolated database and storage path. Prepare the destination PostgreSQL role(s) and ownership/grants. Use `pg_restore` against the empty restore database, restore the matching upload snapshot, and run the smoke checklist below with that configuration. Keep the recovered app on a separate origin or environment until it has passed verification.

~~~powershell
pg_dump -h localhost -U postgres -d safespeak_db -W -Fc -f ../safespeak-before-update.dump
pg_restore -h localhost -U postgres -d safespeak_restore -W --exit-on-error --single-transaction ../safespeak-before-update.dump
~~~

Changing `JWT_SECRET` invalidates sessions signed with the previous key. Expired session rows are rejected automatically at request time. If the installation schedules cleanup, a database owner can remove rows with `expires_at <= now()`. The app has no scheduled cleanup job or retention setting.

## 12. Testing and troubleshooting

### Repository checks

Run these commands from the repository root. Backend integration tests create temporary databases from the checked-in schema. Use a dedicated PostgreSQL test-admin connection with permission to create a database and apply grants to an existing `safespeak_app` role. Provide its database variables through the test process environment instead of replacing the deployed service credentials. Submission/workflow suites also use disposable upload directories. Tests close their HTTP listeners and remove the resources they create.

| Command | Coverage |
| --- | --- |
| `npm.cmd --prefix frontend run test:drafts` | Browser draft isolation, stale edits, persistence, deletion, corrupt storage, and quota failures. |
| `npm.cmd --prefix frontend run lint` | Frontend lint rules. |
| `npm.cmd --prefix frontend run build` | Vite production compilation. |
| `npm.cmd --prefix backend run test:sessions` | Signing configuration, process environment precedence, and session continuity checks. The local `.env` continuity check can skip when no key is configured there. |
| `npm.cmd --prefix backend run test:faqs` | FAQ reads, publishing, admin permissions, saved revisions, and audit. |
| `npm.cmd --prefix backend run test:users` | Account management, scope, access changes, and session revocation. |
| `npm.cmd --prefix backend run test:submissions` | Category and coordinator controls, submission retries and races, private attachment authorization, and rollback cleanup. |
| `npm.cmd --prefix backend run test:workflow` | Concern transitions, role scope, concurrency, and transaction integrity. |
| `npm.cmd --prefix backend run test:referrals` | Workflow plus referrals and notifications. |
| `npm.cmd --prefix backend run test:modules` | Workflow, referrals, notifications, reports, profile, and portal settings. |

For an isolated UI preview, run `node scripts/test-workflow.mjs --referrals --modules --preview --ui-preview` from `backend` with the test database environment. The test API uses port 5001 and expects `http://localhost:5174`. In another PowerShell terminal, set `$env:SAFESPEAK_API_TARGET = 'http://127.0.0.1:5001'` and run `npm.cmd --prefix frontend run dev -- --port 5174` from the repository root. Use the disposable accounts defined in the workflow test script. Send a line to the backend test terminal to stop the preview and clean up. [Workflow test script](../backend/scripts/test-workflow.mjs) and [frontend test script](../frontend/scripts/test-drafts.mjs).

### End-to-end smoke test

1. Sign in as admin. Create a student, a coordinator, and two personnel accounts eligible for the same active category. Check that regular personnel can open **My assignments** and lack the coordinator's **Concern queue**.
2. Sign in as student. Save and reopen a draft, attach a small permitted file, submit, and record the reference. Open it in **My concerns**.
3. Sign in as coordinator. Review the case, send a public reply and an internal note, and assign the first handler. Verify the student can see the public reply and status, and that the internal note is visible only to authorized personnel.
4. As the handler, start work and request referral to the second handler. Approve it as coordinator. Confirm the new handler can open the case, the previous handler loses direct case access, and the case retains its in-progress status.
5. As the new handler, resolve with a written summary. Close as coordinator. Confirm the student can read the summary and the conversation is read-only. Check the report and audit trail as admin.
6. Pause new submissions with an explanation. Confirm the explanation appears, a new submission is blocked, and an existing case still opens. Restore the intended intake setting after testing.

### Common failures

| Symptom | Check and recovery |
| --- | --- |
| Backend exits at startup | Verify the database service, connection values, runtime role password, `JWT_SECRET`, listen address, and `CLIENT_URL`. Check whether another process occupies `PORT`. |
| App opens but API requests fail | Request `/api/v1/health` through the same origin. Connection refusal suggests the backend or proxy is unavailable. `503` points to a database connectivity problem. A failed route after health succeeds can indicate missing migration objects or privileges. |
| Mutation returns `403` | Check that the browser's exact origin matches `CLIENT_URL`. If the origin is correct, confirm the account role, coordinator flag, and current case assignment. Use the latest user session after access changes. |
| Request returns `401` or returns to login | Sign in again after expiry, revocation, or a signing key change. On hosted setups, verify HTTPS and the same-origin proxy path so the Secure cookie is sent. |
| Registration is closed | Hosted registration is intentionally closed. For local testing, use loopback development, a loopback listener, and the local signup configuration with proxy trust disabled. |
| Eligible personnel list is empty | Verify that the category is active and the candidate is active personnel with that category grant. For a referral, select another person. |
| Save returns `409` | Refresh versions and reapply edits. For a case or referral, check the latest status, current handler, eligibility, pending referral, and settings before attempting again. |
| Attachment upload returns `400`, `413`, or `415` | Check that the request is multipart, choose up to three matching PDF/JPEG/PNG files, and verify the reverse proxy upload limit. JSON body parse errors and file validation errors also produce `400`. |
| Attachment returns `404` | Confirm current case access and check that the stored file exists under the configured private upload directory. If records were restored, verify that the matching upload snapshot was restored. |
| Dashboard metric appears blank | Some overview cards render zero as a blank value. Compare the list, report, or summary API and inspect any displayed loading error. |
| Many sign-in attempts return `429` | Wait for the 15-minute rate limit window and retry with the correct credentials. |
