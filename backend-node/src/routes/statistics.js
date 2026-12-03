const express = require('express');
const { getSummary, getDaily, getBrands, getCompare, getExpenses, getClients, getClientsOverview, getClientsZones, getClientsGroups, getClientsCampaigns, getCash, getPending } = require('../controllers/statisticsController');

const router = express.Router();
router.get('/summary', getSummary);
router.get('/daily', getDaily);
router.get('/brands', getBrands);
router.get('/compare', getCompare);
router.get('/expenses', getExpenses);
router.get('/clients', getClients);
router.get('/clients/overview', getClientsOverview);
router.get('/clients/zones', getClientsZones);
router.get('/clients/groups', getClientsGroups);
router.get('/clients/campaigns', getClientsCampaigns);
router.get('/cash', getCash);
router.get('/pending', getPending);

module.exports = router;