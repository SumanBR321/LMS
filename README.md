# JASKRON Learn LMS

A learning platform for JASKRON Technologies. Learners browse courses and bundles, pay through Razorpay, and get access automatically. Administrators manage courses, learners and payments.

- [Current status](#current-status)
- [Run it on your computer](#run-it-on-your-computer)
- [Add a course](#add-a-course)
- [Manage the platform](#manage-the-platform)
- [Everyday commands](#everyday-commands)
- [Settings](#settings)
- [How it works](#how-it-works)
- [Go live](#go-live)
- [Keep it running](#keep-it-running)
- [Troubleshooting](#troubleshooting)

## Current status

The platform is still being built and is **not ready for real customers**.

| Area | State |
|---|---|
| Registration, login, logout, email verification, passwords, profile, signed-in devices, two-step login for administrators | Working from website to database |
| Home, course and bundle pages, course search | Show the published courses in the database |
| Free courses, learner dashboard, My Courses, progress, live sessions, certificates list | Working from website to database |
| A learner's orders and receipts, notifications, settings | Working from website to database. Receipts are not tax invoices |
| Course player | Lessons, progress and completion work. Text lessons, quizzes and assignments work; videos and documents show "not available yet" |
| Admin: courses, categories, modules and lessons | Working from website to database. Text lessons, quizzes and assignments only: videos and files cannot be uploaded yet |
| Admin: dashboard, bundles, coupons, live sessions, students, enrollments, payments, reports, announcements, settings, audit log | Working from website to database. Refunds are made in Razorpay, not here |
| Resources, and the admin pages for content library and certificates | Only open to the right signed-in user, but their content is still sample data |
| Contact page, certificate check | Working. Messages appear under **Messages** and are emailed to the support address. Certificates cannot be issued yet |
| Deleting a learner's account | Learners can ask, and administrators see the request. Erasing the personal details is not built |
| Checkout page | Shows the real item and price and checks coupons, but the payment itself is a demo |
| Payment confirmation from Razorpay (webhook) | Built and tested |
| Creating the order with Razorpay | Not built: order IDs are placeholders, so no payment can be taken |
| Emails about payments, courses given by an administrator, and announcements | Working. They also appear under **Notifications** |
| Video playback, file uploads, certificate PDFs | Not built: video access tokens are placeholders |

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer, [Git](https://git-scm.com) and [Docker Desktop](https://www.docker.com/products/docker-desktop/). Docker runs the database and a test mailbox. Run every command from the project's main folder.

**1. Install the packages**

```sh
npm ci
```

**2. Create your settings file.** Copy `.env.example` to a new file named `.env`, then replace these placeholders:

| Setting | Replace with |
|---|---|
| `POSTGRES_PASSWORD` | A new random value. Use the same value inside `DATABASE_URL` and `TEST_DATABASE_URL` |
| `JWT_ACCESS_SECRET`, `REFRESH_TOKEN_PEPPER`, `CSRF_SECRET` | A different random value for each |
| `SEED_ADMIN_PASSWORD` | A temporary password of at least 10 characters |

This command prints one random value. Run it once for each value you need:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never commit `.env` or share it. Git already ignores it.

**3. Start the database and test mailbox**

```sh
docker compose up -d --wait
```

**4. Create the tables and the first administrator**

```sh
npm run db:generate
npm run db:deploy
npm run db:seed
```

**5. Start the API and the website**, each in its own terminal

```sh
npm run dev:api
```

```sh
npm run dev:web
```

| Open | Address |
|---|---|
| Website | http://localhost:3000 |
| API health check | http://localhost:4000/health |
| Test mailbox (every email the platform sends locally) | http://localhost:8025 |

**6. Set the administrator's password.** Log in at http://localhost:3000/login with `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. You must replace the temporary password before the admin pages open.

**7. Add sample courses (optional).** A new database has no courses, so the course pages start empty. This adds four made-up courses and two bundles. It refuses to run in staging or production.

```sh
npm run db:seed:sample
```

**Without Docker:** install PostgreSQL 16 or newer, then set `DATABASE_URL` and `TEST_DATABASE_URL` to match it. For email, set `SMTP_URL` to any mail server, or leave it empty to turn emails off.

## Add a course

1. Log in as an administrator and open **Courses**, then **Create Course**. Enter a title. This makes a draft that only administrators can see.
2. Fill in **Details** and **Pricing**, then choose **Save changes**. A price of 0 makes the course free.
3. Under **Curriculum**, add a module, then lessons. These save immediately.
4. Choose **Publish**. The course needs at least one lesson, and appears on the website within five minutes.

**Categories** on the same page renames or deletes them. **Pricing** in the course or bundle can also plan a price for later, such as a weekend sale: choose when it starts and, if you like, when today's price returns. To move a lesson to another module, edit it and choose the module.

**Quizzes:** add a lesson of the type **Quiz**, then choose **Questions** next to it. Set the score to pass, and a time limit or number of attempts if you like. Students complete the lesson by passing. They see the right answers once they pass or run out of attempts.

**Assignments:** add a lesson of the type **Assignment**, then choose **Task** next to it. Students write their answer as text; files cannot be attached yet. Grade the work under **Assignments**: enough points complete the lesson, otherwise the student reads your feedback and tries again.

Unpublishing or archiving a course also closes it for learners who have already joined. Courses that learners have joined cannot be deleted.

## Manage the platform

- **Bundles:** create one under **Bundles**, add at least two published courses, set a price above zero, then **Publish**. Bundles that have been ordered can be archived but not deleted. Changing a bundle later does not change what earlier buyers get.
- **Coupons:** create one under **Coupons**, as a percentage or an amount off. You can limit the dates, the number of uses, and which courses or bundles it works for. A code cannot be renamed, and once it is part of an order it can only be turned off. An unpaid order holds its use of the coupon for 30 minutes.
- **Reports:** choose a period under **Reports** to see revenue over time, sales per course and bundle, and how many students finished. **Export CSV** saves the table for Excel or Google Sheets. Days follow Indian time.
- **Live sessions:** create the meeting in Google Meet, Zoom or Teams, then add its link under **Live Sessions**. Students of the course see it at once, and are reminded a day and an hour before. They are also told when you change the time or cancel.
- **Announcements:** write one under **Announcements** for all students, the students of one course, or the buyers of one bundle. Send it now or choose a time. Students see it under **Notifications**, and by email if you tick that box and they have not turned these emails off. Deleting one removes it for everyone, but emails cannot be called back.
- **Two-step login:** turn it on under **Settings** with an authenticator app, and keep the recovery codes somewhere safe. On the live website, every administrator must do this before anything else opens. If someone loses both phone and codes, run `npm run admin:reset-2fa -- their@email.com` on the server.
- **Contact messages:** open **Messages**. Each one is also emailed to the support email under **Settings**, and replying to that email answers the visitor. Mark it as handled when done.
- **Contact details:** fill in **Settings** before launch. The contact page and receipts use them, and empty ones are hidden. The same page shows whether Razorpay and email are set up, and lets you change your own password.
- **Order numbers:** students see numbers such as `JL-000123`. Search for one under **Payments**.
- **Give or remove access:** use **Enrollments**, or open the student. A last day of access is optional. Every change asks for a reason, which only administrators see.
- **See how far a student is:** choose the percentage under **Enrollments** to see every lesson.
- **Suspend a student:** open them under **Students**. They are logged out everywhere at once and cannot log in until you activate the account again.
- **A student asks for their account to be deleted:** the dashboard shows it. Suspend the account to close it. Erasing the details is not built yet, because the company must first decide which payment records the law requires it to keep.
- **Refund a payment:** refund it in the Razorpay dashboard, then remove the student's access under **Enrollments**. The order keeps showing as paid here.
- **Payments that need review:** the dashboard shows a warning. Open **Payments**, then **Messages from Razorpay**, and look the payment up in the Razorpay dashboard. If it is genuine, give the student access under **Enrollments**. Then choose **Mark as reviewed**.
- **Who changed what:** see **Audit Log**.

## Everyday commands

| Command | What it does |
|---|---|
| `npm run dev:api` / `npm run dev:web` | Start the API or website and reload on changes |
| `npm test` | Run the API tests. They empty the `TEST_DATABASE_URL` database, never the main one |
| `npm run test:e2e` | Click through the built website in Chrome (run `npm run build:web` first, and stop anything on ports 3000 and 4000). Uses a database of its own |
| `npm run typecheck` | Check types in every package |
| `npm run lint:web` | Check website code style |
| `npm run db:migrate -- --name what_changed` | After editing `schema.prisma`, create a migration. Commit the new folder |
| `npm run db:deploy` | Apply existing migrations. Safe for production |
| `npm run db:seed:sample` | Add made-up courses to a development database. Safe to run again |
| `docker compose down` | Stop the database and mailbox. Data is kept |

Run the tests and the type check before every commit. GitHub runs them again after every push, together with the browser tests and a search for committed secrets: see the **Actions** tab.

## Settings

The API, database tools and Docker read `.env` in the main folder. The API refuses to start if a required setting is missing or a secret is still a placeholder.

| Setting | Purpose |
|---|---|
| `NODE_ENV` | `development`, `staging` or `production`. The last two require HTTPS and encrypted email |
| `APP_URL` | Website address. Only this address may call the API from a browser, and email links point to it |
| `COOKIE_DOMAIN` | `localhost` locally. When live, the domain shared by the website and API, such as `example.com` |
| `TRUST_PROXY_HOPS` | Number of proxies in front of the API: `0` locally, usually `1` on a hosting platform. If wrong, visitors can share one login limit or avoid it |
| `DATABASE_URL` | PostgreSQL connection |
| `JWT_ACCESS_SECRET`, `REFRESH_TOKEN_PEPPER`, `CSRF_SECRET` | Security secrets, different in every environment |
| `REQUIRE_ADMIN_2FA` | `true` makes administrators set up two-step login on a development computer too. When live they always must |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | From the Razorpay dashboard. Use test keys everywhere except production |
| `SMTP_URL` | Mail server, such as `smtp://user:password@smtp.example.com:587`. Works with Amazon SES, Resend and others |
| `EMAIL_FROM` | Sender name and address |

The remaining settings in `.env.example` (AWS, Mux, Sentry) are for features that are not built yet.

The website has two settings of its own. Set them where the website is **built**, or in `apps/web/.env.local`:

| Setting | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | API address ending in `/api/v1`. Default: `http://localhost:4000/api/v1` |
| `NEXT_PUBLIC_APP_URL` | Website address, used for search engines |

Anything starting with `NEXT_PUBLIC_` is visible to visitors, so never put a secret there.

## How it works

| Folder | Contents |
|---|---|
| `apps/web` | Website: Next.js, React, Tailwind CSS |
| `apps/api` | API: Node.js, Express, Prisma |
| `apps/api/prisma` | Database structure and migrations |
| `packages/shared` | Code used by both |

Rules to keep when changing the code:

- **Only Razorpay's signed webhook unlocks a paid course.** The "payment successful" page in the browser never does, because a visitor could fake it. Free courses can be joined directly; the server checks that the price really is zero. Administrators can give access by hand, which is logged with a reason.
- **The server decides every price.** Money is stored in whole paise, never decimals.
- **Login tokens stay in HttpOnly cookies**, never in browser storage.
- **Every admin change is written to the audit log.**
- **Every new endpoint checks** the input, the user's role, and that the user owns the data.

## Go live

Finish the items under [Current status](#current-status) first.

**Register every account in the company's name**, with at least two administrators, so access never depends on one person: GitHub, domain, hosting, database, Razorpay, and email provider.

1. **Domain.** Put the website and API on the same domain, for example `learn.example.com` and `api.example.com`. Login does not work across different domains.
2. **Database.** Use a managed PostgreSQL service with daily backups. Give the API its own database user, not the administrator.
3. **API.** Add the settings above to the hosting platform's secret storage, then use:

   | Step | Command |
   |---|---|
   | Build | `npm ci --include=dev && npm run db:generate && npm run build:api` |
   | Before each release | `npm run db:deploy` |
   | Start | `npm run start:api` |
   | Health check path | `/health` |

4. **Website.** Set the two `NEXT_PUBLIC_` settings, build with `npm ci --include=dev && npm run build:web`, and start with `npm run start:web`.
5. **Email.** Verify the sending domain with the provider (SPF, DKIM and DMARC records), or messages will land in spam.
6. **Razorpay.** Add the webhook `https://<api address>/api/v1/webhooks/razorpay` with the events `payment.captured`, `payment.failed` and `order.paid`. Its secret must match `RAZORPAY_WEBHOOK_SECRET`.
7. **First administrator.** Set `SEED_ADMIN_EMAIL` to a real mailbox, run `npm run db:seed` once, log in, replace the temporary password and set up two-step login, then remove both `SEED_ADMIN_` settings.

## Keep it running

- **Course and price changes** appear on the public pages within about a minute, five at most. The price charged always comes from the database.
- **Planned prices, scheduled announcements, session reminders and their emails** are handled by the API itself, so it must run all the time. On a host that puts idle services to sleep, they wait until it wakes up. A failed email is tried five times within two hours.
- **Backups:** practise restoring one before launch and a few times a year.
- **Payments needing attention:** a payment that does not match its order is not applied automatically. The admin dashboard shows a warning, and **Payments**, **Messages from Razorpay** says why. The API log also has `Razorpay webhook needs manual review`.
- **Updates:** run `npm audit` monthly, update, then run the tests. Four warnings under `prisma` were still open in December 2026. They are in its command-line tool, not in the running platform, and go away with a newer Prisma. Do not use `npm audit fix --force`: it can install versions that do not work together.
- **A leaked secret:** replace it at once and restart the API. Changing `JWT_ACCESS_SECRET` or `REFRESH_TOKEN_PEPPER` signs everyone out, and changing `REFRESH_TOKEN_PEPPER` also cancels unused email links and stops two-step login from working, so reset it for every administrator with `npm run admin:reset-2fa`.
- **When someone leaves:** remove them from every account above and replace the secrets they could see.

## Troubleshooting

| Problem | What to do |
|---|---|
| `Invalid environment configuration` | The message names the setting to fix in `.env` |
| `Can't reach database server` | Run `docker compose up -d --wait`, and check that the port in `DATABASE_URL` matches `POSTGRES_PORT` |
| `Authentication failed` for the database | The password is fixed when the database is first created. Use the original one in `.env` |
| The port is already in use | Change `POSTGRES_PORT` and the port in both database addresses |
| "We could not reach the server" on the website | Start the API, and check `APP_URL` and `NEXT_PUBLIC_API_URL` |
| No email arrives | Look for `Email could not be sent` in the API log. A new link can be requested once a minute |
| `Too many wrong attempts` | Five wrong passwords lock an account for 1 to 15 minutes. Waiting or resetting the password unlocks it |
| `Too many authentication attempts` | Wait 15 minutes. If it affects everyone when live, check `TRUST_PROXY_HOPS` |
