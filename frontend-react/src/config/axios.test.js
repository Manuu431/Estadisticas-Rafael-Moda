import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleUnauthorized } from './axios.js';

afterEach(() => localStorage.clear());

const withSession = () => {
    localStorage.setItem('token', 'caducado');
    localStorage.setItem('user', JSON.stringify({ id: 1 }));
};
const errorWith = (status) => ({ response: { status } });

describe('handleUnauthorized (respuesta 401 del servidor)', () => {
    it('con la sesión caducada borra el token y manda al login', () => {
        withSession();
        const redirect = vi.fn();
        expect(handleUnauthorized(errorWith(401), { pathname: '/ventas', redirect })).toBe(true);
        expect(localStorage.getItem('token')).toBeNull();
        expect(localStorage.getItem('user')).toBeNull();
        expect(redirect).toHaveBeenCalledWith('/login');
    });

    it('en la propia página de login no redirige (es una contraseña mala, no una sesión caducada)', () => {
        const redirect = vi.fn();
        handleUnauthorized(errorWith(401), { pathname: '/login', redirect });
        expect(redirect).not.toHaveBeenCalled();
    });

    it('otros errores no tocan la sesión', () => {
        withSession();
        const redirect = vi.fn();
        expect(handleUnauthorized(errorWith(500), { pathname: '/ventas', redirect })).toBe(false);
        expect(handleUnauthorized({}, { pathname: '/ventas', redirect })).toBe(false);
        expect(localStorage.getItem('token')).toBe('caducado');
        expect(redirect).not.toHaveBeenCalled();
    });
});
