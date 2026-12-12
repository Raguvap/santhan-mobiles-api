function redactMongoUri(value = '') {
  return value.replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, (uri) => {
    const schemeEnd = uri.indexOf('//') + 2;
    const at = uri.indexOf('@', schemeEnd);
    return at === -1
      ? `${uri.slice(0, schemeEnd)}[REDACTED]`
      : `${uri.slice(0, schemeEnd)}[REDACTED]${uri.slice(at)}`;
  });
}

function isDatabaseAvailabilityError(error) {
  return [
    'MongooseServerSelectionError',
    'MongoServerSelectionError',
    'MongoNetworkError',
    'MongoNetworkTimeoutError',
    'MongoTimeoutError',
  ].includes(error.name)
    || /MONGODB_URI is not configured|server selection timed out|connection timed out|ECONNREFUSED|ENOTFOUND/i.test(error.message || '');
}

export default function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.name === 'MulterError') return res.status(400).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 5 MB or smaller.' : 'The uploaded images could not be accepted.' });
  if (error.message?.startsWith('Only JPG, PNG and WebP')) return res.status(400).json({ message: error.message });
  if (error.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(error.errors).map((item) => item.message).join('. ') });
  }
  if (error.code === 11000) return res.status(409).json({ message: 'A record with that value already exists.' });
  if (error.name === 'CastError') return res.status(400).json({ message: 'The requested record ID is invalid.' });

  const isDatabaseHealthCheck = req.path === '/api/health/db';
  const databaseUnavailable = isDatabaseHealthCheck || isDatabaseAvailabilityError(error);
  const status = databaseUnavailable ? 503 : (Number.isInteger(error.status) ? error.status : 500);
  const message = databaseUnavailable
    ? 'The database is temporarily unavailable.'
    : (status >= 500 ? 'An unexpected server error occurred.' : error.message);
  const safeDetails = {
    method: req.method,
    path: req.path,
    status,
    name: error.name,
    code: error.code,
    message: redactMongoUri(error.message || 'Unknown error'),
    stack: redactMongoUri(error.stack || ''),
  };
  if (status >= 500) console.error('API request failed:', safeDetails);
  else console.warn('API request rejected:', safeDetails);

  if (isDatabaseHealthCheck && databaseUnavailable) {
    return res.status(status).json({ status: 'error', database: 'unavailable', message });
  }
  return res.status(status).json({ message });
}
