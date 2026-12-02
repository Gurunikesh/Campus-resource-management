import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AdminPortal } from './pages/AdminPortal';
import { CoordinatorPortal } from './pages/CoordinatorPortal';
import { FacultyPortal } from './pages/FacultyPortal';
import { LabStaffPortal } from './pages/LabStaffPortal';
import { LoginPage } from './pages/LoginPage';
import { StudentPortal } from './pages/StudentPortal';

function roleHome(role: string): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'DEPT_COORDINATOR':
      return '/coordinator';
    case 'FACULTY':
      return '/faculty';
    case 'LAB_STAFF':
      return '/lab-staff';
    default:
      return '/student';
  }
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-maroon-primary text-white font-black text-xl flex items-center justify-center animate-pulse">
            A
          </div>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Loading Campus Hub...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const home = roleHome(user.role);

  return (
    <Routes>
      <Route
        path="/admin"
        element={user.role === 'ADMIN' ? <AdminPortal /> : <Navigate to={home} replace />}
      />
      <Route
        path="/coordinator"
        element={user.role === 'DEPT_COORDINATOR' ? <CoordinatorPortal /> : <Navigate to={home} replace />}
      />
      <Route
        path="/faculty"
        element={user.role === 'FACULTY' ? <FacultyPortal /> : <Navigate to={home} replace />}
      />
      <Route
        path="/lab-staff"
        element={user.role === 'LAB_STAFF' ? <LabStaffPortal /> : <Navigate to={home} replace />}
      />
      <Route
        path="/student"
        element={user.role === 'STUDENT' ? <StudentPortal /> : <Navigate to={home} replace />}
      />
      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  );
}
