import { useCallback, useState } from 'react';

// Modo privacidad de Inicio: empieza siempre oculto. Es solo estado de React
// (nada de localStorage), así que se reinicia cada vez que se monta la pantalla.
export function usePrivacyMode() {
    const [visible, setVisible] = useState(false);
    const toggle = useCallback(() => setVisible((current) => !current), []);
    return { visible, toggle };
}
