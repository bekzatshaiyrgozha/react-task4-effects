import { Navigate, useLocation } from "react-router";
import { useAuth } from "./AuthContext";

// Only for logged-in users; others go to /login and come back after login.
function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  return children;
}

export default ProtectedRoute;
