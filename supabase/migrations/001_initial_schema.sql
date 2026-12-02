-- ====================================================================
-- AMRITA UNIFIED CAMPUS HUB: CLEAN RELATIONAL SCHEMA
-- Migration: 001_initial_schema.sql
-- ====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Departments
CREATE TABLE IF NOT EXISTS public.departments (
    id TEXT PRIMARY KEY DEFAULT ('dept_' || gen_random_uuid()::text),
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    coordinator_id UUID,
    coordinator_name TEXT,
    description TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Campus Blocks
CREATE TABLE IF NOT EXISTS public.campus_blocks (
    id TEXT PRIMARY KEY DEFAULT ('blk_' || gen_random_uuid()::text),
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL DEFAULT 'Academic',
    floors INTEGER NOT NULL DEFAULT 1 CHECK (floors >= 1),
    location TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'maintenance')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 3. Classrooms
CREATE TABLE IF NOT EXISTS public.classrooms (
    id TEXT PRIMARY KEY DEFAULT ('cr_' || gen_random_uuid()::text),
    number TEXT NOT NULL UNIQUE,
    block_code TEXT NOT NULL REFERENCES public.campus_blocks(code) ON UPDATE CASCADE ON DELETE CASCADE,
    floor TEXT NOT NULL DEFAULT '1st Floor',
    type TEXT NOT NULL DEFAULT 'Lecture Hall',
    capacity INTEGER NOT NULL DEFAULT 60 CHECK (capacity > 0),
    department_code TEXT REFERENCES public.departments(code) ON UPDATE CASCADE ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Occupied', 'Maintenance')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 4. Sections
CREATE TABLE IF NOT EXISTS public.sections (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    title TEXT NOT NULL,
    department_code TEXT REFERENCES public.departments(code) ON UPDATE CASCADE ON DELETE SET NULL,
    semester INTEGER NOT NULL DEFAULT 5 CHECK (semester BETWEEN 1 AND 12),
    advisor_id UUID,
    advisor_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 5. User Profiles (1-to-1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('ADMIN', 'DEPT_COORDINATOR', 'FACULTY', 'LAB_STAFF', 'STUDENT')),
    department TEXT NOT NULL DEFAULT 'CSE',
    staff_id TEXT,
    roll_number TEXT UNIQUE,
    section_id TEXT REFERENCES public.sections(id) ON UPDATE CASCADE ON DELETE SET NULL,
    designation TEXT,
    cabin TEXT,
    phone TEXT,
    batch TEXT DEFAULT '2024',
    sem INTEGER DEFAULT 5,
    is_advisor BOOLEAN NOT NULL DEFAULT FALSE,
    advisory_section TEXT REFERENCES public.sections(id) ON UPDATE CASCADE ON DELETE SET NULL,
    is_incharge BOOLEAN NOT NULL DEFAULT FALSE,
    is_rep BOOLEAN NOT NULL DEFAULT FALSE,
    skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Deferred FKs from departments & sections -> profiles
ALTER TABLE public.departments
    ADD CONSTRAINT fk_departments_coordinator
    FOREIGN KEY (coordinator_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.sections
    ADD CONSTRAINT fk_sections_advisor
    FOREIGN KEY (advisor_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 6. Labs (paired Lab In-Charge + Lab Staff)
CREATE TABLE IF NOT EXISTS public.labs (
    id TEXT PRIMARY KEY DEFAULT ('lab_' || gen_random_uuid()::text),
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE,
    department_code TEXT REFERENCES public.departments(code) ON UPDATE CASCADE ON DELETE SET NULL,
    location TEXT DEFAULT '',
    capacity INTEGER NOT NULL DEFAULT 30 CHECK (capacity > 0),
    in_charge_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    in_charge_name TEXT,
    lab_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    lab_staff_name TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 7. FabLab & Lab Equipment
CREATE TABLE IF NOT EXISTS public.equipment (
    id TEXT PRIMARY KEY DEFAULT ('eq_' || gen_random_uuid()::text),
    lab_id TEXT NOT NULL REFERENCES public.labs(id) ON UPDATE CASCADE ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT '3D Printer',
    specs TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Maintenance', 'Offline')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 8. Equipment Bookings (with double-book prevention)
CREATE TABLE IF NOT EXISTS public.equipment_bookings (
    id TEXT PRIMARY KEY DEFAULT ('EB-' || floor(extract(epoch from now()) * 1000)::text || '-' || substr(gen_random_uuid()::text, 1, 4)),
    equipment_id TEXT NOT NULL REFERENCES public.equipment(id) ON DELETE CASCADE,
    equipment_name TEXT NOT NULL,
    lab_id TEXT REFERENCES public.labs(id) ON DELETE SET NULL,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    date DATE NOT NULL,
    slot TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CHECKED_IN', 'AUTO_CANCELLED', 'CANCELLED', 'COMPLETED')),
    purpose TEXT DEFAULT 'Academic / Prototype use',
    checked_in BOOLEAN NOT NULL DEFAULT FALSE,
    checked_in_at TIMESTAMPTZ,
    cancelled_reason TEXT,
    booked_by_staff BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_equipment_slot
    ON public.equipment_bookings(equipment_id, date, slot)
    WHERE status IN ('CONFIRMED', 'CHECKED_IN');

-- 9. Clubs (with scoped Faculty In-Charge & Student Lead)
CREATE TABLE IF NOT EXISTS public.clubs (
    id TEXT PRIMARY KEY DEFAULT ('club_' || gen_random_uuid()::text),
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL DEFAULT 'Technical',
    department_code TEXT REFERENCES public.departments(code) ON UPDATE CASCADE ON DELETE SET NULL,
    faculty_in_charge_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    faculty_in_charge_name TEXT,
    student_lead_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    student_lead_name TEXT,
    description TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 10. Club Memberships
CREATE TABLE IF NOT EXISTS public.club_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id TEXT NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'joined' CHECK (status IN ('pending', 'joined', 'rejected')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE (club_id, user_id)
);

-- 11. Club Activities (Meetings, Events, Workshops — scoped by Club In-Charge)
CREATE TABLE IF NOT EXISTS public.club_activities (
    id TEXT PRIMARY KEY DEFAULT ('act_' || gen_random_uuid()::text),
    club_id TEXT NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    club_name TEXT NOT NULL,
    activity_type TEXT NOT NULL CHECK (activity_type IN ('MEETING', 'EVENT', 'WORKSHOP')),
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    event_date DATE NOT NULL,
    slot TEXT DEFAULT '',
    venue TEXT NOT NULL,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 12. Master Inventory (supports both Lab & Club components)
CREATE TABLE IF NOT EXISTS public.inventory (
    id TEXT PRIMARY KEY DEFAULT ('inv_' || gen_random_uuid()::text),
    name TEXT NOT NULL,
    owner_type TEXT NOT NULL DEFAULT 'LAB' CHECK (owner_type IN ('LAB', 'CLUB')),
    lab_id TEXT REFERENCES public.labs(id) ON DELETE CASCADE,
    club_id TEXT REFERENCES public.clubs(id) ON DELETE CASCADE,
    owner_name TEXT NOT NULL,
    total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
    defective INTEGER NOT NULL DEFAULT 0 CHECK (defective >= 0),
    available INTEGER NOT NULL DEFAULT 0 CHECK (available >= 0),
    specs TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CHECK (defective <= total),
    CHECK (available <= total - defective)
);

-- 13. Resource Requests / Indents
CREATE TABLE IF NOT EXISTS public.resource_requests (
    id TEXT PRIMARY KEY DEFAULT ('REQ-' || substr(gen_random_uuid()::text, 1, 6)),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    component_id TEXT NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    owner_type TEXT NOT NULL DEFAULT 'LAB' CHECK (owner_type IN ('LAB', 'CLUB')),
    lab_id TEXT REFERENCES public.labs(id) ON DELETE SET NULL,
    club_id TEXT REFERENCES public.clubs(id) ON DELETE SET NULL,
    owner_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING_INCHARGE' CHECK (status IN ('PENDING_INCHARGE', 'APPROVED', 'ISSUED', 'RETURNED', 'CANCELLED')),
    incharge_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    incharge_name TEXT,
    staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    date_display TEXT NOT NULL DEFAULT 'Today',
    deadline TEXT DEFAULT '-',
    purpose TEXT DEFAULT '',
    note TEXT DEFAULT '',
    issue_time TIMESTAMPTZ,
    return_time TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 14. Master Timetable & Free-Slot Reservations
CREATE TABLE IF NOT EXISTS public.timetable (
    id TEXT PRIMARY KEY DEFAULT ('tt_' || gen_random_uuid()::text),
    section_id TEXT REFERENCES public.sections(id) ON DELETE CASCADE,
    day TEXT NOT NULL CHECK (day IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
    slot TEXT NOT NULL,
    subject TEXT NOT NULL,
    faculty_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    faculty_name TEXT NOT NULL,
    room TEXT NOT NULL,
    booking_type TEXT NOT NULL DEFAULT 'REGULAR' CHECK (booking_type IN ('REGULAR', 'EXTRA_SESSION', 'LAB_FREE_SLOT')),
    booked_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_timetable_room_slot
    ON public.timetable(day, slot, room);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_timetable_faculty_slot
    ON public.timetable(day, slot, faculty_id)
    WHERE faculty_id IS NOT NULL;

-- 15. Peer Hackathon Projects & Join Requests
CREATE TABLE IF NOT EXISTS public.hackathon_projects (
    id TEXT PRIMARY KEY DEFAULT ('hk_' || gen_random_uuid()::text),
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    roles TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.hackathon_join_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hackathon_id TEXT NOT NULL REFERENCES public.hackathon_projects(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    pitch TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'ACCEPTED', 'REJECTED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE (hackathon_id, student_id)
);

-- 16. Incubation Schemes, Student Interests & Coordinator Permissions
CREATE TABLE IF NOT EXISTS public.incubation_schemes (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    entity TEXT NOT NULL DEFAULT 'Amrita TBI',
    stage TEXT NOT NULL DEFAULT 'Idea to Prototype',
    description TEXT NOT NULL,
    department_code TEXT NOT NULL DEFAULT 'ALL',
    eligibility TEXT NOT NULL,
    poc TEXT DEFAULT 'TBI Office',
    poc_email TEXT DEFAULT 'tbi@amrita.edu',
    start_date DATE NOT NULL,
    deadline DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'upcoming', 'expired')),
    application_link TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.incubation_interests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scheme_id INTEGER NOT NULL REFERENCES public.incubation_schemes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    idea_summary TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE (scheme_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.incubation_permissions (
    id SERIAL PRIMARY KEY,
    coordinator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    coordinator_name TEXT NOT NULL,
    department_code TEXT,
    schemes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    can_edit BOOLEAN NOT NULL DEFAULT FALSE,
    can_delete BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 17. Admin Settings
CREATE TABLE IF NOT EXISTS public.admin_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_section ON public.profiles(section_id);
CREATE INDEX IF NOT EXISTS idx_profiles_roll ON public.profiles(roll_number);
CREATE INDEX IF NOT EXISTS idx_timetable_section ON public.timetable(section_id);
CREATE INDEX IF NOT EXISTS idx_timetable_faculty ON public.timetable(faculty_id);
CREATE INDEX IF NOT EXISTS idx_resource_requests_incharge ON public.resource_requests(incharge_id, status);
CREATE INDEX IF NOT EXISTS idx_resource_requests_student ON public.resource_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_club_activities_club ON public.club_activities(club_id);

-- Trigger to auto-create/link profile on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    requested_role TEXT;
BEGIN
    requested_role := COALESCE(NEW.raw_user_meta_data->>'role', 'STUDENT');
    -- Prevent privilege escalation via self-signup metadata
    IF requested_role NOT IN ('STUDENT', 'FACULTY', 'LAB_STAFF') THEN
        requested_role := 'STUDENT';
    END IF;

    IF EXISTS (SELECT 1 FROM public.profiles WHERE LOWER(email) = LOWER(NEW.email)) THEN
        UPDATE public.profiles
        SET id = NEW.id,
            updated_at = timezone('utc', now())
        WHERE LOWER(email) = LOWER(NEW.email);
    ELSE
        INSERT INTO public.profiles (
            id,
            email,
            full_name,
            role,
            department,
            roll_number,
            staff_id,
            section_id,
            designation,
            batch,
            sem,
            status
        )
        VALUES (
            NEW.id,
            NEW.email,
            COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
            requested_role,
            COALESCE(NEW.raw_user_meta_data->>'department', 'CSE'),
            NULLIF(NEW.raw_user_meta_data->>'roll_number', ''),
            NULLIF(NEW.raw_user_meta_data->>'staff_id', ''),
            NULLIF(NEW.raw_user_meta_data->>'section_id', ''),
            NULLIF(NEW.raw_user_meta_data->>'designation', ''),
            COALESCE(NEW.raw_user_meta_data->>'batch', '2024'),
            COALESCE((NEW.raw_user_meta_data->>'sem')::INTEGER, 5),
            'active'
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
