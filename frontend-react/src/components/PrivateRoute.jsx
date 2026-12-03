import { Navigate, useLocation } from 'react-router-dom';
import { clearSession, isSessionValid } from '../utils/session.js';

function PrivateRoute({ children }) {
    const location = useLocation();
    const token = localStorage.getItem('token');
    if (isSessionValid(token)) return children;
    // Sesión caducada (o rota): se borra para que el login empiece limpio y, al entrar, se vuelve a esta página.
    if (token) clearSession();
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
}

export default PrivateRoute;
