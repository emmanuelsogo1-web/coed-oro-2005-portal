-- COED Oro 2005 Set database foundation. Execute in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.admin_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null,
 role text not null check(role in ('super_admin','general_coordinator','assistant_coordinator','secretary','finance_admin','events_admin','welfare_admin','moderator','viewer')),
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.members (
 id uuid primary key default gen_random_uuid(),
 member_code text unique,
 full_name text not null,
 phone_e164 text,
 email text,
 birthday date,
 joined_on date not null default current_date,
 executive_role text,
 status text not null default 'active' check(status in ('active','inactive','pending','deceased')),
 whatsapp_opt_in boolean not null default false,
 opt_in_at timestamptz,
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.announcements (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 body text not null,
 status text not null default 'draft' check(status in ('draft','pending_approval','approved','published','cancelled')),
 created_by uuid references public.admin_profiles(id),
 approved_by uuid references public.admin_profiles(id),
 approved_at timestamptz,
 published_at timestamptz,
 delivery_method text not null default 'admin_copy_to_existing_group',
 created_at timestamptz not null default now()
);
create table if not exists public.events (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 description text,
 venue text,
 starts_at timestamptz not null,
 ends_at timestamptz,
 registration_deadline timestamptz,
 status text not null default 'planned' check(status in ('planned','open','completed','cancelled')),
 created_by uuid references public.admin_profiles(id),
 created_at timestamptz not null default now()
);
create table if not exists public.event_registrations (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 member_id uuid not null references public.members(id) on delete cascade,
 attendance_status text not null default 'registered' check(attendance_status in ('registered','attended','absent','cancelled')),
 registered_at timestamptz not null default now(),
 unique(event_id,member_id)
);
create table if not exists public.contribution_categories (
 id uuid primary key default gen_random_uuid(),
 name text not null unique,
 description text,
 is_active boolean not null default true
);
create table if not exists public.contributions (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.members(id),
 category_id uuid references public.contribution_categories(id),
 amount numeric(12,2) not null check(amount>0),
 currency text not null default 'NGN',
 period_month date,
 payment_reference text,
 payment_date date,
 status text not null default 'pending' check(status in ('pending','verified','rejected','refunded')),
 verified_by uuid references public.admin_profiles(id),
 verified_at timestamptz,
 notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.welfare_cases (
 id uuid primary key default gen_random_uuid(),
 member_id uuid references public.members(id),
 subject text not null,
 details text not null,
 urgency text not null default 'normal' check(urgency in ('low','normal','urgent','emergency')),
 status text not null default 'open' check(status in ('open','in_review','approved','resolved','closed')),
 assigned_to uuid references public.admin_profiles(id),
 created_at timestamptz not null default now(),
 resolved_at timestamptz
);
create table if not exists public.moderation_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_member_id uuid references public.members(id),
 reported_member_id uuid references public.members(id),
 category text not null,
 description text not null,
 evidence_reference text,
 status text not null default 'open' check(status in ('open','reviewing','actioned','dismissed')),
 reviewed_by uuid references public.admin_profiles(id),
 admin_notes text,
 created_at timestamptz not null default now()
);
create table if not exists public.ai_knowledge (
 id uuid primary key default gen_random_uuid(),
 question text not null,
 approved_answer text not null,
 category text,
 is_published boolean not null default false,
 updated_by uuid references public.admin_profiles(id),
 updated_at timestamptz not null default now()
);
create table if not exists public.message_preferences (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.members(id) on delete cascade,
 category text not null check(category in ('announcements','events','dues','birthdays','welfare')),
 opted_in boolean not null default false,
 updated_at timestamptz not null default now(),
 unique(member_id,category)
);
create table if not exists public.audit_logs (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid references public.admin_profiles(id),
 action text not null,
 entity_type text not null,
 entity_id uuid,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);

-- Seed contribution categories; no member financial data is seeded.
insert into public.contribution_categories(name,description) values
 ('Monthly Dues','Regular monthly member dues'),
 ('Welfare','Member welfare and emergency support'),
 ('Events','Reunion and event contributions'),
 ('Donation','Voluntary donations')
on conflict(name) do nothing;

-- Enable RLS on all tables. No permissive policies are added by default.
-- Add policies only after assigning admin roles and reviewing access requirements.
do $$ declare t text; begin
 foreach t in array array['admin_profiles','members','announcements','events','event_registrations','contribution_categories','contributions','welfare_cases','moderation_reports','ai_knowledge','message_preferences','audit_logs']
 loop execute format('alter table public.%I enable row level security',t); end loop;
end $$;

-- Example helper for checking an active admin profile; use in reviewed policies.
create or replace function public.current_admin_role()
returns text language sql stable security definer set search_path=public
as $$ select role from public.admin_profiles where id=auth.uid() and is_active=true limit 1 $$;

-- Intentionally no broad SELECT/INSERT/UPDATE policies. This is fail-closed.
-- Production deployment requires role-scoped policies and tests before UI data access.

-- Role-aware policies for the first admin portal release.
-- Run after creating the first Supabase Auth user and inserting its admin_profiles row.
-- These policies are intentionally conservative. Review them against the real executive roster.

create or replace function public.has_any_admin_role(allowed_roles text[])
returns boolean language sql stable security definer set search_path=public
as $$
  select exists (
    select 1 from public.admin_profiles
    where id = auth.uid() and is_active = true and role = any(allowed_roles)
  )
$$;

-- Admin directory: an administrator may see their own profile; only super admins manage roles.
drop policy if exists admin_profiles_read_self_or_super on public.admin_profiles;
create policy admin_profiles_read_self_or_super on public.admin_profiles
for select to authenticated
using (id = auth.uid() or public.has_any_admin_role(array['super_admin']));
drop policy if exists admin_profiles_manage_super on public.admin_profiles;
create policy admin_profiles_manage_super on public.admin_profiles
for all to authenticated
using (public.has_any_admin_role(array['super_admin']))
with check (public.has_any_admin_role(array['super_admin']));

-- Member directory: all active admins may read; only coordinator/secretariat roles may edit.
drop policy if exists members_read_admins on public.members;
create policy members_read_admins on public.members for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary','finance_admin','events_admin','welfare_admin','moderator','viewer']));
drop policy if exists members_manage_coordinators on public.members;
create policy members_manage_coordinators on public.members for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary']));

-- Announcements: coordinators and secretary prepare and manage drafts.
drop policy if exists announcements_read_admins on public.announcements;
create policy announcements_read_admins on public.announcements for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary','viewer']));
drop policy if exists announcements_manage_coordinators on public.announcements;
create policy announcements_manage_coordinators on public.announcements for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary']));

-- Events and registrations.
drop policy if exists events_read_admins on public.events;
create policy events_read_admins on public.events for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary','events_admin','viewer']));
drop policy if exists events_manage on public.events;
create policy events_manage on public.events for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','events_admin']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','events_admin']));
drop policy if exists registrations_read on public.event_registrations;
create policy registrations_read on public.event_registrations for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary','events_admin','viewer']));
drop policy if exists registrations_manage on public.event_registrations;
create policy registrations_manage on public.event_registrations for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','events_admin']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','events_admin']));

-- Finance: restricted to finance and senior coordinator roles.
drop policy if exists categories_read_finance_admins on public.contribution_categories;
create policy categories_read_finance_admins on public.contribution_categories for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','finance_admin','viewer']));
drop policy if exists categories_manage_finance on public.contribution_categories;
create policy categories_manage_finance on public.contribution_categories for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','finance_admin']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','finance_admin']));
drop policy if exists contributions_read_finance on public.contributions;
create policy contributions_read_finance on public.contributions for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','finance_admin']));
drop policy if exists contributions_manage_finance on public.contributions;
create policy contributions_manage_finance on public.contributions for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','finance_admin']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','finance_admin']));

-- Welfare and moderation cases are separately restricted.
drop policy if exists welfare_read_authorized on public.welfare_cases;
create policy welfare_read_authorized on public.welfare_cases for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','welfare_admin']));
drop policy if exists welfare_manage_authorized on public.welfare_cases;
create policy welfare_manage_authorized on public.welfare_cases for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','welfare_admin']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','welfare_admin']));
drop policy if exists moderation_read_authorized on public.moderation_reports;
create policy moderation_read_authorized on public.moderation_reports for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','moderator']));
drop policy if exists moderation_manage_authorized on public.moderation_reports;
create policy moderation_manage_authorized on public.moderation_reports for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','moderator']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','moderator']));

-- Approved AI knowledge can be read by all admins; designated roles maintain it.
drop policy if exists ai_knowledge_read_admins on public.ai_knowledge;
create policy ai_knowledge_read_admins on public.ai_knowledge for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary','events_admin','finance_admin','welfare_admin','moderator','viewer']));
drop policy if exists ai_knowledge_manage on public.ai_knowledge;
create policy ai_knowledge_manage on public.ai_knowledge for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','secretary']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','secretary']));

-- Member notification preferences are visible to senior admins; no automatic opt-in is implied.
drop policy if exists preferences_read on public.message_preferences;
create policy preferences_read on public.message_preferences for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary']));
drop policy if exists preferences_manage on public.message_preferences;
create policy preferences_manage on public.message_preferences for all to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator','secretary']))
with check (public.has_any_admin_role(array['super_admin','general_coordinator','secretary']));

-- Audit trail: active admins can add events; senior admins can inspect them.
drop policy if exists audit_insert_admins on public.audit_logs;
create policy audit_insert_admins on public.audit_logs for insert to authenticated
with check (actor_id = auth.uid() and public.has_any_admin_role(array['super_admin','general_coordinator','assistant_coordinator','secretary','finance_admin','events_admin','welfare_admin','moderator']));
drop policy if exists audit_read_senior on public.audit_logs;
create policy audit_read_senior on public.audit_logs for select to authenticated
using (public.has_any_admin_role(array['super_admin','general_coordinator']));

-- Important: RLS protects rows, not individual columns. Keep highly sensitive welfare details
-- out of the general member table. Review column grants and test every role before production.
