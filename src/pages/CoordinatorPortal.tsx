import { useState } from 'react';
import {
  Bot,
  CalendarDays,
  FlaskConical,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { PortalShell, type NavItem, type NotificationItem } from '../components/PortalShell';
import { TimetableGrid } from '../components/TimetableGrid';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { campusService } from '../services/campusService';
import {
  queryAiSpaceAssistant,
  suggestNextFreeSlots,
  type FreeSpaceMatch,
  type TimetableSuggestion,
} from '../services/timetableAi';
import type { DayOfWeek, TimetableEntry } from '../types/campus';

export function CoordinatorPortal() {
  const { user, campus, refreshCampus } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState('timetable');
  const [selectedSection, setSelectedSection] = useState('CSE-S5-A');

  // Section add modal
  const [newSecOpen, setNewSecOpen] = useState(false);
  const [newSecId, setNewSecId] = useState('');
  const [newSecName, setNewSecName] = useState('');

  // Timetable slot editor modal
  const [slotModal, setSlotModal] = useState<{
    day: DayOfWeek;
    slot: string;
    existing?: TimetableEntry;
  } | null>(null);
  const [ttSubject, setTtSubject] = useState('');
  const [ttFacultyId, setTtFacultyId] = useState('');
  const [ttRoom, setTtRoom] = useState('');

  // AI Timetable Assistant state
  const [aiSubject, setAiSubject] = useState('Distributed Systems');
  const [aiFacultyId, setAiFacultyId] = useState('');
  const [aiPreferLab, setAiPreferLab] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<TimetableSuggestion[]>([]);

  const [aiPrompt, setAiPrompt] = useState('Find a free lab on Wednesday afternoon');
  const [aiSpaceResult, setAiSpaceResult] = useState<{ summary: string; matches: FreeSpaceMatch[] } | null>(null);

  if (!user || !campus) return null;

  const deptSections = campus.sections.filter(
    (s) => !s.department_code || s.department_code === user.department
  );
  const activeSection =
    deptSections.find((s) => s.id === selectedSection)?.id || deptSections[0]?.id || campus.sections[0]?.id || '';

  const deptLabs = campus.labs.filter((l) => !l.department_code || l.department_code === user.department);
  const deptClassrooms = campus.classrooms.filter(
    (c) => c.status === 'Available' && (!c.department_code || c.department_code === user.department)
  );
  const facultyList = campus.profiles.filter((p) => p.role === 'FACULTY');
  const labStaffList = campus.profiles.filter((p) => p.role === 'LAB_STAFF');

  const perm = campus.incubationPermissions.find((p) => p.coordinator_id === user.id);

  const navItems: NavItem[] = [
    { id: 'timetable', label: 'Timetable & Room Builder', icon: CalendarDays },
    { id: 'ai_assistant', label: 'AI Timetable Assistant', icon: Bot },
    { id: 'lab_positions', label: 'Assign Lab In-Charge & Staff', icon: FlaskConical },
    { id: 'class_advisors', label: 'Class Advisor Assignment', icon: Users },
    ...(perm ? [{ id: 'incubation', label: 'Incubation Schemes', icon: Rocket }] : []),
  ];

  const notifications: NotificationItem[] = [
    ...deptLabs
      .filter((l) => !l.in_charge_id)
      .map((l) => ({
        id: `lab-inc-${l.id}`,
        title: `${l.name} missing Lab In-Charge`,
        description: 'Assign a faculty member so student indents can be approved.',
        tag: 'Action Needed',
        tone: 'rose' as const,
      })),
    ...deptSections
      .filter((s) => !s.advisor_id)
      .map((s) => ({
        id: `sec-adv-${s.id}`,
        title: `${s.id} has no Class Advisor`,
        description: 'Assign a faculty member to manage section CRs and student directory.',
        tag: 'Advisory',
        tone: 'amber' as const,
      })),
  ];

  const openSlotModal = (day: DayOfWeek, slot: string, existing?: TimetableEntry) => {
    setSlotModal({ day, slot, existing });
    setTtSubject(existing?.subject || '');
    setTtFacultyId(existing?.faculty_id || facultyList[0]?.id || '');
    setTtRoom(existing?.room || deptClassrooms[0]?.number || deptLabs[0]?.code || '');
  };

  const saveSlot = async () => {
    if (!slotModal || !ttSubject.trim() || !ttRoom) {
      return notify('Subject and Room are required.', 'error');
    }
    const fac = facultyList.find((f) => f.id === ttFacultyId);
    try {
      await campusService.saveTimetableEntry({
        id: slotModal.existing?.id,
        section_id: activeSection,
        day: slotModal.day,
        slot: slotModal.slot,
        subject: ttSubject.trim(),
        faculty_id: fac?.id || null,
        faculty_name: fac?.full_name || user.full_name,
        room: ttRoom,
        booking_type: 'REGULAR',
      });
      await refreshCampus();
      setSlotModal(null);
      notify('Timetable slot saved cleanly without conflicts.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Conflict detected', 'error');
    }
  };

  const generateAiSuggestions = () => {
    const fac = facultyList.find((f) => f.id === (aiFacultyId || facultyList[0]?.id));
    if (!fac) return;
    const res = suggestNextFreeSlots({
      sectionId: activeSection,
      subject: aiSubject,
      facultyId: fac.id,
      facultyName: fac.full_name,
      departmentCode: user.department,
      preferLab: aiPreferLab,
      timetable: campus.timetable,
      classrooms: campus.classrooms,
      labs: campus.labs,
    });
    setAiSuggestions(res);
    if (res.length === 0) notify('No clash-free slots found for those constraints.', 'info');
  };

  const applyAiSuggestion = async (s: TimetableSuggestion) => {
    try {
      await campusService.saveTimetableEntry({
        section_id: activeSection,
        day: s.day,
        slot: s.slot,
        subject: s.subject,
        faculty_id: s.facultyId || null,
        faculty_name: s.facultyName,
        room: s.room,
        booking_type: 'REGULAR',
      });
      await refreshCampus();
      notify(`Scheduled ${s.subject} on ${s.day} (${s.slot}) in ${s.room}.`);
      setAiSuggestions((prev) => prev.filter((x) => !(x.day === s.day && x.slot === s.slot)));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to apply slot', 'error');
    }
  };

  return (
    <PortalShell
      portalLabel={`${user.department} Coordinator`}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      notifications={notifications}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {tab === 'timetable' && (
          <div className="space-y-5">
            <div className="bg-gradient-to-r from-maroon-dark via-maroon-primary to-maroon-light text-white rounded-2xl p-6 shadow-lg flex flex-col lg:flex-row justify-between lg:items-center gap-4">
              <div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase">
                  Department Scheduling Core
                </span>
                <h2 className="text-2xl font-black mt-2">Master Timetable Builder</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Allocates {user.department} classrooms & labs with automatic room, faculty, and section collision checks.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={activeSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="bg-white/10 border border-white/20 text-white text-xs font-bold rounded-xl px-4 py-2.5 outline-none"
                >
                  {deptSections.map((s) => (
                    <option key={s.id} value={s.id} className="text-slate-900">
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setNewSecOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-amber-highlight hover:bg-amber-accent text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Add Section
                </button>
              </div>
            </div>

            <TimetableGrid
              entries={campus.timetable.filter((t) => t.section_id === activeSection)}
              editable
              onCellClick={openSlotModal}
            />
          </div>
        )}

        {tab === 'ai_assistant' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Smart Timetable Slot Recommender */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-maroon-primary/10 text-maroon-primary flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">AI Conflict-Free Slot Recommender</h3>
                  <p className="text-xs text-slate-500">Finds balanced, clash-free slots for {activeSection}.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject / Lab</label>
                  <input
                    type="text"
                    value={aiSubject}
                    onChange={(e) => setAiSubject(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Faculty</label>
                  <select
                    value={aiFacultyId || facultyList[0]?.id || ''}
                    onChange={(e) => setAiFacultyId(e.target.value)}
                    className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
                  >
                    {facultyList.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={aiPreferLab}
                  onChange={(e) => setAiPreferLab(e.target.checked)}
                />
                Require a Laboratory instead of a Classroom
              </label>

              <button
                onClick={generateAiSuggestions}
                className="w-full py-2.5 rounded-xl bg-maroon-primary hover:bg-maroon-dark text-white text-xs font-bold"
              >
                Suggest Optimal Slots
              </button>

              <div className="space-y-2.5">
                {aiSuggestions.map((s) => (
                  <div key={`${s.day}-${s.slot}`} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {s.day} • {s.slot} — {s.roomLabel}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{s.reason}</p>
                    </div>
                    <button
                      onClick={() => applyAiSuggestion(s)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                    >
                      Assign
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Natural-Language Free Slot Finder */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Search className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Natural-Language Free Space Finder</h3>
                  <p className="text-xs text-slate-500">Ask in plain English (e.g. “free classroom 60 Monday morning”).</p>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  className="flex-1 p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none"
                />
                <button
                  onClick={() =>
                    setAiSpaceResult(
                      queryAiSpaceAssistant({
                        prompt: aiPrompt,
                        timetable: campus.timetable,
                        classrooms: campus.classrooms,
                        labs: campus.labs,
                        profiles: campus.profiles,
                      })
                    )
                  }
                  className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  Ask AI
                </button>
              </div>

              {aiSpaceResult && (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-maroon-primary">{aiSpaceResult.summary}</p>
                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {aiSpaceResult.matches.map((m, idx) => (
                      <div key={`${m.code}-${m.slot}-${idx}`} className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex justify-between items-center gap-3">
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {m.name} ({m.day} • {m.slot})
                          </p>
                          <p className="text-[11px] text-slate-600">{m.meta}</p>
                        </div>
                        <button
                          onClick={async () => {
                            try {
                              await campusService.saveTimetableEntry({
                                section_id: activeSection,
                                day: m.day,
                                slot: m.slot,
                                subject: 'Extra Session',
                                faculty_id: null,
                                faculty_name: user.full_name,
                                room: m.code,
                                booking_type: 'EXTRA_SESSION',
                                booked_by_id: user.id,
                              });
                              await refreshCampus();
                              notify(`Reserved ${m.code} on ${m.day} (${m.slot}).`);
                            } catch (err) {
                              notify(err instanceof Error ? err.message : 'Unable to reserve', 'error');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold shrink-0"
                        >
                          Reserve
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'lab_positions' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h3 className="font-bold text-slate-900">Assign Lab In-Charge & Lab Staff ({user.department})</h3>
              <p className="text-xs text-slate-500">
                Updating a Lab In-Charge automatically re-routes pending component approvals for that lab.
              </p>
            </div>
            <div className="space-y-3">
              {deptLabs.map((lab) => (
                <LabAssignmentRow
                  key={lab.id}
                  lab={lab}
                  facultyList={facultyList}
                  labStaffList={labStaffList}
                  onAssign={async (inChargeId, staffId) => {
                    try {
                      await campusService.assignLabPositions(lab.id, inChargeId, staffId);
                      await refreshCampus();
                      notify(`Updated positions for ${lab.name}.`);
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Failed to assign lab staff', 'error');
                    }
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {tab === 'class_advisors' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h3 className="font-bold text-slate-900">Class Advisor Assignment ({user.department})</h3>
              <p className="text-xs text-slate-500">Each section can have one Class Advisor who appoints up to 4 Class Representatives.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">Section</th>
                    <th className="p-3.5">Current Advisor</th>
                    <th className="p-3.5">Assign Faculty</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deptSections.map((sec) => (
                    <AdvisorRow
                      key={sec.id}
                      section={sec}
                      facultyList={facultyList}
                      onSave={async (facultyId) => {
                        try {
                          await campusService.assignClassAdvisor(sec.id, facultyId);
                          await refreshCampus();
                          notify(facultyId ? `Class Advisor updated for ${sec.id}.` : `Class Advisor removed from ${sec.id}.`);
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Assignment error', 'error');
                        }
                      }}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'incubation' && perm && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h3 className="font-bold text-slate-900">Permitted Incubation Schemes</h3>
              <p className="text-xs text-slate-500">
                Admin granted access to: {perm.schemes.join(', ')} ({perm.can_edit ? 'Can Edit' : 'View'}
                {perm.can_delete ? ', Can Delete' : ''})
              </p>
            </div>
            <div className="space-y-3">
              {campus.incubationSchemes
                .filter((s) => perm.schemes.includes(s.name))
                .map((s) => (
                  <div key={s.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-slate-900">{s.name}</h4>
                      <p className="text-xs text-slate-600">{s.description}</p>
                      <p className="text-[11px] text-slate-400 mt-1">Deadline: {s.deadline}</p>
                    </div>
                    {perm.can_delete && (
                      <button
                        onClick={async () => {
                          await campusService.adminDeleteScheme(s.id);
                          await refreshCampus();
                          notify('Scheme removed.');
                        }}
                        className="p-2 rounded-lg bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Section Modal */}
      {newSecOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-sm p-5 space-y-4">
            <h4 className="font-bold text-slate-900">Add Department Section</h4>
            <input
              type="text"
              placeholder="Section ID (e.g. CSE-S5-C)"
              value={newSecId}
              onChange={(e) => setNewSecId(e.target.value.toUpperCase())}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              placeholder="Display Name (e.g. CSE - Sem 5 - Sec C)"
              value={newSecName}
              onChange={(e) => setNewSecName(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setNewSecOpen(false)} className="px-4 py-2 text-xs font-bold bg-slate-100 rounded-xl">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!newSecId.trim() || !newSecName.trim()) {
                    return notify('Section ID and Display Name are required.', 'error');
                  }
                  try {
                    await campusService.saveSection({
                      id: newSecId.trim(),
                      name: newSecName.trim(),
                      title: newSecName.trim(),
                      department_code: user.department,
                      semester: 5,
                    });
                    await refreshCampus();
                    setNewSecId('');
                    setNewSecName('');
                    setNewSecOpen(false);
                    notify('Section created.');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Failed to create section', 'error');
                  }
                }}
                className="px-4 py-2 text-xs font-bold bg-maroon-primary text-white rounded-xl"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Timetable Cell Editor Modal */}
      {slotModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <div>
                <span className="text-[10px] font-bold uppercase text-maroon-primary">
                  {slotModal.day} • {slotModal.slot}
                </span>
                <h4 className="font-bold text-slate-900 text-sm">
                  {slotModal.existing ? 'Edit Timetable Slot' : 'Assign Lecture / Lab'}
                </h4>
              </div>
              <button onClick={() => setSlotModal(null)} className="text-slate-400 font-bold text-lg">
                &times;
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject / Lab Name</label>
                <input
                  type="text"
                  value={ttSubject}
                  onChange={(e) => setTtSubject(e.target.value)}
                  placeholder="e.g. Computer Networks"
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Assigned Faculty</label>
                <select
                  value={ttFacultyId}
                  onChange={(e) => setTtFacultyId(e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
                >
                  {facultyList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.full_name} ({f.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Classroom / Lab</label>
                <select
                  value={ttRoom}
                  onChange={(e) => setTtRoom(e.target.value)}
                  className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
                >
                  <optgroup label={`${user.department} Classrooms`}>
                    {deptClassrooms.map((c) => (
                      <option key={c.id} value={c.number}>
                        {c.number} (Cap {c.capacity})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Laboratories">
                    {deptLabs.map((l) => (
                      <option key={l.id} value={l.code}>
                        {l.name} ({l.code})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div className="pt-2 flex justify-between gap-2">
                {slotModal.existing && (
                  <button
                    onClick={async () => {
                      await campusService.deleteTimetableEntry(slotModal.existing!.id);
                      await refreshCampus();
                      setSlotModal(null);
                      notify('Slot removed.');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold"
                  >
                    Remove
                  </button>
                )}
                <div className="flex gap-2 ml-auto">
                  <button onClick={() => setSlotModal(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold">
                    Cancel
                  </button>
                  <button onClick={saveSlot} className="px-4 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold">
                    Save Allotment
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}

function LabAssignmentRow({
  lab,
  facultyList,
  labStaffList,
  onAssign,
}: {
  lab: { id: string; name: string; code: string; in_charge_id?: string | null; lab_staff_id?: string | null };
  facultyList: { id: string; full_name: string }[];
  labStaffList: { id: string; full_name: string }[];
  onAssign: (inChargeId: string | null, staffId: string | null) => Promise<void>;
}) {
  const [inCharge, setInCharge] = useState(lab.in_charge_id || '');
  const [staff, setStaff] = useState(lab.lab_staff_id || '');

  return (
    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
      <div>
        <h4 className="font-bold text-slate-900 text-sm">{lab.name}</h4>
        <p className="text-xs font-mono text-slate-500">{lab.code}</p>
      </div>
      <div>
        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Lab In-Charge (Faculty)</label>
        <select
          value={inCharge}
          onChange={(e) => setInCharge(e.target.value)}
          className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="">Unassigned</option>
          {facultyList.map((f) => (
            <option key={f.id} value={f.id}>
              {f.full_name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Lab Staff</label>
        <select
          value={staff}
          onChange={(e) => setStaff(e.target.value)}
          className="w-full p-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="">Unassigned</option>
          {labStaffList.map((ls) => (
            <option key={ls.id} value={ls.id}>
              {ls.full_name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex justify-end">
        <button
          onClick={() => onAssign(inCharge || null, staff || null)}
          className="px-4 py-2 rounded-xl bg-maroon-primary hover:bg-maroon-dark text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <UserCheck className="w-3.5 h-3.5" /> Save Pairing
        </button>
      </div>
    </div>
  );
}

function AdvisorRow({
  section,
  facultyList,
  onSave,
}: {
  section: { id: string; name: string; advisor_id?: string | null; advisor_name?: string | null };
  facultyList: { id: string; full_name: string }[];
  onSave: (facultyId: string | null) => Promise<void>;
}) {
  const [selected, setSelected] = useState(section.advisor_id || '');
  return (
    <tr className="hover:bg-slate-50">
      <td className="p-3.5 font-bold text-slate-900">{section.name}</td>
      <td className="p-3.5">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
            section.advisor_name ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
          }`}
        >
          {section.advisor_name || 'Unassigned'}
        </span>
      </td>
      <td className="p-3.5">
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="p-2 border border-slate-200 rounded-xl bg-slate-50 text-xs"
        >
          <option value="">Select Faculty...</option>
          {facultyList.map((f) => (
            <option key={f.id} value={f.id}>
              {f.full_name}
            </option>
          ))}
        </select>
      </td>
      <td className="p-3.5 text-right space-x-2">
        <button
          onClick={() => onSave(selected || null)}
          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
        >
          Assign
        </button>
        {section.advisor_id && (
          <button
            onClick={() => {
              setSelected('');
              onSave(null);
            }}
            className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold"
          >
            Remove
          </button>
        )}
      </td>
    </tr>
  );
}
