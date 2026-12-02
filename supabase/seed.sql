-- ====================================================================
-- AMRITA UNIFIED CAMPUS HUB: DEMO SEED DATA
-- Canonical time slots: 08:50 - 09:40 through 15:50 - 16:40
-- ====================================================================

-- 1. Departments
INSERT INTO public.departments (id, name, code, description, status) VALUES
('dept_cse', 'Computer Science & Engineering', 'CSE', 'School of Computing - CSE', 'active'),
('dept_ece', 'Electronics & Communication Engineering', 'ECE', 'School of Engineering - ECE', 'active'),
('dept_me', 'Mechanical Engineering', 'ME', 'School of Engineering - Mechanical', 'active'),
('dept_math', 'Mathematics', 'MATH', 'Department of Mathematics', 'active')
ON CONFLICT (code) DO NOTHING;

-- 2. Campus Blocks
INSERT INTO public.campus_blocks (id, name, code, type, floors, location, status) VALUES
('blk_ab1', 'Academic Block 1', 'AB-1', 'Academic', 4, 'West Campus', 'active'),
('blk_ab2', 'Academic Block 2', 'AB-2', 'Academic & Labs', 5, 'Central Campus', 'active'),
('blk_ab3', 'Academic Block 3', 'AB-3', 'Research & Labs', 4, 'East Campus', 'active')
ON CONFLICT (code) DO NOTHING;

-- 3. Classrooms
INSERT INTO public.classrooms (id, number, block_code, floor, type, capacity, department_code, status) VALUES
('cr_ab1_102', 'AB1-102', 'AB-1', '1st Floor', 'Lecture Hall', 60, 'CSE', 'Available'),
('cr_ab1_205', 'AB1-205', 'AB-1', '2nd Floor', 'Lecture Hall', 60, 'CSE', 'Available'),
('cr_ab2_304', 'AB2-304', 'AB-2', '3rd Floor', 'Lecture Hall', 120, 'ECE', 'Available'),
('cr_ab2_c303', 'AB2-C303', 'AB-2', '3rd Floor', 'Lecture Hall', 60, 'ECE', 'Available'),
('cr_ab3_201', 'AB3-201', 'AB-3', '2nd Floor', 'Lecture Hall', 60, 'ME', 'Available'),
('cr_ab3_402', 'AB3-402', 'AB-3', '4th Floor', 'Seminar Room', 90, 'CSE', 'Available')
ON CONFLICT (number) DO NOTHING;

-- 4. Sections
INSERT INTO public.sections (id, name, title, department_code, semester, advisor_name) VALUES
('CSE-S5-A', 'CSE - Sem 5 - Sec A', 'B.Tech CSE - Semester 5 (Section A)', 'CSE', 5, 'Dr. Gandhiraj'),
('CSE-S5-B', 'CSE - Sem 5 - Sec B', 'B.Tech CSE - Semester 5 (Section B)', 'CSE', 5, 'Dr. Karthika'),
('ECE-S7', 'ECE - Sem 7', 'B.Tech ECE - Semester 7', 'ECE', 7, 'Dr. Rajesh Kumar'),
('MECH-S3', 'MECH - Sem 3', 'B.Tech Mechanical - Semester 3', 'ME', 3, NULL)
ON CONFLICT (id) DO NOTHING;

-- 5. Labs
INSERT INTO public.labs (id, name, code, department_code, location, capacity, in_charge_name, lab_staff_name, status) VALUES
('lab_fab', 'FabLab MakerSpace', 'AB2-B310', 'CSE', 'AB-2 Basement', 35, 'Dr. Anand Kumar', 'Mr. Sudheesh', 'active'),
('lab_cen', 'CEN IoT Lab', 'AB3-410', 'CSE', 'AB-3 4th Floor', 40, 'Dr. Gandhiraj', 'Mr. Ramesh', 'active'),
('lab_rob', 'Robotics & Embedded Lab', 'AB1-105', 'ECE', 'AB-1 1st Floor', 30, 'Dr. Rajesh Kumar', 'Mr. Ramesh', 'active'),
('lab_vlsi', 'VLSI Design Lab', 'AB2-B410', 'ECE', 'AB-2 4th Floor', 30, NULL, NULL, 'active')
ON CONFLICT (name) DO NOTHING;

-- 6. Equipment
INSERT INTO public.equipment (id, lab_id, name, type, specs, status) VALUES
('eq_1', 'lab_fab', 'Makerbot Z18', '3D Printer', 'Build volume: 300 x 305 x 457 mm | Nozzle: 0.4 mm', 'Available'),
('eq_2', 'lab_fab', 'Ultimaker S5', '3D Printer', 'Build volume: 330 x 240 x 300 mm | Dual extrusion', 'Available'),
('eq_3', 'lab_fab', 'Laser Cutter 1300', 'CNC', 'Area: 1300 x 900 mm | Acrylic, Wood, Delrin', 'Available'),
('eq_4', 'lab_fab', 'CNC Milling Machine', 'CNC', 'Table: 650 x 350 mm | Fanuc Controller', 'Available')
ON CONFLICT (id) DO NOTHING;

-- 7. Clubs
INSERT INTO public.clubs (id, name, category, department_code, faculty_in_charge_name, student_lead_name, description, status) VALUES
('club_space', 'Space Science Club', 'Technical', 'ECE', 'Dr. Rajesh Kumar', 'Varun S', 'Satellite payloads, Cansat, and deep-space telemetry.', 'active'),
('club_iot', 'IoT & Robotics Club', 'Technical', 'CSE', 'Dr. Anand Kumar', 'Arjun Sharma', 'Hardware hackathons, autonomous bots, and edge AI.', 'active'),
('club_gdsc', 'Google Developer Group', 'Technical', 'CSE', 'Dr. Karthika', 'Ananya Reddy', 'Web, Cloud, AI, and Android engineering workshops.', 'active')
ON CONFLICT (name) DO NOTHING;

-- 8. Club Activities
INSERT INTO public.club_activities (id, club_id, club_name, activity_type, title, description, event_date, slot, venue) VALUES
('act_1', 'club_iot', 'IoT & Robotics Club', 'EVENT', 'Autonomous Rover Sprint', 'Hands-on ROS2 and ESP32 rover build challenge.', '2026-12-12', '14:00 - 16:30', 'AB2-B310 FabLab'),
('act_2', 'club_iot', 'IoT & Robotics Club', 'MEETING', 'Weekly Core Hardware Sync', 'Reviewing component inventory and SIH hardware BOMs.', '2026-12-08', '16:00 - 17:00', 'AB3-410'),
('act_3', 'club_space', 'Space Science Club', 'WORKSHOP', 'CanSat RF Telemetry Workshop', 'LoRa telemetry link budget and ground station antennas.', '2026-12-15', '15:00 - 17:00', 'AB2-304')
ON CONFLICT (id) DO NOTHING;

-- 9. Master Inventory (Lab + Club)
INSERT INTO public.inventory (id, name, owner_type, lab_id, club_id, owner_name, total, defective, available, specs) VALUES
('inv_esp32', 'ESP32-S3 DevKit', 'LAB', 'lab_cen', NULL, 'CEN IoT Lab', 25, 2, 23, 'Wi-Fi + BLE 5.0 Dual Core MCU'),
('inv_jetson', 'NVIDIA Jetson Orin Nano', 'LAB', 'lab_rob', NULL, 'Robotics & Embedded Lab', 6, 0, 6, '8GB Edge AI Developer Kit'),
('inv_scope', 'Keysight Digital Oscilloscope', 'LAB', 'lab_cen', NULL, 'CEN IoT Lab', 10, 1, 9, '100 MHz 2-Channel DSO'),
('inv_lidar', 'RPLiDAR A1 360 Laser Scanner', 'CLUB', NULL, 'club_iot', 'IoT & Robotics Club', 4, 0, 4, '12m 360-degree 2D LiDAR sensor')
ON CONFLICT (id) DO NOTHING;

-- 10. Incubation Schemes
INSERT INTO public.incubation_schemes (id, name, entity, stage, description, department_code, eligibility, poc, poc_email, start_date, deadline, status, application_link) VALUES
(1, 'NIDHI-PRAYAS', 'Amrita TBI', 'Idea to Prototype', 'Proof-of-concept prototyping grant up to INR 10 Lakhs with FabLab access.', 'ALL', 'Students & innovators building physical/deep-tech prototypes', 'Dr. R. Raman', 'prayas@tbi.amrita.edu', '2026-01-01', '2027-03-31', 'active', 'https://tbi.amrita.edu/prayas'),
(2, 'NIDHI-EIR Fellowship', 'Amrita TBI', 'Budding Entrepreneurs', 'Monthly subsistence fellowship up to INR 30,000 for 12 months.', 'ALL', 'Final-year students and recent graduates pursuing deep-tech startups', 'TBI Office', 'eir@tbi.amrita.edu', '2026-02-01', '2027-02-28', 'active', 'https://tbi.amrita.edu/eir'),
(3, 'Amrita PitchFest 2026', 'AIC ACE', 'Early-Stage Startups', 'Seed investment up to USD 200,000, investor matchmaking, and cloud credits.', 'CSE', 'Student-founded registered startups with MVP', 'PitchFest Desk', 'pitchfest@tbi.amrita.edu', '2026-06-01', '2026-12-30', 'active', 'https://tbi.amrita.edu/pitchfest')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('public.incubation_schemes', 'id'), COALESCE((SELECT MAX(id) FROM public.incubation_schemes), 1));

-- 11. Timetable (canonical time slots)
INSERT INTO public.timetable (id, section_id, day, slot, subject, faculty_name, room, booking_type) VALUES
('tt_1', 'CSE-S5-A', 'Monday', '08:50 - 09:40', 'Operating Systems', 'Dr. Gandhiraj', 'AB1-102', 'REGULAR'),
('tt_2', 'CSE-S5-A', 'Monday', '09:40 - 10:30', 'Data Structures', 'Dr. Karthika', 'AB1-102', 'REGULAR'),
('tt_3', 'CSE-S5-A', 'Tuesday', '10:45 - 11:35', 'Computer Networks', 'Dr. Senthil Kumar', 'AB1-102', 'REGULAR'),
('tt_4', 'CSE-S5-A', 'Wednesday', '14:05 - 14:55', 'IoT Systems Lab', 'Dr. Gandhiraj', 'AB3-410', 'REGULAR'),
('tt_5', 'CSE-S5-B', 'Monday', '08:50 - 09:40', 'Data Structures', 'Dr. Karthika', 'AB1-205', 'REGULAR'),
('tt_6', 'ECE-S7', 'Monday', '09:40 - 10:30', 'Embedded Robotics', 'Dr. Rajesh Kumar', 'AB2-304', 'REGULAR')
ON CONFLICT DO NOTHING;

-- 12. Admin Settings
INSERT INTO public.admin_settings (key, value) VALUES
('system_preferences', '{"institutionName": "Amrita Vishwa Vidyapeetham — Ettimadai", "maxRepsPerSection": 4, "fablabGraceMinutes": 15, "allowSelfSignup": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;
