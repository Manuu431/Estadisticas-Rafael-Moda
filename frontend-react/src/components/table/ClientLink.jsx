import { Link, useLocation } from 'react-router-dom';
import { profilePath } from '../../utils/clientProfile.js';

// Enlace a la ficha de una clienta (F7, tanda 2). Lleva la pestaña de origen para que «‹» regrese a ella.
export function ClientLink({ client, className, children }) {
    const { pathname } = useLocation();
    return (
        <Link className={className} to={profilePath(client.id)} state={{ from: pathname }}>
            {children ?? client.name}
        </Link>
    );
}
