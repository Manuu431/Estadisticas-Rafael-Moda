const express = require('express');
const { getAll } = require('../controllers/crudController');
const { getOptions, getPurchases, getProfile } = require('../controllers/clientsController');

const router = express.Router();
router.get('/', getAll('clients'));
router.get('/options', getOptions);
router.get('/purchases', getPurchases);
router.get('/:id/profile', getProfile);

module.exports = router;