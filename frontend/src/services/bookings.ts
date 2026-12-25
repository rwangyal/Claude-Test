import axios from 'axios';
import api from './api';
import { ApiResponse, Booking, CreateBookingInput, Pagination, Quote, ShipmentInput, TimeSlot } from '@/types';

const unwrap = <T>(response: ApiResponse<T>): T => {
  if (!response.success || response.data === undefined) {
    throw new Error(response.error || 'Unexpected response from the server');
  }
  return response.data;
};

export const errorMessage = (error: unknown): string => {
  if (axios.isAxiosError<ApiResponse>(error)) {
    const body = error.response?.data;
    const details = Object.values(body?.errors ?? {}).join(', ');
    return details || body?.error || 'Could not reach the server. Please try again.';
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
};

export const fetchSlots = async (): Promise<TimeSlot[]> =>
  unwrap<{ slots: TimeSlot[] }>(await api.get('/slots')).slots;

export const fetchQuote = async (shipments: ShipmentInput[]): Promise<Quote> =>
  unwrap<{ quote: Quote }>(await api.post('/bookings/quote', { shipments })).quote;

export const createBooking = async (input: CreateBookingInput): Promise<Booking> =>
  unwrap<{ booking: Booking }>(await api.post('/bookings', input)).booking;

export const fetchBookings = async (params: {
  page: number;
  status?: string;
}): Promise<{ bookings: Booking[]; pagination: Pagination }> =>
  unwrap<{ bookings: Booking[]; pagination: Pagination }>(await api.get('/bookings', { params }));

export const fetchBooking = async (id: string): Promise<Booking> =>
  unwrap<{ booking: Booking }>(await api.get(`/bookings/${id}`)).booking;

export const cancelBooking = async (
  id: string,
  input: { reason: string; accepted_fee: number }
): Promise<Booking> =>
  unwrap<{ booking: Booking }>(await api.post(`/bookings/${id}/cancel`, input)).booking;
