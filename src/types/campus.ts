export type UserRole = 'ADMIN' | 'DEPT_COORDINATOR' | 'FACULTY' | 'LAB_STAFF' | 'STUDENT';
export type AccountStatus = 'active' | 'inactive' | 'pending';

export const CANONICAL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export type DayOfWeek = (typeof CANONICAL_DAYS)[number];

export const CANONICAL_TIME_SLOTS = [
  '08:50 - 09:40',
  '09:40 - 10:30',
  '10:45 - 11:35',
  '11:35 - 12:25',
  '13:15 - 14:05',
  '14:05 - 14:55',
  '14:55 - 15:45',
  '15:50 - 16:40',
] as const;

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  department: string;
  staff_id?: string | null;
  roll_number?: string | null;
  section_id?: string | null;
  designation?: string | null;
  cabin?: string | null;
  phone?: string | null;
  batch?: string | null;
  sem?: number | null;
  is_advisor: boolean;
  advisory_section?: string | null;
  is_incharge: boolean;
  is_rep: boolean;
  skills: string[];
  status: AccountStatus;
  created_at?: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  coordinator_id?: string | null;
  coordinator_name?: string | null;
  description: string;
  status: 'active' | 'inactive';
}

export interface CampusBlock {
  id: string;
  name: string;
  code: string;
  type: string;
  floors: number;
  location: string;
  status: 'active' | 'inactive' | 'maintenance';
}

export interface Classroom {
  id: string;
  number: string;
  block_code: string;
  floor: string;
  type: string;
  capacity: number;
  department_code?: string | null;
  status: 'Available' | 'Occupied' | 'Maintenance';
}

export interface Section {
  id: string;
  name: string;
  title: string;
  department_code?: string | null;
  semester: number;
  advisor_id?: string | null;
  advisor_name?: string | null;
}

export interface Lab {
  id: string;
  name: string;
  code: string;
  department_code?: string | null;
  location: string;
  capacity: number;
  in_charge_id?: string | null;
  in_charge_name?: string | null;
  lab_staff_id?: string | null;
  lab_staff_name?: string | null;
  status: 'active' | 'maintenance' | 'inactive';
}

export interface Equipment {
  id: string;
  lab_id: string;
  name: string;
  type: string;
  specs: string;
  status: 'Available' | 'Maintenance' | 'Offline';
}

export type BookingStatus = 'CONFIRMED' | 'CHECKED_IN' | 'AUTO_CANCELLED' | 'CANCELLED' | 'COMPLETED';

export interface EquipmentBooking {
  id: string;
  equipment_id: string;
  equipment_name: string;
  lab_id?: string | null;
  student_id: string;
  student_name: string;
  date: string;
  slot: string;
  status: BookingStatus;
  purpose: string;
  checked_in: boolean;
  checked_in_at?: string | null;
  cancelled_reason?: string | null;
  booked_by_staff: boolean;
  created_at?: string;
}

export interface Club {
  id: string;
  name: string;
  category: string;
  department_code?: string | null;
  faculty_in_charge_id?: string | null;
  faculty_in_charge_name?: string | null;
  student_lead_id?: string | null;
  student_lead_name?: string | null;
  description: string;
  status: 'active' | 'inactive' | 'pending';
}

export interface ClubMembership {
  id: string;
  club_id: string;
  user_id: string;
  user_name: string;
  status: 'pending' | 'joined' | 'rejected';
  joined_at: string;
}

export type ClubActivityType = 'MEETING' | 'EVENT' | 'WORKSHOP';

export interface ClubActivity {
  id: string;
  club_id: string;
  club_name: string;
  activity_type: ClubActivityType;
  title: string;
  description: string;
  event_date: string;
  slot: string;
  venue: string;
  created_by?: string | null;
}

export interface InventoryItem {
  id: string;
  name: string;
  owner_type: 'LAB' | 'CLUB';
  lab_id?: string | null;
  club_id?: string | null;
  owner_name: string;
  total: number;
  defective: number;
  available: number;
  specs: string;
}

export type RequestStatus = 'PENDING_INCHARGE' | 'APPROVED' | 'ISSUED' | 'RETURNED' | 'CANCELLED';

export interface ResourceRequest {
  id: string;
  student_id: string;
  student_name: string;
  component_id: string;
  item_name: string;
  owner_type: 'LAB' | 'CLUB';
  lab_id?: string | null;
  club_id?: string | null;
  owner_name: string;
  status: RequestStatus;
  incharge_id?: string | null;
  incharge_name?: string | null;
  staff_id?: string | null;
  date_display: string;
  deadline: string;
  purpose: string;
  note: string;
  issue_time?: string | null;
  return_time?: string | null;
}

export type TimetableBookingType = 'REGULAR' | 'EXTRA_SESSION' | 'LAB_FREE_SLOT';

export interface TimetableEntry {
  id: string;
  section_id?: string | null;
  day: DayOfWeek;
  slot: string;
  subject: string;
  faculty_id?: string | null;
  faculty_name: string;
  room: string;
  booking_type: TimetableBookingType;
  booked_by_id?: string | null;
}

export interface HackathonProject {
  id: string;
  author_id: string;
  author_name: string;
  title: string;
  description: string;
  roles: string[];
  created_at?: string;
}

export interface HackathonJoinRequest {
  id: string;
  hackathon_id: string;
  student_id: string;
  student_name: string;
  pitch: string;
  status: 'REQUESTED' | 'ACCEPTED' | 'REJECTED';
}

export interface IncubationScheme {
  id: number;
  name: string;
  entity: string;
  stage: string;
  description: string;
  department_code: string;
  eligibility: string;
  poc: string;
  poc_email: string;
  start_date: string;
  deadline: string;
  status: 'active' | 'upcoming' | 'expired';
  application_link: string;
}

export interface IncubationInterest {
  id: string;
  scheme_id: number;
  student_id: string;
  student_name: string;
  idea_summary: string;
  created_at?: string;
}

export interface IncubationPermission {
  id: number;
  coordinator_id: string;
  coordinator_name: string;
  department_code?: string | null;
  schemes: string[];
  can_edit: boolean;
  can_delete: boolean;
  assigned_date: string;
}

export interface SystemSettings {
  institutionName: string;
  maxRepsPerSection: number;
  fablabGraceMinutes: number;
  allowSelfSignup: boolean;
}

export interface CampusState {
  profiles: Profile[];
  departments: Department[];
  blocks: CampusBlock[];
  classrooms: Classroom[];
  sections: Section[];
  labs: Lab[];
  equipment: Equipment[];
  equipmentBookings: EquipmentBooking[];
  clubs: Club[];
  clubMemberships: ClubMembership[];
  clubActivities: ClubActivity[];
  inventory: InventoryItem[];
  resourceRequests: ResourceRequest[];
  timetable: TimetableEntry[];
  hackathons: HackathonProject[];
  hackathonRequests: HackathonJoinRequest[];
  incubationSchemes: IncubationScheme[];
  incubationInterests: IncubationInterest[];
  incubationPermissions: IncubationPermission[];
  settings: SystemSettings;
}
