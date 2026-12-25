import { Router } from 'express';
import Joi from 'joi';
import * as slotController from '../controllers/slotController';
import { authenticate } from '../middleware/auth';
import { validateQuery } from '../middleware/validation';

const router = Router();

// Kept as text: a JavaScript Date would shift the day between time zones.
const day = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((value: string, helpers) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    const valid = !isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
    return valid ? value : helpers.error('any.invalid');
  });

const listSchema = Joi.object({
  from: day.optional(),
  to: day.optional(),
});

router.get('/', authenticate, validateQuery(listSchema), slotController.listSlots);

export default router;
