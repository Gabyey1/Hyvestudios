# Hyvestudios Registrant Admin

Private event registration management app built with Next.js, TypeScript, and SQLite. Registration data is stored in `var/hyvestudio.sqlite`; that file is created automatically on first server start and is ignored by Git.

## Start locally

1. Install Node.js 24 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Run `npm run admin:hash-password` and enter a unique password with at least 14 characters. Put the printed `salt:hash` value in `ADMIN_PASSWORD_HASH`.
5. Set `ADMIN_EMAIL` and set `ADMIN_SESSION_SECRET` to a random value of at least 32 characters.
6. Run `npm run dev` and open `http://localhost:3000/admin/login`.

Generate a session secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Keep `.env.local` private and never commit it.

## Registrant management

- Global registrant list with event, registration status, attendance, and registration-date filters, search, sorting, and pagination.
- Event workspaces with an event-specific Registrants tab.
- Profiles show personal details, event and reference details, question snapshots with editable answers, waiver acceptance information, invitation link, QR ticket, private notes, and admin activity.
- Administrators can edit details and answers, change registration or attendance status, add registrants, resend confirmation email, copy the ticket link, view/download QR codes, and delete records with confirmation.
- Admin APIs verify the signed session on the server. Important edits are audited; attendance reversals are recorded in check-in history. Deletes remove the participant record and answers; the audit trail remains.
- New databases start empty. Administrators can create events from the Events page; each event has its own form builder, waiver, settings, analytics, and registrant workspace.

## Email

Resend Email becomes available after adding a Resend API key and a verified `EMAIL_FROM` sender to `.env.local`. Until then the API reports that email is not configured.

## Data and deployment

The project uses Node's built-in SQLite module, so the application must run with the Node.js runtime rather than an edge runtime. For a multi-instance deployment, move SQLite to a shared database service and store uploaded registration files in private object storage. File answers are preserved as question-linked URL/name values and rendered as view/download links.
