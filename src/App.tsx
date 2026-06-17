import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import DashboardPage from '@/pages/DashboardPage';
import DataSourcesPage from '@/pages/DataSourcesPage';
import DataSourceDetailPage from '@/pages/DataSourceDetailPage';
import ReportsPage from '@/pages/ReportsPage';
import ReportDesignerPage from '@/pages/ReportDesignerPage';
import ReportViewPage from '@/pages/ReportViewPage';
import SchedulesPage from '@/pages/SchedulesPage';
import SettingsPage from '@/pages/SettingsPage';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/datasources" element={<DataSourcesPage />} />
          <Route path="/datasources/:id" element={<DataSourceDetailPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/designer" element={<ReportDesignerPage />} />
          <Route path="/reports/designer/:id" element={<ReportDesignerPage />} />
          <Route path="/reports/view/:id" element={<ReportViewPage />} />
          <Route path="/schedules" element={<SchedulesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </Router>
  );
}
