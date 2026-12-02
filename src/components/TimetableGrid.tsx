import { MapPin, PlusCircle } from 'lucide-react';
import { CANONICAL_DAYS, CANONICAL_TIME_SLOTS, type DayOfWeek, type TimetableEntry } from '../types/campus';

interface TimetableGridProps {
  entries: TimetableEntry[];
  editable?: boolean;
  showSectionOnCard?: boolean;
  onCellClick?: (day: DayOfWeek, slot: string, existing?: TimetableEntry) => void;
}

export function TimetableGrid({
  entries,
  editable = false,
  showSectionOnCard = false,
  onCellClick,
}: TimetableGridProps) {
  const days = CANONICAL_DAYS.slice(0, 5); // Mon - Fri primary academic grid

  return (
    <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200 shadow-sm">
      <table className="w-full text-sm text-left min-w-[820px] border-collapse">
        <thead className="bg-slate-50 text-slate-600 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
          <tr>
            <th className="p-3.5 w-36 border-r border-slate-200">Time Slot</th>
            {days.map((day) => (
              <th key={day} className="p-3.5 text-center border-r border-slate-200 last:border-r-0">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {CANONICAL_TIME_SLOTS.map((slot) => (
            <tr key={slot}>
              <td className="p-3.5 font-mono text-xs font-semibold text-slate-700 bg-slate-50/70 border-r border-slate-200 whitespace-nowrap">
                {slot}
              </td>
              {days.map((day) => {
                const entry = entries.find((e) => e.day === day && e.slot === slot);
                if (entry) {
                  const isExtra = entry.booking_type !== 'REGULAR';
                  return (
                    <td key={day} className="p-2 border-r border-slate-100 last:border-r-0 align-top">
                      <div
                        onClick={() => editable && onCellClick?.(day, slot, entry)}
                        className={`rounded-xl p-3 h-full border transition ${
                          isExtra
                            ? 'bg-amber-50/80 border-amber-200'
                            : 'bg-rose-50/80 border-rose-200'
                        } ${editable ? 'cursor-pointer hover:shadow-md hover:border-maroon-primary' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <p className="font-bold text-maroon-dark text-xs leading-snug">{entry.subject}</p>
                          {isExtra && (
                            <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                              Booked
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 font-medium mt-1">
                          {showSectionOnCard && entry.section_id ? `Sec: ${entry.section_id}` : entry.faculty_name}
                        </p>
                        <div className="mt-2 inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded-md text-[10px] font-bold text-emerald-700 border border-emerald-200 shadow-xs">
                          <MapPin className="w-3 h-3" /> {entry.room}
                        </div>
                      </div>
                    </td>
                  );
                }

                return (
                  <td key={day} className="p-2 border-r border-slate-100 last:border-r-0">
                    {editable ? (
                      <button
                        type="button"
                        onClick={() => onCellClick?.(day, slot)}
                        className="w-full h-22 bg-slate-50 hover:bg-rose-50/50 border border-dashed border-slate-300 hover:border-maroon-primary rounded-xl flex flex-col items-center justify-center text-slate-400 hover:text-maroon-primary transition gap-1"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">Assign</span>
                      </button>
                    ) : (
                      <div className="h-22 bg-slate-50/60 border border-dashed border-slate-200 rounded-xl flex items-center justify-center text-slate-400">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Free</span>
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
