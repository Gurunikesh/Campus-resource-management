import { useMemo, useState } from 'react';
import { Eye, EyeOff, KeyRound, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseAmritaRollNumber } from '../lib/rollParser';
import { campusService } from '../services/campusService';

export function LoginPage() {
  const { campus, login, signup } = useAuth();
  const { notify } = useToast();

  const [authView, setAuthView] = useState<'LOGIN' | 'SIGNUP'>('LOGIN');
  const [roleTab, setRoleTab] = useState<'STUDENT' | 'STAFF'>('STUDENT');

  // Login fields
  const [identifier, setIdentifier] = useState(
    campusService.isLiveBackend ? '' : 'cb.en.u4cse23001@cb.students.amrita.edu'
  );
  const [password, setPassword] = useState(campusService.isLiveBackend ? '' : 'student123');
  const [showPass, setShowPass] = useState(false);

  // Signup fields (Student: Roll No -> auto-detects Dept/Batch/Year + Section A/B/C; Staff: Email + Password + Staff ID/Role)
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [sectionLetter, setSectionLetter] = useState<'A' | 'B' | 'C'>('A');
  const [batchRange, setBatchRange] = useState('2024-2028');
  const [yearOfStudy, setYearOfStudy] = useState(3);
  const [sem, setSem] = useState(5);
  const [staffId, setStaffId] = useState('');
  const [staffRole, setStaffRole] = useState<'FACULTY' | 'LAB_STAFF'>('FACULTY');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [signupPassword, setSignupPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const parsedRoll = useMemo(() => parseAmritaRollNumber(rollNumber), [rollNumber]);

  const handleRollChange = (val: string) => {
    setRollNumber(val);
    const parsed = parseAmritaRollNumber(val);
    if (parsed) {
      setDepartment(parsed.department);
      setBatchRange(parsed.batchRange);
      setYearOfStudy(parsed.yearOfStudy);
      setSem(parsed.sem);
    }
  };

  const computedSectionId = `${department}-S${sem}-${sectionLetter}`;

  const handleRoleTabSwitch = (next: 'STUDENT' | 'STAFF') => {
    setRoleTab(next);
    if (campusService.isLiveBackend) {
      setIdentifier('');
      setPassword('');
      return;
    }
    if (next === 'STUDENT') {
      setIdentifier('cb.en.u4cse23001@cb.students.amrita.edu');
      setPassword('student123');
    } else {
      setIdentifier('admin@amrita.edu');
      setPassword('admin123');
    }
  };

  const quickFillDemo = (mode: 'STUDENT' | 'STAFF', id: string, pwd: string) => {
    setAuthView('LOGIN');
    setRoleTab(mode);
    setIdentifier(id);
    setPassword(pwd);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const profile = await login(roleTab, identifier, password);
      notify(`Welcome back, ${profile.full_name}!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Login failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const profile = await signup({
        mode: roleTab,
        full_name: fullName,
        email: signupEmail,
        password: signupPassword,
        department,
        roll_number: roleTab === 'STUDENT' ? rollNumber : undefined,
        section_id: roleTab === 'STUDENT' ? computedSectionId : undefined,
        batch: roleTab === 'STUDENT' ? batchRange : undefined,
        sem: roleTab === 'STUDENT' ? sem : undefined,
        staff_id: roleTab === 'STAFF' ? staffId : undefined,
        staff_role: roleTab === 'STAFF' ? staffRole : undefined,
        designation: roleTab === 'STAFF' ? designation : undefined,
      });
      notify(`Account created! Welcome, ${profile.full_name}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Signup failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const deptOptions = useMemo(() => {
    const codes = new Set(['CSE', 'ECE', 'ME', 'EE', 'CE', 'AIE', 'CYS']);
    (campus?.departments ?? []).forEach((d) => codes.add(d.code));
    if (department) codes.add(department);
    return Array.from(codes);
  }, [campus?.departments, department]);

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-slate-50">
      {/* Left Amrita Crimson/Maroon Branding Panel */}
      <div className="lg:w-[46%] bg-gradient-to-br from-maroon-dark via-maroon-primary to-maroon-light text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-amber-highlight/15 blur-xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-amber-accent/10 blur-xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3 bg-white/10 border border-white/15 backdrop-blur-md px-4 py-2 rounded-2xl mb-8">
            <div className="w-9 h-9 rounded-xl bg-amber-highlight text-maroon-dark font-black text-lg flex items-center justify-center shadow">
              A
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-highlight">
                Amrita Vishwa Vidyapeetham
              </p>
              <p className="text-[11px] text-rose-100">Ettimadai Campus Resource Hub</p>
            </div>
          </div>

          <h1 className="text-3xl lg:text-4xl font-black tracking-tight leading-tight">
            Centralized Innovation Facility Booking & Resource Platform
          </h1>
          <p className="text-sm lg:text-base text-rose-100/90 mt-4 leading-relaxed max-w-lg">
            Unified academic timetabling, FabLab 3D-printer slot reservations, multi-stage component indents, club governance, peer hackathons, and TBI incubation.
          </p>
        </div>

        {/* Demo Credential Launcher */}
        <div className="relative z-10 mt-8 bg-slate-950/35 border border-white/15 backdrop-blur-md rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-highlight flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {campusService.isLiveBackend ? 'Demo Accounts — Live Supabase (Click to Fill)' : 'Demo Accounts (Click to Fill)'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            {[
              { label: 'Admin (Main)', mode: 'STAFF' as const, id: 'admin@amrita.edu', pass: 'admin123' },
              { label: 'Coordinator (CSE)', mode: 'STAFF' as const, id: 'senthil@amrita.edu', pass: 'coord123' },
              { label: 'Faculty (Advisor + Lab)', mode: 'STAFF' as const, id: 'gandhiraj@amrita.edu', pass: 'staff123' },
              { label: 'Faculty (Club + FabLab)', mode: 'STAFF' as const, id: 'anand@amrita.edu', pass: 'staff123' },
              { label: 'Lab Staff', mode: 'STAFF' as const, id: 'ramesh@amrita.edu', pass: 'staff123' },
              { label: 'Student (CSE-S5-A)', mode: 'STUDENT' as const, id: 'cb.en.u4cse23001@cb.students.amrita.edu', pass: 'student123' },
            ].map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => quickFillDemo(demo.mode, demo.id, demo.pass)}
                className="text-left px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 transition"
              >
                <p className="font-bold text-white">{demo.label}</p>
                <p className="font-mono text-[10px] text-rose-200 truncate">{demo.id}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-7 lg:p-9">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-black text-slate-900">
                {authView === 'LOGIN' ? 'Sign In' : 'Create Account'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {authView === 'LOGIN'
                  ? 'Sign in with your Supabase campus account'
                  : 'Register as a Student or Staff member'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAuthView(authView === 'LOGIN' ? 'SIGNUP' : 'LOGIN')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 text-maroon-primary border border-rose-200 hover:bg-rose-100 transition"
            >
              {authView === 'LOGIN' ? (
                <>
                  <UserPlus className="w-3.5 h-3.5" /> Sign Up
                </>
              ) : (
                <>
                  <KeyRound className="w-3.5 h-3.5" /> Login
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => handleRoleTabSwitch('STUDENT')}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                roleTab === 'STUDENT'
                  ? 'bg-white text-maroon-dark shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => handleRoleTabSwitch('STAFF')}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                roleTab === 'STAFF'
                  ? 'bg-white text-maroon-dark shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Staff / Faculty / Admin
            </button>
          </div>

          {authView === 'LOGIN' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {roleTab === 'STUDENT' ? 'University Email or Roll Number' : 'Staff / Admin Email ID'}
                </label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    roleTab === 'STUDENT'
                      ? 'CB.EN.U4CSE23001 or cb.en...@cb.students.amrita.edu'
                      : 'name@amrita.edu'
                  }
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-maroon-primary focus:border-maroon-primary outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 pr-11 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-maroon-primary focus:border-maroon-primary outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle password"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-maroon-primary hover:bg-maroon-dark disabled:opacity-60 text-white text-sm font-bold shadow-md transition"
              >
                {busy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignupSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Karthik Narayanan"
                  required
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">University Mail ID</label>
                <input
                  type="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder={
                    roleTab === 'STUDENT'
                      ? 'cb.en.u4cse24050@cb.students.amrita.edu'
                      : 'faculty@amrita.edu'
                  }
                  required
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                />
              </div>

              {roleTab === 'STUDENT' ? (
                <>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                      Roll Number (auto-fills Dept, Batch & Year)
                    </label>
                    <input
                      type="text"
                      value={rollNumber}
                      onChange={(e) => handleRollChange(e.target.value)}
                      placeholder="e.g. CB.EN.U4ECE24118"
                      required
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono uppercase focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                    />
                    {parsedRoll && (
                      <p className="mt-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1">
                        Detected: {parsedRoll.department} • {parsedRoll.batchRange} ({parsedRoll.yearLabel}, Sem {parsedRoll.sem})
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Department</label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                      >
                        {deptOptions.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Year</label>
                      <select
                        value={yearOfStudy}
                        onChange={(e) => {
                          const yr = Number(e.target.value);
                          setYearOfStudy(yr);
                          setSem(yr * 2 - 1);
                        }}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                      >
                        <option value={1}>1st Year</option>
                        <option value={2}>2nd Year</option>
                        <option value={3}>3rd Year</option>
                        <option value={4}>4th Year</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Section</label>
                      <select
                        value={sectionLetter}
                        onChange={(e) => setSectionLetter(e.target.value as 'A' | 'B' | 'C')}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                      >
                        <option value="A">Section A</option>
                        <option value="B">Section B</option>
                        <option value="C">Section C</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Batch</label>
                      <input
                        type="text"
                        value={batchRange}
                        onChange={(e) => setBatchRange(e.target.value)}
                        placeholder="2024-2028"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:bg-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Section ID</label>
                      <input
                        type="text"
                        readOnly
                        value={computedSectionId}
                        className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-700"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Staff Account Type</label>
                      <select
                        value={staffRole}
                        onChange={(e) => setStaffRole(e.target.value as 'FACULTY' | 'LAB_STAFF')}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                      >
                        <option value="FACULTY">Faculty</option>
                        <option value="LAB_STAFF">Lab / Club Staff</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Staff ID</label>
                      <input
                        type="text"
                        value={staffId}
                        onChange={(e) => setStaffId(e.target.value)}
                        placeholder="FAC010"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Department</label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                      >
                        {deptOptions.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Designation</label>
                      <input
                        type="text"
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Password (min 6 chars)</label>
                <input
                  type="password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  minLength={6}
                  required
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-maroon-primary outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-maroon-primary hover:bg-maroon-dark disabled:opacity-60 text-white text-sm font-bold shadow-md transition"
              >
                {busy ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
