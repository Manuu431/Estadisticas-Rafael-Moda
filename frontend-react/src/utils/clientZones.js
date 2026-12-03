import { barWidth, formatNumber, formatShare } from './format.js';
import { roundedEuros } from './clientStats.js';

// Pestaña «Zonas» de Clientes (F7, tanda 4). Las cuentas las hace el servidor (backend utils/zoneStats.js); aquí solo se
// convierten en textos y medidas para pintar. Solo grupos (provincia, población, tramo de CP): nunca una clienta suelta.
// Ver docs/adaptacion/F7-ZONAS.md.

const plural = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`;
const fraction = (value) => (value === null || value === undefined ? '—' : formatShare(value, 1));

export function zonesState({ data, error }) {
    if (error) return { kind: 'error' };
    if (!data) return { kind: 'loading' };
    if (data.summary.clients === 0) return { kind: 'empty', message: 'Todavía no hay clientas con compras.' };
    return { kind: 'ready' };
}

export function zonesKpis(data) {
    const { summary, areas, cities, provinces } = data;
    const unknown = areas.find((area) => area.key === 'sinZona')?.clients ?? 0;
    return [
        { label: 'Clientas con compras', value: formatNumber(summary.clients), note: `${formatNumber(summary.active)} compraron en el último año` },
        { label: 'Poblaciones distintas', value: formatNumber(cities.length), note: 'Las escritas parecido van juntas' },
        { label: 'Provincias distintas', value: formatNumber(provinces.length), note: 'La provincia sale del código postal' },
        { label: 'Con zona conocida', value: formatShare(summary.clients - unknown, summary.clients), note: 'Con población o provincia' }
    ];
}

// Locales frente a visitantes: la zona se nombra con la población y la provincia de la tienda que manda el servidor.
export function areaRows(data) {
    const { shop, summary, areas } = data;
    const labels = {
        local: `En ${shop.city}`,
        provincia: `Resto de ${shop.province}`,
        fuera: `Fuera de ${shop.province}`,
        sinZona: 'Sin zona conocida'
    };
    return areas.map((area) => ({
        key: area.key,
        label: labels[area.key] ?? area.name,
        clients: `${plural(area.clients, 'clienta', 'clientas')} · ${formatShare(area.clients, summary.clients)}`,
        amount: roundedEuros(area.total),
        amountShare: fraction(area.share),
        width: barWidth(Math.max(area.total, 0), summary.total)
    }));
}

// Ranking de provincias o de tramos de código postal («467xx»). La barra es su parte de lo que compran las clientas.
export function rankingRows(groups, summary, { postal = false } = {}) {
    return groups.map((group) => ({
        key: postal ? group.code : group.name,
        label: postal ? `${group.code}xx` : group.name,
        detail: postal ? group.province : null,
        clients: `${plural(group.clients, 'clienta', 'clientas')} · ${formatShare(group.clients, summary.clients)}`,
        amount: roundedEuros(group.total),
        amountShare: fraction(group.share),
        width: barWidth(Math.max(group.total, 0), summary.total)
    }));
}

export function cityRows(cities) {
    return cities.map((city) => ({
        key: `${city.name}|${city.province ?? ''}`,
        name: city.name,
        province: city.province ?? '—',
        clients: formatNumber(city.clients),
        active: formatNumber(city.active),
        tickets: formatNumber(city.tickets),
        amount: roundedEuros(city.total),
        share: fraction(city.share)
    }));
}

export function zonesNotes({ summary }) {
    const missing = (clients, what) => (clients > 0 ? `${plural(clients, 'clienta', 'clientas')} sin ${what} no ${clients === 1 ? 'sale' : 'salen'} en esta lista.` : null);
    return {
        provinces: missing(summary.noProvince.clients, 'provincia'),
        postalCodes: missing(summary.noPostalCode.clients, 'código postal válido')
    };
}
