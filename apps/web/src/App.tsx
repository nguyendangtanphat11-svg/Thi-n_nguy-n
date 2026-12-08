import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import { AppRouter } from './routes/AppRouter';
import { useLocation } from './routes/use-location';
import { SessionFeedback } from './features/auth/LogoutButton';

function AuthenticatedRouter() {
  const address = useLocation();
  const { auth } = useAuth();
  const pathname = address.split(/[?#]/)[0] || '/';
  const routeKey = pathname === '/reset-password' || pathname === '/verify-email'
    ? pathname : address;
  return <>
    <SessionFeedback pathname={pathname} />
    <AppRouter key={routeKey} pathname={pathname} auth={auth} />
  </>;
}

export function App() {
  return <AuthProvider><AuthenticatedRouter /></AuthProvider>;
}
