export enum UserRole {
  CUSTOMER = 'customer',
  DRIVER = 'driver',
  OPERATIONS = 'operations',
  ADMIN = 'admin',
}

export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum SlotStatus {
  OPEN = 'open',
  LIMITED = 'limited',
  FULL = 'full',
  CLOSED = 'closed',
}

export interface User {
  user_id: string;
  email: string;
  role: UserRole;
  company_id?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  status: string;
  email_verified: boolean;
  created_at: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthState {
  user: User | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  loading: boolean;
}

export interface SlotLocation {
  location_id: string;
  name: string;
  code: string | null;
}

export interface TimeSlot {
  slot_id: string;
  date: string;
  start_time: string;
  end_time: string;
  starts_at: string;
  pickup_location: SlotLocation;
  delivery_location: SlotLocation;
  remaining_weight: number;
  remaining_volume: number;
  remaining_shipments: number;
  available: boolean;
}

export interface ShipmentInput {
  awb_number?: string;
  pieces: number;
  weight: number;
  volume: number;
  commodity_description?: string;
  hazmat: boolean;
  temperature_controlled: boolean;
  fragile: boolean;
}

export interface Shipment extends Omit<ShipmentInput, 'awb_number' | 'commodity_description'> {
  shipment_id: string;
  awb_number: string | null;
  commodity_description: string | null;
}

export interface Quote {
  lines: { rule: string; weight: number; volume: number; amount: number }[];
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  tax_rate_percent: number;
  tax_amount: number;
  total_amount: number;
}

export interface CreateBookingInput {
  slot_id: string;
  shipments: ShipmentInput[];
  pickup_contact_name?: string;
  pickup_contact_phone?: string;
  pickup_notes?: string;
  delivery_contact_name?: string;
  delivery_contact_phone?: string;
  delivery_notes?: string;
  expected_total: number;
}

export interface Booking {
  booking_id: string;
  booking_number: string;
  status: BookingStatus;
  slot_date: string | null;
  slot_start_time: string | null;
  slot_end_time: string | null;
  pickup_location_name: string;
  pickup_contact_name: string | null;
  pickup_contact_phone: string | null;
  pickup_notes: string | null;
  delivery_location_name: string;
  delivery_contact_name: string | null;
  delivery_contact_phone: string | null;
  delivery_notes: string | null;
  total_weight: number;
  total_volume: number;
  shipment_count: number;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  payment_status: string;
  created_at: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  cancellation_fee: number;
  cancellation: { allowed: boolean; fee: number; free_until: string | null };
  shipments?: Shipment[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Location {
  location_id: string;
  type: string;
  name: string;
  code?: string;
  address: string;
  city?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  errors?: Record<string, string>;
}
