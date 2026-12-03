import { useLocation, useNavigate } from 'react-router-dom';
import { profilePath } from '../utils/clientProfile.js';

// Pulsar en cualquier sitio de la fila abre la ficha de la clienta (atajo para el ratón). Con el teclado se llega por
// el enlace del nombre (ClientLink); si el clic ya fue en ese enlace o en un botón, no se navega dos veces.
export function useOpenClient() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    return (client) => (event) => {
        if (event.target.closest('a, button')) return;
        navigate(profilePath(client.id), { state: { from: pathname } });
    };
}
