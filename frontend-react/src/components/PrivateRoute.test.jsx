import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import PrivateRoute from './PrivateRoute.jsx';

const base64url = (obj) => btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tokenExpiringIn = (seconds) =>
    `${base64url({ alg: 'HS256' })}.${base64url({ id: 1, exp: Math.floor(Date.now() / 1000) + seconds })}.firma`;

function LoginProbe() {
    const from = useLocation().state?.from;
    return <p>Login (vuelve a {from})</p>;
}

const renderAt = (path) => render(
    <MemoryRouter initialEntries={[path]}>
        <Routes>
            <Route path="/login" element={<LoginProbe />} />
            <Route path="*" element={<PrivateRoute><p>Panel</p></PrivateRoute>} />
        </Routes>
    </MemoryRouter>
);

afterEach(() => localStorage.clear());

describe('PrivateRoute', () => {
    it('con una sesión vigente enseña la página', () => {
        localStorage.setItem('token', tokenExpiringIn(3600));
        renderAt('/ventas');
        expect(screen.getByText('Panel')).toBeInTheDocument();
    });

    it('con la sesión caducada borra el token y va al login, recordando la página', () => {
        localStorage.setItem('token', tokenExpiringIn(-60));
        localStorage.setItem('user', JSON.stringify({ id: 1 }));
        renderAt('/ventas?periodo=mes');
        expect(screen.getByText('Login (vuelve a /ventas?periodo=mes)')).toBeInTheDocument();
        expect(screen.queryByText('Panel')).not.toBeInTheDocument();
        expect(localStorage.getItem('token')).toBeNull();
        expect(localStorage.getItem('user')).toBeNull();
    });

    it('sin token va al login', () => {
        renderAt('/');
        expect(screen.getByText('Login (vuelve a /)')).toBeInTheDocument();
    });
});
