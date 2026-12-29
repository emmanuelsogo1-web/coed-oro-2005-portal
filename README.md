# COED Oro 2005 Set — Digital Community Management System

A companion administration portal for the existing COED Oro 2005 Set WhatsApp community.

## Version 0.3 foundation
- Group-branded responsive Next.js admin dashboard.
- Supabase email/password sign-in and session refresh.
- Dashboard routes require an authenticated user with an active `admin_profiles` record.
- Role-aware Row Level Security policies for members, announcements, events, finance, welfare, moderation and audit records.
- Sign-out control and access-denied handling.
- Existing large WhatsApp group remains human-administered: the portal prepares copy-ready announcements.

**Important:** This is a development foundation, not a deployed or production-certified service. The dashboard's operational tables still contain illustrative demo records until each module is connected to Supabase. The SQL policies need to be reviewed and tested with every executive role before real member or financial data is entered.

## Requirements
- Node.js 20+
- A Supabase project

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Supabase setup
1. Create a Supabase project.
2. In Supabase **SQL Editor**, run `supabase/schema.sql`.
3. In Supabase **Authentication → Users**, create the first administrator user.
4. Copy that user's UUID. In the SQL Editor, insert an active profile (replace the values):

```sql
insert into public.admin_profiles (id, full_name, role, is_active)
values ('AUTH_USER_UUID_HERE', 'General Coordinator', 'super_admin', true);
```

5. Copy the Project URL and publishable/anon key from **Project Settings → API** into `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

6. Restart the development server. Sign in using the administrator email and password.
7. Add further admins through Supabase Auth, then create their `admin_profiles` records with only the role they need.

Never put the Supabase service-role key in a `NEXT_PUBLIC_` variable or browser code. The current app does not need the service-role key.

## Roles
- `super_admin`: full system administration.
- `general_coordinator`: senior operational access.
- `assistant_coordinator`, `secretary`: member and announcement workflows.
- `finance_admin`: contributions and finance.
- `events_admin`: events and attendance.
- `welfare_admin`: confidential welfare cases.
- `moderator`: moderation reports.
- `viewer`: limited read access.

The exact role mapping should be approved by the executive team before adding real users. RLS is row-based; it does not hide individual columns in a row. Keep highly sensitive welfare notes out of the general member record and consider splitting private contact data into a separately protected table before production.

## WhatsApp operating model
The existing WhatsApp group has 101–500 members. Do not assume the official WhatsApp Business Platform can freely join, read or administer that group. This release prepares announcements for an authorized human admin to post. A separate private WhatsApp assistant can be considered later for members who explicitly opt in, subject to Meta's current eligibility and messaging rules.

Do not use unofficial WhatsApp Web automation, scraping or session-cookie reuse.

## Before production
- Connect each dashboard module to real Supabase queries and forms; remove demo data.
- Review and test every RLS policy with separate test accounts for each role.
- Confirm member data accuracy and obtain approval for who can view phone numbers, birthdays and financial records.
- Add audit logging to every sensitive create/update/delete action.
- Add backups, monitoring, incident response and a privacy/retention policy.
- Configure official WhatsApp messaging only after consent, opt-out handling and template approval are in place.
- Choose and integrate a payment provider only after the finance team approves the workflow. Keep payment verification admin-controlled.
