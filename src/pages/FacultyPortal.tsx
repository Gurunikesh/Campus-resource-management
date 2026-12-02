import { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  FlaskConical,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { PortalShell, type NavItem, type NotificationItem } from '../components/PortalShell';
import { TimetableGrid } from '../components/TimetableGrid';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { campusService } from '../services/campusService';
import { CANONICAL_DAYS, CANONICAL_TIME_SLOTS, type ClubActivityType, type DayOfWeek } from '../types/campus';

export function FacultyPortal() {
  const { user, campus, refreshCampus } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState('my_timetable');

  // Class timetable inspector
  const [inspectSection, setInspectSection] = useState('CSE-S5-A');
  const [advSearch, setAdvSearch] = useState('');

  // Free slot booking state
  const [bookDay, setBookDay] = useState<DayOfWeek>('Monday');
  const [bookSlot, setBookSlot] = useState<string>(CANONICAL_TIME_SLOTS[0]);
  const [bookPurpose, setBookPurpose] = useState('Extra Tutorial / Project Guidance');

  // Approval deadline input map
  const [deadlineMap, setDeadlineMap] = useState<Record<string, string>>({});

  // Club In-Charge activity form
  const [actClubId, setActClubId] = useState('');
  const [actType, setActType] = useState<ClubActivityType>('MEETING');
  const [actTitle, setActTitle] = useState('');
  const [actDate, setActDate] = useState(new Date().toISOString().split('T')[0]);
  const [actSlot, setActSlot] = useState('16:00 - 17:00');
  const [actVenue, setActVenue] = useState('');
  const [actDesc, setActDesc] = useState('');

  if (!user || !campus) return null;

  const myManagedLabs = campus.labs.filter((l) => l.in_charge_id === user.id);
  const myManagedClubs = campus.clubs.filter((c) => c.faculty_in_charge_id === user.id);
  const advisorySection = campus.sections.find(
    (s) => s.advisor_id === user.id || (user.is_advisor && s.id === user.advisory_section)
  );

  const isLabOrClubIncharge = myManagedLabs.length > 0 || myManagedClubs.length > 0 || user.is_incharge;

  const pendingApprovals = campus.resourceRequests.filter(
    (r) =>
      r.status === 'PENDING_INCHARGE' &&
      (r.incharge_id === user.id ||
        myManagedLabs.some((l) => l.id === r.lab_id) ||
        myManagedClubs.some((c) => c.id === r.club_id))
  );

  const navItems: NavItem[] = [
    { id: 'my_timetable', label: 'My Timetable & Free Slots', icon: Calendar },
    { id: 'class_timetables', label: 'Class Timetables & CRs', icon: BookOpen },
    ...(advisorySection
      ? [{ id: 'advisory', label: `Advisory (${advisorySection.id})`, icon: Users }]
      : []),
    ...(isLabOrClubIncharge
      ? [{ id: 'approvals', label: 'Component Approvals', icon: CheckSquare, badge: pendingApprovals.length }]
      : []),
    ...(myManagedClubs.length > 0
      ? [{ id: 'my_clubs', label: 'My Club Governance', icon: Sparkles }]
      : []),
    { id: 'resources', label: 'Labs & Resources Access', icon: FlaskConical },
  ];

  const notifications: NotificationItem[] = pendingApprovals.map((r) => ({
    id: r.id,
    title: `Indent Pending: ${r.item_name}`,
    description: `${r.student_name} requested from ${r.owner_name} (${r.purpose || 'Academic project'})`,
    tag: 'Approve',
    tone: 'amber',
  }));

  const myTeachingEntries = campus.timetable.filter(
    (t) => t.faculty_id === user.id || t.faculty_name.toLowerCase() === user.full_name.toLowerCase()
  );

  const busyRoomsAtSelection = new Set(
    campus.timetable.filter((t) => t.day === bookDay && t.slot === bookSlot).map((t) => t.room)
  );
  const freeClassrooms = campus.classrooms.filter((c) => c.status === 'Available' && !busyRoomsAtSelection.has(c.number));
  const freeLabs = campus.labs.filter((l) => l.status === 'active' && !busyRoomsAtSelection.has(l.code));

  const inspectedSec = campus.sections.find((s) => s.id === inspectSection) || campus.sections[0];
  const inspectedReps = campus.profiles.filter(
    (p) => p.role === 'STUDENT' && p.section_id === inspectedSec?.id && p.is_rep
  );

  return (
    <PortalShell
      portalLabel="Faculty Portal"
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      notifications={notifications}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {tab === 'my_timetable' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-maroon-dark via-maroon-primary to-maroon-light text-white rounded-2xl p-6 shadow-lg">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase">
                Teaching Schedule
              </span>
              <h2 className="text-2xl font-black mt-2">My Weekly Timetable</h2>
              <p className="text-xs text-slate-300 mt-1">
                Assigned lectures, labs, and your extra free-slot room bookings.
              </p>
            </div>

            <TimetableGrid entries={myTeachingEntries} showSectionOnCard />

            {/* Faculty Free Slot Booking (Classrooms & Labs) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div>
                <h3 className="font-bold text-slate-900">Book a Free Classroom or Lab Slot</h3>
                <p className="text-xs text-slate-500">Reserve an unallocated room or laboratory for extra lectures, mentoring, or project reviews.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Day</label>
                  <select
                    value={bookDay}
                    onChange={(e) => setBookDay(e.target.value as DayOfWeek)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                  >
                    {CANONICAL_DAYS.slice(0, 5).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Time Slot</label>
                  <select
                    value={bookSlot}
                    onChange={(e) => setBookSlot(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                  >
                    {CANONICAL_TIME_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Session Purpose</label>
                  <input
                    type="text"
                    value={bookPurpose}
                    onChange={(e) => setBookPurpose(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">
                    Free Classrooms ({freeClassrooms.length})
                  </p>
                  {freeClassrooms.map((cr) => (
                    <div key={cr.id} className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex justify-between items-center text-xs">
                      <div>
                        <strong>{cr.number}</strong> ({cr.block_code} • Cap {cr.capacity})
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            await campusService.saveTimetableEntry({
                              section_id: null,
                              day: bookDay,
                              slot: bookSlot,
                              subject: bookPurpose || 'Faculty Session',
                              faculty_id: user.id,
                              faculty_name: user.full_name,
                              room: cr.number,
                              booking_type: 'EXTRA_SESSION',
                              booked_by_id: user.id,
                            });
                            await refreshCampus();
                            notify(`Booked ${cr.number} for ${bookDay} (${bookSlot}).`);
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Booking failed', 'error');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Book Slot
                      </button>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">
                    Free Laboratories ({freeLabs.length})
                  </p>
                  {freeLabs.map((lab) => (
                    <div key={lab.id} className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex justify-between items-center text-xs">
                      <div>
                        <strong>{lab.name}</strong> ({lab.code} • Cap {lab.capacity})
                      </div>
                      <button
                        onClick={async () => {
                          try {
                            await campusService.saveTimetableEntry({
                              section_id: null,
                              day: bookDay,
                              slot: bookSlot,
                              subject: bookPurpose || 'Lab Free Slot',
                              faculty_id: user.id,
                              faculty_name: user.full_name,
                              room: lab.code,
                              booking_type: 'LAB_FREE_SLOT',
                              booked_by_id: user.id,
                            });
                            await refreshCampus();
                            notify(`Booked ${lab.name} (${lab.code}) for ${bookDay} (${bookSlot}).`);
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Booking failed', 'error');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold"
                      >
                        Book Lab
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'class_timetables' && inspectedSec && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row justify-between sm:items-center gap-3">
              <div>
                <h3 className="font-bold text-slate-900">{inspectedSec.title}</h3>
                <p className="text-xs text-slate-500">
                  Class Advisor: <strong className="text-slate-800">{inspectedSec.advisor_name || 'Unassigned'}</strong>
                </p>
              </div>
              <select
                value={inspectedSec.id}
                onChange={(e) => setInspectSection(e.target.value)}
                className="p-2.5 text-xs font-bold border border-slate-200 rounded-xl bg-slate-50"
              >
                {campus.sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-3">
                Designated Class Representatives ({inspectedReps.length})
              </h4>
              {inspectedReps.length === 0 ? (
                <p className="text-xs text-slate-400">No Class Representatives appointed for this section yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {inspectedReps.map((rep, i) => (
                    <div key={rep.id} className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                      <span className="text-[10px] font-extrabold uppercase text-amber-800">Rep 0{i + 1}</span>
                      <p className="font-bold text-slate-900 text-sm mt-0.5">{rep.full_name}</p>
                      <p className="font-mono text-[11px] text-slate-600">{rep.roll_number}</p>
                      <p className="text-[10px] text-slate-500 mt-1 truncate">{rep.email}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <TimetableGrid entries={campus.timetable.filter((t) => t.section_id === inspectedSec.id)} />
          </div>
        )}

        {tab === 'advisory' && advisorySection && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
              <div>
                <h3 className="font-bold text-slate-900">
                  Student Directory — {advisorySection.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Scoped strictly to your advisory section. Appoint up to {campus.settings.maxRepsPerSection} Class Representatives.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={advSearch}
                  onChange={(e) => setAdvSearch(e.target.value)}
                  placeholder="Search student or roll..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {campus.profiles
                .filter(
                  (p) =>
                    p.role === 'STUDENT' &&
                    p.section_id === advisorySection.id &&
                    (p.full_name.toLowerCase().includes(advSearch.toLowerCase()) ||
                      (p.roll_number || '').toLowerCase().includes(advSearch.toLowerCase()))
                )
                .map((st) => (
                  <div key={st.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-bold text-slate-900">{st.full_name}</h4>
                          <p className="font-mono text-xs text-slate-500">{st.roll_number}</p>
                        </div>
                        {st.is_rep && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Class Rep
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-2">{st.email}</p>
                      {st.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {st.skills.map((sk) => (
                            <span key={sk} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold">
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={async () => {
                        try {
                          await campusService.toggleClassRep(user, st.id, !st.is_rep);
                          await refreshCampus();
                          notify(`${st.full_name} ${!st.is_rep ? 'appointed as' : 'removed as'} Class Rep.`);
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to update CR', 'error');
                        }
                      }}
                      className={`w-full py-2 rounded-xl text-xs font-bold transition ${
                        st.is_rep
                          ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {st.is_rep ? 'Disqualify Rep' : 'Appoint as Class Rep'}
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}

        {tab === 'approvals' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Lab / Club Component Approvals</h3>
                <p className="text-xs text-slate-500">
                  Approve requests before Lab/Club Staff can issue components to students.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                {pendingApprovals.length} Pending
              </span>
            </div>

            {pendingApprovals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No pending component requests assigned to your labs/clubs.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingApprovals.map((req) => (
                  <div key={req.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row justify-between md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200">
                          {req.id}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                          {req.owner_name}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">
                        {req.item_name} — requested by {req.student_name}
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5">Purpose: {req.purpose || 'Academic project'}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Collect by (e.g. Today, 5:00 PM)"
                        value={deadlineMap[req.id] ?? 'Today, 5:00 PM'}
                        onChange={(e) => setDeadlineMap({ ...deadlineMap, [req.id]: e.target.value })}
                        className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                      />
                      <button
                        onClick={async () => {
                          await campusService.reviewComponentRequest(
                            user,
                            req.id,
                            true,
                            deadlineMap[req.id] || 'Today, 5:00 PM',
                            'Approved by In-Charge. Ready for pickup.'
                          );
                          await refreshCampus();
                          notify(`Approved ${req.item_name} and notified Lab Staff.`);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        Approve
                      </button>
                      <button
                        onClick={async () => {
                          await campusService.reviewComponentRequest(user, req.id, false, '-', 'Rejected by In-Charge.');
                          await refreshCampus();
                          notify(`Rejected ${req.item_name}; unit returned to available stock.`, 'info');
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'my_clubs' && myManagedClubs.length > 0 && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-maroon-dark via-maroon-primary to-maroon-light text-white rounded-2xl p-6 shadow-lg">
              <span className="px-2.5 py-1 rounded-full bg-white/15 text-amber-highlight text-[10px] font-bold uppercase">
                Scoped Club In-Charge Access
              </span>
              <h2 className="text-2xl font-black mt-2">
                {myManagedClubs.map((c) => c.name).join(' • ')}
              </h2>
              <p className="text-xs text-rose-100 mt-1">
                Only you (as assigned Club In-Charge) can view private club meetings, schedule events, approve members, and manage your club’s inventory.
              </p>
            </div>

            {/* Schedule New Meeting / Event */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-slate-900">Schedule Club Meeting / Event / Workshop</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={actClubId || myManagedClubs[0].id}
                  onChange={(e) => setActClubId(e.target.value)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  {myManagedClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={actType}
                  onChange={(e) => setActType(e.target.value as ClubActivityType)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="MEETING">Private Club Meeting</option>
                  <option value="EVENT">Public Club Event</option>
                  <option value="WORKSHOP">Technical Workshop</option>
                </select>
                <input
                  type="text"
                  placeholder="Title"
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
                <input
                  type="date"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
                <input
                  type="text"
                  placeholder="Time Slot (e.g. 16:00 - 17:00)"
                  value={actSlot}
                  onChange={(e) => setActSlot(e.target.value)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
                <input
                  type="text"
                  placeholder="Venue (e.g. AB3-410)"
                  value={actVenue}
                  onChange={(e) => setActVenue(e.target.value)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>
              <div className="flex gap-3">
                <input
                  type="text"
                  placeholder="Agenda / Description..."
                  value={actDesc}
                  onChange={(e) => setActDesc(e.target.value)}
                  className="flex-1 p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                />
                <button
                  onClick={async () => {
                    const targetClub = myManagedClubs.find((c) => c.id === (actClubId || myManagedClubs[0].id));
                    if (!targetClub || !actTitle.trim() || !actVenue.trim()) {
                      return notify('Title and venue are required.', 'error');
                    }
                    await campusService.saveClubActivity(user, {
                      club_id: targetClub.id,
                      club_name: targetClub.name,
                      activity_type: actType,
                      title: actTitle.trim(),
                      description: actDesc.trim(),
                      event_date: actDate,
                      slot: actSlot,
                      venue: actVenue.trim(),
                    });
                    await refreshCampus();
                    setActTitle('');
                    setActDesc('');
                    notify(`Published ${actType.toLowerCase()} for ${targetClub.name}.`);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Add Activity
                </button>
              </div>
            </div>

            {/* Scoped Club Meetings & Events + Member Approvals */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <h3 className="font-bold text-slate-900">Meetings & Events (My Clubs Only)</h3>
                {campus.clubActivities
                  .filter((a) => myManagedClubs.some((c) => c.id === a.club_id))
                  .map((a) => (
                    <div key={a.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-start gap-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-maroon-primary/10 text-maroon-primary">
                          {a.activity_type} • {a.club_name}
                        </span>
                        <h4 className="font-bold text-slate-900 text-sm mt-1">{a.title}</h4>
                        <p className="text-xs text-slate-600">{a.description}</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {a.event_date} • {a.slot} • {a.venue}
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          await campusService.deleteClubActivity(a.id);
                          await refreshCampus();
                          notify('Activity removed.');
                        }}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <h3 className="font-bold text-slate-900">Club Memberships & Requests</h3>
                {campus.clubMemberships
                  .filter((m) => myManagedClubs.some((c) => c.id === m.club_id))
                  .map((m) => {
                    const club = myManagedClubs.find((c) => c.id === m.club_id);
                    return (
                      <div key={m.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{m.user_name}</p>
                          <p className="text-slate-500">
                            {club?.name} • Status: <strong className="uppercase">{m.status}</strong>
                          </p>
                        </div>
                        {m.status === 'pending' && (
                          <div className="flex gap-1.5">
                            <button
                              onClick={async () => {
                                await campusService.updateClubMembership(m.id, 'joined');
                                await refreshCampus();
                                notify(`${m.user_name} approved into ${club?.name}.`);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={async () => {
                                await campusService.updateClubMembership(m.id, 'rejected');
                                await refreshCampus();
                                notify('Membership rejected.', 'info');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {tab === 'resources' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h3 className="font-bold text-slate-900">Campus Labs & Equipment Inventory Overview</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {campus.inventory.map((inv) => (
                <div key={inv.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white border border-slate-200">
                    {inv.owner_type} • {inv.owner_name}
                  </span>
                  <h4 className="font-bold text-slate-900 mt-2">{inv.name}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{inv.specs}</p>
                  <p className="text-xs font-bold text-emerald-700 mt-2">
                    {inv.available} / {inv.total} Available ({inv.defective} defective)
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
