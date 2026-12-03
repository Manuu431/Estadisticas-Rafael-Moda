import { afterEach, describe, expect, it } from 'vitest';
import { clearSession, isDemoUser, isSessionValid, readUser } from './session.js';

// Un JWT de mentira: solo importa el payload (la firma la comprueba el servidor, no el navegador).
const base64url = (obj) => btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fakeToken = (payload) => `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url(payload)}.firma`;

const NOW = Date.UTC(2026, 10, 17, 10, 0, 0);
const inSeconds = (s) => Math.floor(NOW / 1000) + s;

afterEach(() => localStorage.clear());

describe('isSessionValid', () => {
    it('vale un token que aún no ha caducado', () => {
        expect(isSessionValid(fakeToken({ id: 1, exp: inSeconds(3600) }), NOW)).toBe(true);
    });

    it('no vale un token caducado (la sesión dura 12 horas)', () => {
        expect(isSessionValid(fakeToken({ id: 1, exp: inSeconds(-1) }), NOW)).toBe(false);
        expect(isSessionValid(fakeToken({ id: 1, exp: inSeconds(0) }), NOW)).toBe(false);
    });

    it('no vale sin token o con algo que no es un JWT', () => {
        expect(isSessionValid(null, NOW)).toBe(false);
        expect(isSessionValid('', NOW)).toBe(false);
        expect(isSessionValid('no-es-un-jwt', NOW)).toBe(false);
        expect(isSessionValid('a.%%%.c', NOW)).toBe(false);
    });

    it('un token sin fecha de caducidad se deja pasar: decide el servidor', () => {
        expect(isSessionValid(fakeToken({ id: 1 }), NOW)).toBe(true);
    });
});

describe('clearSession', () => {
    it('borra el token y el usuario', () => {
        localStorage.setItem('token', 't');
        localStorage.setItem('user', JSON.stringify({ id: 1 }));
        clearSession();
        expect(localStorage.getItem('token')).toBeNull();
        expect(readUser()).toBeNull();
    });
});

describe('isDemoUser', () => {
    it('el usuario del modo demo es el de id 0', () => {
        expect(isDemoUser({ id: 0, username: 'Demo' })).toBe(true);
        expect(isDemoUser({ id: 1, username: 'admin@gmail.com' })).toBe(false);
        expect(isDemoUser(null)).toBe(false);
    });
});
