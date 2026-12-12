import {createRoot} from 'react-dom/client';
import {AdminDashboard} from './components/AdminDashboard.tsx';
import {AppErrorBoundary} from './components/AppErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <AdminDashboard />
  </AppErrorBoundary>,
);
