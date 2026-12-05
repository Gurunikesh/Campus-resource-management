export interface ParsedRollInfo {
  department: string;
  batchStart: number;
  batchRange: string; // e.g. "2024-2028"
  yearOfStudy: number; // 1..4
  yearLabel: string; // e.g. "3rd Year"
  sem: number; // 1..8
}

const KNOWN_DEPTS = ['CSE', 'ECE', 'EEE', 'MEE', 'ME', 'CE', 'AIE', 'CYS', 'ARE', 'CHE'];

/**
 * Parses Amrita roll numbers like "CB.EN.U4ECE24118" or "CB.EN.U4CSE23001".
 * Returns null if the format does not match yet.
 */
export function parseAmritaRollNumber(roll: string): ParsedRollInfo | null {
  const cleaned = roll.trim().toUpperCase();
  // Match e.g. CB.EN.U4ECE24118 or U4CSE23001
  const match = cleaned.match(/(?:[A-Z]{2}\.[A-Z]{2}\.)?[UP]\d([A-Z]{2,4})(\d{2})\d{2,4}$/);
  if (!match) return null;

  const rawDept = match[1];
  const dept = rawDept === 'MEE' ? 'ME' : rawDept === 'EEE' ? 'EE' : KNOWN_DEPTS.includes(rawDept) ? rawDept : rawDept;
  const yy = Number(match[2]);
  if (Number.isNaN(yy)) return null;

  const batchStart = 2000 + yy;
  const batchRange = `${batchStart}-${batchStart + 4}`;

  // Academic year calculation (e.g. Dec 2026 -> 2024 batch is 3rd Year, Sem 5)
  const now = new Date();
  const academicBaseYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const yearOfStudy = Math.max(1, Math.min(4, academicBaseYear - batchStart + 1));
  const isOddSem = now.getMonth() >= 6 || now.getMonth() === 0;
  const sem = Math.max(1, Math.min(8, (yearOfStudy - 1) * 2 + (isOddSem ? 1 : 2)));

  const suffix = yearOfStudy === 1 ? '1st' : yearOfStudy === 2 ? '2nd' : yearOfStudy === 3 ? '3rd' : '4th';

  return {
    department: dept,
    batchStart,
    batchRange,
    yearOfStudy,
    yearLabel: `${suffix} Year`,
    sem,
  };
}
