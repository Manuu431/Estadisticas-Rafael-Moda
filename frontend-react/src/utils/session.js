export const readUser = () => {
    try {
        return JSON.parse(localStorage.getItem('user'));
    } catch {
        return null;
    }
};

// El token del modo demo (POST /api/users/demo) lleva el usuario con id 0: solo lectura, datos de ejemplo.
export const isDemoUser = (user) => user?.id === 0;

export const clearSession = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
};

// Fecha de caducidad del token (`exp`, en segundos) leída del propio JWT. No se comprueba la firma: eso lo hace el
// servidor en cada petición. Aquí solo sirve para no enseñar el panel con una sesión que ya sabemos caducada (dura
// 12 horas, ver backend-node/src/controllers/authController.js) y mandar directamente al login.
const tokenExpiry = (token) => {
    const payload = token.split('.')[1];
    if (!payload) return undefined;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json).exp;
};

export const isSessionValid = (token, now = Date.now()) => {
    if (!token) return false;
    try {
        const exp = tokenExpiry(token);
        if (exp === undefined) return token.split('.').length === 3;   // sin `exp`: decide el servidor
        return typeof exp === 'number' && exp * 1000 > now;
    } catch {
        return false;
    }
};
