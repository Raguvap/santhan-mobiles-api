import { validationResult } from 'express-validator';
import HttpError from '../utils/HttpError.js';

export default function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const message = result.array({ onlyFirstError: true }).map((issue) => `${issue.path}: ${issue.msg}`).join('. ');
    return next(new HttpError(400, message));
  }
  next();
}
