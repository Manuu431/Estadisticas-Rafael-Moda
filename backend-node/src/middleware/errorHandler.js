// Los errores de mysql2 llevan en `err.sql` (y a veces en el mensaje) la consulta con los valores ya puestos, y esos
// valores pueden ser datos de clientes (un nombre buscado, una ciudad). Por eso de un error de la base de datos solo
// se escribe en el log el código, que basta para saber qué falló. Al navegador nunca le llega el detalle.
const isDatabaseError = (err) => typeof err?.sql === 'string' || typeof err?.sqlMessage === 'string';

const errorHandler = (err, req, res, _next) => {
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'Bad request' });
  if (isDatabaseError(err)) console.error(`Database error ${err.code} (${err.errno}, ${err.sqlState})`);
  else console.error(err);
  res.status(500).json({ error: 'Server error' });
};

module.exports = errorHandler;
