import { Navigate } from 'react-router-dom';
import { useApp } from '../hooks/useApp';

export default function ProtectedRoute({ children }) {
  const { profile } = useApp();
  if (!profile) return <Navigate to="/" replace />;
  return children;
}
