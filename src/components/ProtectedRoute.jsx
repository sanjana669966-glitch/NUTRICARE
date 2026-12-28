import { Navigate } from 'react-router-dom';
import { useApp } from '../hooks/useApp';
import { readLocal } from '../services/localStore';

const PROFILE_KEY = 'nutricare.demo.profile';

export default function ProtectedRoute({ children }) {
  const { profile } = useApp();
  // Fallback prevents a false redirect when profile was just saved (state commit race) or restored from local storage.
  const effectiveProfile = profile || readLocal(PROFILE_KEY, null);
  if (!effectiveProfile) return <Navigate to="/" replace />;
  return children;
}
