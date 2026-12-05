import assert from 'node:assert/strict';

const storage: Record<string, string> = {};
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  get length() {
    return Object.keys(storage).length;
  },
  clear() {
    Object.keys(storage).forEach((k) => delete storage[k]);
  },
  getItem(key: string) {
    return key in storage ? storage[key] : null;
  },
  key(index: number) {
    return Object.keys(storage)[index] ?? null;
  },
  removeItem(key: string) {
    delete storage[key];
  },
  setItem(key: string, value: string) {
    storage[key] = String(value);
  },
};

import { campusService } from '../src/services/campusService';
import { parseAmritaRollNumber } from '../src/lib/rollParser';
import { queryAiSpaceAssistant, suggestNextFreeSlots } from '../src/services/timetableAi';

async function run() {
  campusService.resetDemoStore();

  // 0. Roll number parser test
  const parsed = parseAmritaRollNumber('CB.EN.U4ECE24118');
  assert.ok(parsed, 'Parses CB.EN.U4ECE24118');
  assert.equal(parsed.department, 'ECE');
  assert.equal(parsed.batchRange, '2024-2028');
  assert.equal(parsed.yearLabel, '3rd Year');
  assert.equal(parsed.sem, 5);

  // 1. Student Signup + Roll Number Login (Supabase Auth / Demo store)
  const signedUp = await campusService.signup({
    mode: 'STUDENT',
    full_name: 'Meera Krishnan',
    email: 'cb.en.u4cse24099@cb.students.amrita.edu',
    password: 'pass1234',
    department: 'CSE',
    roll_number: 'CB.EN.U4CSE24099',
    section_id: 'CSE-S5-A',
  });
  assert.equal(signedUp.role, 'STUDENT');

  await campusService.logout();
  const loggedIn = await campusService.login({
    mode: 'STUDENT',
    identifier: 'CB.EN.U4CSE24099',
    password: 'pass1234',
  });
  assert.equal(loggedIn.email, 'cb.en.u4cse24099@cb.students.amrita.edu', 'Login by roll number succeeds');

  // 2. Component Request -> In-Charge Approval -> Lab Staff Issue -> Return
  let state = await campusService.fetchCampusState();
  const espBefore = state.inventory.find((i) => i.id === 'inv_esp32')!;
  const initialAvail = espBefore.available;

  await campusService.submitComponentRequest(loggedIn, 'inv_esp32', 'Smart Grid Node');
  state = await campusService.fetchCampusState();
  assert.equal(state.inventory.find((i) => i.id === 'inv_esp32')!.available, initialAvail - 1, 'Stock reserved once');

  const createdReq = state.resourceRequests[0];
  const labStaff = state.profiles.find((p) => p.email === 'ramesh@amrita.edu')!;
  const labInCharge = state.profiles.find((p) => p.email === 'gandhiraj@amrita.edu')!;
  const otherInCharge = state.profiles.find((p) => p.email === 'anand@amrita.edu')!;

  await assert.rejects(
    () => campusService.fulfillComponentRequest(labStaff, createdReq.id, 'ISSUE'),
    /approval required/i
  );
  await assert.rejects(
    () => campusService.reviewComponentRequest(otherInCharge, createdReq.id, true, '5 PM', 'ok'),
    /only the assigned/i
  );

  await campusService.reviewComponentRequest(labInCharge, createdReq.id, true, 'Today, 5:00 PM', 'Approved');
  await campusService.fulfillComponentRequest(labStaff, createdReq.id, 'ISSUE');
  state = await campusService.fetchCampusState();
  assert.equal(state.inventory.find((i) => i.id === 'inv_esp32')!.available, initialAvail - 1);

  await campusService.fulfillComponentRequest(labStaff, createdReq.id, 'RETURN');
  state = await campusService.fetchCampusState();
  assert.equal(state.inventory.find((i) => i.id === 'inv_esp32')!.available, initialAvail);

  // 3. Hierarchy: Advisor Rep Isolation & Club In-Charge Isolation
  await assert.rejects(
    () => campusService.toggleClassRep(otherInCharge, loggedIn.id, true),
    /only the assigned class advisor/i
  );
  await campusService.toggleClassRep(labInCharge, loggedIn.id, true);

  await assert.rejects(
    () =>
      campusService.saveClubActivity(labInCharge, {
        club_id: 'club_iot',
        club_name: 'IoT & Robotics Club',
        activity_type: 'MEETING',
        title: 'Unauthorized Meeting',
        description: 'Test',
        event_date: '2026-12-20',
        slot: '16:00 - 17:00',
        venue: 'AB3-410',
      }),
    /only this club/i
  );

  // 4. Timetable Collision & AI Timetable Assistant
  await assert.rejects(
    () =>
      campusService.saveTimetableEntry({
        section_id: 'CSE-S5-B',
        day: 'Monday',
        slot: '08:50 - 09:40',
        subject: 'Clash Test',
        faculty_name: 'Dr. Anand Kumar',
        room: 'AB1-102',
        booking_type: 'REGULAR',
      }),
    /already booked/i
  );

  const suggestions = suggestNextFreeSlots({
    sectionId: 'CSE-S5-A',
    subject: 'Compiler Design',
    facultyId: otherInCharge.id,
    facultyName: otherInCharge.full_name,
    departmentCode: 'CSE',
    preferLab: false,
    timetable: state.timetable,
    classrooms: state.classrooms,
    labs: state.labs,
  });
  assert.ok(suggestions.length > 0);

  const spaceQuery = queryAiSpaceAssistant({
    prompt: 'free lab on Wednesday afternoon',
    timetable: state.timetable,
    classrooms: state.classrooms,
    labs: state.labs,
    profiles: state.profiles,
  });
  assert.ok(spaceQuery.matches.length > 0);

  // 5. FabLab Booking Double-Booking & No-Show Auto-Cancel
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().split('T')[0];
  await assert.rejects(
    () =>
      campusService.createEquipmentBooking({
        equipment_id: 'eq_2',
        equipment_name: 'Ultimaker S5',
        lab_id: 'lab_fab',
        student_id: loggedIn.id,
        student_name: loggedIn.full_name,
        date: tomorrow,
        slot: '14:05 - 14:55',
        purpose: 'Double book test',
        booked_by_staff: false,
      }),
    /already reserved/i
  );

  const yesterday = new Date(Date.now() - 86_400_000).toISOString().split('T')[0];
  await campusService.createEquipmentBooking({
    equipment_id: 'eq_1',
    equipment_name: 'Makerbot Z18',
    lab_id: 'lab_fab',
    student_id: loggedIn.id,
    student_name: loggedIn.full_name,
    date: yesterday,
    slot: '08:50 - 09:40',
    purpose: 'Past no-show test',
    booked_by_staff: false,
  });
  const afterAutoCancel = await campusService.fetchCampusState();
  const noShowBooking = afterAutoCancel.equipmentBookings.find(
    (b) => b.equipment_id === 'eq_1' && b.date === yesterday
  );
  assert.equal(noShowBooking?.status, 'AUTO_CANCELLED');

  console.log('ALL WORKFLOW, HIERARCHY, AI TIMETABLE, AND AUTH TESTS PASSED!');
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
