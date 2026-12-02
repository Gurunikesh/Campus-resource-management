# Amrita Unified Campus Hub — Centralized Innovation Facility & Resource Platform

A role-based campus resource management platform built from scratch with **React 19, TypeScript, Vite, Tailwind CSS v4, Supabase (PostgreSQL + Auth + RLS + Edge Functions)**, and configured for **Vercel** deployment.

## Architecture & Role Hierarchy

1. **ADMIN (`AdminPortal`)**: Full CRUD for Departments, Campus Blocks, Classrooms, Labs (pairing Lab In-Charge + Lab Staff), Clubs (assigning Club In-Charge + Student Lead), Students (with CSV import), Staff, Incubation Schemes (+ Coordinator permissions), and System Settings.
2. **DEPT_COORDINATOR (`CoordinatorPortal`)**: Standalone coordinator account scoped by department. Builds master timetables with room/faculty/section clash prevention, uses the **AI Timetable Assistant & Natural-Language Space Finder**, assigns Class Advisors, and pairs Lab In-Charges + Lab Staff.
3. **FACULTY (`FacultyPortal`)**: Views personal teaching timetable & books free classrooms/labs; inspects class timetables & Class Reps.
   - **Class Advisor (`is_advisor`)**: Scoped exclusively to their advisory section; appoints/removes up to 4 Class Representatives.
   - **Lab/Club In-Charge (`is_incharge`)**: Approves or rejects student component indents for their assigned labs/clubs.
   - **Club In-Charge (`clubs.faculty_in_charge_id`)**: Exclusive scoped governance over that club's private meetings, events, workshops, and member requests.
4. **LAB_STAFF (`LabStaffPortal`)**: Paired with Lab In-Charges; views approval status, issues/returns components (`APPROVED` → `ISSUED` → `RETURNED`), manages stock & defective units, checks in/cancels FabLab 3D-printer bookings (with 15-min no-show auto-cancel), and reserves lab free periods.
5. **STUDENT (`StudentPortal`)**: Manages academic profile & skills, checks timetable & free rooms/labs, books FabLab/3D printers, requests Lab/Club components, explores TBI incubation schemes, matches/creates Peer Hackathon teams, joins clubs, and inspects Faculty schedules.

## Supabase Setup

1. Run [001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) and [002_rls_and_rpcs.sql](supabase/migrations/002_rls_and_rpcs.sql) in the Supabase SQL Editor.
2. (Optional) Run [seed.sql](supabase/seed.sql) for initial departments, blocks, classrooms, labs, equipment, clubs, inventory, and incubation schemes.
3. Deploy [admin-user-ops](supabase/functions/admin-user-ops/index.ts) via Supabase CLI (`supabase functions deploy admin-user-ops`) so Admins can create/delete Auth users without switching sessions.
4. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## Local Development & Vercel Deployment

```bash
npm install
npm run dev
npm run build
```

Deploy directly to **Vercel** — `vercel.json` is preconfigured for Vite SPA routing (`/(.*) -> /index.html`). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Project Environment Variables.
