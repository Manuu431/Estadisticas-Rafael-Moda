import { createContext, useContext } from 'react';

// `true` dentro de una zona `PrivateData` oculta. Para los textos que no se ven pero se leen
// (un `aria-label` con importes): con la zona oculta no deben decir las cifras.
export const PrivacyContext = createContext(false);

export function usePrivacyHidden() {
    return useContext(PrivacyContext);
}
