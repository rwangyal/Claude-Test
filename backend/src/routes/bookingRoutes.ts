import { Router } from 'express';
import Joi from 'joi';
import * as bookingController from '../controllers/bookingController';
import { authenticate, authorize } from '../middleware/auth';
import { validate, validateParams, validateQuery } from '../middleware/validation';
import { BookingStatus, UserRole } from '../types';

const router = Router();

const text = (max: number) => Joi.string().trim().max(max).allow('').empty('');

// Stored with two decimals; anything finer is refused rather than silently rounded.
const quantity = (max: number) =>
  Joi.number()
    .positive()
    .max(max)
    .custom((value: number, helpers) =>
      Math.abs(value * 100 - Math.round(value * 100)) < 1e-6
        ? value
        : helpers.message({ custom: '{{#label}} can have at most 2 decimal places' })
    );

const shipmentSchema = Joi.object({
  awb_number: text(50),
  pieces: Joi.number().integer().min(1).max(100000).default(1),
  weight: quantity(100000).required(),
  volume: quantity(10000).required(),
  commodity_description: text(500),
  special_instructions: text(1000),
  hazmat: Joi.boolean().default(false),
  temperature_controlled: Joi.boolean().default(false),
  fragile: Joi.boolean().default(false),
});

// The real limit is the max_shipments_per_booking setting; this only bounds the request.
const shipments = Joi.array().items(shipmentSchema).min(1).max(100).required();

const quoteSchema = Joi.object({ shipments });

const createSchema = Joi.object({
  slot_id: Joi.string().uuid().required(),
  shipments,
  pickup_contact_name: text(100),
  pickup_contact_phone: text(20),
  pickup_notes: text(1000),
  delivery_contact_name: text(100),
  delivery_contact_phone: text(20),
  delivery_notes: text(1000),
  expected_total: Joi.number().min(0),
});

const listSchema = Joi.object({
  page: Joi.number().integer().min(1).max(100000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  status: Joi.string().valid(...Object.values(BookingStatus)),
});

const cancelSchema = Joi.object({
  reason: text(500),
  accepted_fee: Joi.number().min(0).default(0),
});

const idSchema = Joi.object({ bookingId: Joi.string().uuid().required() });

router.use(authenticate, authorize(UserRole.CUSTOMER));

router.post('/quote', validate(quoteSchema), bookingController.quote);
router.post('/', validate(createSchema), bookingController.createBooking);
router.get('/', validateQuery(listSchema), bookingController.listBookings);
router.get('/:bookingId', validateParams(idSchema), bookingController.getBooking);
router.post(
  '/:bookingId/cancel',
  validateParams(idSchema),
  validate(cancelSchema),
  bookingController.cancelBooking
);

export default router;
