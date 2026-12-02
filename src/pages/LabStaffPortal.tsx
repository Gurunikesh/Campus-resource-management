import { useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Pencil,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { PortalShell, type NavItem, type NotificationItem } from '../components/PortalShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { campusService } from '../services/campusService';
import { CANONICAL_DAYS, CANONICAL_TIME_SLOTS, type DayOfWeek, type InventoryItem } from '../types/campus';

export function LabStaffPortal() {
  const { user, campus, refreshCampus } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState('ledger');
  const [scopeMine, setScopeMine] = useState(false);

  // Inventory add/edit modal
  const [invModal, setInvModal] = useState<Partial<InventoryItem> | null>(null);
  const [defectModal, setDefectModal] = useState<InventoryItem | null>(null);
  const [defectQty, setDefectQty] = useState(1);

  // Walk-in booking modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkEqId, setWalkEqId] = useState('');
  const [walkStudentId, setWalkStudentId] = useState('');
  const [walkDate, setWalkDate] = useState(new Date().toISOString().split('T')[0]);
  const [walkSlot, setWalkSlot] = useState<string>(CANONICAL_TIME_SLOTS[0]);
  const [walkPurpose, setWalkPurpose] = useState('Walk-in Lab Session');

  // Lab Free Period reservation
  const [freeDay, setFreeDay] = useState<DayOfWeek>('Monday');
  const [freeSlot, setFreeSlot] = useState<string>(CANONICAL_TIME_SLOTS[0]);
  const [freeLabId, setFreeLabId] = useState('');
  const [freeNote, setFreeNote] = useState('Open Maker / Maintenance Window');

  if (!user || !campus) return null;

  const assignedLabs = campus.labs.filter((l) => l.lab_staff_id === user.id);
  const assignedLabIds = new Set(assignedLabs.map((l) => l.id));

  const visibleRequests = campus.resourceRequests.filter(
    (r) => !scopeMine || (r.lab_id && assignedLabIds.has(r.lab_id)) || r.staff_id === user.id
  );
  const visibleInventory = campus.inventory.filter(
    (i) => !scopeMine || (i.lab_id && assignedLabIds.has(i.lab_id))
  );
  const visibleBookings = campus.equipmentBookings.filter(
    (b) => !scopeMine || (b.lab_id && assignedLabIds.has(b.lab_id))
  );

  const readyToIssue = visibleRequests.filter((r) => r.status === 'APPROVED');
  const activeBookings = visibleBookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN');

  const navItems: NavItem[] = [
    { id: 'ledger', label: 'Issue & Return Ledger', icon: ClipboardCheck, badge: readyToIssue.length },
    { id: 'inventory', label: 'Master Inventory', icon: Boxes },
    { id: 'fablab', label: 'Equipment Bookings', icon: Printer, badge: activeBookings.length },
    { id: 'free_periods', label: 'Lab Free Periods', icon: CalendarClock },
  ];

  const notifications: NotificationItem[] = readyToIssue.map((r) => ({
    id: r.id,
    title: `Approved for Pickup: ${r.item_name}`,
    description: `${r.student_name} approved by ${r.incharge_name}. Collect by ${r.deadline}.`,
    tag: 'Ready',
    tone: 'emerald',
  }));

  const students = campus.profiles.filter((p) => p.role === 'STUDENT');

  return (
    <PortalShell
      portalLabel={assignedLabs.length ? `Lab Staff (${assignedLabs.map((l) => l.name).join(', ')})` : 'Lab & Club Staff'}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      notifications={notifications}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {assignedLabs.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3 flex flex-wrap justify-between items-center gap-3">
            <p className="text-xs text-slate-600">
              Assigned Labs:{' '}
              <strong className="text-slate-900">
                {assignedLabs.map((l) => `${l.name} (In-Charge: ${l.in_charge_name || 'Unassigned'})`).join(' • ')}
              </strong>
            </p>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={scopeMine} onChange={(e) => setScopeMine(e.target.checked)} />
              Show only my assigned labs
            </label>
          </div>
        )}

        {tab === 'ledger' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900">Component Issue & Return Ledger</h3>
                <p className="text-xs text-slate-500">
                  Shows In-Charge approval status. Items can only be flagged Given after In-Charge approval.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                {readyToIssue.length} Ready to Issue
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">Student & Purpose</th>
                    <th className="p-4">Component & Owner</th>
                    <th className="p-4">In-Charge Approval</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Staff Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td className="p-4">
                        <p className="font-bold text-slate-900">{req.student_name}</p>
                        <p className="text-slate-500">{req.purpose || 'Academic project'}</p>
                      </td>
                      <td className="p-4">
                        <p className="font-bold text-slate-900">{req.item_name}</p>
                        <p className="text-[11px] text-slate-500">{req.owner_name}</p>
                      </td>
                      <td className="p-4">
                        {req.status === 'PENDING_INCHARGE' ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            Awaiting {req.incharge_name}
                          </span>
                        ) : req.status === 'CANCELLED' ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                            Rejected / Cancelled
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                            Approved by {req.incharge_name}
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-full font-bold bg-slate-100 text-slate-800">
                          {req.status}
                        </span>
                        {req.status === 'APPROVED' && (
                          <p className="text-[10px] text-rose-600 font-semibold mt-1">Pickup: {req.deadline}</p>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        {req.status === 'APPROVED' && (
                          <button
                            onClick={async () => {
                              await campusService.fulfillComponentRequest(user, req.id, 'ISSUE');
                              await refreshCampus();
                              notify(`Marked ${req.item_name} as given to ${req.student_name}.`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
                          >
                            Mark Given
                          </button>
                        )}
                        {req.status === 'ISSUED' && (
                          <button
                            onClick={async () => {
                              await campusService.fulfillComponentRequest(user, req.id, 'RETURN');
                              await refreshCampus();
                              notify(`Marked ${req.item_name} as returned to inventory.`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            Mark Returned
                          </button>
                        )}
                        {(req.status === 'PENDING_INCHARGE' || req.status === 'RETURNED' || req.status === 'CANCELLED') && (
                          <span className="text-slate-400 font-semibold">
                            {req.status === 'PENDING_INCHARGE' ? 'Locked until approved' : 'Closed'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'inventory' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Lab & Club Component Stock</h3>
              <button
                onClick={() =>
                  setInvModal({
                    name: '',
                    owner_type: 'LAB',
                    lab_id: assignedLabs[0]?.id || campus.labs[0]?.id || null,
                    club_id: null,
                    owner_name: assignedLabs[0]?.name || campus.labs[0]?.name || 'General Lab',
                    total: 10,
                    defective: 0,
                    available: 10,
                    specs: '',
                  })
                }
                className="px-4 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Component
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleInventory.map((inv) => (
                <div key={inv.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {inv.owner_type} • {inv.owner_name}
                    </span>
                    <div className="flex gap-1.5">
                      <button onClick={() => setInvModal(inv)} className="p-1.5 rounded-lg bg-slate-100">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await campusService.deleteInventoryItem(inv.id);
                          await refreshCampus();
                          notify('Component deleted.');
                        }}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">{inv.name}</h4>
                    <p className="text-xs text-slate-500">{inv.specs}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Total Stock</p>
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          onClick={async () => {
                            if (inv.total <= inv.defective) return;
                            await campusService.saveInventoryItem({
                              ...inv,
                              total: inv.total - 1,
                              available: Math.max(0, inv.available - 1),
                            });
                            await refreshCampus();
                          }}
                          className="w-6 h-6 rounded bg-slate-200 font-bold text-xs"
                        >
                          -
                        </button>
                        <span className="font-bold text-sm">{inv.total}</span>
                        <button
                          onClick={async () => {
                            await campusService.saveInventoryItem({
                              ...inv,
                              total: inv.total + 1,
                              available: inv.available + 1,
                            });
                            await refreshCampus();
                          }}
                          className="w-6 h-6 rounded bg-slate-200 font-bold text-xs"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Available</p>
                      <p className="text-xl font-black text-emerald-600">{inv.available}</p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100 flex justify-between items-center text-xs">
                    <span className="font-bold text-rose-800 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Defective: {inv.defective}
                    </span>
                    <button
                      onClick={() => {
                        setDefectModal(inv);
                        setDefectQty(1);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-bold"
                    >
                      Report / Fix
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'fablab' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="font-bold text-slate-900">FabLab & 3D Printer Bookings</h3>
                <p className="text-xs text-slate-500">
                  Check in arriving students or auto-cancel no-shows after {campus.settings.fablabGraceMinutes} minutes.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    await refreshCampus();
                    notify('Checked for expired no-show bookings.', 'info');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                >
                  Run No-Show Check
                </button>
                <button
                  onClick={() => {
                    setWalkEqId(campus.equipment[0]?.id || '');
                    setWalkStudentId(students[0]?.id || '');
                    setWalkInOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-maroon-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Walk-In Booking
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">Equipment</th>
                    <th className="p-4">Student & Purpose</th>
                    <th className="p-4">Date & Slot</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="p-4 font-bold text-slate-900">{b.equipment_name}</td>
                      <td className="p-4">
                        <p className="font-semibold text-slate-800">{b.student_name}</p>
                        <p className="text-slate-500">{b.purpose}</p>
                      </td>
                      <td className="p-4 font-mono">
                        {b.date} • {b.slot}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                            b.status === 'CONFIRMED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.status === 'CHECKED_IN'
                              ? 'bg-blue-100 text-blue-800'
                              : b.status === 'COMPLETED'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="p-4 text-right space-x-1.5">
                        {b.status === 'CONFIRMED' && (
                          <>
                            <button
                              onClick={async () => {
                                await campusService.updateEquipmentBookingStatus(b.id, {
                                  status: 'CHECKED_IN',
                                  checked_in: true,
                                  checked_in_at: new Date().toISOString(),
                                });
                                await refreshCampus();
                                notify(`${b.student_name} checked in.`);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              Check In
                            </button>
                            <button
                              onClick={async () => {
                                await campusService.updateEquipmentBookingStatus(b.id, {
                                  status: 'CANCELLED',
                                  cancelled_reason: `Cancelled by ${user.full_name}`,
                                });
                                await refreshCampus();
                                notify('Booking cancelled.', 'info');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {b.status === 'CHECKED_IN' && (
                          <button
                            onClick={async () => {
                              await campusService.updateEquipmentBookingStatus(b.id, { status: 'COMPLETED' });
                              await refreshCampus();
                              notify('Session marked completed.');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Complete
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

        {tab === 'free_periods' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div>
                <h3 className="font-bold text-slate-900">Manage Lab Free Periods</h3>
                <p className="text-xs text-slate-500">
                  Check when laboratories are unscheduled and reserve free periods for open tinkering or maintenance.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <select
                  value={freeLabId || assignedLabs[0]?.id || campus.labs[0]?.id || ''}
                  onChange={(e) => setFreeLabId(e.target.value)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  {campus.labs.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.code})
                    </option>
                  ))}
                </select>
                <select
                  value={freeDay}
                  onChange={(e) => setFreeDay(e.target.value as DayOfWeek)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  {CANONICAL_DAYS.slice(0, 5).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={freeSlot}
                  onChange={(e) => setFreeSlot(e.target.value)}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
                >
                  {CANONICAL_TIME_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  onClick={async () => {
                    const lab = campus.labs.find((l) => l.id === (freeLabId || assignedLabs[0]?.id || campus.labs[0]?.id));
                    if (!lab) return;
                    try {
                      await campusService.saveTimetableEntry({
                        section_id: null,
                        day: freeDay,
                        slot: freeSlot,
                        subject: freeNote,
                        faculty_id: null,
                        faculty_name: user.full_name,
                        room: lab.code,
                        booking_type: 'LAB_FREE_SLOT',
                        booked_by_id: user.id,
                      });
                      await refreshCampus();
                      notify(`Reserved free period in ${lab.name} on ${freeDay} (${freeSlot}).`);
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Slot unavailable', 'error');
                    }
                  }}
                  className="py-2.5 px-4 rounded-xl bg-maroon-primary text-white text-xs font-bold"
                >
                  Reserve Lab Period
                </button>
              </div>
              <input
                type="text"
                value={freeNote}
                onChange={(e) => setFreeNote(e.target.value)}
                placeholder="Label (e.g. Open Maker / Maintenance Window)"
                className="w-full p-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50"
              />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">Active Lab Bookings & Reserved Free Periods</h4>
              {campus.timetable
                .filter((t) => campus.labs.some((l) => l.code === t.room))
                .map((t) => (
                  <div key={t.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                    <div>
                      <strong>{t.room}</strong> • {t.day} ({t.slot}) — {t.subject} ({t.faculty_name})
                    </div>
                    {t.booking_type === 'LAB_FREE_SLOT' && (
                      <button
                        onClick={async () => {
                          await campusService.deleteTimetableEntry(t.id);
                          await refreshCampus();
                          notify('Lab period released.');
                        }}
                        className="text-rose-600 font-bold"
                      >
                        Release
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Inventory Modal */}
      {invModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-5 space-y-3">
            <h4 className="font-bold text-slate-900">{invModal.id ? 'Edit Component' : 'Add Component'}</h4>
            <input
              type="text"
              placeholder="Component Name"
              value={invModal.name || ''}
              onChange={(e) => setInvModal({ ...invModal, name: e.target.value })}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={invModal.owner_type || 'LAB'}
                onChange={(e) => {
                  const ot = e.target.value as 'LAB' | 'CLUB';
                  const firstLab = campus.labs[0];
                  const firstClub = campus.clubs[0];
                  setInvModal({
                    ...invModal,
                    owner_type: ot,
                    lab_id: ot === 'LAB' ? firstLab?.id : null,
                    club_id: ot === 'CLUB' ? firstClub?.id : null,
                    owner_name: ot === 'LAB' ? firstLab?.name || '' : firstClub?.name || '',
                  });
                }}
                className="p-2.5 text-xs border border-slate-200 rounded-xl"
              >
                <option value="LAB">Lab Component</option>
                <option value="CLUB">Club Component</option>
              </select>
              {invModal.owner_type === 'CLUB' ? (
                <select
                  value={invModal.club_id || ''}
                  onChange={(e) => {
                    const cl = campus.clubs.find((c) => c.id === e.target.value);
                    setInvModal({ ...invModal, club_id: cl?.id || null, owner_name: cl?.name || '' });
                  }}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl"
                >
                  {campus.clubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={invModal.lab_id || ''}
                  onChange={(e) => {
                    const lb = campus.labs.find((l) => l.id === e.target.value);
                    setInvModal({ ...invModal, lab_id: lb?.id || null, owner_name: lb?.name || '' });
                  }}
                  className="p-2.5 text-xs border border-slate-200 rounded-xl"
                >
                  {campus.labs.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={0}
                placeholder="Total Qty"
                value={invModal.total ?? 10}
                onChange={(e) => {
                  const total = Number(e.target.value);
                  setInvModal({ ...invModal, total, available: Math.max(0, total - (invModal.defective || 0)) });
                }}
                className="p-2.5 text-xs border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                placeholder="Specs"
                value={invModal.specs || ''}
                onChange={(e) => setInvModal({ ...invModal, specs: e.target.value })}
                className="p-2.5 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setInvModal(null)} className="px-4 py-2 text-xs font-bold bg-slate-100 rounded-xl">
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!invModal.name?.trim()) return notify('Component name required.', 'error');
                  await campusService.saveInventoryItem({
                    id: invModal.id,
                    name: invModal.name.trim(),
                    owner_type: invModal.owner_type || 'LAB',
                    lab_id: invModal.lab_id || null,
                    club_id: invModal.club_id || null,
                    owner_name: invModal.owner_name || 'General',
                    total: invModal.total ?? 0,
                    defective: invModal.defective ?? 0,
                    available: invModal.available ?? 0,
                    specs: invModal.specs || '',
                  });
                  await refreshCampus();
                  setInvModal(null);
                  notify('Inventory saved.');
                }}
                className="px-4 py-2 text-xs font-bold bg-maroon-primary text-white rounded-xl"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Defective Modal */}
      {defectModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-sm p-5 space-y-4">
            <h4 className="font-bold text-slate-900">Defective Units — {defectModal.name}</h4>
            <p className="text-xs text-slate-500">
              Currently Available: {defectModal.available} • Defective: {defectModal.defective}
            </p>
            <input
              type="number"
              min={1}
              value={defectQty}
              onChange={(e) => setDefectQty(Number(e.target.value))}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (defectQty > defectModal.available) return notify('Exceeds available stock.', 'error');
                  await campusService.saveInventoryItem({
                    ...defectModal,
                    defective: defectModal.defective + defectQty,
                    available: defectModal.available - defectQty,
                  });
                  await refreshCampus();
                  setDefectModal(null);
                  notify('Marked defective.');
                }}
                className="flex-1 py-2 text-xs font-bold bg-rose-600 text-white rounded-xl"
              >
                Report Defective
              </button>
              <button
                onClick={async () => {
                  const fixCount = Math.min(defectQty, defectModal.defective);
                  await campusService.saveInventoryItem({
                    ...defectModal,
                    defective: defectModal.defective - fixCount,
                    available: defectModal.available + fixCount,
                  });
                  await refreshCampus();
                  setDefectModal(null);
                  notify('Restored repaired unit(s) to available stock.');
                }}
                className="flex-1 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl"
              >
                Mark Repaired
              </button>
            </div>
            <button onClick={() => setDefectModal(null)} className="w-full py-2 text-xs font-bold bg-slate-100 rounded-xl">
              Close
            </button>
          </div>
        </div>
      )}

      {/* Walk-in Booking Modal */}
      {walkInOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-5 space-y-3">
            <h4 className="font-bold text-slate-900">Create Walk-In Equipment Booking</h4>
            <select
              value={walkEqId}
              onChange={(e) => setWalkEqId(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            >
              {campus.equipment.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.name} ({eq.type})
                </option>
              ))}
            </select>
            <select
              value={walkStudentId}
              onChange={(e) => setWalkStudentId(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.roll_number})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={walkDate}
                onChange={(e) => setWalkDate(e.target.value)}
                className="p-2.5 text-xs border border-slate-200 rounded-xl"
              />
              <select
                value={walkSlot}
                onChange={(e) => setWalkSlot(e.target.value)}
                className="p-2.5 text-xs border border-slate-200 rounded-xl"
              >
                {CANONICAL_TIME_SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={walkPurpose}
              onChange={(e) => setWalkPurpose(e.target.value)}
              placeholder="Purpose"
              className="w-full p-2.5 text-xs border border-slate-200 rounded-xl"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setWalkInOpen(false)} className="px-4 py-2 text-xs font-bold bg-slate-100 rounded-xl">
                Cancel
              </button>
              <button
                onClick={async () => {
                  const eq = campus.equipment.find((e) => e.id === walkEqId);
                  const st = students.find((s) => s.id === walkStudentId);
                  if (!eq || !st) return;
                  try {
                    await campusService.createEquipmentBooking({
                      equipment_id: eq.id,
                      equipment_name: eq.name,
                      lab_id: eq.lab_id,
                      student_id: st.id,
                      student_name: st.full_name,
                      date: walkDate,
                      slot: walkSlot,
                      purpose: walkPurpose,
                      booked_by_staff: true,
                    });
                    await refreshCampus();
                    setWalkInOpen(false);
                    notify(`Walk-in booked for ${st.full_name}.`);
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Booking error', 'error');
                  }
                }}
                className="px-4 py-2 text-xs font-bold bg-maroon-primary text-white rounded-xl"
              >
                Confirm Walk-In
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
