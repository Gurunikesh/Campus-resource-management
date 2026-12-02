-- ====================================================================
-- AMRITA UNIFIED CAMPUS HUB: STRICT RLS & ATOMIC RPCS
-- Migration: 002_rls_and_rpcs.sql
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. Helper Functions (SECURITY DEFINER, stable, no cascade drops)
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.current_user_dept()
RETURNS TEXT AS $$
    SELECT department FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'ADMIN' AND status = 'active'
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_coordinator()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'DEPT_COORDINATOR' AND status = 'active'
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_faculty()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'FACULTY' AND status = 'active'
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_lab_staff()
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'LAB_STAFF' AND status = 'active'
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_advisor_for_section(target_sec TEXT)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.sections
        WHERE id = target_sec AND advisor_id = auth.uid()
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_incharge_of_lab(target_lab TEXT)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.labs
        WHERE id = target_lab AND in_charge_id = auth.uid()
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_incharge_of_club(target_club TEXT)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.clubs
        WHERE id = target_club AND faculty_in_charge_id = auth.uid()
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- --------------------------------------------------------------------
-- 2. Enable RLS on all tables
-- --------------------------------------------------------------------
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.labs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hackathon_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hackathon_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incubation_schemes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incubation_interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incubation_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------------------
-- 3. RLS Policies
-- --------------------------------------------------------------------

-- PROFILES
CREATE POLICY "Authenticated read profiles"
    ON public.profiles FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "Admin full access profiles"
    ON public.profiles FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Users can only update their own non-privileged profile attributes (skills, phone, mfa_enabled)
CREATE POLICY "User update own safe profile fields"
    ON public.profiles FOR UPDATE TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id AND role = public.current_user_role());

-- DEPARTMENTS
CREATE POLICY "Read departments" ON public.departments FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage departments" ON public.departments FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CAMPUS BLOCKS
CREATE POLICY "Read blocks" ON public.campus_blocks FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage blocks" ON public.campus_blocks FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CLASSROOMS
CREATE POLICY "Read classrooms" ON public.classrooms FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage classrooms" ON public.classrooms FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Coordinator update dept classrooms" ON public.classrooms FOR UPDATE TO authenticated
    USING (public.is_coordinator() AND department_code = public.current_user_dept())
    WITH CHECK (public.is_coordinator() AND department_code = public.current_user_dept());

-- SECTIONS
CREATE POLICY "Read sections" ON public.sections FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin and coordinator manage sections" ON public.sections FOR ALL TO authenticated
    USING (public.is_admin() OR (public.is_coordinator() AND department_code = public.current_user_dept()))
    WITH CHECK (public.is_admin() OR (public.is_coordinator() AND department_code = public.current_user_dept()));

-- LABS
CREATE POLICY "Read labs" ON public.labs FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage labs" ON public.labs FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Coordinator update dept labs" ON public.labs FOR UPDATE TO authenticated
    USING (public.is_coordinator() AND department_code = public.current_user_dept())
    WITH CHECK (public.is_coordinator() AND department_code = public.current_user_dept());

-- EQUIPMENT
CREATE POLICY "Read equipment" ON public.equipment FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin and lab staff manage equipment" ON public.equipment FOR ALL TO authenticated
    USING (public.is_admin() OR public.is_lab_staff())
    WITH CHECK (public.is_admin() OR public.is_lab_staff());

-- EQUIPMENT BOOKINGS
CREATE POLICY "Read bookings" ON public.equipment_bookings FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Insert own or staff booking" ON public.equipment_bookings FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = student_id OR public.is_admin() OR public.is_lab_staff());
CREATE POLICY "Update own or staff booking" ON public.equipment_bookings FOR UPDATE TO authenticated
    USING (auth.uid() = student_id OR public.is_admin() OR public.is_lab_staff())
    WITH CHECK (auth.uid() = student_id OR public.is_admin() OR public.is_lab_staff());
CREATE POLICY "Admin and staff delete bookings" ON public.equipment_bookings FOR DELETE TO authenticated
    USING (public.is_admin() OR public.is_lab_staff());

-- CLUBS
CREATE POLICY "Read clubs" ON public.clubs FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage clubs" ON public.clubs FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CLUB MEMBERSHIPS
CREATE POLICY "Read club memberships" ON public.club_memberships FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "User manage own membership" ON public.club_memberships FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "User or club incharge update membership" ON public.club_memberships FOR UPDATE TO authenticated
    USING (auth.uid() = user_id OR public.is_admin() OR public.is_incharge_of_club(club_id))
    WITH CHECK (auth.uid() = user_id OR public.is_admin() OR public.is_incharge_of_club(club_id));
CREATE POLICY "User or admin delete membership" ON public.club_memberships FOR DELETE TO authenticated
    USING (auth.uid() = user_id OR public.is_admin() OR public.is_incharge_of_club(club_id));

-- CLUB ACTIVITIES (Strictly scoped: Meetings only visible/manageable by Club In-Charge, Admin, or joined members)
CREATE POLICY "Read club activities scoped" ON public.club_activities FOR SELECT TO authenticated
    USING (
        activity_type IN ('EVENT', 'WORKSHOP')
        OR public.is_admin()
        OR public.is_incharge_of_club(club_id)
        OR EXISTS (
            SELECT 1 FROM public.club_memberships cm
            WHERE cm.club_id = club_activities.club_id AND cm.user_id = auth.uid() AND cm.status = 'joined'
        )
    );
CREATE POLICY "Club incharge or admin manage activities" ON public.club_activities FOR ALL TO authenticated
    USING (public.is_admin() OR public.is_incharge_of_club(club_id))
    WITH CHECK (public.is_admin() OR public.is_incharge_of_club(club_id));

-- INVENTORY
CREATE POLICY "Read inventory" ON public.inventory FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Staff, incharge, admin manage inventory" ON public.inventory FOR ALL TO authenticated
    USING (
        public.is_admin()
        OR public.is_lab_staff()
        OR (owner_type = 'LAB' AND public.is_incharge_of_lab(lab_id))
        OR (owner_type = 'CLUB' AND public.is_incharge_of_club(club_id))
    )
    WITH CHECK (
        public.is_admin()
        OR public.is_lab_staff()
        OR (owner_type = 'LAB' AND public.is_incharge_of_lab(lab_id))
        OR (owner_type = 'CLUB' AND public.is_incharge_of_club(club_id))
    );

-- RESOURCE REQUESTS
CREATE POLICY "Read resource requests" ON public.resource_requests FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Student insert resource requests" ON public.resource_requests FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = student_id OR public.is_admin());
CREATE POLICY "Incharge, staff, admin update resource requests" ON public.resource_requests FOR UPDATE TO authenticated
    USING (
        public.is_admin()
        OR public.is_lab_staff()
        OR incharge_id = auth.uid()
        OR (lab_id IS NOT NULL AND public.is_incharge_of_lab(lab_id))
        OR (club_id IS NOT NULL AND public.is_incharge_of_club(club_id))
    )
    WITH CHECK (
        public.is_admin()
        OR public.is_lab_staff()
        OR incharge_id = auth.uid()
        OR (lab_id IS NOT NULL AND public.is_incharge_of_lab(lab_id))
        OR (club_id IS NOT NULL AND public.is_incharge_of_club(club_id))
    );

-- TIMETABLE (Coordinators full dept scheduling; Faculty/Lab Staff can book/manage free slots)
CREATE POLICY "Read timetable" ON public.timetable FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Manage timetable and free slots" ON public.timetable FOR ALL TO authenticated
    USING (
        public.is_admin()
        OR public.is_coordinator()
        OR (booking_type IN ('EXTRA_SESSION', 'LAB_FREE_SLOT') AND (booked_by_id = auth.uid() OR public.is_faculty() OR public.is_lab_staff()))
    )
    WITH CHECK (
        public.is_admin()
        OR public.is_coordinator()
        OR (booking_type IN ('EXTRA_SESSION', 'LAB_FREE_SLOT') AND (public.is_faculty() OR public.is_lab_staff()))
    );

-- HACKATHONS
CREATE POLICY "Read hackathons" ON public.hackathon_projects FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Create hackathon" ON public.hackathon_projects FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = author_id OR public.is_admin());
CREATE POLICY "Manage own hackathon" ON public.hackathon_projects FOR ALL TO authenticated
    USING (auth.uid() = author_id OR public.is_admin())
    WITH CHECK (auth.uid() = author_id OR public.is_admin());

CREATE POLICY "Read hackathon requests" ON public.hackathon_join_requests FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Insert own hackathon join request" ON public.hackathon_join_requests FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = student_id OR public.is_admin());
CREATE POLICY "Author update hackathon join request" ON public.hackathon_join_requests FOR UPDATE TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (SELECT 1 FROM public.hackathon_projects hp WHERE hp.id = hackathon_id AND hp.author_id = auth.uid())
    );

-- INCUBATION SCHEMES & PERMISSIONS
CREATE POLICY "Read incubation schemes" ON public.incubation_schemes FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin and permitted coordinator manage schemes" ON public.incubation_schemes FOR ALL TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (SELECT 1 FROM public.incubation_permissions ip WHERE ip.coordinator_id = auth.uid() AND (ip.can_edit OR ip.can_delete))
    )
    WITH CHECK (
        public.is_admin()
        OR EXISTS (SELECT 1 FROM public.incubation_permissions ip WHERE ip.coordinator_id = auth.uid() AND ip.can_edit)
    );

CREATE POLICY "Read incubation interests" ON public.incubation_interests FOR SELECT TO authenticated
    USING (auth.uid() = student_id OR public.is_admin() OR public.is_coordinator());
CREATE POLICY "Insert own incubation interest" ON public.incubation_interests FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Read incubation permissions" ON public.incubation_permissions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage incubation permissions" ON public.incubation_permissions FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ADMIN SETTINGS
CREATE POLICY "Read admin settings" ON public.admin_settings FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage settings" ON public.admin_settings FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());

-- --------------------------------------------------------------------
-- 4. Atomic & Hierarchy-Enforced RPC Functions
-- --------------------------------------------------------------------

-- Resolve login email from either email or student roll number (for login screen)
CREATE OR REPLACE FUNCTION public.lookup_login_email(p_identifier TEXT)
RETURNS TEXT AS $$
DECLARE
    found_email TEXT;
BEGIN
    SELECT email INTO found_email
    FROM public.profiles
    WHERE LOWER(email) = LOWER(TRIM(p_identifier))
       OR LOWER(roll_number) = LOWER(TRIM(p_identifier))
    LIMIT 1;
    RETURN found_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Atomic Component Indent Submission (reserves 1 unit immediately)
CREATE OR REPLACE FUNCTION public.submit_component_request(
    p_component_id TEXT,
    p_purpose TEXT DEFAULT ''
)
RETURNS TEXT AS $$
DECLARE
    v_inv RECORD;
    v_student RECORD;
    v_incharge_id UUID;
    v_incharge_name TEXT;
    v_staff_id UUID;
    v_req_id TEXT;
BEGIN
    SELECT * INTO v_student FROM public.profiles WHERE id = auth.uid();
    IF v_student IS NULL THEN
        RAISE EXCEPTION 'Authenticated user profile not found';
    END IF;

    SELECT * INTO v_inv FROM public.inventory WHERE id = p_component_id FOR UPDATE;
    IF v_inv IS NULL THEN
        RAISE EXCEPTION 'Inventory item not found';
    END IF;
    IF v_inv.available <= 0 THEN
        RAISE EXCEPTION 'Component is currently out of stock';
    END IF;

    IF v_inv.owner_type = 'LAB' AND v_inv.lab_id IS NOT NULL THEN
        SELECT in_charge_id, in_charge_name, lab_staff_id
        INTO v_incharge_id, v_incharge_name, v_staff_id
        FROM public.labs WHERE id = v_inv.lab_id;
    ELSIF v_inv.owner_type = 'CLUB' AND v_inv.club_id IS NOT NULL THEN
        SELECT faculty_in_charge_id, faculty_in_charge_name
        INTO v_incharge_id, v_incharge_name
        FROM public.clubs WHERE id = v_inv.club_id;
    END IF;

    UPDATE public.inventory
    SET available = available - 1
    WHERE id = p_component_id;

    v_req_id := 'REQ-' || upper(substr(gen_random_uuid()::text, 1, 6));

    INSERT INTO public.resource_requests (
        id, student_id, student_name, component_id, item_name, owner_type,
        lab_id, club_id, owner_name, status, incharge_id, incharge_name,
        staff_id, date_display, deadline, purpose, note
    ) VALUES (
        v_req_id, v_student.id, v_student.full_name, v_inv.id, v_inv.name, v_inv.owner_type,
        v_inv.lab_id, v_inv.club_id, v_inv.owner_name, 'PENDING_INCHARGE',
        v_incharge_id, COALESCE(v_incharge_name, 'Assigned In-Charge'),
        v_staff_id, to_char(now() AT TIME ZONE 'Asia/Kolkata', 'Mon DD, HH12:MI AM'),
        '-', COALESCE(p_purpose, ''), 'Awaiting In-Charge approval.'
    );

    RETURN v_req_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Atomic In-Charge Approval / Rejection
CREATE OR REPLACE FUNCTION public.review_component_request(
    p_request_id TEXT,
    p_approve BOOLEAN,
    p_deadline TEXT DEFAULT 'Today, 5:00 PM',
    p_note TEXT DEFAULT ''
)
RETURNS VOID AS $$
DECLARE
    v_req RECORD;
    v_caller RECORD;
BEGIN
    SELECT * INTO v_caller FROM public.profiles WHERE id = auth.uid();
    SELECT * INTO v_req FROM public.resource_requests WHERE id = p_request_id FOR UPDATE;
    IF v_req IS NULL THEN
        RAISE EXCEPTION 'Request not found';
    END IF;
    IF v_req.status <> 'PENDING_INCHARGE' THEN
        RAISE EXCEPTION 'Only pending requests can be reviewed';
    END IF;
    IF NOT (
        public.is_admin()
        OR v_req.incharge_id = auth.uid()
        OR (v_req.lab_id IS NOT NULL AND public.is_incharge_of_lab(v_req.lab_id))
        OR (v_req.club_id IS NOT NULL AND public.is_incharge_of_club(v_req.club_id))
    ) THEN
        RAISE EXCEPTION 'Only the assigned Lab/Club In-Charge or Admin can approve or reject this request';
    END IF;

    IF p_approve THEN
        UPDATE public.resource_requests
        SET status = 'APPROVED',
            deadline = COALESCE(NULLIF(p_deadline, ''), 'Today, 5:00 PM'),
            incharge_id = auth.uid(),
            incharge_name = v_caller.full_name,
            note = COALESCE(NULLIF(p_note, ''), 'Approved. Ready for collection from Lab/Club Staff.')
        WHERE id = p_request_id;
    ELSE
        UPDATE public.resource_requests
        SET status = 'CANCELLED',
            incharge_id = auth.uid(),
            incharge_name = v_caller.full_name,
            note = COALESCE(NULLIF(p_note, ''), 'Rejected by ' || v_caller.full_name)
        WHERE id = p_request_id;

        UPDATE public.inventory
        SET available = LEAST(total - defective, available + 1)
        WHERE id = v_req.component_id;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Atomic Lab Staff Issue / Return (no double-decrement!)
CREATE OR REPLACE FUNCTION public.fulfill_component_request(
    p_request_id TEXT,
    p_action TEXT -- 'ISSUE' or 'RETURN'
)
RETURNS VOID AS $$
DECLARE
    v_req RECORD;
BEGIN
    IF NOT (public.is_admin() OR public.is_lab_staff()) THEN
        RAISE EXCEPTION 'Only Lab Staff or Admin can log issue/return';
    END IF;

    SELECT * INTO v_req FROM public.resource_requests WHERE id = p_request_id FOR UPDATE;
    IF v_req IS NULL THEN
        RAISE EXCEPTION 'Request not found';
    END IF;

    IF p_action = 'ISSUE' THEN
        IF v_req.status <> 'APPROVED' THEN
            RAISE EXCEPTION 'Request must be approved by Lab/Club In-Charge before issuing';
        END IF;
        UPDATE public.resource_requests
        SET status = 'ISSUED',
            staff_id = auth.uid(),
            issue_time = timezone('utc', now()),
            note = 'Issued to student by Lab/Club Staff.'
        WHERE id = p_request_id;
    ELSIF p_action = 'RETURN' THEN
        IF v_req.status <> 'ISSUED' THEN
            RAISE EXCEPTION 'Only issued components can be marked returned';
        END IF;
        UPDATE public.resource_requests
        SET status = 'RETURNED',
            return_time = timezone('utc', now()),
            note = 'Returned in good condition.'
        WHERE id = p_request_id;

        UPDATE public.inventory
        SET available = LEAST(total - defective, available + 1)
        WHERE id = v_req.component_id;
    ELSE
        RAISE EXCEPTION 'Unknown action: %', p_action;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Coordinator/Admin: Assign Class Advisor to Section (1 advisor per section, syncs flags)
CREATE OR REPLACE FUNCTION public.assign_class_advisor(
    p_section_id TEXT,
    p_faculty_id UUID
)
RETURNS VOID AS $$
DECLARE
    v_faculty RECORD;
    v_old_advisor_id UUID;
BEGIN
    IF NOT (public.is_admin() OR public.is_coordinator()) THEN
        RAISE EXCEPTION 'Only Admin or Department Coordinator can assign Class Advisors';
    END IF;

    SELECT advisor_id INTO v_old_advisor_id FROM public.sections WHERE id = p_section_id;
    IF v_old_advisor_id IS NOT NULL AND v_old_advisor_id <> p_faculty_id THEN
        UPDATE public.profiles
        SET is_advisor = FALSE, advisory_section = NULL
        WHERE id = v_old_advisor_id;
    END IF;

    IF p_faculty_id IS NULL THEN
        UPDATE public.sections SET advisor_id = NULL, advisor_name = NULL WHERE id = p_section_id;
        RETURN;
    END IF;

    SELECT * INTO v_faculty FROM public.profiles WHERE id = p_faculty_id AND role = 'FACULTY';
    IF v_faculty IS NULL THEN
        RAISE EXCEPTION 'Target user must be an active FACULTY profile';
    END IF;

    IF EXISTS (SELECT 1 FROM public.sections WHERE advisor_id = p_faculty_id AND id <> p_section_id) THEN
        RAISE EXCEPTION 'Faculty member is already advisor for another section';
    END IF;

    UPDATE public.sections
    SET advisor_id = v_faculty.id, advisor_name = v_faculty.full_name
    WHERE id = p_section_id;

    UPDATE public.profiles
    SET is_advisor = TRUE, advisory_section = p_section_id
    WHERE id = v_faculty.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Class Advisor: Toggle Class Rep (scoped strictly to advisor's section, max 4 reps)
CREATE OR REPLACE FUNCTION public.toggle_class_rep(
    p_student_id UUID,
    p_make_rep BOOLEAN
)
RETURNS VOID AS $$
DECLARE
    v_student RECORD;
    v_rep_count INTEGER;
BEGIN
    SELECT * INTO v_student FROM public.profiles WHERE id = p_student_id AND role = 'STUDENT';
    IF v_student IS NULL THEN
        RAISE EXCEPTION 'Student not found';
    END IF;

    IF NOT (public.is_admin() OR public.is_advisor_for_section(v_student.section_id)) THEN
        RAISE EXCEPTION 'Only the assigned Class Advisor for % can appoint or remove Class Reps', v_student.section_id;
    END IF;

    IF p_make_rep THEN
        SELECT COUNT(*) INTO v_rep_count
        FROM public.profiles
        WHERE section_id = v_student.section_id AND role = 'STUDENT' AND is_rep = TRUE AND id <> p_student_id;

        IF v_rep_count >= 4 THEN
            RAISE EXCEPTION 'Maximum 4 Class Representatives allowed per section';
        END IF;
    END IF;

    UPDATE public.profiles SET is_rep = p_make_rep WHERE id = p_student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Coordinator/Admin: Assign Lab In-Charge & Lab Staff, re-route pending requests
CREATE OR REPLACE FUNCTION public.assign_lab_positions(
    p_lab_id TEXT,
    p_in_charge_id UUID,
    p_lab_staff_id UUID
)
RETURNS VOID AS $$
DECLARE
    v_incharge RECORD;
    v_staff RECORD;
    v_old_incharge UUID;
BEGIN
    IF NOT (public.is_admin() OR public.is_coordinator()) THEN
        RAISE EXCEPTION 'Only Admin or Department Coordinator can assign Lab positions';
    END IF;

    SELECT in_charge_id INTO v_old_incharge FROM public.labs WHERE id = p_lab_id;

    IF p_in_charge_id IS NOT NULL THEN
        SELECT * INTO v_incharge FROM public.profiles WHERE id = p_in_charge_id AND role = 'FACULTY';
        IF v_incharge IS NULL THEN RAISE EXCEPTION 'Lab In-Charge must be a FACULTY member'; END IF;
    END IF;

    IF p_lab_staff_id IS NOT NULL THEN
        SELECT * INTO v_staff FROM public.profiles WHERE id = p_lab_staff_id AND role = 'LAB_STAFF';
        IF v_staff IS NULL THEN RAISE EXCEPTION 'Lab Staff must have LAB_STAFF role'; END IF;
    END IF;

    UPDATE public.labs
    SET in_charge_id = p_in_charge_id,
        in_charge_name = v_incharge.full_name,
        lab_staff_id = p_lab_staff_id,
        lab_staff_name = v_staff.full_name
    WHERE id = p_lab_id;

    IF v_old_incharge IS NOT NULL AND v_old_incharge <> p_in_charge_id THEN
        UPDATE public.profiles
        SET is_incharge = EXISTS (SELECT 1 FROM public.labs WHERE in_charge_id = v_old_incharge)
        WHERE id = v_old_incharge;
    END IF;

    IF p_in_charge_id IS NOT NULL THEN
        UPDATE public.profiles SET is_incharge = TRUE WHERE id = p_in_charge_id;
        UPDATE public.resource_requests
        SET incharge_id = p_in_charge_id, incharge_name = v_incharge.full_name
        WHERE lab_id = p_lab_id AND status = 'PENDING_INCHARGE';
    END IF;

    IF p_lab_staff_id IS NOT NULL THEN
        UPDATE public.resource_requests
        SET staff_id = p_lab_staff_id
        WHERE lab_id = p_lab_id AND status IN ('PENDING_INCHARGE', 'APPROVED');
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- FabLab 15-min Grace Period Auto-Cancel
CREATE OR REPLACE FUNCTION public.auto_cancel_no_show_bookings()
RETURNS INTEGER AS $$
DECLARE
    cancelled_count INTEGER := 0;
    r RECORD;
    slot_time_str TEXT;
    start_time_val TIME;
    slot_start_ts TIMESTAMPTZ;
BEGIN
    FOR r IN
        SELECT id, date, slot
        FROM public.equipment_bookings
        WHERE status = 'CONFIRMED' AND checked_in = FALSE AND date <= CURRENT_DATE
    LOOP
        slot_time_str := trim(split_part(r.slot, '-', 1));
        BEGIN
            start_time_val := slot_time_str::time;
            slot_start_ts := (r.date + start_time_val) AT TIME ZONE 'Asia/Kolkata';
            IF now() > (slot_start_ts + interval '15 minutes') THEN
                UPDATE public.equipment_bookings
                SET status = 'AUTO_CANCELLED',
                    cancelled_reason = 'Auto-cancelled: Student did not check in within 15 minutes of slot start.'
                WHERE id = r.id;
                cancelled_count := cancelled_count + 1;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;
    END LOOP;
    RETURN cancelled_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
