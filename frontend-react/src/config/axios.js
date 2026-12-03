import axios from 'axios';
import { clearSession } from '../utils/session.js';

axios.interceptors.request.use(config => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// Un 401 fuera del login es una sesión caducada (12 horas) o un token que ya no vale: se borra y se vuelve al login.
// En el login, un 401 es una contraseña mala y lo explica el propio formulario.
export const handleUnauthorized = (error, { pathname, redirect }) => {
    if (error?.response?.status !== 401) return false;
    clearSession();
    if (pathname !== '/login') redirect('/login');
    return true;
};

axios.interceptors.response.use(
    response => response,
    error => {
        handleUnauthorized(error, {
            pathname: window.location.pathname,
            redirect: (to) => { window.location.href = to; },
        });
        return Promise.reject(error);
    }
);
export default axios;
