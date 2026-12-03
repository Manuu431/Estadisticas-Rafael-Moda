import { PrivacyContext } from '../hooks/usePrivacyHidden.js';

// Modo privacidad: solo las cifras se difuminan (no los títulos, nombres ni etiquetas).
// `PrivateData` marca la zona (`is-hidden` mientras está oculta) y `Private` envuelve cada cifra:
// difuminada, sin selección y fuera del árbol de accesibilidad mientras la zona está oculta.
// Las gráficas y los avisos flotantes con importes también se ocultan por CSS (`.privacy-zone.is-hidden`).
// Los textos que no se ven (un `aria-label` con importes) preguntan a `usePrivacyHidden` y no los dicen.
export function Private({ children }) {
    return <span className="private-num">{children}</span>;
}

function PrivateData({ hidden, children }) {
    return (
        <PrivacyContext.Provider value={Boolean(hidden)}>
            {hidden && <p className="visually-hidden" role="status">Datos ocultos. Pulsa «Mostrar datos» para verlos.</p>}
            <div className={`privacy-zone${hidden ? ' is-hidden' : ''}`}>
                {children}
            </div>
        </PrivacyContext.Provider>
    );
}

export default PrivateData;
