import {
  CANONICAL_DAYS,
  CANONICAL_TIME_SLOTS,
  type Classroom,
  type DayOfWeek,
  type Lab,
  type Profile,
  type TimetableEntry,
} from '../types/campus';

export interface TimetableSuggestion {
  day: DayOfWeek;
  slot: string;
  room: string;
  roomLabel: string;
  facultyId?: string | null;
  facultyName: string;
  subject: string;
  reason: string;
}

export interface FreeSpaceMatch {
  kind: 'CLASSROOM' | 'LAB';
  code: string;
  name: string;
  meta: string;
  day: DayOfWeek;
  slot: string;
}

/**
 * Deterministic AI Timetable & Space Assistant.
 * Computes conflict-free slots, evaluates natural-language availability queries,
 * and proposes balanced schedules without room, faculty, or section collisions.
 */
export function suggestNextFreeSlots(params: {
  sectionId: string;
  subject: string;
  facultyName: string;
  facultyId?: string | null;
  departmentCode: string;
  preferLab: boolean;
  timetable: TimetableEntry[];
  classrooms: Classroom[];
  labs: Lab[];
  limit?: number;
}): TimetableSuggestion[] {
  const {
    sectionId,
    subject,
    facultyName,
    facultyId,
    departmentCode,
    preferLab,
    timetable,
    classrooms,
    labs,
    limit = 5,
  } = params;

  const suggestions: TimetableSuggestion[] = [];
  const deptClassrooms = classrooms.filter(
    (c) => c.status === 'Available' && (!c.department_code || c.department_code === departmentCode)
  );
  const activeLabs = labs.filter(
    (l) => l.status === 'active' && (!l.department_code || l.department_code === departmentCode)
  );

  for (const day of CANONICAL_DAYS.slice(0, 5)) {
    const sectionDayCount = timetable.filter((t) => t.section_id === sectionId && t.day === day).length;
    if (sectionDayCount >= 5) continue; // Keep daily load balanced

    for (const slot of CANONICAL_TIME_SLOTS) {
      const sectionBusy = timetable.some((t) => t.section_id === sectionId && t.day === day && t.slot === slot);
      if (sectionBusy) continue;

      const facultyBusy = timetable.some(
        (t) =>
          t.day === day &&
          t.slot === slot &&
          ((facultyId && t.faculty_id === facultyId) || t.faculty_name.toLowerCase() === facultyName.toLowerCase())
      );
      if (facultyBusy) continue;

      if (preferLab) {
        for (const lab of activeLabs) {
          const roomBusy = timetable.some((t) => t.day === day && t.slot === slot && t.room === lab.code);
          if (!roomBusy) {
            suggestions.push({
              day,
              slot,
              room: lab.code,
              roomLabel: `${lab.name} (${lab.code})`,
              facultyId,
              facultyName,
              subject: subject || 'Laboratory Session',
              reason: `Lab ${lab.name}, ${facultyName}, and ${sectionId} are all free; section has ${sectionDayCount} classes on ${day}.`,
            });
            break;
          }
        }
      } else {
        for (const cr of deptClassrooms) {
          const roomBusy = timetable.some((t) => t.day === day && t.slot === slot && t.room === cr.number);
          if (!roomBusy) {
            suggestions.push({
              day,
              slot,
              room: cr.number,
              roomLabel: `${cr.number} (Cap ${cr.capacity})`,
              facultyId,
              facultyName,
              subject: subject || 'Lecture Session',
              reason: `Room ${cr.number}, ${facultyName}, and ${sectionId} are clash-free; balanced load on ${day}.`,
            });
            break;
          }
        }
      }

      if (suggestions.length >= limit) return suggestions;
    }
  }

  return suggestions;
}

/**
 * Parses natural-language availability prompts such as:
 * "free lab on Wednesday 14:05" or "CSE classroom capacity 60 Monday morning"
 */
export function queryAiSpaceAssistant(params: {
  prompt: string;
  timetable: TimetableEntry[];
  classrooms: Classroom[];
  labs: Lab[];
  profiles: Profile[];
}): { summary: string; matches: FreeSpaceMatch[] } {
  const q = params.prompt.toLowerCase();

  const detectedDay =
    CANONICAL_DAYS.find((d) => q.includes(d.toLowerCase()) || q.includes(d.slice(0, 3).toLowerCase())) || 'Monday';

  let candidateSlots = [...CANONICAL_TIME_SLOTS];
  if (q.includes('morning')) {
    candidateSlots = CANONICAL_TIME_SLOTS.slice(0, 4);
  } else if (q.includes('afternoon')) {
    candidateSlots = CANONICAL_TIME_SLOTS.slice(4);
  } else {
    const matchedSlot = CANONICAL_TIME_SLOTS.find((s) => q.includes(s.slice(0, 5)) || q.includes(s.slice(0, 2) + ':'));
    if (matchedSlot) candidateSlots = [matchedSlot];
  }

  const wantLab = q.includes('lab') || q.includes('fablab') || q.includes('3d');
  const wantClass = q.includes('class') || q.includes('room') || q.includes('hall');
  const capMatch = q.match(/(\d{2,3})\s*(seats|students|cap|capacity)?/);
  const minCap = capMatch ? Number(capMatch[1]) : 0;

  const matches: FreeSpaceMatch[] = [];

  for (const slot of candidateSlots) {
    const busyRooms = new Set(
      params.timetable.filter((t) => t.day === detectedDay && t.slot === slot).map((t) => t.room)
    );

    if (wantLab || !wantClass) {
      for (const lab of params.labs) {
        if (lab.status === 'active' && lab.capacity >= minCap && !busyRooms.has(lab.code)) {
          matches.push({
            kind: 'LAB',
            code: lab.code,
            name: lab.name,
            meta: `${lab.location} • Cap ${lab.capacity} • In-Charge: ${lab.in_charge_name || 'Unassigned'}`,
            day: detectedDay,
            slot,
          });
        }
      }
    }

    if (wantClass || !wantLab) {
      for (const cr of params.classrooms) {
        if (cr.status === 'Available' && cr.capacity >= minCap && !busyRooms.has(cr.number)) {
          matches.push({
            kind: 'CLASSROOM',
            code: cr.number,
            name: `${cr.number} (${cr.type})`,
            meta: `${cr.block_code} • ${cr.floor} • Cap ${cr.capacity} • Dept: ${cr.department_code || 'Shared'}`,
            day: detectedDay,
            slot,
          });
        }
      }
    }
    if (matches.length >= 12) break;
  }

  const summary =
    matches.length > 0
      ? `Found ${matches.length} free ${wantLab ? 'lab' : wantClass ? 'classroom' : 'room/lab'} slot(s) on ${detectedDay}${minCap > 0 ? ` with capacity >= ${minCap}` : ''}.`
      : `No free spaces matched your criteria on ${detectedDay}. Try another slot or lower capacity.`;

  return { summary, matches: matches.slice(0, 12) };
}
