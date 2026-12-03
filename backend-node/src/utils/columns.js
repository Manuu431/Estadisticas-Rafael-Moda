const sources = {
  sales: 'v_sales',
  clients: 'clients',
  brands: 'brands',
  families: 'families',
  products: 'products'
};

const allowedColumns = {
  // Las columnas de v_sales (db/schema.sql). client_id, kind, is_return y discount_pct son del esquema de la tienda.
  sales: ['id', 'ticket_id', 'sold_at', 'sale_date', 'client_id', 'product_id', 'product', 'color', 'section', 'brand', 'family', 'kind', 'family_category', 'size', 'units', 'is_return', 'unit_price', 'discount_pct', 'unit_cost', 'amount', 'cost', 'profit'],
  clients: ['id', 'name', 'postal_code', 'province', 'city'],
  brands: ['id', 'name'],
  families: ['id', 'name', 'kind', 'category'],
  // El color ya no es del producto: va en cada línea vendida (sale_lines.color).
  products: ['id', 'source_code', 'name', 'brand_id', 'family_id', 'section'],
  periods: ['id', 'period_type_id', 'start_date', 'end_date', 'expenses'],
  period_types: ['id', 'kind', 'name', 'start_day', 'start_month', 'end_day', 'end_month', 'first_year', 'repeats', 'last_year']
};

const searchColumns = {
  sales: ['product', 'color'],
  clients: ['name', 'postal_code']
};

const exactColumns = ['size', 'section', 'brand', 'family', 'color', 'province', 'city', 'kind', 'source_code'];

const orderBy = {
  clients: '`name`, `id`'
};

const numericColumns = ['id', 'ticket_id', 'client_id', 'product_id', 'is_return', 'discount_pct', 'brand_id', 'family_id', 'units', 'unit_price', 'unit_cost', 'amount', 'cost', 'profit', 'expenses', 'period_type_id', 'start_day', 'start_month', 'end_day', 'end_month', 'first_year', 'repeats', 'last_year', 'skipped'];

const filterColumns = (data, resource) => {
  const columns = allowedColumns[resource] || [];
  const filtered = {};
  for (const key in data) {
    const isPlain = data[key] === null || typeof data[key] !== 'object';
    if (key !== 'id' && columns.includes(key) && isPlain) filtered[key] = data[key];
  }
  return filtered;
};

const normalizeDecimalFields = (data, fields) => {
  const newData = { ...data };
  fields.forEach((field) => {
    if (newData[field] === '' || newData[field] === undefined || newData[field] === null) {
      newData[field] = 0;
    } else {
      newData[field] = parseFloat(newData[field]);
    }
  });
  return newData;
};

module.exports = { sources, allowedColumns, searchColumns, exactColumns, orderBy, numericColumns, filterColumns, normalizeDecimalFields };