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

export interface TimeSlot {
  slot_id: string;
  date: string;
  start_time: string;
  end_time: string;
  capacity_shipments: number;
  booked_count: number;
  status: SlotStatus;
}

export interface Booking {
  booking_id: string;
  booking_number: string;
  status: BookingStatus;
  slot_id?: string;
  pickup_location_id: string;
  delivery_location_id: string;
  total_weight: number;
  total_volume: number;
  shipment_count: number;
  total_amount: number;
  payment_status: string;
  created_at: string;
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
