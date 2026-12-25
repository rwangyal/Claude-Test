import { Response } from 'express';
import { AuthRequest } from '../types';
import bookingService from '../services/bookingService';
import { asyncHandler, UnauthorizedError } from '../middleware/errorHandler';
import logger from '../utils/logger';

const currentUserId = (req: AuthRequest): string => {
  if (!req.user) throw new UnauthorizedError('Not authenticated');
  return req.user.user_id;
};

export const quote = asyncHandler(async (req: AuthRequest, res: Response) => {
  const result = await bookingService.quote(req.body.shipments);

  res.json({ success: true, data: { quote: result } });
});

export const createBooking = asyncHandler(async (req: AuthRequest, res: Response) => {
  const booking = await bookingService.createBooking(currentUserId(req), req.body);

  logger.info('Booking created:', { booking_id: booking.booking_id });

  res.status(201).json({ success: true, data: { booking }, message: 'Booking confirmed' });
});

export const listBookings = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { data, pagination } = await bookingService.listBookings(
    currentUserId(req),
    req.query as any // converted and checked by validateQuery
  );

  res.json({ success: true, data: { bookings: data, pagination } });
});

export const getBooking = asyncHandler(async (req: AuthRequest, res: Response) => {
  const booking = await bookingService.getBooking(currentUserId(req), req.params.bookingId);

  res.json({ success: true, data: { booking } });
});

export const cancelBooking = asyncHandler(async (req: AuthRequest, res: Response) => {
  const booking = await bookingService.cancelBooking(
    currentUserId(req),
    req.params.bookingId,
    req.body
  );

  logger.info('Booking cancelled:', {
    booking_id: booking.booking_id,
    cancellation_fee: booking.cancellation_fee,
  });

  res.json({ success: true, data: { booking }, message: 'Booking cancelled' });
});
