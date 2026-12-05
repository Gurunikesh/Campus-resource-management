-- ====================================================================
-- AMRITA UNIFIED CAMPUS HUB: PUBLIC LOOKUP FOR SIGNUP & ROLL SYNC
-- Migration: 003_public_lookup_and_roll_sync.sql
-- ====================================================================

-- 1. Allow unauthenticated (anon) visitors on the Signup page to read departments & sections
DROP POLICY IF EXISTS "Read departments" ON public.departments;
CREATE POLICY "Read departments" ON public.departments
    FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "Read sections" ON public.sections;
CREATE POLICY "Read sections" ON public.sections
    FOR SELECT TO anon, authenticated USING (TRUE);

-- 2. Seed standard A / B / C sections across CSE, ECE, ME
INSERT INTO public.sections (id, name, title, department_code, semester) VALUES
('CSE-S5-A', 'CSE - Sem 5 - Sec A', 'B.Tech CSE - Semester 5 (Section A)', 'CSE', 5),
('CSE-S5-B', 'CSE - Sem 5 - Sec B', 'B.Tech CSE - Semester 5 (Section B)', 'CSE', 5),
('CSE-S5-C', 'CSE - Sem 5 - Sec C', 'B.Tech CSE - Semester 5 (Section C)', 'CSE', 5),
('ECE-S5-A', 'ECE - Sem 5 - Sec A', 'B.Tech ECE - Semester 5 (Section A)', 'ECE', 5),
('ECE-S5-B', 'ECE - Sem 5 - Sec B', 'B.Tech ECE - Semester 5 (Section B)', 'ECE', 5),
('ECE-S5-C', 'ECE - Sem 5 - Sec C', 'B.Tech ECE - Semester 5 (Section C)', 'ECE', 5),
('ME-S5-A', 'ME - Sem 5 - Sec A', 'B.Tech ME - Semester 5 (Section A)', 'ME', 5),
('ME-S5-B', 'ME - Sem 5 - Sec B', 'B.Tech ME - Semester 5 (Section B)', 'ME', 5)
ON CONFLICT (id) DO NOTHING;

-- 3. Auto-create missing department / section on signup so any valid roll number works cleanly
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    requested_role TEXT;
    v_dept TEXT;
    v_section TEXT;
    v_sem INTEGER;
BEGIN
    requested_role := COALESCE(NEW.raw_user_meta_data->>'role', 'STUDENT');
    IF requested_role NOT IN ('STUDENT', 'FACULTY', 'LAB_STAFF') THEN
        requested_role := 'STUDENT';
    END IF;

    v_dept := UPPER(COALESCE(NULLIF(NEW.raw_user_meta_data->>'department', ''), 'CSE'));
    v_section := NULLIF(NEW.raw_user_meta_data->>'section_id', '');
    v_sem := COALESCE((NEW.raw_user_meta_data->>'sem')::INTEGER, 5);

    INSERT INTO public.departments (id, name, code, status)
    VALUES ('dept_' || LOWER(v_dept), v_dept || ' Department', v_dept, 'active')
    ON CONFLICT (code) DO NOTHING;

    IF v_section IS NOT NULL THEN
        INSERT INTO public.sections (id, name, title, department_code, semester)
        VALUES (v_section, v_section, v_dept || ' - Sem ' || v_sem || ' (' || v_section || ')', v_dept, v_sem)
        ON CONFLICT (id) DO NOTHING;
    END IF;

    IF EXISTS (SELECT 1 FROM public.profiles WHERE LOWER(email) = LOWER(NEW.email)) THEN
        UPDATE public.profiles
        SET id = NEW.id,
            updated_at = timezone('utc', now())
        WHERE LOWER(email) = LOWER(NEW.email);
    ELSE
        INSERT INTO public.profiles (
            id, email, full_name, role, department, roll_number, staff_id,
            section_id, designation, batch, sem, status
        )
        VALUES (
            NEW.id,
            NEW.email,
            COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
            requested_role,
            v_dept,
            NULLIF(NEW.raw_user_meta_data->>'roll_number', ''),
            NULLIF(NEW.raw_user_meta_data->>'staff_id', ''),
            v_section,
            NULLIF(NEW.raw_user_meta_data->>'designation', ''),
            COALESCE(NULLIF(NEW.raw_user_meta_data->>'batch', ''), '2024-2028'),
            v_sem,
            'active'
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
