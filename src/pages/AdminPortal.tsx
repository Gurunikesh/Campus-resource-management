import { useState } from 'react';
import {
  Box,
  Building2,
  FlaskConical,
  LayoutDashboard,
  Pencil,
  Plus,
  Rocket,
  School,
  Settings,
  Target,
  Trash2,
  Upload,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { PortalShell, type NavItem } from '../components/PortalShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { campusService } from '../services/campusService';
import type {
  CampusBlock,
  Classroom,
  Club,
  Department,
  IncubationScheme,
  Lab,
  Profile,
  SystemSettings,
  UserRole,
} from '../types/campus';

export function AdminPortal() {
  const { user, campus, refreshCampus } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState('');

  // Inline modal states
  const [studentModal, setStudentModal] = useState<Partial<Profile> & { password?: string } | null>(null);
  const [staffModal, setStaffModal] = useState<Partial<Profile> & { password?: string } | null>(null);
  const [deptModal, setDeptModal] = useState<Partial<Department> | null>(null);
  const [labModal, setLabModal] = useState<Partial<Lab> | null>(null);
  const [clubModal, setClubModal] = useState<Partial<Club> | null>(null);
  const [blockModal, setBlockModal] = useState<Partial<CampusBlock> | null>(null);
  const [roomModal, setRoomModal] = useState<Partial<Classroom> | null>(null);
  const [schemeModal, setSchemeModal] = useState<Partial<IncubationScheme> | null>(null);
  const [permCoordId, setPermCoordId] = useState('');
  const [permSchemes, setPermSchemes] = useState<string[]>([]);
  const [permEdit, setPermEdit] = useState(true);
  const [permDelete, setPermDelete] = useState(false);

  const [settingsDraft, setSettingsDraft] = useState<SystemSettings | null>(null);

  if (!user || !campus) return null;

  const students = campus.profiles.filter((p) => p.role === 'STUDENT');
  const staff = campus.profiles.filter((p) => p.role !== 'STUDENT');
  const faculty = campus.profiles.filter((p) => p.role === 'FACULTY');
  const labStaff = campus.profiles.filter((p) => p.role === 'LAB_STAFF');
  const coordinators = campus.profiles.filter((p) => p.role === 'DEPT_COORDINATOR');

  const activeSettings = settingsDraft ?? campus.settings;

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview & Hierarchy', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users, badge: students.length },
    { id: 'staff', label: 'Staff & Faculty', icon: UserCog, badge: staff.length },
    { id: 'departments', label: 'Departments & Coords', icon: Building2 },
    { id: 'labs', label: 'Labs & Staff Pairing', icon: FlaskConical },
    { id: 'clubs', label: 'Clubs & In-Charges', icon: Target },
    { id: 'incubation', label: 'Incubation Schemes', icon: Rocket },
    { id: 'blocks', label: 'Campus Blocks', icon: Box },
    { id: 'classrooms', label: 'Classrooms', icon: School },
    { id: 'settings', label: 'System Settings', icon: Settings },
  ];

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    try {
      await fn();
      await refreshCampus();
      notify(successMsg);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Operation failed', 'error');
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let imported = 0;
      for (const line of lines.slice(1)) {
        const [full_name, roll_number, email, department, section_id] = line.split(',').map((s) => s?.trim());
        if (!full_name || !email) continue;
        await campusService.adminSaveUser({
          full_name,
          roll_number: roll_number || undefined,
          email,
          department: department || 'CSE',
          section_id: section_id || 'CSE-S5-A',
          role: 'STUDENT',
          password: 'student123',
        });
        imported++;
      }
      await refreshCampus();
      notify(`Imported ${imported} student(s) from CSV.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'CSV import failed', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <PortalShell portalLabel="Admin Control Center" navItems={navItems} activeTab={tab} onSelectTab={setTab}>
      <div className="max-w-7xl mx-auto space-y-6">
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-maroon-dark via-maroon-primary to-maroon-light text-white rounded-2xl p-6 shadow-lg flex flex-col sm:flex-row justify-between sm:items-center gap-4">
              <div>
                <span className="px-2.5 py-1 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider text-amber-highlight">
                  Main Administrator
                </span>
                <h2 className="text-2xl font-black mt-2">Campus Resource Command Center</h2>
                <p className="text-xs text-rose-100 mt-1">{campus.settings.institutionName}</p>
              </div>
              {!campusService.isLiveBackend && (
                <button
                  onClick={async () => {
                    campusService.resetDemoStore();
                    await refreshCampus();
                    notify('Demo database reset to clean initial seed.', 'info');
                  }}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold border border-white/20 transition self-start sm:self-center"
                >
                  Reset Demo Store
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Students', value: students.length, icon: Users, color: 'text-emerald-600 bg-emerald-50' },
                { label: 'Staff & Faculty', value: staff.length, icon: UserCheck, color: 'text-blue-600 bg-blue-50' },
                { label: 'Departments', value: campus.departments.length, icon: Building2, color: 'text-amber-600 bg-amber-50' },
                { label: 'Labs', value: campus.labs.length, icon: FlaskConical, color: 'text-purple-600 bg-purple-50' },
                { label: 'Clubs', value: campus.clubs.length, icon: Target, color: 'text-rose-600 bg-rose-50' },
                { label: 'Campus Blocks', value: campus.blocks.length, icon: Box, color: 'text-indigo-600 bg-indigo-50' },
                { label: 'Classrooms', value: campus.classrooms.length, icon: School, color: 'text-cyan-600 bg-cyan-50' },
                { label: 'TBI Schemes', value: campus.incubationSchemes.length, icon: Rocket, color: 'text-maroon-primary bg-rose-50' },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 uppercase">{stat.label}</span>
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${stat.color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="text-3xl font-black text-slate-900 mt-2">{stat.value}</p>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 mb-3">
                Enforced Authority & Assignment Hierarchy
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-black text-maroon-primary">1. Admin (Main Authority)</p>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    Manages Depts, Blocks, Classrooms, Labs, Clubs, Users, TBI Schemes & assigns Coordinators, Club In-Charges, Lab In-Charges & Lab Staff.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-black text-maroon-primary">2. Dept Coordinator</p>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    Separate account under Admin. Builds dept timetables, books free slots, and assigns Class Advisors & Lab In-Charges / Lab Staff.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-black text-maroon-primary">3. Faculty (Advisor / In-Charge)</p>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    Views timetables & books free slots. Class Advisors appoint up to 4 CRs; Lab In-Charges approve indents; Club In-Charges exclusively manage their club’s meetings & events.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-black text-maroon-primary">4. Lab Staff & Students</p>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    Lab Staff sees In-Charge approval status, issues/returns components & manages stock/FabLab. Students request items, book 3D printers & join clubs/hackathons.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'students' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
              <div>
                <h3 className="font-bold text-slate-900">Student Directory & Accounts</h3>
                <p className="text-xs text-slate-500">Create, edit, import CSV, or remove student accounts.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or roll..."
                  className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
                />
                <label className="cursor-pointer px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Import CSV
                  <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
                </label>
                <button
                  onClick={() =>
                    setStudentModal({
                      full_name: '',
                      roll_number: '',
                      email: '',
                      department: 'CSE',
                      section_id: campus.sections[0]?.id || 'CSE-S5-A',
                      batch: '2024',
                      sem: 5,
                      status: 'active',
                      password: '',
                    })
                  }
                  className="px-3.5 py-2 rounded-xl bg-maroon-primary hover:bg-maroon-dark text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Student
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">Student</th>
                    <th className="p-3.5">Roll No</th>
                    <th className="p-3.5">Dept / Section</th>
                    <th className="p-3.5">Badges</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students
                    .filter(
                      (s) =>
                        s.full_name.toLowerCase().includes(search.toLowerCase()) ||
                        (s.roll_number || '').toLowerCase().includes(search.toLowerCase())
                    )
                    .map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="p-3.5">
                          <p className="font-bold text-slate-900">{s.full_name}</p>
                          <p className="text-slate-500">{s.email}</p>
                        </td>
                        <td className="p-3.5 font-mono font-semibold text-slate-700">{s.roll_number || '-'}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-700 mr-1.5">
                            {s.department}
                          </span>
                          <span className="text-slate-600">{s.section_id || 'Unassigned'}</span>
                        </td>
                        <td className="p-3.5">
                          {s.is_rep ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                              CR
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                              s.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-right space-x-1.5">
                          <button
                            onClick={() => setStudentModal(s)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => runAction(() => campusService.adminDeleteUser(s.id), 'Student removed.')}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'staff' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Staff, Faculty & Coordinator Accounts</h3>
                <p className="text-xs text-slate-500">Provision Admins, Department Coordinators, Faculty, and Lab Staff.</p>
              </div>
              <button
                onClick={() =>
                  setStaffModal({
                    full_name: '',
                    staff_id: '',
                    email: '',
                    role: 'FACULTY',
                    department: 'CSE',
                    designation: 'Assistant Professor',
                    cabin: '',
                    status: 'active',
                    password: '',
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-maroon-primary hover:bg-maroon-dark text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Staff Member
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">Name & Email</th>
                    <th className="p-3.5">Staff ID</th>
                    <th className="p-3.5">Role</th>
                    <th className="p-3.5">Dept / Cabin</th>
                    <th className="p-3.5">Assignments</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="p-3.5">
                        <p className="font-bold text-slate-900">{st.full_name}</p>
                        <p className="text-slate-500">{st.email}</p>
                      </td>
                      <td className="p-3.5 font-mono font-semibold">{st.staff_id || '-'}</td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded bg-rose-50 text-maroon-primary font-bold">
                          {st.role}
                        </span>
                      </td>
                      <td className="p-3.5">
                        {st.department} • <span className="font-mono text-slate-500">{st.cabin || 'N/A'}</span>
                      </td>
                      <td className="p-3.5 space-x-1">
                        {st.is_advisor && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            Advisor: {st.advisory_section}
                          </span>
                        )}
                        {st.is_incharge && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                            Lab In-Charge
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-right space-x-1.5">
                        <button
                          onClick={() => setStaffModal(st)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {st.id !== user.id && (
                          <button
                            onClick={() => runAction(() => campusService.adminDeleteUser(st.id), 'Staff removed.')}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'departments' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Departments & Coordinator Assignments</h3>
                <p className="text-xs text-slate-500">Manage academic departments and assign standalone Coordinator accounts.</p>
              </div>
              <button
                onClick={() => setDeptModal({ name: '', code: '', description: '', coordinator_id: null, status: 'active' })}
                className="px-3.5 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Department
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {campus.departments.map((d) => (
                <div key={d.id} className="p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-maroon-primary/10 text-maroon-primary font-mono font-bold text-xs">
                        {d.code}
                      </span>
                      <h4 className="font-bold text-slate-900">{d.name}</h4>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Coordinator: <strong className="text-slate-700">{d.coordinator_name || 'Unassigned'}</strong> • {d.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDeptModal(d)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                    >
                      Edit / Assign Coord
                    </button>
                    <button
                      onClick={() => runAction(() => campusService.adminDeleteDepartment(d.id), 'Department deleted.')}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'labs' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Laboratories (In-Charge & Lab Staff Pairing)</h3>
                <p className="text-xs text-slate-500">Every lab pairs a Faculty Lab In-Charge (approver) with Lab Staff (stock & issue handler).</p>
              </div>
              <button
                onClick={() =>
                  setLabModal({
                    name: '',
                    code: '',
                    department_code: 'CSE',
                    location: '',
                    capacity: 30,
                    in_charge_id: null,
                    lab_staff_id: null,
                    status: 'active',
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Lab
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5">
              {campus.labs.map((lab) => (
                <div key={lab.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-slate-200">
                        {lab.code} • {lab.department_code}
                      </span>
                      <h4 className="font-bold text-slate-900 text-base mt-1">{lab.name}</h4>
                      <p className="text-xs text-slate-500">{lab.location} • Capacity {lab.capacity}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setLabModal(lab)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:border-maroon-primary text-slate-700"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => runAction(() => campusService.adminDeleteLab(lab.id), 'Lab deleted.')}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Lab In-Charge (Faculty)</p>
                      <p className="font-bold text-emerald-700">{lab.in_charge_name || 'Unassigned'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Assigned Lab Staff</p>
                      <p className="font-bold text-blue-700">{lab.lab_staff_name || 'Unassigned'}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'clubs' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Student Clubs & Faculty In-Charge Assignment</h3>
                <p className="text-xs text-slate-500">Only the assigned Faculty In-Charge can manage that club’s meetings, events, and inventory.</p>
              </div>
              <button
                onClick={() =>
                  setClubModal({
                    name: '',
                    category: 'Technical',
                    department_code: 'CSE',
                    description: '',
                    faculty_in_charge_id: null,
                    student_lead_id: null,
                    status: 'active',
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Club
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5">
              {campus.clubs.map((c) => (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        {c.category} • {c.department_code}
                      </span>
                      <div className="flex gap-1.5">
                        <button onClick={() => setClubModal(c)} className="p-1.5 rounded-lg bg-white border border-slate-200">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => runAction(() => campusService.adminDeleteClub(c.id), 'Club deleted.')}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h4 className="font-bold text-slate-900 text-base mt-2">{c.name}</h4>
                    <p className="text-xs text-slate-600 mt-1">{c.description}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-200 text-xs grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400">Faculty In-Charge</p>
                      <p className="font-bold text-maroon-primary">{c.faculty_in_charge_name || 'Unassigned'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400">Student Lead</p>
                      <p className="font-bold text-slate-800">{c.student_lead_name || 'TBD'}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'incubation' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-slate-900">TBI & Incubation Schemes</h3>
                  <p className="text-xs text-slate-500">Manage grants, stipends, and accelerator deadlines visible to students.</p>
                </div>
                <button
                  onClick={() =>
                    setSchemeModal({
                      name: '',
                      entity: 'Amrita TBI',
                      stage: 'Idea to Prototype',
                      description: '',
                      department_code: 'ALL',
                      eligibility: '',
                      poc: '',
                      poc_email: '',
                      start_date: new Date().toISOString().split('T')[0],
                      deadline: '2027-03-31',
                      status: 'active',
                      application_link: '',
                    })
                  }
                  className="px-3.5 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Scheme
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {campus.incubationSchemes.map((s) => (
                  <div key={s.id} className="p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-maroon-primary text-white text-[10px] font-bold">
                          {s.entity}
                        </span>
                        <h4 className="font-bold text-slate-900">{s.name}</h4>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">
                          {s.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{s.description}</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Dept: {s.department_code} • Deadline: {s.deadline} • POC: {s.poc}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSchemeModal(s)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => runAction(() => campusService.adminDeleteScheme(s.id), 'Scheme deleted.')}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <h3 className="font-bold text-slate-900">Coordinator Scheme Permissions</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Coordinator</label>
                  <select
                    value={permCoordId}
                    onChange={(e) => setPermCoordId(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="">Select Coordinator...</option>
                    {coordinators.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name} ({c.department})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Scheme Scope</label>
                  <select
                    value={permSchemes[0] || ''}
                    onChange={(e) => setPermSchemes(e.target.value ? [e.target.value] : [])}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="">All Schemes</option>
                    {campus.incubationSchemes.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={permEdit} onChange={(e) => setPermEdit(e.target.checked)} /> Can Edit
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={permDelete} onChange={(e) => setPermDelete(e.target.checked)} /> Can Delete
                  </label>
                </div>
                <button
                  onClick={() => {
                    const coord = coordinators.find((c) => c.id === permCoordId);
                    if (!coord) return notify('Select a coordinator first.', 'error');
                    runAction(
                      () =>
                        campusService.adminSaveIncubationPermission({
                          coordinator_id: coord.id,
                          coordinator_name: coord.full_name,
                          department_code: coord.department,
                          schemes: permSchemes.length ? permSchemes : campus.incubationSchemes.map((s) => s.name),
                          can_edit: permEdit,
                          can_delete: permDelete,
                          assigned_date: new Date().toISOString().split('T')[0],
                        }),
                      'Incubation permission granted.'
                    );
                  }}
                  className="py-2 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  Grant Access
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {campus.incubationPermissions.map((p) => (
                  <div key={p.id} className="py-2.5 flex justify-between items-center text-xs">
                    <div>
                      <strong>{p.coordinator_name}</strong> ({p.department_code}) — {p.schemes.join(', ')} [
                      {p.can_edit ? 'Edit' : 'Read-only'}
                      {p.can_delete ? ' / Delete' : ''}]
                    </div>
                    <button
                      onClick={() => runAction(() => campusService.adminDeleteIncubationPermission(p.id), 'Permission revoked.')}
                      className="text-rose-600 font-bold"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'blocks' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Campus Blocks</h3>
                <p className="text-xs text-slate-500">Academic, research, and laboratory buildings.</p>
              </div>
              <button
                onClick={() => setBlockModal({ name: '', code: '', type: 'Academic', floors: 4, location: '', status: 'active' })}
                className="px-3.5 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Block
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5">
              {campus.blocks.map((b) => (
                <div key={b.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-xs font-bold">
                      {b.code}
                    </span>
                    <div className="flex gap-1.5">
                      <button onClick={() => setBlockModal(b)} className="p-1.5 bg-white rounded-lg border border-slate-200">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => runAction(() => campusService.adminDeleteBlock(b.id), 'Block deleted.')}
                        className="p-1.5 bg-rose-50 rounded-lg text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h4 className="font-bold text-slate-900">{b.name}</h4>
                  <p className="text-xs text-slate-500">
                    {b.type} • {b.floors} Floors • {b.location}
                  </p>
                  <p className="text-[11px] font-bold text-maroon-primary">
                    {campus.classrooms.filter((c) => c.block_code === b.code).length} Classrooms registered
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'classrooms' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Classrooms & Department Allocation</h3>
                <p className="text-xs text-slate-500">Allocate lecture halls and seminar rooms across blocks & departments.</p>
              </div>
              <button
                onClick={() =>
                  setRoomModal({
                    number: '',
                    block_code: campus.blocks[0]?.code || 'AB-1',
                    floor: '1st Floor',
                    type: 'Lecture Hall',
                    capacity: 60,
                    department_code: 'CSE',
                    status: 'Available',
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Classroom
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">Room</th>
                    <th className="p-3.5">Block & Floor</th>
                    <th className="p-3.5">Type</th>
                    <th className="p-3.5">Capacity</th>
                    <th className="p-3.5">Allocated Dept</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {campus.classrooms.map((cr) => (
                    <tr key={cr.id} className="hover:bg-slate-50">
                      <td className="p-3.5 font-mono font-bold text-slate-900">{cr.number}</td>
                      <td className="p-3.5">
                        {cr.block_code} • {cr.floor}
                      </td>
                      <td className="p-3.5">{cr.type}</td>
                      <td className="p-3.5 font-semibold">{cr.capacity} seats</td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-bold">{cr.department_code || 'Shared'}</span>
                      </td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          {cr.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right space-x-1.5">
                        <button onClick={() => setRoomModal(cr)} className="p-1.5 rounded-lg bg-slate-100">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => runAction(() => campusService.adminDeleteClassroom(cr.id), 'Classroom deleted.')}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-2xl space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">System & Security Preferences</h3>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Institution Name</label>
              <input
                type="text"
                value={activeSettings.institutionName}
                onChange={(e) => setSettingsDraft({ ...activeSettings, institutionName: e.target.value })}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Max CRs per Section</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={activeSettings.maxRepsPerSection}
                  onChange={(e) => setSettingsDraft({ ...activeSettings, maxRepsPerSection: Number(e.target.value) })}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">FabLab Grace Period (mins)</label>
                <input
                  type="number"
                  min={5}
                  max={45}
                  value={activeSettings.fablabGraceMinutes}
                  onChange={(e) => setSettingsDraft({ ...activeSettings, fablabGraceMinutes: Number(e.target.value) })}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={activeSettings.allowSelfSignup}
                onChange={(e) => setSettingsDraft({ ...activeSettings, allowSelfSignup: e.target.checked })}
              />
              Allow Student & Staff self-registration on Login page
            </label>
            <button
              onClick={() => runAction(() => campusService.adminSaveSettings(activeSettings), 'Settings saved.')}
              className="px-5 py-2.5 rounded-xl bg-maroon-primary hover:bg-maroon-dark text-white text-xs font-bold"
            >
              Save System Settings
            </button>
          </div>
        )}
      </div>

      {/* Student Modal */}
      {studentModal && (
        <ModalShell title={studentModal.id ? 'Edit Student' : 'Add Student'} onClose={() => setStudentModal(null)}>
          <div className="space-y-3">
            <Input label="Full Name" value={studentModal.full_name || ''} onChange={(v) => setStudentModal({ ...studentModal, full_name: v })} />
            <Input label="Roll Number" value={studentModal.roll_number || ''} onChange={(v) => setStudentModal({ ...studentModal, roll_number: v })} />
            <Input label="Email" value={studentModal.email || ''} onChange={(v) => setStudentModal({ ...studentModal, email: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Department" value={studentModal.department || 'CSE'} options={campus.departments.map((d) => d.code)} onChange={(v) => setStudentModal({ ...studentModal, department: v })} />
              <Select label="Section" value={studentModal.section_id || ''} options={campus.sections.map((s) => s.id)} onChange={(v) => setStudentModal({ ...studentModal, section_id: v })} />
            </div>
            {!studentModal.id && (
              <Input label="Initial Password" type="password" value={studentModal.password || ''} onChange={(v) => setStudentModal({ ...studentModal, password: v })} />
            )}
            <button
              onClick={() =>
                runAction(async () => {
                  await campusService.adminSaveUser({
                    ...studentModal,
                    full_name: studentModal.full_name || '',
                    email: studentModal.email || '',
                    role: 'STUDENT',
                  });
                  setStudentModal(null);
                }, 'Student saved.')
              }
              className="w-full py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold"
            >
              Save Student
            </button>
          </div>
        </ModalShell>
      )}

      {/* Staff Modal */}
      {staffModal && (
        <ModalShell title={staffModal.id ? 'Edit Staff' : 'Add Staff'} onClose={() => setStaffModal(null)}>
          <div className="space-y-3">
            <Input label="Full Name" value={staffModal.full_name || ''} onChange={(v) => setStaffModal({ ...staffModal, full_name: v })} />
            <Input label="Email" value={staffModal.email || ''} onChange={(v) => setStaffModal({ ...staffModal, email: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Role"
                value={staffModal.role || 'FACULTY'}
                options={['FACULTY', 'DEPT_COORDINATOR', 'LAB_STAFF', 'ADMIN']}
                onChange={(v) => setStaffModal({ ...staffModal, role: v as UserRole })}
              />
              <Select label="Department" value={staffModal.department || 'CSE'} options={[...campus.departments.map((d) => d.code), 'ADMIN']} onChange={(v) => setStaffModal({ ...staffModal, department: v })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Staff ID" value={staffModal.staff_id || ''} onChange={(v) => setStaffModal({ ...staffModal, staff_id: v })} />
              <Input label="Cabin" value={staffModal.cabin || ''} onChange={(v) => setStaffModal({ ...staffModal, cabin: v })} />
            </div>
            <Input label="Designation" value={staffModal.designation || ''} onChange={(v) => setStaffModal({ ...staffModal, designation: v })} />
            {!staffModal.id && (
              <Input label="Initial Password" type="password" value={staffModal.password || ''} onChange={(v) => setStaffModal({ ...staffModal, password: v })} />
            )}
            <button
              onClick={() =>
                runAction(async () => {
                  await campusService.adminSaveUser({
                    ...staffModal,
                    full_name: staffModal.full_name || '',
                    email: staffModal.email || '',
                    role: staffModal.role || 'FACULTY',
                  });
                  setStaffModal(null);
                }, 'Staff member saved.')
              }
              className="w-full py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold"
            >
              Save Staff Member
            </button>
          </div>
        </ModalShell>
      )}

      {/* Dept Modal */}
      {deptModal && (
        <ModalShell title={deptModal.id ? 'Edit Department' : 'Add Department'} onClose={() => setDeptModal(null)}>
          <div className="space-y-3">
            <Input label="Department Name" value={deptModal.name || ''} onChange={(v) => setDeptModal({ ...deptModal, name: v })} />
            <Input label="Department Code (e.g. CSE)" value={deptModal.code || ''} onChange={(v) => setDeptModal({ ...deptModal, code: v })} />
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Assign Dept Coordinator</label>
              <select
                value={deptModal.coordinator_id || ''}
                onChange={(e) => {
                  const found = coordinators.find((c) => c.id === e.target.value);
                  setDeptModal({
                    ...deptModal,
                    coordinator_id: found?.id || null,
                    coordinator_name: found?.full_name || null,
                  });
                }}
                className="w-full p-2 text-xs border border-slate-200 rounded-xl"
              >
                <option value="">Unassigned</option>
                {coordinators.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.email})
                  </option>
                ))}
              </select>
            </div>
            <Input label="Description" value={deptModal.description || ''} onChange={(v) => setDeptModal({ ...deptModal, description: v })} />
            <button
              onClick={() =>
                runAction(async () => {
                  await campusService.adminSaveDepartment({
                    ...deptModal,
                    name: deptModal.name || '',
                    code: deptModal.code || '',
                  });
                  setDeptModal(null);
                }, 'Department saved.')
              }
              className="w-full py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold"
            >
              Save Department
            </button>
          </div>
        </ModalShell>
      )}

      {/* Lab Modal */}
      {labModal && (
        <ModalShell title={labModal.id ? 'Edit Lab & Assign Staff' : 'Add Lab'} onClose={() => setLabModal(null)}>
          <div className="space-y-3">
            <Input label="Lab Name" value={labModal.name || ''} onChange={(v) => setLabModal({ ...labModal, name: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Room / Lab Code" value={labModal.code || ''} onChange={(v) => setLabModal({ ...labModal, code: v })} />
              <Select label="Department" value={labModal.department_code || 'CSE'} options={campus.departments.map((d) => d.code)} onChange={(v) => setLabModal({ ...labModal, department_code: v })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Location" value={labModal.location || ''} onChange={(v) => setLabModal({ ...labModal, location: v })} />
              <Input label="Capacity" type="number" value={String(labModal.capacity || 30)} onChange={(v) => setLabModal({ ...labModal, capacity: Number(v) })} />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Lab In-Charge (Faculty Approver)</label>
              <select
                value={labModal.in_charge_id || ''}
                onChange={(e) => setLabModal({ ...labModal, in_charge_id: e.target.value || null })}
                className="w-full p-2 text-xs border border-slate-200 rounded-xl"
              >
                <option value="">Unassigned</option>
                {faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.full_name} ({f.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Assigned Lab Staff</label>
              <select
                value={labModal.lab_staff_id || ''}
                onChange={(e) => setLabModal({ ...labModal, lab_staff_id: e.target.value || null })}
                className="w-full p-2 text-xs border border-slate-200 rounded-xl"
              >
                <option value="">Unassigned</option>
                {labStaff.map((ls) => (
                  <option key={ls.id} value={ls.id}>
                    {ls.full_name} ({ls.department})
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() =>
                runAction(async () => {
                  await campusService.adminSaveLab({
                    ...labModal,
                    name: labModal.name || '',
                    code: labModal.code || '',
                  });
                  setLabModal(null);
                }, 'Lab saved.')
              }
              className="w-full py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold"
            >
              Save Lab
            </button>
          </div>
        </ModalShell>
      )}

      {/* Club Modal */}
      {clubModal && (
        <ModalShell title={clubModal.id ? 'Edit Club' : 'Add Club'} onClose={() => setClubModal(null)}>
          <div className="space-y-3">
            <Input label="Club Name" value={clubModal.name || ''} onChange={(v) => setClubModal({ ...clubModal, name: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Category" value={clubModal.category || 'Technical'} options={['Technical', 'Cultural', 'Sports', 'Arts', 'Innovation']} onChange={(v) => setClubModal({ ...clubModal, category: v })} />
              <Select label="Department" value={clubModal.department_code || 'CSE'} options={campus.departments.map((d) => d.code)} onChange={(v) => setClubModal({ ...clubModal, department_code: v })} />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Club Faculty In-Charge</label>
              <select
                value={clubModal.faculty_in_charge_id || ''}
                onChange={(e) => {
                  const found = faculty.find((f) => f.id === e.target.value);
                  setClubModal({
                    ...clubModal,
                    faculty_in_charge_id: found?.id || null,
                    faculty_in_charge_name: found?.full_name || null,
                  });
                }}
                className="w-full p-2 text-xs border border-slate-200 rounded-xl"
              >
                <option value="">Unassigned</option>
                {faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.full_name} ({f.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Student Lead</label>
              <select
                value={clubModal.student_lead_id || ''}
                onChange={(e) => {
                  const found = students.find((s) => s.id === e.target.value);
                  setClubModal({
                    ...clubModal,
                    student_lead_id: found?.id || null,
                    student_lead_name: found?.full_name || null,
                  });
                }}
                className="w-full p-2 text-xs border border-slate-200 rounded-xl"
              >
                <option value="">TBD</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.roll_number})
                  </option>
                ))}
              </select>
            </div>
            <Input label="Description" value={clubModal.description || ''} onChange={(v) => setClubModal({ ...clubModal, description: v })} />
            <button
              onClick={() =>
                runAction(async () => {
                  await campusService.adminSaveClub({ ...clubModal, name: clubModal.name || '' });
                  setClubModal(null);
                }, 'Club saved.')
              }
              className="w-full py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold"
            >
              Save Club
            </button>
          </div>
        </ModalShell>
      )}

      {/* Block Modal */}
      {blockModal && (
        <ModalShell title={blockModal.id ? 'Edit Block' : 'Add Block'} onClose={() => setBlockModal(null)}>
          <div className="space-y-3">
            <Input label="Block Name" value={blockModal.name || ''} onChange={(v) => setBlockModal({ ...blockModal, name: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Block Code" value={blockModal.code || ''} onChange={(v) => setBlockModal({ ...blockModal, code: v })} />
              <Input label="Floors" type="number" value={String(blockModal.floors || 4)} onChange={(v) => setBlockModal({ ...blockModal, floors: Number(v) })} />
            </div>
            <Input label="Type" value={blockModal.type || 'Academic'} onChange={(v) => setBlockModal({ ...blockModal, type: v })} />
            <Input label="Location" value={blockModal.location || ''} onChange={(v) => setBlockModal({ ...blockModal, location: v })} />
            <button
              onClick={() =>
                runAction(async () => {
                  await campusService.adminSaveBlock({ ...blockModal, name: blockModal.name || '', code: blockModal.code || '' });
                  setBlockModal(null);
                }, 'Block saved.')
              }
              className="w-full py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold"
            >
              Save Block
            </button>
          </div>
        </ModalShell>
      )}

      {/* Classroom Modal */}
      {roomModal && (
        <ModalShell title={roomModal.id ? 'Edit Classroom' : 'Add Classroom'} onClose={() => setRoomModal(null)}>
          <div className="space-y-3">
            <Input label="Room Number (e.g. AB1-305)" value={roomModal.number || ''} onChange={(v) => setRoomModal({ ...roomModal, number: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Block" value={roomModal.block_code || 'AB-1'} options={campus.blocks.map((b) => b.code)} onChange={(v) => setRoomModal({ ...roomModal, block_code: v })} />
              <Select label="Allocated Dept" value={roomModal.department_code || 'CSE'} options={campus.departments.map((d) => d.code)} onChange={(v) => setRoomModal({ ...roomModal, department_code: v })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Floor" value={roomModal.floor || '1st Floor'} onChange={(v) => setRoomModal({ ...roomModal, floor: v })} />
              <Input label="Capacity" type="number" value={String(roomModal.capacity || 60)} onChange={(v) => setRoomModal({ ...roomModal, capacity: Number(v) })} />
            </div>
            <Select label="Room Type" value={roomModal.type || 'Lecture Hall'} options={['Lecture Hall', 'Seminar Room', 'Auditorium', 'Laboratory']} onChange={(v) => setRoomModal({ ...roomModal, type: v })} />
            <button
              onClick={() =>
                runAction(async () => {
                  await campusService.adminSaveClassroom({
                    ...roomModal,
                    number: roomModal.number || '',
                    block_code: roomModal.block_code || 'AB-1',
                  });
                  setRoomModal(null);
                }, 'Classroom saved.')
              }
              className="w-full py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold"
            >
              Save Classroom
            </button>
          </div>
        </ModalShell>
      )}

      {/* Incubation Scheme Modal */}
      {schemeModal && (
        <ModalShell title={schemeModal.id ? 'Edit Incubation Scheme' : 'Add Incubation Scheme'} onClose={() => setSchemeModal(null)}>
          <div className="space-y-3">
            <Input label="Scheme Name" value={schemeModal.name || ''} onChange={(v) => setSchemeModal({ ...schemeModal, name: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Entity" value={schemeModal.entity || 'Amrita TBI'} onChange={(v) => setSchemeModal({ ...schemeModal, entity: v })} />
              <Input label="Stage" value={schemeModal.stage || 'Idea to Prototype'} onChange={(v) => setSchemeModal({ ...schemeModal, stage: v })} />
            </div>
            <Input label="Description" value={schemeModal.description || ''} onChange={(v) => setSchemeModal({ ...schemeModal, description: v })} />
            <Input label="Eligibility" value={schemeModal.eligibility || ''} onChange={(v) => setSchemeModal({ ...schemeModal, eligibility: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Deadline" type="date" value={schemeModal.deadline || '2027-03-31'} onChange={(v) => setSchemeModal({ ...schemeModal, deadline: v })} />
              <Input label="Application Link" value={schemeModal.application_link || ''} onChange={(v) => setSchemeModal({ ...schemeModal, application_link: v })} />
            </div>
            <button
              onClick={() =>
                runAction(async () => {
                  await campusService.adminSaveScheme({ ...schemeModal, name: schemeModal.name || '' });
                  setSchemeModal(null);
                }, 'Incubation scheme saved.')
              }
              className="w-full py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold"
            >
              Save Scheme
            </button>
          </div>
        </ModalShell>
      )}
    </PortalShell>
  );
}

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <h4 className="font-bold text-slate-900 text-sm">{title}</h4>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 font-bold text-lg leading-none">
            &times;
          </button>
        </div>
        <div className="p-5 max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-bold text-slate-600 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
      />
    </div>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-[11px] font-bold text-slate-600 mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}
