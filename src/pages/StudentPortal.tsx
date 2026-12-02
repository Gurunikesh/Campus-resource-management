import { useState } from 'react';
import {
  Calendar,
  Cpu,
  ExternalLink,
  MapPin,
  Plus,
  Printer,
  Rocket,
  Search,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { PortalShell, type NavItem, type NotificationItem } from '../components/PortalShell';
import { TimetableGrid } from '../components/TimetableGrid';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { campusService } from '../services/campusService';
import { CANONICAL_DAYS, CANONICAL_TIME_SLOTS, type DayOfWeek, type Equipment, type Profile } from '../types/campus';

export function StudentPortal() {
  const { user, campus, refreshCampus } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState('profile');

  // Skill add
  const [newSkill, setNewSkill] = useState('');

  // Free rooms/labs finder
  const [searchDay, setSearchDay] = useState<DayOfWeek>('Monday');
  const [searchSlot, setSearchSlot] = useState<string>(CANONICAL_TIME_SLOTS[0]);
  const [spaceKind, setSpaceKind] = useState<'LAB' | 'CLASS'>('LAB');

  // FabLab booking modal
  const [bookEq, setBookEq] = useState<Equipment | null>(null);
  const [bookDate, setBookDate] = useState(new Date().toISOString().split('T')[0]);
  const [bookSlot, setBookSlot] = useState<string>(CANONICAL_TIME_SLOTS[0]);
  const [bookPurpose, setBookPurpose] = useState('Academic prototype');

  // Component indent purpose
  const [reqTargetId, setReqTargetId] = useState<string | null>(null);
  const [reqPurpose, setReqPurpose] = useState('');

  // Hackathon create team modal
  const [hkOpen, setHkOpen] = useState(false);
  const [hkTitle, setHkTitle] = useState('');
  const [hkDesc, setHkDesc] = useState('');
  const [hkRoles, setHkRoles] = useState('');

  // Faculty desk directory modal
  const [facSearch, setFacSearch] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState<Profile | null>(null);

  if (!user || !campus) return null;

  const mySection = campus.sections.find((s) => s.id === user.section_id);
  const myRequests = campus.resourceRequests.filter((r) => r.student_id === user.id);
  const myBookings = campus.equipmentBookings.filter((b) => b.student_id === user.id);
  const myMemberships = campus.clubMemberships.filter((m) => m.user_id === user.id);
  const joinedClubIds = new Set(myMemberships.filter((m) => m.status === 'joined').map((m) => m.club_id));

  const navItems: NavItem[] = [
    { id: 'profile', label: 'Profile & Skills', icon: User },
    { id: 'schedule', label: 'Timetable & Free Rooms', icon: Calendar },
    { id: 'fablab', label: 'FabLab & 3D Printing', icon: Printer },
    { id: 'components', label: 'Lab & Club Components', icon: Cpu },
    { id: 'incubation', label: 'TBI Incubation Schemes', icon: Rocket },
    { id: 'hackathons', label: 'Peer Hackathon Match', icon: Sparkles },
    { id: 'clubs', label: 'Clubs & Activities', icon: Users },
    { id: 'faculty_desk', label: 'Faculty Desk & Schedules', icon: MapPin },
  ];

  const notifications: NotificationItem[] = myRequests
    .filter((r) => r.status === 'APPROVED' || r.status === 'PENDING_INCHARGE')
    .map((r) => ({
      id: r.id,
      title: r.status === 'APPROVED' ? `Ready for Pickup: ${r.item_name}` : `Pending Approval: ${r.item_name}`,
      description:
        r.status === 'APPROVED'
          ? `Approved by ${r.incharge_name}. Collect from ${r.owner_name} by ${r.deadline}.`
          : `Sent to ${r.incharge_name} (${r.owner_name}).`,
      tag: r.status === 'APPROVED' ? 'Approved' : 'Pending',
      tone: r.status === 'APPROVED' ? 'emerald' : 'amber',
    }));

  const busyRooms = new Set(
    campus.timetable.filter((t) => t.day === searchDay && t.slot === searchSlot).map((t) => t.room)
  );
  const freeLabs = campus.labs.filter((l) => l.status === 'active' && !busyRooms.has(l.code));
  const freeClassrooms = campus.classrooms.filter((c) => c.status === 'Available' && !busyRooms.has(c.number));

  const facultyList = campus.profiles.filter(
    (p) =>
      p.role === 'FACULTY' &&
      (p.full_name.toLowerCase().includes(facSearch.toLowerCase()) ||
        p.department.toLowerCase().includes(facSearch.toLowerCase()))
  );

  return (
    <PortalShell
      portalLabel={user.is_rep ? 'Student Portal (CR)' : 'Student Portal'}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      notifications={notifications}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {tab === 'profile' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div className="flex items-center gap-5">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-maroon-dark to-maroon-primary text-white font-black text-2xl flex items-center justify-center shadow-lg">
                  {user.full_name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-black text-slate-900">{user.full_name}</h2>
                    {user.is_rep && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold uppercase">
                        Class Representative
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-600 mt-1">
                    {user.roll_number} • {user.department} (Batch {user.batch || '2024'})
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Section: <strong>{user.section_id || 'Unassigned'}</strong> • Class Advisor:{' '}
                    <strong>{mySection?.advisor_name || 'Unassigned'}</strong>
                  </p>
                </div>
              </div>
              <div className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <p className="font-bold uppercase text-slate-400">Joined Clubs</p>
                <p className="font-bold text-slate-900 mt-1">
                  {joinedClubIds.size > 0
                    ? campus.clubs
                        .filter((c) => joinedClubIds.has(c.id))
                        .map((c) => c.name)
                        .join(', ')
                    : 'No clubs joined yet'}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div>
                <h3 className="font-bold text-slate-900">My Skill Registry</h3>
                <p className="text-xs text-slate-500">Skills power your Peer Hackathon Match recommendations.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {user.skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 text-maroon-primary border border-rose-200 text-xs font-bold"
                  >
                    {skill}
                    <button
                      onClick={async () => {
                        const updated = user.skills.filter((s) => s !== skill);
                        await campusService.updateMySkills(user.id, updated);
                        await refreshCampus();
                        notify(`Removed skill "${skill}".`, 'info');
                      }}
                      className="hover:text-maroon-dark"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="Add a skill (e.g. ROS2, SolidWorks, Figma)"
                  className="flex-1 p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
                <button
                  onClick={async () => {
                    const trimmed = newSkill.trim();
                    if (!trimmed || user.skills.includes(trimmed)) return;
                    await campusService.updateMySkills(user.id, [...user.skills, trimmed]);
                    await refreshCampus();
                    setNewSkill('');
                    notify(`Added "${trimmed}" to your skills.`);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Skill
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'schedule' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div>
                <h3 className="font-bold text-slate-900">Instant Free Classroom & Lab Finder</h3>
                <p className="text-xs text-slate-500">Check live lab locations, Lab In-Charges, and free periods.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={spaceKind}
                  onChange={(e) => setSpaceKind(e.target.value as 'LAB' | 'CLASS')}
                  className="p-2.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="LAB">Laboratories (Location & Free Time)</option>
                  <option value="CLASS">Free Classrooms</option>
                </select>
                <select
                  value={searchDay}
                  onChange={(e) => setSearchDay(e.target.value as DayOfWeek)}
                  className="p-2.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
                >
                  {CANONICAL_DAYS.slice(0, 5).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={searchSlot}
                  onChange={(e) => setSearchSlot(e.target.value)}
                  className="p-2.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
                >
                  {CANONICAL_TIME_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                {spaceKind === 'LAB'
                  ? freeLabs.map((l) => (
                      <div key={l.id} className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Free Lab
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-600">{l.code}</span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm mt-2">{l.name}</h4>
                        <p className="text-[11px] text-slate-600 mt-0.5">Location: {l.location}</p>
                        <p className="text-[11px] text-slate-500">In-Charge: {l.in_charge_name || 'Unassigned'}</p>
                      </div>
                    ))
                  : freeClassrooms.map((c) => (
                      <div key={c.id} className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex justify-between items-center">
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">{c.number}</h4>
                          <p className="text-[11px] text-slate-600">
                            {c.block_code} • {c.floor} • Cap {c.capacity}
                          </p>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          Free
                        </span>
                      </div>
                    ))}
              </div>
            </div>

            <div>
              <h3 className="font-bold text-slate-900 mb-3">My Section Weekly Timetable ({user.section_id})</h3>
              <TimetableGrid entries={campus.timetable.filter((t) => t.section_id === user.section_id)} />
            </div>
          </div>
        )}

        {tab === 'fablab' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-maroon-dark via-maroon-primary to-maroon-light text-white rounded-2xl p-6 shadow-lg flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-black">FabLab & 3D Printing Slot Booking</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Reserve 3D printers, laser cutters, and CNC tools. Check in within {campus.settings.fablabGraceMinutes} mins of slot start.
                </p>
              </div>
              <Printer className="w-8 h-8 text-amber-highlight opacity-80" />
            </div>

            {myBookings.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-bold text-slate-900">My Equipment Bookings</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myBookings.map((b) => (
                    <div key={b.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-slate-900">{b.equipment_name}</h4>
                        <p className="text-xs font-mono text-slate-500 mt-1">
                          {b.date} • {b.slot}
                        </p>
                        <p className="text-xs text-slate-600 mt-1">{b.purpose}</p>
                        {b.cancelled_reason && <p className="text-[11px] text-rose-600 mt-1">{b.cancelled_reason}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold uppercase">
                          {b.status}
                        </span>
                        {b.status === 'CONFIRMED' && (
                          <button
                            onClick={async () => {
                              await campusService.updateEquipmentBookingStatus(b.id, {
                                status: 'CANCELLED',
                                cancelled_reason: 'Cancelled by student',
                              });
                              await refreshCampus();
                              notify('Booking cancelled.', 'info');
                            }}
                            className="text-xs font-bold text-rose-600 hover:underline"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {campus.equipment.map((eq) => {
                const lab = campus.labs.find((l) => l.id === eq.lab_id);
                return (
                  <div key={eq.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                        {eq.type}
                      </span>
                      <h4 className="font-bold text-slate-900 text-base mt-2">{eq.name}</h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">Location: {lab?.name} ({lab?.code})</p>
                      <p className="text-xs font-mono text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 mt-2">
                        {eq.specs}
                      </p>
                    </div>
                    <button
                      onClick={() => setBookEq(eq)}
                      className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-maroon-primary text-white text-xs font-bold transition"
                    >
                      Book Time Slot
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'components' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {campus.inventory.map((inv) => (
                <div key={inv.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {inv.owner_type} • {inv.owner_name}
                      </span>
                      <span className={`text-xs font-black ${inv.available > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {inv.available} Available
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-base mt-2">{inv.name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{inv.specs}</p>
                  </div>

                  {reqTargetId === inv.id ? (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        value={reqPurpose}
                        onChange={(e) => setReqPurpose(e.target.value)}
                        placeholder="Project / purpose..."
                        className="w-full p-2 text-xs border border-slate-200 rounded-lg"
                      />
                      <div className="flex gap-2">
                        <button onClick={() => setReqTargetId(null)} className="flex-1 py-1.5 bg-slate-100 rounded-lg text-xs font-bold">
                          Cancel
                        </button>
                        <button
                          onClick={async () => {
                            try {
                              await campusService.submitComponentRequest(user, inv.id, reqPurpose);
                              await refreshCampus();
                              setReqTargetId(null);
                              setReqPurpose('');
                              notify(`Submitted indent for ${inv.name} to In-Charge.`);
                            } catch (err) {
                              notify(err instanceof Error ? err.message : 'Request failed', 'error');
                            }
                          }}
                          className="flex-1 py-1.5 bg-maroon-primary text-white rounded-lg text-xs font-bold"
                        >
                          Submit Indent
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      disabled={inv.available <= 0}
                      onClick={() => setReqTargetId(inv.id)}
                      className="w-full py-2 rounded-xl bg-maroon-primary hover:bg-maroon-dark disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold transition"
                    >
                      {inv.available > 0 ? 'Request Component' : 'Out of Stock'}
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-slate-900">My Active Component Indents</h3>
              {myRequests.length === 0 ? (
                <p className="text-xs text-slate-400">No component requests submitted yet.</p>
              ) : (
                myRequests.map((r) => {
                  const pct =
                    r.status === 'PENDING_INCHARGE'
                      ? 33
                      : r.status === 'APPROVED'
                      ? 66
                      : r.status === 'ISSUED' || r.status === 'RETURNED'
                      ? 100
                      : 0;
                  return (
                    <div key={r.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                        <div>
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 mr-2">
                            {r.id}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            {r.status.replace('_', ' ')}
                          </span>
                          <h4 className="font-bold text-slate-900 text-sm mt-1">
                            {r.item_name} ({r.owner_name})
                          </h4>
                          <p className="text-xs text-slate-500">
                            In-Charge: {r.incharge_name} • {r.note}
                          </p>
                        </div>
                        {r.status === 'APPROVED' && (
                          <div className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs">
                            <p className="text-[10px] font-bold uppercase text-amber-highlight">Collect By</p>
                            <p className="font-bold">{r.deadline}</p>
                          </div>
                        )}
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full transition-all ${r.status === 'CANCELLED' ? 'bg-rose-500' : 'bg-emerald-500'}`}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === 'incubation' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {campus.incubationSchemes.map((s) => {
              const applied = campus.incubationInterests.some(
                (i) => i.scheme_id === s.id && i.student_id === user.id
              );
              return (
                <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded bg-maroon-primary text-white">
                        {s.entity}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {s.stage}
                      </span>
                    </div>
                    <h4 className="font-black text-slate-900 text-lg mt-3">{s.name}</h4>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{s.description}</p>
                    <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-[11px] space-y-1">
                      <p><strong>Eligibility:</strong> {s.eligibility}</p>
                      <p><strong>Deadline:</strong> {s.deadline}</p>
                      <p><strong>POC:</strong> {s.poc} ({s.poc_email})</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      disabled={applied}
                      onClick={async () => {
                        await campusService.expressIncubationInterest(s.id, user, 'Interested in applying');
                        await refreshCampus();
                        notify(`Registered interest for ${s.name}.`);
                      }}
                      className="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-maroon-primary disabled:bg-emerald-100 disabled:text-emerald-800 text-white text-xs font-bold"
                    >
                      {applied ? 'Interest Registered' : 'Express Interest'}
                    </button>
                    {s.application_link && (
                      <a
                        href={s.application_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl border border-slate-200 hover:border-maroon-primary text-slate-600"
                        title="Open Official Portal"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'hackathons' && (
          <div className="space-y-5">
            <div className="bg-gradient-to-r from-maroon-dark via-maroon-primary to-maroon-light text-white rounded-2xl p-6 shadow-lg flex justify-between items-center">
              <div>
                <h2 className="text-xl font-black">Peer Hackathon Matchmaker</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Projects are matched automatically against your Skill Registry ({user.skills.join(', ') || 'add skills in Profile'}).
                </p>
              </div>
              <button
                onClick={() => setHkOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-amber-highlight text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Create Team Listing
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {campus.hackathons.map((hk) => {
                const mySkillsLower = user.skills.map((s) => s.toLowerCase());
                const isMatch = hk.roles.some((r) =>
                  mySkillsLower.some((sk) => r.toLowerCase().includes(sk) || sk.includes(r.toLowerCase().split(' ')[0]))
                );
                const myReq = campus.hackathonRequests.find(
                  (r) => r.hackathon_id === hk.id && r.student_id === user.id
                );
                const incoming = campus.hackathonRequests.filter((r) => r.hackathon_id === hk.id);

                return (
                  <div
                    key={hk.id}
                    className={`bg-white p-5 rounded-2xl border shadow-xs flex flex-col justify-between gap-4 ${
                      isMatch ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-center">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            isMatch ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isMatch ? 'Matches Your Skills' : 'Open Team'}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400">Lead: {hk.author_name}</span>
                      </div>
                      <h4 className="font-black text-slate-900 text-lg mt-2">{hk.title}</h4>
                      <p className="text-xs text-slate-600 mt-1">{hk.description}</p>
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {hk.roles.map((r) => (
                          <span key={r} className="px-2 py-0.5 rounded bg-rose-50 text-maroon-primary border border-rose-200 text-[10px] font-bold">
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    {hk.author_id === user.id ? (
                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <p className="text-[11px] font-bold text-slate-600">
                          Incoming Join Requests ({incoming.length})
                        </p>
                        {incoming.map((ir) => (
                          <div key={ir.id} className="p-2.5 rounded-xl bg-slate-50 flex justify-between items-center text-xs">
                            <span>
                              <strong>{ir.student_name}</strong> ({ir.status})
                            </span>
                            {ir.status === 'REQUESTED' && (
                              <div className="flex gap-1.5">
                                <button
                                  onClick={async () => {
                                    await campusService.respondHackathonRequest(ir.id, 'ACCEPTED');
                                    await refreshCampus();
                                    notify(`Accepted ${ir.student_name}.`);
                                  }}
                                  className="px-2 py-1 rounded bg-emerald-600 text-white font-bold"
                                >
                                  Accept
                                </button>
                                <button
                                  onClick={async () => {
                                    await campusService.respondHackathonRequest(ir.id, 'REJECTED');
                                    await refreshCampus();
                                  }}
                                  className="px-2 py-1 rounded bg-rose-50 text-rose-700 font-bold"
                                >
                                  Decline
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <button
                        disabled={!!myReq}
                        onClick={async () => {
                          await campusService.requestJoinHackathon(hk.id, user, `Skills: ${user.skills.join(', ')}`);
                          await refreshCampus();
                          notify(`Join request sent to ${hk.author_name}.`);
                        }}
                        className="w-full py-2 rounded-xl bg-slate-900 hover:bg-maroon-primary disabled:bg-slate-100 disabled:text-slate-500 text-white text-xs font-bold"
                      >
                        {myReq ? `Status: ${myReq.status}` : 'Request to Join Team'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'clubs' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {campus.clubs.map((c) => {
                const mem = myMemberships.find((m) => m.club_id === c.id);
                return (
                  <div key={c.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        {c.category}
                      </span>
                      <h4 className="font-bold text-slate-900 text-base mt-2">{c.name}</h4>
                      <p className="text-xs text-slate-600 mt-1">{c.description}</p>
                      <p className="text-[11px] text-slate-400 mt-2">
                        In-Charge: {c.faculty_in_charge_name || 'TBD'} • Lead: {c.student_lead_name || 'TBD'}
                      </p>
                    </div>
                    <button
                      disabled={!!mem}
                      onClick={async () => {
                        await campusService.joinClub(c.id, user);
                        await refreshCampus();
                        notify(`Membership request sent to ${c.name}.`);
                      }}
                      className="w-full py-2 rounded-xl bg-slate-900 hover:bg-maroon-primary disabled:bg-emerald-50 disabled:text-emerald-800 text-white text-xs font-bold"
                    >
                      {mem ? `Membership: ${mem.status.toUpperCase()}` : 'Request to Join Club'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900">Club Events, Workshops & My Club Meetings</h3>
              {campus.clubActivities
                .filter((a) => a.activity_type !== 'MEETING' || joinedClubIds.has(a.club_id))
                .map((a) => (
                  <div key={a.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-maroon-primary/10 text-maroon-primary">
                        {a.activity_type} • {a.club_name}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">{a.title}</h4>
                      <p className="text-xs text-slate-600">{a.description}</p>
                    </div>
                    <div className="text-right text-xs shrink-0">
                      <p className="font-bold text-maroon-primary">{a.event_date}</p>
                      <p className="text-slate-500">{a.venue}</p>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {tab === 'faculty_desk' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row justify-between sm:items-center gap-3">
              <div>
                <h3 className="font-bold text-slate-900">Faculty Desk & Cabin Directory</h3>
                <p className="text-xs text-slate-500">Find faculty cabins and inspect their free teaching hours.</p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={facSearch}
                  onChange={(e) => setFacSearch(e.target.value)}
                  placeholder="Search faculty or dept..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {facultyList.map((f) => (
                <div key={f.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between gap-4">
                  <div>
                    <h4 className="font-bold text-slate-900 text-base">{f.full_name}</h4>
                    <p className="text-[11px] font-bold text-maroon-primary uppercase mt-0.5">
                      {f.designation || 'Faculty'} • {f.department}
                    </p>
                    <p className="text-xs text-slate-500 mt-2">
                      Cabin: <strong className="font-mono text-slate-800">{f.cabin || 'N/A'}</strong>
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedFaculty(f)}
                    className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                  >
                    View Teaching Timetable
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Equipment Booking Modal */}
      {bookEq && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-5 space-y-3">
            <h4 className="font-bold text-slate-900">Reserve {bookEq.name}</h4>
            <input
              type="date"
              min={new Date().toISOString().split('T')[0]}
              value={bookDate}
              onChange={(e) => setBookDate(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <select
              value={bookSlot}
              onChange={(e) => setBookSlot(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            >
              {CANONICAL_TIME_SLOTS.map((s) => {
                const taken = campus.equipmentBookings.some(
                  (b) =>
                    b.equipment_id === bookEq.id &&
                    b.date === bookDate &&
                    b.slot === s &&
                    (b.status === 'CONFIRMED' || b.status === 'CHECKED_IN')
                );
                return (
                  <option key={s} value={s} disabled={taken}>
                    {s} {taken ? '(Reserved)' : ''}
                  </option>
                );
              })}
            </select>
            <input
              type="text"
              value={bookPurpose}
              onChange={(e) => setBookPurpose(e.target.value)}
              placeholder="Project / Print purpose"
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setBookEq(null)} className="px-4 py-2 text-xs font-bold bg-slate-100 rounded-xl">
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await campusService.createEquipmentBooking({
                      equipment_id: bookEq.id,
                      equipment_name: bookEq.name,
                      lab_id: bookEq.lab_id,
                      student_id: user.id,
                      student_name: user.full_name,
                      date: bookDate,
                      slot: bookSlot,
                      purpose: bookPurpose,
                      booked_by_staff: false,
                    });
                    await refreshCampus();
                    setBookEq(null);
                    notify(`Reserved ${bookEq.name} on ${bookDate} (${bookSlot}).`);
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Slot already reserved', 'error');
                  }
                }}
                className="px-4 py-2 text-xs font-bold bg-maroon-primary text-white rounded-xl"
              >
                Confirm Slot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Hackathon Modal */}
      {hkOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-5 space-y-3">
            <h4 className="font-bold text-slate-900">Post Hackathon Team Requirement</h4>
            <input
              type="text"
              placeholder="Project / Competition Title"
              value={hkTitle}
              onChange={(e) => setHkTitle(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <textarea
              rows={3}
              placeholder="Describe the project and goals..."
              value={hkDesc}
              onChange={(e) => setHkDesc(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              placeholder="Needed Roles (comma-separated: Embedded C, React, ML)"
              value={hkRoles}
              onChange={(e) => setHkRoles(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setHkOpen(false)} className="px-4 py-2 text-xs font-bold bg-slate-100 rounded-xl">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!hkTitle.trim() || !hkDesc.trim()) return notify('Title and description required.', 'error');
                  await campusService.createHackathonProject({
                    author_id: user.id,
                    author_name: user.full_name,
                    title: hkTitle.trim(),
                    description: hkDesc.trim(),
                    roles: hkRoles
                      .split(',')
                      .map((r) => r.trim())
                      .filter(Boolean),
                  });
                  await refreshCampus();
                  setHkOpen(false);
                  setHkTitle('');
                  setHkDesc('');
                  setHkRoles('');
                  notify('Hackathon team listing published!');
                }}
                className="px-4 py-2 text-xs font-bold bg-maroon-primary text-white rounded-xl"
              >
                Publish Team
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Faculty Timetable Modal */}
      {selectedFaculty && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h4 className="font-bold text-slate-900">{selectedFaculty.full_name} — Teaching Schedule</h4>
                <p className="text-xs text-slate-500">
                  {selectedFaculty.department} • Cabin {selectedFaculty.cabin || 'N/A'}
                </p>
              </div>
              <button onClick={() => setSelectedFaculty(null)} className="text-slate-400 hover:text-slate-700 font-bold text-xl">
                &times;
              </button>
            </div>
            <div className="p-5 max-h-[75vh] overflow-y-auto">
              <TimetableGrid
                entries={campus.timetable.filter(
                  (t) =>
                    t.faculty_id === selectedFaculty.id ||
                    t.faculty_name.toLowerCase() === selectedFaculty.full_name.toLowerCase()
                )}
                showSectionOnCard
              />
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
