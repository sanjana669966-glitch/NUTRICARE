import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ScannerPage from './pages/ScannerPage';
import SectorsPage from './pages/SectorsPage';
import SectorInfoPage from './pages/SectorInfoPage';
import AssessmentPage from './pages/AssessmentPage';
import SuggestionsPage from './pages/SuggestionsPage';
import DoctorPage from './pages/DoctorPage';
import ReportPage from './pages/ReportPage';
import HistoryPage from './pages/HistoryPage';
import FitnessPage from './pages/FitnessPage';
import NotFoundPage from './pages/NotFoundPage';

function Protected({ children }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/dashboard"
          element={<Protected><DashboardPage /></Protected>}
        />
        <Route
          path="/scanner"
          element={<Protected><ScannerPage /></Protected>}
        />
        <Route
          path="/fitness"
          element={<Protected><FitnessPage /></Protected>}
        />
        <Route
          path="/sectors"
          element={<Protected><SectorsPage /></Protected>}
        />
        <Route
          path="/sector-info"
          element={<Protected><SectorInfoPage /></Protected>}
        />
        <Route
          path="/assessment"
          element={<Protected><AssessmentPage /></Protected>}
        />
        <Route
          path="/suggestions"
          element={<Protected><SuggestionsPage /></Protected>}
        />
        <Route
          path="/doctor"
          element={<Protected><DoctorPage /></Protected>}
        />
        <Route
          path="/report"
          element={<Protected><ReportPage /></Protected>}
        />
        <Route
          path="/history"
          element={<Protected><HistoryPage /></Protected>}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
