export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function isUniqueViolation(error) {
  return Boolean(error && (error.code === '23505' || /duplicate key/i.test(error.message || '')));
}

export function isForeignKeyViolation(error) {
  return Boolean(error && (error.code === '23503' || /foreign key/i.test(error.message || '')));
}
