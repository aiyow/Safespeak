# SafeSpeak

SafeSpeak is the College of Computing Studies concern portal. Use this guide to install it on a new computer, update an existing installation, or recover from a failed setup.

| Start here | Use this guide |
| --- | --- |
| Installing for the first time | [Fresh installation](#fresh-installation) |
| SafeSpeak is already installed | [Update an existing installation](#update-an-existing-installation) |
| A step failed or your computer uses different ports | [Troubleshooting and alternatives](#troubleshooting-and-alternatives) |
| You need to set up or test the Faculty dropdown | [Faculty dropdown setup](#faculty-dropdown-setup) |
| You need to submit, assign, or close a concern | [Word user and workflow manual](docs/USER_MANUAL.docx) |
| You need technical details or hosted setup | [Technical system manual](docs/SAFESPEAK_SYSTEM_MANUAL.md) |

## Before you start

Use **Node.js 22 LTS, version 22.14 or later**, and **PostgreSQL 18** with the command-line tools. Install **Git** if you plan to clone or update with Git. Use pgAdmin as an alternative interface for PostgreSQL. Installing pgAdmin alone leaves you without a database server. [Node.js downloads](https://nodejs.org/en/download), [PostgreSQL downloads](https://www.postgresql.org/download/), [Git downloads](https://git-scm.com/downloads).

The commands below use **Windows PowerShell**. Open the project root, which contains `README.md`, `backend`, and `frontend`. In VS Code, choose **File → Open Folder**, then **Terminal → New Terminal**. On macOS or Linux, substitute `npm` for `npm.cmd` and use your platform’s commands to copy files, set environment variables, and start PostgreSQL. The SQL and `psql` arguments work the same way.

Run these in PowerShell to check your tools. If you downloaded a ZIP, you can skip the Git check.

~~~powershell
node --version
npm.cmd --version
psql --version
git --version
~~~

## Fresh installation

### 1. Get the project files

**Git option.** Run this in the folder where you want to keep the project, then open the new folder in VS Code.

~~~powershell
git clone https://github.com/aiyow/Safespeak.git SafeSpeak
Set-Location SafeSpeak
~~~

**ZIP option.** On GitHub, select **Code → Download ZIP**, extract it, and open the extracted folder that contains this README. Keep each release in a separate folder when using ZIP updates.

### 2. Create the database and application role

Start PostgreSQL and connect using the database administrator account. The usual installer account is `postgres`, and `-W` asks for its password. Change the host, port, or administrator name in the database commands if your installation uses different values.

~~~powershell
psql -X -h localhost -U postgres -d postgres -W
~~~

At the `postgres=#` prompt, execute the lines below **one at a time**. Choose a private password when `\password` asks for one. Keep this application password separate from your PostgreSQL administrator password.

~~~sql
CREATE DATABASE safespeak_db;
CREATE ROLE safespeak_app LOGIN;
\password safespeak_app
\q
~~~

If `safespeak_app` already exists, skip `CREATE ROLE` and use its existing password. Changing a shared role’s password affects other installations that use it. If `safespeak_db` already contains SafeSpeak data, follow the [update instructions](#update-an-existing-installation). For a separate fresh install, create a different empty database, then use that name in the remaining commands and `DB_NAME`.

**pgAdmin option.** Connect to your PostgreSQL server with an administrator account. Under **Databases**, create `safespeak_db`. Under **Login/Group Roles**, create `safespeak_app`, set its password, and enable **Can login?**. The application role only needs login and the grants supplied by SafeSpeak’s SQL files.

### 3. Apply the schema to the empty database

Back in PowerShell, run the setup file as the database owner. This includes all required migrations and privileges.

~~~powershell
psql -X -h localhost -U postgres -d safespeak_db -W -v ON_ERROR_STOP=1 -f backend/database/setup.sql
~~~

Use `setup.sql` only on a fresh, empty database. It runs its files in order and stops on the first error. If setup fails partway, keep the first error and see [database setup stopped partway](#database-setup-stopped-partway).

**pgAdmin option.** Open **Query Tool** on the empty `safespeak_db` as the owner. Execute the contents of the individual SQL files one at a time, in the [order below](#migration-order). The `setup.sql` file itself uses `psql` commands such as `\ir`, so use the individual files in Query Tool. Review each result before moving to the next file.

### 4. Configure the backend

Create `backend/.env` from `backend/.env.example`. If the file already exists, open it and compare the values instead of overwriting it.

~~~powershell
if (-not (Test-Path -LiteralPath 'backend/.env')) {
    Copy-Item -LiteralPath 'backend/.env.example' -Destination 'backend/.env'
}
~~~

Use these values for a default local installation. Replace the database password placeholder with the password for `safespeak_app`. Paste a newly generated value for `JWT_SECRET`.

~~~dotenv
PORT=5000
HOST=127.0.0.1
CLIENT_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_NAME=safespeak_db
DB_USER=safespeak_app
DB_PASSWORD=your_runtime_role_password

NODE_ENV=development
JWT_SECRET=
ENABLE_TEST_REGISTRATION=true
TRUST_LOOPBACK_PROXY=false
UPLOAD_DIR=storage/uploads
~~~

Generate the signing key locally. Save it in `backend/.env` and reuse it when you restart or update. Keep that file private. If your database password contains `#`, quote the value in `.env` so dotenv reads it as part of the password.

~~~powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

The frontend makes same-origin `/api` requests. Vite forwards them to `http://127.0.0.1:5000` by default, so the default setup needs only the backend `.env` file.

### 5. Install dependencies and run SafeSpeak

From the project root, install dependencies using the committed lockfiles.

~~~powershell
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
~~~

Then open **two** PowerShell terminals in the project root and leave both running.

| Terminal | Command | Expected address |
| --- | --- | --- |
| Backend | `npm.cmd --prefix backend run dev` | `http://127.0.0.1:5000` |
| Frontend | `npm.cmd --prefix frontend run dev` | `http://localhost:5173` |

Open [SafeSpeak](http://localhost:5173). A quick test from a third PowerShell terminal checks Vite’s proxy path and the database connection. Expect `success: True` and a database timestamp.

~~~powershell
Invoke-RestMethod http://localhost:5173/api/v1/health
~~~

If you prefer to check the compiled UI, stop the Vite dev server, leave Express running, then run `npm.cmd --prefix frontend run build` and `npm.cmd --prefix frontend run preview`. Open the URL printed by Vite.

### 6. Create local test accounts

There are no default accounts. With the loopback development configuration above, open [Register](http://localhost:5173/register) and create fictional test accounts. Use unique emails and passwords of at least 12 characters and at most 72 UTF-8 bytes. Student registration also requires course, student number in the form `234-12345M`, year level, and section.

For a workflow demo, sign in as Admin and use **Users & access** to enable **Coordinator** on one Personnel account. Give a separate Personnel account **Faculty** eligibility using the steps below. Sign back in to the affected accounts after saving access changes. Sign in as Student to submit a concern, then use the coordinator and handler accounts to process it.

To run locally with self-registration closed, set `ENABLE_TEST_REGISTRATION=false` and start the backend with `npm.cmd --prefix backend start`. The `dev` script always requests local test registration. Hosted setups use HTTPS and closed public registration. See the [hosted deployment procedure](docs/SAFESPEAK_SYSTEM_MANUAL.md#10-installation-and-deployment).

## Faculty dropdown setup

1. Sign in as an Administrator. In **Category Management**, check that **Faculty** is active.
2. Open **Users & access**, edit an active **Personnel** account, and check **Faculty** under **Personnel assignment eligibility**. Save the change. Repeat for each account that should appear in the dropdown.
3. Sign in as a Student and open **Submit a concern**. Select **Faculty** as the category. The optional **Faculty member** dropdown lists active Personnel accounts with that eligibility. If the person is missing, leave the dropdown blank and include their name in the description.
4. Choose **Use my real name** or **Submit anonymously** and submit. As Coordinator, open the case in **Concern queue**. The selected faculty name appears in **Concern description** as the subject of the concern. The coordinator selects who handles the case separately under **Assign Personnel**.

## Update an existing installation

**Quick update for a current installation.** Stop both servers and [update the project files](#2-update-the-files-and-dependencies). If you have applied migrations through `012`, apply the `013_anonymous_concerns_grant.sql` [runtime grant](#3-decide-whether-the-database-needs-a-migration) before restarting. If `013` is already applied, [restart and verify](#4-restart-and-verify). Keep your existing `.env` and upload directory. The Faculty dropdown uses the eligibility already configured in **Users & access**.

### 1. Stop the servers and prepare your data

Press `Ctrl+C` in the frontend and backend terminals. Keep your existing `backend/.env`, database name, application password, and `JWT_SECRET`. Before applying a migration or moving the installation, back up both the database and the files under `UPLOAD_DIR`. The database contains the attachment records. The actual files are in the private upload directory, which defaults to `backend/storage/uploads`.

Use the database owner or backup account in PowerShell. This creates a backup folder in your Windows local app data directory, outside the repository, and checks that PostgreSQL can read the dump’s archive catalog. Substitute your installed database name, if it differs.

~~~powershell
$backupRoot = Join-Path $env:LOCALAPPDATA 'SafeSpeak\Backups'
$backupDir = Join-Path $backupRoot (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $backupDir -Force
$dump = Join-Path $backupDir 'safespeak-before-update.dump'
pg_dump -h localhost -U postgres -d safespeak_db -W -Fc -f $dump
if ($LASTEXITCODE -ne 0) { throw 'Database backup failed. Resolve it before updating.' }
pg_restore --list $dump
if ($LASTEXITCODE -ne 0) { throw 'The backup catalog could not be read.' }
~~~

Copy your configured upload directory into the same private backup folder if it exists. Keep the backend configuration available to recover the settings. The backup and any copy of the configuration belong outside the Git repository. Browser drafts stay with the original browser profile and site origin, so finish or save important text separately before changing addresses or browsers.

**pgAdmin backup option.** Right-click the application database and choose **Backup**. Select **Custom** format and save the file outside the repository. Back up the uploads separately. Use a PostgreSQL backup tool compatible with your server version. Test a restore into a separate database if you need to verify the whole backup.

### 2. Update the files and dependencies

**Git option.** Run these from the existing project root. Confirm you are on the branch that should receive the update and review any local changes before pulling.

~~~powershell
git status --short --branch
git pull --ff-only
~~~

If Git reports conflicts, local edits, or that fast-forward is impossible, keep your existing folder as a reference. Review and save your edits on your own branch, or clone a clean copy into another folder. Avoid reset and force commands on an installation you want to keep.

**ZIP or clean-folder option.** Download or clone the updated release into a new folder. Copy your private `backend/.env` there without overwriting the original. If your upload path is relative to `backend`, copy the matching upload files to the same relative path in the new folder. An existing absolute upload path can be reused if the service can still access it. Verify the database settings before starting the new version. Keep the older servers stopped when both versions point to the same database.

In the updated folder, install dependencies if this is a fresh folder, dependencies are missing, or the lockfiles changed.

~~~powershell
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
~~~

### 3. Decide whether the database needs a migration

**Apply through `013_anonymous_concerns_grant.sql`.** For a database already through `012_reports_profile_settings.sql`, the last step is the `013` runtime grant. This gives `safespeak_app` read access to the existing anonymity flag. Older installations should apply all missing files in order.

Check your deployment notes or the installer’s migration record. If you are unsure what has been applied, inspect the schema and permissions in pgAdmin or work from a restored copy of the backup first. A healthy API response only confirms connectivity. It does not prove that every table, column, or grant required by the modules is present. SafeSpeak does not automatically record or apply migrations at startup.

Use a PostgreSQL owner or administrator account to run each confirmed missing file. For an installation already through `012`, run the following command from the project root:

~~~powershell
psql -X -h localhost -U postgres -d safespeak_db -W -v ON_ERROR_STOP=1 -f backend/database/013_anonymous_concerns_grant.sql
~~~

You can also connect with `psql` from the project root and run `\i backend/database/<filename>` at its database prompt, or execute the individual file contents in pgAdmin Query Tool. Stop at the first SQL error, record the file that failed, and diagnose it before applying another migration.

### Migration order

| Order | File in `backend/database` | Purpose |
| --- | --- | --- |
| 1 | `000_initial_schema.sql` | Baseline schema for an empty database |
| 2 | `001_auth_sessions.sql` | Session tables and indexes for the authentication rollout |
| 3 | `auth_runtime_grants.sql` | Runtime role permissions for authentication and categories |
| 4 | `002_registration_details.sql` | Student registration fields and grants |
| 5 | `003_faq_audit_permissions.sql` | FAQ management and audit permissions |
| 6 | `004_user_access.sql` | Personnel category eligibility and account management |
| 7 | `005_concern_categories.sql` | Initial category activation policy |
| 8 | `006_coordinator_access.sql` | Coordinator permission |
| 9 | `007_category_management.sql` | Category sorting and management |
| 10 | `008_concern_submission.sql` | Student submissions and attachment records |
| 11 | `009_category_deletion.sql` | Guarded category deletion |
| 12 | `010_concern_workflow.sql` | Case actions, activity, messaging, and revision handling |
| 13 | `011_referrals_notifications.sql` | Referrals and in-app notifications |
| 14 | `012_reports_profile_settings.sql` | Settings and related runtime grants |
| 15 | `013_anonymous_concerns_grant.sql` | Runtime read access to the existing anonymity flag |

Treat `000_initial_schema.sql` and `setup.sql` as fresh-database entry points. Reapplying `005_concern_categories.sql` can change the active categories on an existing installation. `011` stops if the database contains more than one pending legacy referral for a case. Review which pending request should remain before retrying that migration.

### 4. Restart and verify

Start Express and Vite using the same two [startup commands](#5-install-dependencies-and-run-safespeak). Check `/api/v1/health`, sign in with an existing account, and open a concern and one stored attachment if you have them. Check **My concerns**, **Concern queue**, and an admin module using the appropriate test accounts. A hard refresh can help if the browser is showing an old build.

Use a test student to submit a Faculty concern and select a faculty member. Confirm the selected name appears in the description, and verify that the case is **Unassigned** until the coordinator assigns it. For an anonymous test submission, check that the coordinator sees **Anonymous student** in the case and its replies. [Faculty dropdown setup](#faculty-dropdown-setup).

## Troubleshooting and alternatives

### Command or installation issues

| Symptom | What to try |
| --- | --- |
| PowerShell blocks `npm.ps1` | Use `npm.cmd` in PowerShell or use `npm` in Command Prompt. |
| `node` or `npm.cmd` is missing | Install Node.js, then close and reopen your terminal. Use `Get-Command node,npm.cmd` to check which installation PowerShell sees. |
| `psql`, `pg_dump`, or `pg_restore` is missing | Use the PostgreSQL SQL Shell, add its `bin` directory to the current terminal’s PATH with the command below, use the full executable path, or use pgAdmin. |
| SQL is rejected in PowerShell, or `psql` fails at a database prompt | Run `psql` and `pg_dump` in PowerShell. Run SQL, `\i`, and `\q` inside `psql`. In pgAdmin Query Tool, run SQL only. |
| `npm ci` fails with a lockfile mismatch | Check that `package.json` and `package-lock.json` came from the same version. Retry in a clean clone or ZIP of that release before changing a lockfile. |
| npm reports registry, network, or certificate errors | Retry on an approved connection or ask your network administrator for the required proxy configuration. `npm ci --prefer-offline --prefix frontend` or the equivalent backend command can reuse a populated cache. A fresh download still needs registry access for uncached packages. |
| npm reports a file lock or permission error | Close any running Node servers for the folder and retry. If a synced folder keeps locking files, use a clean local folder outside the synced directory. |

~~~powershell
$env:Path += ';C:\Program Files\PostgreSQL\18\bin'
~~~

### Database connection and permissions

| Symptom | What to try |
| --- | --- |
| Connection refused or timeout | Check the PostgreSQL service in Windows **Services** and confirm the port. If available, run `pg_isready -h localhost -p 5432`. Confirm that this is the PostgreSQL instance where you created the database. |
| Password authentication failed | Try the runtime connection directly with the command below. Use the `safespeak_app` password in `backend/.env`. If a reset is required, use `\password safespeak_app` as the database administrator or edit the role in pgAdmin, then update every service that uses that role. |
| Database or role does not exist | Check the name and PostgreSQL instance. For a new installation, create the missing database or role as the owner. For an update, locate the original database before making a new one. |
| Permission denied, table missing, or column missing | Connect to the correct database as the owner. Check which migration or runtime grant is missing. Apply only the pending file and re-test as `safespeak_app`. |
| Older server rejects `transaction_timeout` in the baseline | Use a PostgreSQL 18 server for this repository’s setup. Check the server with `SHOW server_version;` inside `psql`. The `psql --version` command only checks the client. |

~~~powershell
psql -X -h localhost -U safespeak_app -d safespeak_db -W -c 'SELECT count(*) FROM public.concern_categories WHERE is_active;'
~~~

### Database setup stopped partway

Keep the first SQL error and check the exact database name before retrying. For a fresh install, the simplest recovery is to create a **second empty database with a new name**, correct the original issue, and start setup there. This leaves the partly created database available for inspection. For an existing installation, inspect the failed migration and verify the last successful step. Test the pending migration on a restored copy if the original data matters.

### The site opens but cannot sign in or load data

1. Request `http://127.0.0.1:5000/api/v1/health` directly. If Express has not started, read its terminal output and check `backend/.env`, PostgreSQL, and that `JWT_SECRET` has a value.
2. If the direct request works, request `http://localhost:5173/api/v1/health` through Vite. If only the direct request works, check Vite’s proxy target.
3. If health works both ways, open the same origin set in `CLIENT_URL`. For example, `http://localhost:5173` and `http://127.0.0.1:5173` are different origins. If a module still fails, check its database schema and grants.
4. If registration is closed in a local demo, check `NODE_ENV=development`, a loopback `HOST`, a loopback `CLIENT_URL`, and `TRUST_LOOPBACK_PROXY=false`. Use the dev script or explicitly enable local test registration when running `npm start`.

If a port is occupied, stop the process you previously started or switch ports. For example, set `PORT=5001` and `CLIENT_URL=http://localhost:5174` in the backend `.env` and restart Express. Start Vite from a separate PowerShell terminal with:

~~~powershell
$env:SAFESPEAK_API_TARGET = 'http://127.0.0.1:5001'
npm.cmd --prefix frontend run dev -- --port 5174
~~~

Open `http://localhost:5174` for that configuration. Clear the PowerShell override with `Remove-Item Env:SAFESPEAK_API_TARGET` before returning to the default backend port. Backend process environment variables take precedence over `.env`, so clear any unintended overrides before restarting.

### Recover into a separate database

Create a new empty recovery database using a unique name. The following example assumes the PostgreSQL owner and `safespeak_app` role already exist on that server. Replace the quoted backup path with your actual file.

~~~powershell
psql -X -h localhost -U postgres -d postgres -W -c 'CREATE DATABASE safespeak_recovered;'
pg_restore -h localhost -U postgres -d safespeak_recovered -W --exit-on-error --single-transaction 'C:\Backups\safespeak-before-update.dump'
~~~

In pgAdmin, you can also use **Restore** on the new empty database and select the same **Custom** backup. Use the matching private upload backup and point a separate backend configuration at the restored database and upload directory. Verify sign-in, counts, and attachment downloads before using the recovered copy. Keep the original database and its upload directory available while verifying the restore.

## Before publishing to GitHub

Commit the application source, lockfiles, schema and migration scripts, placeholder `.env.example` files, Word and Markdown manuals, and the bundled font **with its license**. Keep your actual `.env`, private attachments, database backups, real user data, and install/build outputs outside the commit. The repository ignores common local environment files, `node_modules`, `dist`, and its default upload directory. A custom upload path or backup placed in the repository can still be staged, so review the actual list of files. [GitHub guide to ignored files](https://docs.github.com/en/get-started/git-basics/ignoring-files).

Stage the intended paths explicitly and review the staged change before committing:

~~~powershell
git status --short --untracked-files=all
git diff --cached --stat
git diff --cached --check
git ls-files -- backend/.env frontend/.env backend/storage/
~~~

The last command should return no tracked private files. Inspect the staged diff for credentials, personal information, and backup paths before publishing. If a real credential has already been committed or shared, rotate it immediately. Ignoring a file now does not remove its previous commits. [GitHub guide to removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

Check the frontend before publishing with `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run build`, and `npm.cmd --prefix frontend run test:drafts`. The backend module suite, `npm.cmd --prefix backend run test:modules`, requires a local test-admin connection that can create a disposable database and apply grants to an existing `safespeak_app` role. Use the [test setup in the technical manual](docs/SAFESPEAK_SYSTEM_MANUAL.md#12-testing-and-troubleshooting).

A GitHub push publishes committed files. Installed users receive the release by pulling the matching branch or downloading the updated ZIP. A hosted installation has its own [deployment procedure](docs/SAFESPEAK_SYSTEM_MANUAL.md#10-installation-and-deployment).
