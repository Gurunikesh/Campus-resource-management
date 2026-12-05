import { createInitialCampusState, DEMO_PASSWORDS } from '../data/demoSeed';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  CampusBlock,
  CampusState,
  Classroom,
  Club,
  ClubActivity,
  Department,
  Equipment,
  EquipmentBooking,
  HackathonProject,
  IncubationPermission,
  IncubationScheme,
  InventoryItem,
  Lab,
  Profile,
  Section,
  SystemSettings,
  TimetableEntry,
  UserRole,
} from '../types/campus';

const DEMO_STORE_KEY = 'amrita_campus_hub_v2_store';
const DEMO_PASSWORDS_KEY = 'amrita_campus_hub_v2_passwords';
const DEMO_SESSION_KEY = 'amrita_campus_hub_v2_session';

function loadDemoStore(): CampusState {
  try {
    const raw = localStorage.getItem(DEMO_STORE_KEY);
    if (raw) return JSON.parse(raw) as CampusState;
  } catch {
    // Fallback to initial seed
  }
  const initial = createInitialCampusState();
  localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(initial));
  return initial;
}

function saveDemoStore(state: CampusState): void {
  localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(state));
}

function loadDemoPasswords(): Record<string, string> {
  try {
    const raw = localStorage.getItem(DEMO_PASSWORDS_KEY);
    if (raw) return { ...DEMO_PASSWORDS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { ...DEMO_PASSWORDS };
}

function saveDemoPassword(email: string, password: string): void {
  const map = loadDemoPasswords();
  map[email.toLowerCase()] = password;
  localStorage.setItem(DEMO_PASSWORDS_KEY, JSON.stringify(map));
}

export const campusService = {
  isLiveBackend: isSupabaseConfigured,

  resetDemoStore(): CampusState {
    const fresh = createInitialCampusState();
    saveDemoStore(fresh);
    localStorage.removeItem(DEMO_PASSWORDS_KEY);
    localStorage.removeItem(DEMO_SESSION_KEY);
    return fresh;
  },

  // ==================================================================
  // AUTHENTICATION & SIGNUP (Supabase Auth)
  // ==================================================================

  async restoreSession(): Promise<Profile | null> {
    if (!isSupabaseConfigured || !supabase) {
      const raw = localStorage.getItem(DEMO_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { userId: string };
      const store = loadDemoStore();
      const profile = store.profiles.find((p) => p.id === parsed.userId);
      if (!profile || profile.status !== 'active') return null;
      return profile;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle();

    if (!profile) return null;
    return profile as Profile;
  },

  async login(params: {
    mode: 'STUDENT' | 'STAFF';
    identifier: string;
    password: string;
  }): Promise<Profile> {
    const trimmedId = params.identifier.trim();
    if (!trimmedId || !params.password) {
      throw new Error('Credentials are required.');
    }

    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const passwords = loadDemoPasswords();

      const profile = store.profiles.find((p) => {
        if (params.mode === 'STUDENT') {
          return (
            p.email.toLowerCase() === trimmedId.toLowerCase() ||
            (p.roll_number && p.roll_number.toLowerCase() === trimmedId.toLowerCase())
          );
        }
        return p.email.toLowerCase() === trimmedId.toLowerCase();
      });

      if (!profile) {
        throw new Error('No account matches that email or roll number.');
      }
      if (params.mode === 'STUDENT' && profile.role !== 'STUDENT') {
        throw new Error('Please sign in using the Staff / Admin tab.');
      }
      if (params.mode === 'STAFF' && profile.role === 'STUDENT') {
        throw new Error('Students must sign in using the Student tab.');
      }
      if (profile.status !== 'active') {
        throw new Error(`Account is currently ${profile.status}. Contact Administrator.`);
      }

      const expectedPass = passwords[profile.email.toLowerCase()];
      if (expectedPass !== params.password) {
        throw new Error('Incorrect password.');
      }

      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ userId: profile.id }));
      return profile;
    }

    let emailToAuth = trimmedId;
    if (!trimmedId.includes('@')) {
      const { data: resolvedEmail, error: lookupErr } = await supabase.rpc('lookup_login_email', {
        p_identifier: trimmedId,
      });
      if (lookupErr || !resolvedEmail) {
        throw new Error('Roll number not found. Try signing in with your university email.');
      }
      emailToAuth = resolvedEmail as string;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailToAuth,
      password: params.password,
    });
    if (error) throw new Error(error.message);

    const { data: profileData, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();
    if (profErr || !profileData) {
      throw new Error('User profile missing. Contact Administrator.');
    }

    const profile = profileData as Profile;
    if (params.mode === 'STUDENT' && profile.role !== 'STUDENT') {
      await supabase.auth.signOut();
      throw new Error('Please use the Staff / Admin login tab.');
    }
    if (params.mode === 'STAFF' && profile.role === 'STUDENT') {
      await supabase.auth.signOut();
      throw new Error('Please use the Student login tab.');
    }
    if (profile.status !== 'active') {
      await supabase.auth.signOut();
      throw new Error(`Your account is ${profile.status}. Contact Administrator.`);
    }

    return profile;
  },

  async signup(params: {
    mode: 'STUDENT' | 'STAFF';
    full_name: string;
    email: string;
    password: string;
    department: string;
    roll_number?: string;
    section_id?: string;
    batch?: string;
    sem?: number;
    staff_id?: string;
    staff_role?: 'FACULTY' | 'LAB_STAFF';
    designation?: string;
  }): Promise<Profile> {
    const email = params.email.trim().toLowerCase();
    if (!params.full_name.trim() || !email || params.password.length < 6) {
      throw new Error('Full name, valid email, and password (min 6 chars) are required.');
    }
    if (params.mode === 'STUDENT' && !params.roll_number?.trim()) {
      throw new Error('Roll number is required for student registration.');
    }

    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      if (!store.settings.allowSelfSignup) {
        throw new Error('Self-registration is currently disabled by Administrator.');
      }
      if (store.profiles.some((p) => p.email.toLowerCase() === email)) {
        throw new Error('An account with this email already exists.');
      }
      if (
        params.mode === 'STUDENT' &&
        params.roll_number &&
        store.profiles.some((p) => p.roll_number?.toLowerCase() === params.roll_number!.trim().toLowerCase())
      ) {
        throw new Error('An account with this roll number already exists.');
      }

      const newProfile: Profile = {
        id: crypto.randomUUID(),
        email,
        full_name: params.full_name.trim(),
        role: params.mode === 'STUDENT' ? 'STUDENT' : params.staff_role || 'FACULTY',
        department: params.department || 'CSE',
        roll_number: params.mode === 'STUDENT' ? params.roll_number!.trim().toUpperCase() : null,
        section_id: params.mode === 'STUDENT' ? params.section_id || store.sections[0]?.id || 'CSE-S5-A' : null,
        staff_id: params.mode === 'STAFF' ? params.staff_id?.trim() || `STF${Math.floor(100 + Math.random() * 900)}` : null,
        designation: params.mode === 'STAFF' ? params.designation?.trim() || 'Faculty' : null,
        batch: params.batch || '2024-2028',
        sem: params.sem ?? 5,
        is_advisor: false,
        advisory_section: null,
        is_incharge: false,
        is_rep: false,
        skills: [],
        status: 'active',
      };

      store.profiles.push(newProfile);
      saveDemoStore(store);
      saveDemoPassword(email, params.password);
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ userId: newProfile.id }));
      return newProfile;
    }

    const role: UserRole = params.mode === 'STUDENT' ? 'STUDENT' : params.staff_role || 'FACULTY';
    const { data, error } = await supabase.auth.signUp({
      email,
      password: params.password,
      options: {
        data: {
          full_name: params.full_name.trim(),
          role,
          department: params.department || 'CSE',
          roll_number: params.roll_number?.trim().toUpperCase() || null,
          section_id: params.section_id || null,
          batch: params.batch || '2024-2028',
          sem: params.sem ?? 5,
          staff_id: params.staff_id?.trim() || null,
          designation: params.designation?.trim() || null,
        },
      },
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Signup succeeded, please verify your email before logging in.');

    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    return (
      (profileData as Profile) || {
        id: data.user.id,
        email,
        full_name: params.full_name.trim(),
        role,
        department: params.department || 'CSE',
        roll_number: params.roll_number?.trim().toUpperCase() || null,
        section_id: params.section_id || null,
        is_advisor: false,
        is_incharge: false,
        is_rep: false,
        skills: [],
        status: 'active',
      }
    );
  },

  async logout(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(DEMO_SESSION_KEY);
  },

  // ==================================================================
  // MASTER DATA SYNC
  // ==================================================================

  async fetchCampusState(): Promise<CampusState> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      // Auto-cancel expired no-show FabLab bookings (>15 min past slot start)
      this._autoCancelLocalNoShows(store);
      return store;
    }

    // Run server-side FabLab auto-cancellation silently
    try {
      await supabase.rpc('auto_cancel_no_show_bookings');
    } catch {
      // ignore if function not yet deployed
    }

    const [
      profilesRes,
      deptsRes,
      blocksRes,
      roomsRes,
      sectionsRes,
      labsRes,
      eqRes,
      bookingsRes,
      clubsRes,
      membershipsRes,
      activitiesRes,
      invRes,
      reqRes,
      ttRes,
      hkRes,
      hkReqRes,
      schemesRes,
      interestsRes,
      permsRes,
      settingsRes,
    ] = await Promise.all([
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('departments').select('*').order('code'),
      supabase.from('campus_blocks').select('*').order('code'),
      supabase.from('classrooms').select('*').order('number'),
      supabase.from('sections').select('*').order('id'),
      supabase.from('labs').select('*').order('name'),
      supabase.from('equipment').select('*').order('name'),
      supabase.from('equipment_bookings').select('*').order('created_at', { ascending: false }),
      supabase.from('clubs').select('*').order('name'),
      supabase.from('club_memberships').select('*'),
      supabase.from('club_activities').select('*').order('event_date'),
      supabase.from('inventory').select('*').order('name'),
      supabase.from('resource_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('timetable').select('*').order('day'),
      supabase.from('hackathon_projects').select('*').order('created_at', { ascending: false }),
      supabase.from('hackathon_join_requests').select('*'),
      supabase.from('incubation_schemes').select('*').order('id'),
      supabase.from('incubation_interests').select('*'),
      supabase.from('incubation_permissions').select('*').order('id'),
      supabase.from('admin_settings').select('*').eq('key', 'system_preferences').maybeSingle(),
    ]);

    const defaults = createInitialCampusState();
    const depts = (deptsRes.data as Department[]) || [];
    const secs = (sectionsRes.data as Section[]) || [];
    return {
      profiles: (profilesRes.data as Profile[]) || [],
      departments: depts.length > 0 ? depts : defaults.departments,
      blocks: (blocksRes.data as CampusBlock[]) || [],
      classrooms: (roomsRes.data as Classroom[]) || [],
      sections: secs.length > 0 ? secs : defaults.sections,
      labs: (labsRes.data as Lab[]) || [],
      equipment: (eqRes.data as Equipment[]) || [],
      equipmentBookings: (bookingsRes.data as EquipmentBooking[]) || [],
      clubs: (clubsRes.data as Club[]) || [],
      clubMemberships: (membershipsRes.data || []) as CampusState['clubMemberships'],
      clubActivities: (activitiesRes.data as ClubActivity[]) || [],
      inventory: (invRes.data as InventoryItem[]) || [],
      resourceRequests: (reqRes.data || []) as CampusState['resourceRequests'],
      timetable: (ttRes.data as TimetableEntry[]) || [],
      hackathons: (hkRes.data as HackathonProject[]) || [],
      hackathonRequests: (hkReqRes.data || []) as CampusState['hackathonRequests'],
      incubationSchemes: (schemesRes.data as IncubationScheme[]) || [],
      incubationInterests: (interestsRes.data || []) as CampusState['incubationInterests'],
      incubationPermissions: (permsRes.data as IncubationPermission[]) || [],
      settings: (settingsRes.data?.value as SystemSettings) || defaults.settings,
    };
  },

  _autoCancelLocalNoShows(store: CampusState): void {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    let changed = false;
    store.equipmentBookings.forEach((b) => {
      if (b.status === 'CONFIRMED' && !b.checked_in && b.date <= todayStr) {
        const startStr = b.slot.split('-')[0].trim();
        const [hh, mm] = startStr.split(':').map(Number);
        if (!isNaN(hh) && !isNaN(mm)) {
          const slotDate = new Date(`${b.date}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`);
          if (now.getTime() > slotDate.getTime() + store.settings.fablabGraceMinutes * 60_000) {
            b.status = 'AUTO_CANCELLED';
            b.cancelled_reason = `Auto-cancelled after ${store.settings.fablabGraceMinutes}-minute no-show grace period.`;
            changed = true;
          }
        }
      }
    });
    if (changed) saveDemoStore(store);
  },

  // ==================================================================
  // STUDENT PROFILE SKILLS
  // ==================================================================
  async updateMySkills(userId: string, skills: string[]): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const idx = store.profiles.findIndex((p) => p.id === userId);
      if (idx !== -1) {
        store.profiles[idx].skills = skills;
        saveDemoStore(store);
      }
      return;
    }
    const { error } = await supabase.from('profiles').update({ skills }).eq('id', userId);
    if (error) throw new Error(error.message);
  },

  // ==================================================================
  // ADMIN CRUD (Main Authority)
  // ==================================================================
  async adminSaveDepartment(dept: Partial<Department> & { name: string; code: string }): Promise<void> {
    const code = dept.code.trim().toUpperCase();
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const coord = dept.coordinator_id ? store.profiles.find((p) => p.id === dept.coordinator_id) : null;
      const existingIdx = store.departments.findIndex((d) => d.id === dept.id || d.code === code);
      const record: Department = {
        id: existingIdx >= 0 ? store.departments[existingIdx].id : `dept_${code.toLowerCase()}`,
        name: dept.name.trim(),
        code,
        coordinator_id: coord?.id ?? dept.coordinator_id ?? null,
        coordinator_name: coord?.full_name ?? dept.coordinator_name ?? null,
        description: dept.description?.trim() || '',
        status: dept.status || 'active',
      };
      if (existingIdx >= 0) store.departments[existingIdx] = record;
      else store.departments.push(record);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('departments').upsert(
      {
        id: dept.id || `dept_${code.toLowerCase()}`,
        name: dept.name.trim(),
        code,
        coordinator_id: dept.coordinator_id || null,
        coordinator_name: dept.coordinator_name || null,
        description: dept.description?.trim() || '',
        status: dept.status || 'active',
      },
      { onConflict: 'code' }
    );
    if (error) throw new Error(error.message);
  },

  async adminDeleteDepartment(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.departments = store.departments.filter((d) => d.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('departments').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async adminSaveBlock(block: Partial<CampusBlock> & { name: string; code: string }): Promise<void> {
    const code = block.code.trim().toUpperCase();
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const idx = store.blocks.findIndex((b) => b.id === block.id || b.code === code);
      const record: CampusBlock = {
        id: idx >= 0 ? store.blocks[idx].id : `blk_${code.toLowerCase()}`,
        name: block.name.trim(),
        code,
        type: block.type || 'Academic',
        floors: Number(block.floors) || 1,
        location: block.location?.trim() || '',
        status: block.status || 'active',
      };
      if (idx >= 0) store.blocks[idx] = record;
      else store.blocks.push(record);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('campus_blocks').upsert(
      {
        id: block.id || `blk_${code.toLowerCase()}`,
        name: block.name.trim(),
        code,
        type: block.type || 'Academic',
        floors: Number(block.floors) || 1,
        location: block.location?.trim() || '',
        status: block.status || 'active',
      },
      { onConflict: 'code' }
    );
    if (error) throw new Error(error.message);
  },

  async adminDeleteBlock(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const target = store.blocks.find((b) => b.id === id);
      store.blocks = store.blocks.filter((b) => b.id !== id);
      if (target) store.classrooms = store.classrooms.filter((c) => c.block_code !== target.code);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('campus_blocks').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async adminSaveClassroom(room: Partial<Classroom> & { number: string; block_code: string }): Promise<void> {
    const number = room.number.trim().toUpperCase();
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const idx = store.classrooms.findIndex((c) => c.id === room.id || c.number === number);
      const record: Classroom = {
        id: idx >= 0 ? store.classrooms[idx].id : `cr_${Date.now()}`,
        number,
        block_code: room.block_code,
        floor: room.floor || '1st Floor',
        type: room.type || 'Lecture Hall',
        capacity: Number(room.capacity) || 60,
        department_code: room.department_code || null,
        status: room.status || 'Available',
      };
      if (idx >= 0) store.classrooms[idx] = record;
      else store.classrooms.push(record);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('classrooms').upsert(
      {
        id: room.id || `cr_${Date.now()}`,
        number,
        block_code: room.block_code,
        floor: room.floor || '1st Floor',
        type: room.type || 'Lecture Hall',
        capacity: Number(room.capacity) || 60,
        department_code: room.department_code || null,
        status: room.status || 'Available',
      },
      { onConflict: 'number' }
    );
    if (error) throw new Error(error.message);
  },

  async adminDeleteClassroom(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.classrooms = store.classrooms.filter((c) => c.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('classrooms').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async adminSaveLab(lab: Partial<Lab> & { name: string; code: string }): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const inCharge = lab.in_charge_id ? store.profiles.find((p) => p.id === lab.in_charge_id) : null;
      const staff = lab.lab_staff_id ? store.profiles.find((p) => p.id === lab.lab_staff_id) : null;
      const idx = store.labs.findIndex((l) => l.id === lab.id || l.code === lab.code.trim());
      const record: Lab = {
        id: idx >= 0 ? store.labs[idx].id : `lab_${Date.now()}`,
        name: lab.name.trim(),
        code: lab.code.trim().toUpperCase(),
        department_code: lab.department_code || 'CSE',
        location: lab.location?.trim() || '',
        capacity: Number(lab.capacity) || 30,
        in_charge_id: inCharge?.id ?? null,
        in_charge_name: inCharge?.full_name ?? null,
        lab_staff_id: staff?.id ?? null,
        lab_staff_name: staff?.full_name ?? null,
        status: lab.status || 'active',
      };
      if (idx >= 0) store.labs[idx] = record;
      else store.labs.push(record);

      // Sync is_incharge flags on faculty
      store.profiles.forEach((p) => {
        if (p.role === 'FACULTY') {
          p.is_incharge = store.labs.some((l) => l.in_charge_id === p.id);
        }
      });
      saveDemoStore(store);
      return;
    }

    const labId = lab.id || `lab_${Date.now()}`;
    const { error } = await supabase.from('labs').upsert(
      {
        id: labId,
        name: lab.name.trim(),
        code: lab.code.trim().toUpperCase(),
        department_code: lab.department_code || 'CSE',
        location: lab.location?.trim() || '',
        capacity: Number(lab.capacity) || 30,
        status: lab.status || 'active',
      },
      { onConflict: 'id' }
    );
    if (error) throw new Error(error.message);

    if (lab.in_charge_id !== undefined || lab.lab_staff_id !== undefined) {
      const { error: rpcErr } = await supabase.rpc('assign_lab_positions', {
        p_lab_id: labId,
        p_in_charge_id: lab.in_charge_id || null,
        p_lab_staff_id: lab.lab_staff_id || null,
      });
      if (rpcErr) throw new Error(rpcErr.message);
    }
  },

  async adminDeleteLab(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.labs = store.labs.filter((l) => l.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('labs').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async adminSaveClub(club: Partial<Club> & { name: string }): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const faculty = club.faculty_in_charge_id
        ? store.profiles.find((p) => p.id === club.faculty_in_charge_id)
        : null;
      const lead = club.student_lead_id
        ? store.profiles.find((p) => p.id === club.student_lead_id)
        : null;
      const idx = store.clubs.findIndex((c) => c.id === club.id || c.name.toLowerCase() === club.name.trim().toLowerCase());
      const record: Club = {
        id: idx >= 0 ? store.clubs[idx].id : `club_${Date.now()}`,
        name: club.name.trim(),
        category: club.category || 'Technical',
        department_code: club.department_code || 'CSE',
        faculty_in_charge_id: faculty?.id ?? club.faculty_in_charge_id ?? null,
        faculty_in_charge_name: faculty?.full_name ?? club.faculty_in_charge_name ?? null,
        student_lead_id: lead?.id ?? club.student_lead_id ?? null,
        student_lead_name: lead?.full_name ?? club.student_lead_name ?? null,
        description: club.description?.trim() || '',
        status: club.status || 'active',
      };
      if (idx >= 0) store.clubs[idx] = record;
      else store.clubs.push(record);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('clubs').upsert(
      {
        id: club.id || `club_${Date.now()}`,
        name: club.name.trim(),
        category: club.category || 'Technical',
        department_code: club.department_code || 'CSE',
        faculty_in_charge_id: club.faculty_in_charge_id || null,
        faculty_in_charge_name: club.faculty_in_charge_name || null,
        student_lead_id: club.student_lead_id || null,
        student_lead_name: club.student_lead_name || null,
        description: club.description?.trim() || '',
        status: club.status || 'active',
      },
      { onConflict: 'name' }
    );
    if (error) throw new Error(error.message);
  },

  async adminDeleteClub(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.clubs = store.clubs.filter((c) => c.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('clubs').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async adminSaveUser(user: Partial<Profile> & { email: string; full_name: string; role: UserRole; password?: string }): Promise<void> {
    const email = user.email.trim().toLowerCase();
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const idx = store.profiles.findIndex((p) => p.id === user.id || p.email.toLowerCase() === email);
      if (idx >= 0) {
        store.profiles[idx] = {
          ...store.profiles[idx],
          ...user,
          email,
        };
      } else {
        store.profiles.push({
          id: crypto.randomUUID(),
          email,
          full_name: user.full_name.trim(),
          role: user.role,
          department: user.department || 'CSE',
          staff_id: user.staff_id || null,
          roll_number: user.roll_number || null,
          section_id: user.section_id || null,
          designation: user.designation || null,
          cabin: user.cabin || null,
          phone: user.phone || null,
          batch: user.batch || '2024',
          sem: user.sem || 5,
          is_advisor: !!user.is_advisor,
          advisory_section: user.advisory_section || null,
          is_incharge: !!user.is_incharge,
          is_rep: !!user.is_rep,
          skills: user.skills || [],
          status: user.status || 'active',
        });
      }
      if (user.password) saveDemoPassword(email, user.password);
      saveDemoStore(store);
      return;
    }

    if (user.id) {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: user.full_name.trim(),
          role: user.role,
          department: user.department || 'CSE',
          staff_id: user.staff_id || null,
          roll_number: user.roll_number || null,
          section_id: user.section_id || null,
          designation: user.designation || null,
          cabin: user.cabin || null,
          phone: user.phone || null,
          batch: user.batch || '2024',
          sem: user.sem || 5,
          status: user.status || 'active',
        })
        .eq('id', user.id);
      if (error) throw new Error(error.message);
      return;
    }

    // Creating a new user via Edge Function (keeps Admin's own session intact)
    const { error } = await supabase.functions.invoke('admin-user-ops', {
      body: {
        action: 'CREATE_USER',
        payload: {
          ...user,
          email,
          password: user.password || 'Amrita@2026',
        },
      },
    });
    if (error) throw new Error(error.message);
  },

  async adminDeleteUser(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.profiles = store.profiles.filter((p) => p.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error: fnErr } = await supabase.functions.invoke('admin-user-ops', {
      body: { action: 'DELETE_USER', payload: { id } },
    });
    if (fnErr) {
      const { error } = await supabase.from('profiles').delete().eq('id', id);
      if (error) throw new Error(error.message);
    }
  },

  async adminSaveScheme(scheme: Partial<IncubationScheme> & { name: string }): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const idx = store.incubationSchemes.findIndex((s) => s.id === scheme.id);
      const nextId = idx >= 0 ? store.incubationSchemes[idx].id : Math.max(0, ...store.incubationSchemes.map((s) => s.id)) + 1;
      const record: IncubationScheme = {
        id: nextId,
        name: scheme.name.trim(),
        entity: scheme.entity || 'Amrita TBI',
        stage: scheme.stage || 'Idea to Prototype',
        description: scheme.description || '',
        department_code: scheme.department_code || 'ALL',
        eligibility: scheme.eligibility || 'All active Amrita students',
        poc: scheme.poc || 'TBI Office',
        poc_email: scheme.poc_email || 'tbi@amrita.edu',
        start_date: scheme.start_date || new Date().toISOString().split('T')[0],
        deadline: scheme.deadline || '2027-03-31',
        status: scheme.status || 'active',
        application_link: scheme.application_link || '',
      };
      if (idx >= 0) store.incubationSchemes[idx] = record;
      else store.incubationSchemes.push(record);
      saveDemoStore(store);
      return;
    }
    const payload = {
      ...(scheme.id ? { id: scheme.id } : {}),
      name: scheme.name.trim(),
      entity: scheme.entity || 'Amrita TBI',
      stage: scheme.stage || 'Idea to Prototype',
      description: scheme.description || '',
      department_code: scheme.department_code || 'ALL',
      eligibility: scheme.eligibility || 'All active Amrita students',
      poc: scheme.poc || 'TBI Office',
      poc_email: scheme.poc_email || 'tbi@amrita.edu',
      start_date: scheme.start_date || new Date().toISOString().split('T')[0],
      deadline: scheme.deadline || '2027-03-31',
      status: scheme.status || 'active',
      application_link: scheme.application_link || '',
    };
    const { error } = await supabase.from('incubation_schemes').upsert(payload);
    if (error) throw new Error(error.message);
  },

  async adminDeleteScheme(id: number): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.incubationSchemes = store.incubationSchemes.filter((s) => s.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('incubation_schemes').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async adminSaveIncubationPermission(perm: Omit<IncubationPermission, 'id'> & { id?: number }): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const idx = store.incubationPermissions.findIndex((p) => p.id === perm.id || p.coordinator_id === perm.coordinator_id);
      const nextId = idx >= 0 ? store.incubationPermissions[idx].id : Math.max(0, ...store.incubationPermissions.map((p) => p.id)) + 1;
      const record: IncubationPermission = { ...perm, id: nextId };
      if (idx >= 0) store.incubationPermissions[idx] = record;
      else store.incubationPermissions.push(record);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('incubation_permissions').upsert(perm);
    if (error) throw new Error(error.message);
  },

  async adminDeleteIncubationPermission(id: number): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.incubationPermissions = store.incubationPermissions.filter((p) => p.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('incubation_permissions').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async adminSaveSettings(settings: SystemSettings): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.settings = settings;
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase
      .from('admin_settings')
      .upsert({ key: 'system_preferences', value: settings }, { onConflict: 'key' });
    if (error) throw new Error(error.message);
  },

  // ==================================================================
  // COORDINATOR: SECTIONS, ADVISORS, LAB POSITIONS & TIMETABLE
  // ==================================================================
  async saveSection(section: Section): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const idx = store.sections.findIndex((s) => s.id === section.id);
      if (idx >= 0) store.sections[idx] = section;
      else store.sections.push(section);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('sections').upsert(section, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  },

  async deleteSection(sectionId: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.sections = store.sections.filter((s) => s.id !== sectionId);
      store.timetable = store.timetable.filter((t) => t.section_id !== sectionId);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('sections').delete().eq('id', sectionId);
    if (error) throw new Error(error.message);
  },

  async assignClassAdvisor(sectionId: string, facultyId: string | null): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const sec = store.sections.find((s) => s.id === sectionId);
      if (!sec) throw new Error('Section not found.');

      if (facultyId) {
        const already = store.sections.find((s) => s.advisor_id === facultyId && s.id !== sectionId);
        if (already) {
          throw new Error(`This faculty member is already assigned to ${already.name}. Remove that assignment first.`);
        }
      }

      if (sec.advisor_id && sec.advisor_id !== facultyId) {
        const oldProf = store.profiles.find((p) => p.id === sec.advisor_id);
        if (oldProf) {
          oldProf.is_advisor = false;
          oldProf.advisory_section = null;
        }
      }

      if (!facultyId) {
        sec.advisor_id = null;
        sec.advisor_name = null;
      } else {
        const fac = store.profiles.find((p) => p.id === facultyId && p.role === 'FACULTY');
        if (!fac) throw new Error('Selected user must have FACULTY role.');
        sec.advisor_id = fac.id;
        sec.advisor_name = fac.full_name;
        fac.is_advisor = true;
        fac.advisory_section = sectionId;
      }

      saveDemoStore(store);
      return;
    }

    const { error } = await supabase.rpc('assign_class_advisor', {
      p_section_id: sectionId,
      p_faculty_id: facultyId,
    });
    if (error) throw new Error(error.message);
  },

  async assignLabPositions(labId: string, inChargeId: string | null, labStaffId: string | null): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const lab = store.labs.find((l) => l.id === labId);
      if (!lab) throw new Error('Lab not found.');

      const inCharge = inChargeId ? store.profiles.find((p) => p.id === inChargeId && p.role === 'FACULTY') : null;
      const staff = labStaffId ? store.profiles.find((p) => p.id === labStaffId && p.role === 'LAB_STAFF') : null;

      lab.in_charge_id = inCharge?.id ?? null;
      lab.in_charge_name = inCharge?.full_name ?? null;
      lab.lab_staff_id = staff?.id ?? null;
      lab.lab_staff_name = staff?.full_name ?? null;

      store.profiles.forEach((p) => {
        if (p.role === 'FACULTY') {
          p.is_incharge = store.labs.some((l) => l.in_charge_id === p.id);
        }
      });

      // Re-route pending requests for this lab
      store.resourceRequests.forEach((r) => {
        if (r.lab_id === labId && r.status === 'PENDING_INCHARGE') {
          r.incharge_id = lab.in_charge_id;
          r.incharge_name = lab.in_charge_name || 'Assigned In-Charge';
          r.staff_id = lab.lab_staff_id;
        }
      });

      saveDemoStore(store);
      return;
    }

    const { error } = await supabase.rpc('assign_lab_positions', {
      p_lab_id: labId,
      p_in_charge_id: inChargeId,
      p_lab_staff_id: labStaffId,
    });
    if (error) throw new Error(error.message);
  },

  async saveTimetableEntry(entry: Omit<TimetableEntry, 'id'> & { id?: string }): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const roomClash = store.timetable.find(
        (t) => t.day === entry.day && t.slot === entry.slot && t.room === entry.room && t.id !== entry.id
      );
      if (roomClash) {
        throw new Error(`Room ${entry.room} is already booked on ${entry.day} (${entry.slot}) for ${roomClash.section_id || roomClash.subject}.`);
      }

      if (entry.faculty_id) {
        const facClash = store.timetable.find(
          (t) => t.day === entry.day && t.slot === entry.slot && t.faculty_id === entry.faculty_id && t.id !== entry.id
        );
        if (facClash) {
          throw new Error(`${entry.faculty_name} already has a session in ${facClash.room} during ${entry.day} (${entry.slot}).`);
        }
      }

      if (entry.section_id) {
        const secClash = store.timetable.find(
          (t) => t.day === entry.day && t.slot === entry.slot && t.section_id === entry.section_id && t.id !== entry.id
        );
        if (secClash) {
          throw new Error(`Section ${entry.section_id} already has ${secClash.subject} during ${entry.day} (${entry.slot}).`);
        }
      }

      const id = entry.id || `tt_${Date.now()}`;
      const record: TimetableEntry = { ...entry, id };
      const idx = store.timetable.findIndex((t) => t.id === id);
      if (idx >= 0) store.timetable[idx] = record;
      else store.timetable.push(record);
      saveDemoStore(store);
      return;
    }

    const payload = { ...entry, id: entry.id || `tt_${Date.now()}` };
    const { error } = await supabase.from('timetable').upsert(payload, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  },

  async deleteTimetableEntry(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.timetable = store.timetable.filter((t) => t.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('timetable').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  // ==================================================================
  // FACULTY ADVISOR: CLASS REPS
  // ==================================================================
  async toggleClassRep(caller: Profile, studentId: string, makeRep: boolean): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const student = store.profiles.find((p) => p.id === studentId && p.role === 'STUDENT');
      if (!student) throw new Error('Student not found.');
      const sec = store.sections.find((s) => s.id === student.section_id);

      const isAuthorized = caller.role === 'ADMIN' || (sec && sec.advisor_id === caller.id);
      if (!isAuthorized) {
        throw new Error('Only the assigned Class Advisor for this section can appoint or remove Class Reps.');
      }

      if (makeRep) {
        const count = store.profiles.filter(
          (p) => p.role === 'STUDENT' && p.section_id === student.section_id && p.is_rep && p.id !== studentId
        ).length;
        if (count >= store.settings.maxRepsPerSection) {
          throw new Error(`Maximum ${store.settings.maxRepsPerSection} Class Representatives allowed per section.`);
        }
      }

      student.is_rep = makeRep;
      saveDemoStore(store);
      return;
    }

    const { error } = await supabase.rpc('toggle_class_rep', {
      p_student_id: studentId,
      p_make_rep: makeRep,
    });
    if (error) throw new Error(error.message);
  },

  // ==================================================================
  // INVENTORY & COMPONENT INDENT WORKFLOW (ATOMIC)
  // ==================================================================
  async submitComponentRequest(caller: Profile, componentId: string, purpose: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const inv = store.inventory.find((i) => i.id === componentId);
      if (!inv) throw new Error('Component not found.');
      if (inv.available <= 0) throw new Error('Component is out of stock.');

      let inchargeId: string | null = null;
      let inchargeName = 'Assigned In-Charge';
      let staffId: string | null = null;

      if (inv.owner_type === 'LAB' && inv.lab_id) {
        const lab = store.labs.find((l) => l.id === inv.lab_id);
        inchargeId = lab?.in_charge_id ?? null;
        inchargeName = lab?.in_charge_name || 'Assigned Lab In-Charge';
        staffId = lab?.lab_staff_id ?? null;
      } else if (inv.owner_type === 'CLUB' && inv.club_id) {
        const club = store.clubs.find((c) => c.id === inv.club_id);
        inchargeId = club?.faculty_in_charge_id ?? null;
        inchargeName = club?.faculty_in_charge_name || 'Assigned Club In-Charge';
      }

      inv.available -= 1;
      store.resourceRequests.unshift({
        id: `REQ-${Math.floor(100 + Math.random() * 900)}`,
        student_id: caller.id,
        student_name: caller.full_name,
        component_id: inv.id,
        item_name: inv.name,
        owner_type: inv.owner_type,
        lab_id: inv.lab_id,
        club_id: inv.club_id,
        owner_name: inv.owner_name,
        status: 'PENDING_INCHARGE',
        incharge_id: inchargeId,
        incharge_name: inchargeName,
        staff_id: staffId,
        date_display: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        deadline: '-',
        purpose: purpose.trim() || 'Academic / Innovation project',
        note: 'Awaiting In-Charge approval.',
      });
      saveDemoStore(store);
      return;
    }

    const { error } = await supabase.rpc('submit_component_request', {
      p_component_id: componentId,
      p_purpose: purpose.trim(),
    });
    if (error) throw new Error(error.message);
  },

  async reviewComponentRequest(
    caller: Profile,
    requestId: string,
    approve: boolean,
    deadline: string,
    note: string
  ): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const req = store.resourceRequests.find((r) => r.id === requestId);
      if (!req) throw new Error('Request not found.');
      if (req.status !== 'PENDING_INCHARGE') throw new Error('Request already processed.');

      const labMatch = req.lab_id && store.labs.some((l) => l.id === req.lab_id && l.in_charge_id === caller.id);
      const clubMatch = req.club_id && store.clubs.some((c) => c.id === req.club_id && c.faculty_in_charge_id === caller.id);

      if (caller.role !== 'ADMIN' && req.incharge_id !== caller.id && !labMatch && !clubMatch) {
        throw new Error('Only the assigned Lab/Club In-Charge can approve or reject this request.');
      }

      if (approve) {
        req.status = 'APPROVED';
        req.deadline = deadline || 'Today, 5:00 PM';
        req.incharge_id = caller.id;
        req.incharge_name = caller.full_name;
        req.note = note || 'Approved. Collect from Lab/Club Staff.';
      } else {
        req.status = 'CANCELLED';
        req.incharge_id = caller.id;
        req.incharge_name = caller.full_name;
        req.note = note || `Rejected by ${caller.full_name}.`;
        const inv = store.inventory.find((i) => i.id === req.component_id);
        if (inv) {
          inv.available = Math.min(inv.total - inv.defective, inv.available + 1);
        }
      }
      saveDemoStore(store);
      return;
    }

    const { error } = await supabase.rpc('review_component_request', {
      p_request_id: requestId,
      p_approve: approve,
      p_deadline: deadline,
      p_note: note,
    });
    if (error) throw new Error(error.message);
  },

  async fulfillComponentRequest(caller: Profile, requestId: string, action: 'ISSUE' | 'RETURN'): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      if (caller.role !== 'LAB_STAFF' && caller.role !== 'ADMIN') {
        throw new Error('Only Lab Staff or Admin can mark items as given or returned.');
      }
      const store = loadDemoStore();
      const req = store.resourceRequests.find((r) => r.id === requestId);
      if (!req) throw new Error('Request not found.');

      if (action === 'ISSUE') {
        if (req.status !== 'APPROVED') throw new Error('In-Charge approval required before issuing.');
        req.status = 'ISSUED';
        req.staff_id = caller.id;
        req.issue_time = new Date().toISOString();
        req.note = `Issued by ${caller.full_name}.`;
      } else {
        if (req.status !== 'ISSUED') throw new Error('Only issued components can be returned.');
        req.status = 'RETURNED';
        req.return_time = new Date().toISOString();
        req.note = `Returned to ${caller.full_name}.`;
        const inv = store.inventory.find((i) => i.id === req.component_id);
        if (inv) {
          inv.available = Math.min(inv.total - inv.defective, inv.available + 1);
        }
      }
      saveDemoStore(store);
      return;
    }

    const { error } = await supabase.rpc('fulfill_component_request', {
      p_request_id: requestId,
      p_action: action,
    });
    if (error) throw new Error(error.message);
  },

  async saveInventoryItem(item: Omit<InventoryItem, 'id'> & { id?: string }): Promise<void> {
    if (item.defective > item.total) throw new Error('Defective count cannot exceed total stock.');
    const safeAvailable = Math.max(0, Math.min(item.available, item.total - item.defective));

    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const id = item.id || `inv_${Date.now()}`;
      const record: InventoryItem = { ...item, id, available: safeAvailable };
      const idx = store.inventory.findIndex((i) => i.id === id);
      if (idx >= 0) store.inventory[idx] = record;
      else store.inventory.push(record);
      saveDemoStore(store);
      return;
    }

    const { error } = await supabase.from('inventory').upsert(
      { ...item, id: item.id || `inv_${Date.now()}`, available: safeAvailable },
      { onConflict: 'id' }
    );
    if (error) throw new Error(error.message);
  },

  async deleteInventoryItem(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.inventory = store.inventory.filter((i) => i.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('inventory').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  // ==================================================================
  // FABLAB / 3D PRINTING EQUIPMENT BOOKINGS
  // ==================================================================
  async createEquipmentBooking(booking: Omit<EquipmentBooking, 'id' | 'status' | 'checked_in'>): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const conflict = store.equipmentBookings.find(
        (b) =>
          b.equipment_id === booking.equipment_id &&
          b.date === booking.date &&
          b.slot === booking.slot &&
          (b.status === 'CONFIRMED' || b.status === 'CHECKED_IN')
      );
      if (conflict) {
        throw new Error('This equipment slot is already reserved. Please pick another date or time slot.');
      }
      store.equipmentBookings.unshift({
        ...booking,
        id: `EB-${Date.now()}`,
        status: 'CONFIRMED',
        checked_in: false,
      });
      saveDemoStore(store);
      return;
    }

    const { error } = await supabase.from('equipment_bookings').insert({
      ...booking,
      status: 'CONFIRMED',
      checked_in: false,
    });
    if (error) throw new Error(error.message);
  },

  async updateEquipmentBookingStatus(
    bookingId: string,
    updates: Partial<Pick<EquipmentBooking, 'status' | 'checked_in' | 'checked_in_at' | 'cancelled_reason'>>
  ): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const idx = store.equipmentBookings.findIndex((b) => b.id === bookingId);
      if (idx !== -1) {
        store.equipmentBookings[idx] = { ...store.equipmentBookings[idx], ...updates };
        saveDemoStore(store);
      }
      return;
    }
    const { error } = await supabase.from('equipment_bookings').update(updates).eq('id', bookingId);
    if (error) throw new Error(error.message);
  },

  async saveEquipment(eq: Omit<Equipment, 'id'> & { id?: string }): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const id = eq.id || `eq_${Date.now()}`;
      const record: Equipment = { ...eq, id };
      const idx = store.equipment.findIndex((e) => e.id === id);
      if (idx >= 0) store.equipment[idx] = record;
      else store.equipment.push(record);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('equipment').upsert({ ...eq, id: eq.id || `eq_${Date.now()}` });
    if (error) throw new Error(error.message);
  },

  // ==================================================================
  // CLUB MEMBERSHIPS & SCOPED CLUB ACTIVITIES (MEETINGS / EVENTS)
  // ==================================================================
  async joinClub(clubId: string, user: Profile): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const exists = store.clubMemberships.find((m) => m.club_id === clubId && m.user_id === user.id);
      if (!exists) {
        store.clubMemberships.push({
          id: crypto.randomUUID(),
          club_id: clubId,
          user_id: user.id,
          user_name: user.full_name,
          status: 'pending',
          joined_at: new Date().toISOString().split('T')[0],
        });
        saveDemoStore(store);
      }
      return;
    }
    const { error } = await supabase.from('club_memberships').upsert(
      {
        club_id: clubId,
        user_id: user.id,
        user_name: user.full_name,
        status: 'pending',
      },
      { onConflict: 'club_id,user_id' }
    );
    if (error) throw new Error(error.message);
  },

  async updateClubMembership(membershipId: string, status: 'joined' | 'rejected'): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const m = store.clubMemberships.find((x) => x.id === membershipId);
      if (m) {
        m.status = status;
        saveDemoStore(store);
      }
      return;
    }
    const { error } = await supabase.from('club_memberships').update({ status }).eq('id', membershipId);
    if (error) throw new Error(error.message);
  },

  async saveClubActivity(caller: Profile, activity: Omit<ClubActivity, 'id'> & { id?: string }): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const club = store.clubs.find((c) => c.id === activity.club_id);
      if (caller.role !== 'ADMIN' && club?.faculty_in_charge_id !== caller.id) {
        throw new Error('Only this club’s assigned Faculty In-Charge or Admin can manage its meetings and events.');
      }
      const id = activity.id || `act_${Date.now()}`;
      const record: ClubActivity = { ...activity, id, created_by: caller.id };
      const idx = store.clubActivities.findIndex((a) => a.id === id);
      if (idx >= 0) store.clubActivities[idx] = record;
      else store.clubActivities.unshift(record);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase
      .from('club_activities')
      .upsert({ ...activity, id: activity.id || `act_${Date.now()}`, created_by: caller.id });
    if (error) throw new Error(error.message);
  },

  async deleteClubActivity(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.clubActivities = store.clubActivities.filter((a) => a.id !== id);
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('club_activities').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  // ==================================================================
  // HACKATHONS & INCUBATION INTEREST
  // ==================================================================
  async createHackathonProject(project: Omit<HackathonProject, 'id'>): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      store.hackathons.unshift({ ...project, id: `hk_${Date.now()}` });
      saveDemoStore(store);
      return;
    }
    const { error } = await supabase.from('hackathon_projects').insert({ ...project, id: `hk_${Date.now()}` });
    if (error) throw new Error(error.message);
  },

  async requestJoinHackathon(hackathonId: string, student: Profile, pitch: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const exists = store.hackathonRequests.find(
        (r) => r.hackathon_id === hackathonId && r.student_id === student.id
      );
      if (!exists) {
        store.hackathonRequests.push({
          id: crypto.randomUUID(),
          hackathon_id: hackathonId,
          student_id: student.id,
          student_name: student.full_name,
          pitch,
          status: 'REQUESTED',
        });
        saveDemoStore(store);
      }
      return;
    }
    const { error } = await supabase.from('hackathon_join_requests').upsert(
      {
        hackathon_id: hackathonId,
        student_id: student.id,
        student_name: student.full_name,
        pitch,
        status: 'REQUESTED',
      },
      { onConflict: 'hackathon_id,student_id' }
    );
    if (error) throw new Error(error.message);
  },

  async respondHackathonRequest(requestId: string, status: 'ACCEPTED' | 'REJECTED'): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const req = store.hackathonRequests.find((r) => r.id === requestId);
      if (req) {
        req.status = status;
        saveDemoStore(store);
      }
      return;
    }
    const { error } = await supabase.from('hackathon_join_requests').update({ status }).eq('id', requestId);
    if (error) throw new Error(error.message);
  },

  async expressIncubationInterest(schemeId: number, student: Profile, ideaSummary: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const store = loadDemoStore();
      const exists = store.incubationInterests.find(
        (i) => i.scheme_id === schemeId && i.student_id === student.id
      );
      if (!exists) {
        store.incubationInterests.push({
          id: crypto.randomUUID(),
          scheme_id: schemeId,
          student_id: student.id,
          student_name: student.full_name,
          idea_summary: ideaSummary,
        });
        saveDemoStore(store);
      }
      return;
    }
    const { error } = await supabase.from('incubation_interests').upsert(
      {
        scheme_id: schemeId,
        student_id: student.id,
        student_name: student.full_name,
        idea_summary: ideaSummary,
      },
      { onConflict: 'scheme_id,student_id' }
    );
    if (error) throw new Error(error.message);
  },
};
