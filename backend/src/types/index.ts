import { Request } from 'express';

export enum UserRole {
  CUSTOMER = 'customer',
  DRIVER = 'driver',
  OPERATIONS = 'operations',
  ADMIN = 'admin',
}

export enum UserStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  INACTIVE = 'inactive',
}

export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum PaymentStatus {
  UNPAID = 'unpaid',
  PARTIAL = 'partial',
  PAID = 'paid',
  REFUNDED = 'refunded',
}

export enum AssignmentStatus {
  PENDING = 'pending',
  EN_ROUTE_PICKUP = 'en_route_pickup',
  PICKED_UP = 'picked_up',
  EN_ROUTE_DELIVERY = 'en_route_delivery',
  DELIVERED = 'delivered',
  COMPLETED = 'completed',
}

export enum SlotStatus {
  OPEN = 'open',
  LIMITED = 'limited',
  FULL = 'full',
  CLOSED = 'closed',
}

export enum NotificationType {
  BOOKING_CONFIRMED = 'booking_confirmed',
  PICKUP_REMINDER = 'pickup_reminder',
  DRIVER_EN_ROUTE = 'driver_en_route',
  PICKED_UP = 'picked_up',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
  PAYMENT_DUE = 'payment_due',
  PAYMENT_RECEIVED = 'payment_received',
  REVIEW_REQUEST = 'review_request',
  SYSTEM_ALERT = 'system_alert',
}

export enum NotificationChannel {
  EMAIL = 'email',
  SMS = 'sms',
  PUSH = 'push',
  IN_APP = 'in_app',
}

export interface User {
  user_id: string;
  email: string;
  password_hash: string;
  role: UserRole;
  company_id?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  status: UserStatus;
  email_verified: boolean;
  created_at: Date;
  updated_at: Date;
  last_login?: Date;
}

export interface Company {
  company_id: string;
  name: string;
  legal_name?: string;
  billing_address?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  country: string;
  tax_id?: string;
  payment_terms: string;
  account_balance: number;
  credit_limit: number;
  status: string;
  created_at: Date;
  updated_at: Date;
}

export interface Location {
  location_id: string;
  type: string;
  name: string;
  code?: string;
  address: string;
  city?: string;
  state?: string;
  zip_code?: string;
  latitude?: number;
  longitude?: number;
  contact_name?: string;
  contact_phone?: string;
  contact_email?: string;
  operating_hours?: string;
  special_instructions?: string;
  active: boolean;
}

export interface TimeSlot {
  slot_id: string;
  date: Date;
  start_time: string;
  end_time: string;
  pickup_location_id?: string;
  delivery_location_id?: string;
  capacity_weight: number;
  capacity_volume: number;
  capacity_shipments: number;
  booked_weight: number;
  booked_volume: number;
  booked_count: number;
  status: SlotStatus;
  active: boolean;
}

export interface Booking {
  booking_id: string;
  booking_number: string;
  user_id: string;
  company_id?: string;
  slot_id?: string;
  status: BookingStatus;
  pickup_location_id: string;
  pickup_contact_name?: string;
  pickup_contact_phone?: string;
  pickup_notes?: string;
  delivery_location_id: string;
  delivery_contact_name?: string;
  delivery_contact_phone?: string;
  delivery_notes?: string;
  total_weight: number;
  total_volume: number;
  shipment_count: number;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  payment_status: PaymentStatus;
  created_at: Date;
  updated_at: Date;
  confirmed_at?: Date;
  cancelled_at?: Date;
  completed_at?: Date;
  cancellation_reason?: string;
  cancellation_fee: number;
  refund_amount: number;
  rating?: number;
  review_text?: string;
  reviewed_at?: Date;
}

export interface Shipment {
  shipment_id: string;
  booking_id: string;
  awb_number?: string;
  pieces: number;
  weight: number;
  volume: number;
  commodity_type?: string;
  commodity_description?: string;
  special_instructions?: string;
  hazmat: boolean;
  temperature_controlled: boolean;
  fragile: boolean;
  declared_value?: number;
}

export interface AuthRequest extends Request {
  user?: {
    user_id: string;
    email: string;
    role: UserRole;
    company_id?: string;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  errors?: Record<string, string>;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
