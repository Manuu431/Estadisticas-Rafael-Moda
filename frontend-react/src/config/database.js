// La API vive en otro dominio (Vercel): su dirección sale de VITE_API_URL (ver .env.example).
const API_BASE = import.meta.env.VITE_API_URL;
export const DATES_ONLY = { fields: 'dates' };
export const DATABASE_TABLES = {
    users: {
        endpoint: `${API_BASE}/users`,
        endpointDemo: `${API_BASE}/users/demo`
    },
    statistics: {
        summary: `${API_BASE}/statistics/summary`,
        daily: `${API_BASE}/statistics/daily`,
        brands: `${API_BASE}/statistics/brands`,
        compare: `${API_BASE}/statistics/compare`,
        expenses: `${API_BASE}/statistics/expenses`,
        clients: `${API_BASE}/statistics/clients`,
        clientsOverview: `${API_BASE}/statistics/clients/overview`,
        clientsZones: `${API_BASE}/statistics/clients/zones`,
        clientsGroups: `${API_BASE}/statistics/clients/groups`,
        clientsCampaigns: `${API_BASE}/statistics/clients/campaigns`,
        cash: `${API_BASE}/statistics/cash`,
        pending: `${API_BASE}/statistics/pending`
    },
    sales: {
        endpoint: `${API_BASE}/sales`,
        endpointOptions: `${API_BASE}/sales/options`,
    },
    clients: {
        endpoint: `${API_BASE}/clients`,
        endpointOptions: `${API_BASE}/clients/options`,
        endpointPurchases: `${API_BASE}/clients/purchases`
    },
    campaigns: {
        endpoint: `${API_BASE}/campaigns`,
    },
    seasons: {
        endpoint: `${API_BASE}/seasons`,
    },
    seasonTypes: {
        endpoint: `${API_BASE}/season_types`,
        endpointSync: `${API_BASE}/season_types/sync`,
    },
    campaignTypes: {
        endpoint: `${API_BASE}/campaign_types`,
        endpointSync: `${API_BASE}/campaign_types/sync`,
    }
}
