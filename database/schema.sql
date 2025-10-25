-- JFK CSF/CES Shuttle Booking Platform Database Schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- USERS AND AUTHENTICATION
-- =============================================

CREATE TYPE user_role AS ENUM ('customer', 'driver', 'operations', 'admin');
CREATE TYPE user_status AS ENUM ('active', 'suspended', 'inactive');

CREATE TABLE users (
    user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL,
    company_id UUID,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(20),
    status user_status DEFAULT 'active',
    email_verified BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_company ON users(company_id);
CREATE INDEX idx_users_role ON users(role);

CREATE TABLE refresh_tokens (
    token_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token VARCHAR(500) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    revoked BOOLEAN DEFAULT false
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_token ON refresh_tokens(token);

-- =============================================
-- COMPANIES
-- =============================================

CREATE TYPE payment_terms AS ENUM ('prepaid', 'net15', 'net30');
CREATE TYPE company_status AS ENUM ('active', 'suspended', 'inactive');

CREATE TABLE companies (
    company_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    billing_address TEXT,
    city VARCHAR(100),
    state VARCHAR(50),
    zip_code VARCHAR(20),
    country VARCHAR(50) DEFAULT 'USA',
    tax_id VARCHAR(50),
    payment_terms payment_terms DEFAULT 'prepaid',
    account_balance DECIMAL(10, 2) DEFAULT 0.00,
    credit_limit DECIMAL(10, 2) DEFAULT 0.00,
    status company_status DEFAULT 'active',
    primary_contact_name VARCHAR(100),
    primary_contact_email VARCHAR(255),
    primary_contact_phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_companies_name ON companies(name);

-- =============================================
-- LOCATIONS
-- =============================================

CREATE TYPE location_type AS ENUM ('csf', 'ces', 'warehouse', 'other');

CREATE TABLE locations (
    location_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type location_type NOT NULL,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50),
    address TEXT NOT NULL,
    city VARCHAR(100),
    state VARCHAR(50),
    zip_code VARCHAR(20),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    contact_name VARCHAR(100),
    contact_phone VARCHAR(20),
    contact_email VARCHAR(255),
    operating_hours TEXT,
    special_instructions TEXT,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_locations_type ON locations(type);
CREATE INDEX idx_locations_code ON locations(code);

-- =============================================
-- VEHICLES AND DRIVERS
-- =============================================

CREATE TYPE vehicle_type AS ENUM ('van', 'truck', 'other');
CREATE TYPE vehicle_status AS ENUM ('active', 'maintenance', 'inactive');

CREATE TABLE vehicles (
    vehicle_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    license_plate VARCHAR(20) UNIQUE NOT NULL,
    make VARCHAR(50),
    model VARCHAR(50),
    year INTEGER,
    type vehicle_type DEFAULT 'van',
    capacity_weight INTEGER NOT NULL, -- kg
    capacity_volume INTEGER NOT NULL, -- cubic meters
    status vehicle_status DEFAULT 'active',
    gps_device_id VARCHAR(100),
    last_location_lat DECIMAL(10, 8),
    last_location_lng DECIMAL(11, 8),
    last_location_update TIMESTAMP,
    maintenance_due_date DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_vehicles_status ON vehicles(status);
CREATE INDEX idx_vehicles_license ON vehicles(license_plate);

CREATE TYPE driver_status AS ENUM ('active', 'on_leave', 'inactive');

CREATE TABLE drivers (
    driver_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    license_number VARCHAR(50) NOT NULL,
    license_state VARCHAR(50),
    license_expiry DATE NOT NULL,
    tsa_certified BOOLEAN DEFAULT false,
    tsa_expiry DATE,
    rating DECIMAL(3, 2) DEFAULT 0.00,
    total_runs INTEGER DEFAULT 0,
    status driver_status DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_drivers_user ON drivers(user_id);
CREATE INDEX idx_drivers_status ON drivers(status);

-- =============================================
-- TIME SLOTS AND SCHEDULING
-- =============================================

CREATE TYPE slot_status AS ENUM ('open', 'limited', 'full', 'closed');

CREATE TABLE time_slots (
    slot_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    pickup_location_id UUID REFERENCES locations(location_id),
    delivery_location_id UUID REFERENCES locations(location_id),
    capacity_weight INTEGER NOT NULL,
    capacity_volume INTEGER NOT NULL,
    capacity_shipments INTEGER DEFAULT 5,
    booked_weight INTEGER DEFAULT 0,
    booked_volume INTEGER DEFAULT 0,
    booked_count INTEGER DEFAULT 0,
    status slot_status DEFAULT 'open',
    active BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_time_slots_date ON time_slots(date);
CREATE INDEX idx_time_slots_status ON time_slots(status);
CREATE UNIQUE INDEX idx_time_slots_datetime ON time_slots(date, start_time, pickup_location_id);

-- =============================================
-- BOOKINGS AND SHIPMENTS
-- =============================================

CREATE TYPE booking_status AS ENUM ('pending', 'confirmed', 'assigned', 'in_progress', 'completed', 'cancelled');
CREATE TYPE payment_status AS ENUM ('unpaid', 'partial', 'paid', 'refunded');

CREATE TABLE bookings (
    booking_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_number VARCHAR(50) UNIQUE NOT NULL,
    user_id UUID NOT NULL REFERENCES users(user_id),
    company_id UUID REFERENCES companies(company_id),
    slot_id UUID REFERENCES time_slots(slot_id),
    status booking_status DEFAULT 'pending',

    -- Pickup details
    pickup_location_id UUID NOT NULL REFERENCES locations(location_id),
    pickup_contact_name VARCHAR(100),
    pickup_contact_phone VARCHAR(20),
    pickup_notes TEXT,

    -- Delivery details
    delivery_location_id UUID NOT NULL REFERENCES locations(location_id),
    delivery_contact_name VARCHAR(100),
    delivery_contact_phone VARCHAR(20),
    delivery_notes TEXT,

    -- Cargo details
    total_weight DECIMAL(10, 2) NOT NULL,
    total_volume DECIMAL(10, 2) NOT NULL,
    shipment_count INTEGER DEFAULT 1,

    -- Pricing
    subtotal DECIMAL(10, 2) NOT NULL,
    discount_amount DECIMAL(10, 2) DEFAULT 0.00,
    tax_amount DECIMAL(10, 2) DEFAULT 0.00,
    total_amount DECIMAL(10, 2) NOT NULL,
    payment_status payment_status DEFAULT 'unpaid',

    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMP,
    cancelled_at TIMESTAMP,
    completed_at TIMESTAMP,

    -- Cancellation
    cancellation_reason TEXT,
    cancellation_fee DECIMAL(10, 2) DEFAULT 0.00,
    refund_amount DECIMAL(10, 2) DEFAULT 0.00,

    -- Feedback
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    reviewed_at TIMESTAMP
);

CREATE INDEX idx_bookings_user ON bookings(user_id);
CREATE INDEX idx_bookings_company ON bookings(company_id);
CREATE INDEX idx_bookings_slot ON bookings(slot_id);
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_number ON bookings(booking_number);
CREATE INDEX idx_bookings_created ON bookings(created_at);

CREATE TABLE shipments (
    shipment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    awb_number VARCHAR(50),
    pieces INTEGER NOT NULL DEFAULT 1,
    weight DECIMAL(10, 2) NOT NULL,
    volume DECIMAL(10, 2) NOT NULL,
    commodity_type VARCHAR(100),
    commodity_description TEXT,
    special_instructions TEXT,
    hazmat BOOLEAN DEFAULT false,
    temperature_controlled BOOLEAN DEFAULT false,
    fragile BOOLEAN DEFAULT false,
    declared_value DECIMAL(10, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_shipments_booking ON shipments(booking_id);
CREATE INDEX idx_shipments_awb ON shipments(awb_number);

-- =============================================
-- ASSIGNMENTS AND ROUTES
-- =============================================

CREATE TYPE assignment_status AS ENUM (
    'pending',
    'en_route_pickup',
    'picked_up',
    'en_route_delivery',
    'delivered',
    'completed'
);

CREATE TABLE assignments (
    assignment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES vehicles(vehicle_id),
    driver_id UUID REFERENCES drivers(driver_id),

    route_order INTEGER,
    status assignment_status DEFAULT 'pending',

    -- Timing
    estimated_pickup_time TIMESTAMP,
    actual_pickup_time TIMESTAMP,
    estimated_delivery_time TIMESTAMP,
    actual_delivery_time TIMESTAMP,

    -- ePOD
    epod_signature_url VARCHAR(500),
    epod_photo_url VARCHAR(500),
    epod_notes TEXT,
    epod_timestamp TIMESTAMP,
    epod_recipient_name VARCHAR(100),

    -- Distance and duration
    distance_km DECIMAL(10, 2),
    duration_minutes INTEGER,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_assignments_booking ON assignments(booking_id);
CREATE INDEX idx_assignments_vehicle ON assignments(vehicle_id);
CREATE INDEX idx_assignments_driver ON assignments(driver_id);
CREATE INDEX idx_assignments_status ON assignments(status);

-- =============================================
-- TRACKING
-- =============================================

CREATE TYPE tracking_event_type AS ENUM (
    'booked',
    'confirmed',
    'assigned',
    'en_route_pickup',
    'picked_up',
    'in_transit',
    'en_route_delivery',
    'delivered',
    'completed',
    'cancelled',
    'delayed',
    'issue_reported'
);

CREATE TABLE tracking_events (
    event_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
    assignment_id UUID REFERENCES assignments(assignment_id),
    event_type tracking_event_type NOT NULL,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    notes TEXT,
    metadata JSONB,
    created_by UUID REFERENCES users(user_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_tracking_booking ON tracking_events(booking_id);
CREATE INDEX idx_tracking_type ON tracking_events(event_type);
CREATE INDEX idx_tracking_created ON tracking_events(created_at);

-- =============================================
-- INVOICES AND TRANSACTIONS
-- =============================================

CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid', 'overdue', 'cancelled');

CREATE TABLE invoices (
    invoice_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    booking_id UUID REFERENCES bookings(booking_id),
    company_id UUID NOT NULL REFERENCES companies(company_id),

    amount DECIMAL(10, 2) NOT NULL,
    tax_amount DECIMAL(10, 2) DEFAULT 0.00,
    discount_amount DECIMAL(10, 2) DEFAULT 0.00,
    total_amount DECIMAL(10, 2) NOT NULL,

    status invoice_status DEFAULT 'draft',
    due_date DATE,
    paid_at TIMESTAMP,
    payment_method VARCHAR(50),

    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_invoices_company ON invoices(company_id);
CREATE INDEX idx_invoices_booking ON invoices(booking_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_number ON invoices(invoice_number);

CREATE TYPE transaction_type AS ENUM ('charge', 'payment', 'refund', 'fee', 'adjustment');
CREATE TYPE transaction_status AS ENUM ('pending', 'completed', 'failed', 'refunded');

CREATE TABLE transactions (
    transaction_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID REFERENCES invoices(invoice_id),
    booking_id UUID REFERENCES bookings(booking_id),
    company_id UUID REFERENCES companies(company_id),

    amount DECIMAL(10, 2) NOT NULL,
    type transaction_type NOT NULL,
    payment_method VARCHAR(50),

    stripe_payment_id VARCHAR(100),
    stripe_charge_id VARCHAR(100),

    status transaction_status DEFAULT 'pending',
    error_message TEXT,

    notes TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_transactions_invoice ON transactions(invoice_id);
CREATE INDEX idx_transactions_booking ON transactions(booking_id);
CREATE INDEX idx_transactions_company ON transactions(company_id);
CREATE INDEX idx_transactions_status ON transactions(status);

-- =============================================
-- NOTIFICATIONS
-- =============================================

CREATE TYPE notification_type AS ENUM (
    'booking_confirmed',
    'pickup_reminder',
    'driver_en_route',
    'picked_up',
    'delivered',
    'cancelled',
    'payment_due',
    'payment_received',
    'review_request',
    'system_alert'
);

CREATE TYPE notification_channel AS ENUM ('email', 'sms', 'push', 'in_app');
CREATE TYPE notification_status AS ENUM ('pending', 'sent', 'delivered', 'failed', 'read');

CREATE TABLE notifications (
    notification_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id),
    booking_id UUID REFERENCES bookings(booking_id),

    type notification_type NOT NULL,
    channel notification_channel NOT NULL,
    status notification_status DEFAULT 'pending',

    subject VARCHAR(255),
    message TEXT NOT NULL,

    sent_at TIMESTAMP,
    delivered_at TIMESTAMP,
    read_at TIMESTAMP,

    error_message TEXT,
    metadata JSONB,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_booking ON notifications(booking_id);
CREATE INDEX idx_notifications_status ON notifications(status);
CREATE INDEX idx_notifications_type ON notifications(type);

-- =============================================
-- SETTINGS AND CONFIGURATION
-- =============================================

CREATE TABLE settings (
    setting_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key VARCHAR(100) UNIQUE NOT NULL,
    value TEXT NOT NULL,
    type VARCHAR(50) DEFAULT 'string',
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID REFERENCES users(user_id)
);

CREATE TABLE pricing_rules (
    rule_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,

    min_weight DECIMAL(10, 2),
    max_weight DECIMAL(10, 2),
    min_volume DECIMAL(10, 2),
    max_volume DECIMAL(10, 2),

    base_price DECIMAL(10, 2) NOT NULL,
    per_kg_price DECIMAL(10, 2) DEFAULT 0.00,
    per_cubic_meter_price DECIMAL(10, 2) DEFAULT 0.00,

    multi_shipment_discount_percent DECIMAL(5, 2) DEFAULT 0.00,

    active BOOLEAN DEFAULT true,
    priority INTEGER DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- AUDIT LOG
-- =============================================

CREATE TABLE audit_log (
    log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(user_id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_user ON audit_log(user_id);
CREATE INDEX idx_audit_entity ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_created ON audit_log(created_at);

-- =============================================
-- FUNCTIONS AND TRIGGERS
-- =============================================

-- Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply updated_at trigger to relevant tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_companies_updated_at BEFORE UPDATE ON companies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_locations_updated_at BEFORE UPDATE ON locations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vehicles_updated_at BEFORE UPDATE ON vehicles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_drivers_updated_at BEFORE UPDATE ON drivers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_time_slots_updated_at BEFORE UPDATE ON time_slots
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_shipments_updated_at BEFORE UPDATE ON shipments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Generate booking number
CREATE OR REPLACE FUNCTION generate_booking_number()
RETURNS TRIGGER AS $$
BEGIN
    NEW.booking_number := 'BK-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' ||
                          LPAD(NEXTVAL('booking_number_seq')::TEXT, 4, '0');
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE SEQUENCE booking_number_seq;

CREATE TRIGGER set_booking_number BEFORE INSERT ON bookings
    FOR EACH ROW EXECUTE FUNCTION generate_booking_number();

-- Generate invoice number
CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TRIGGER AS $$
BEGIN
    NEW.invoice_number := 'INV-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' ||
                          LPAD(NEXTVAL('invoice_number_seq')::TEXT, 4, '0');
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE SEQUENCE invoice_number_seq;

CREATE TRIGGER set_invoice_number BEFORE INSERT ON invoices
    FOR EACH ROW EXECUTE FUNCTION generate_invoice_number();

-- Update time slot status based on capacity
CREATE OR REPLACE FUNCTION update_slot_status()
RETURNS TRIGGER AS $$
DECLARE
    utilization_percent DECIMAL;
BEGIN
    utilization_percent := (NEW.booked_count::DECIMAL / NEW.capacity_shipments::DECIMAL) * 100;

    IF utilization_percent >= 100 THEN
        NEW.status := 'full';
    ELSIF utilization_percent >= 80 THEN
        NEW.status := 'limited';
    ELSE
        NEW.status := 'open';
    END IF;

    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_slot_status_trigger BEFORE UPDATE ON time_slots
    FOR EACH ROW EXECUTE FUNCTION update_slot_status();

-- =============================================
-- VIEWS FOR REPORTING
-- =============================================

-- Daily schedule view
CREATE VIEW daily_schedule AS
SELECT
    ts.slot_id,
    ts.date,
    ts.start_time,
    ts.end_time,
    ts.status as slot_status,
    ts.booked_count,
    ts.capacity_shipments,
    b.booking_id,
    b.booking_number,
    b.status as booking_status,
    b.total_weight,
    b.total_volume,
    c.name as company_name,
    u.first_name || ' ' || u.last_name as customer_name,
    v.license_plate as vehicle,
    d_user.first_name || ' ' || d_user.last_name as driver_name
FROM time_slots ts
LEFT JOIN bookings b ON b.slot_id = ts.slot_id AND b.status NOT IN ('cancelled')
LEFT JOIN companies c ON b.company_id = c.company_id
LEFT JOIN users u ON b.user_id = u.user_id
LEFT JOIN assignments a ON a.booking_id = b.booking_id
LEFT JOIN vehicles v ON a.vehicle_id = v.vehicle_id
LEFT JOIN drivers d ON a.driver_id = d.driver_id
LEFT JOIN users d_user ON d.user_id = d_user.user_id
ORDER BY ts.date, ts.start_time, a.route_order;

-- Revenue summary view
CREATE VIEW revenue_summary AS
SELECT
    DATE_TRUNC('day', b.created_at) as date,
    COUNT(b.booking_id) as booking_count,
    SUM(b.total_amount) as total_revenue,
    AVG(b.total_amount) as avg_booking_value,
    SUM(CASE WHEN b.status = 'completed' THEN b.total_amount ELSE 0 END) as completed_revenue
FROM bookings b
WHERE b.status != 'cancelled'
GROUP BY DATE_TRUNC('day', b.created_at);

-- =============================================
-- INITIAL DATA
-- =============================================

-- Insert default settings
INSERT INTO settings (key, value, type, description) VALUES
('min_booking_lead_hours', '2', 'number', 'Minimum hours before pickup that booking is allowed'),
('max_booking_advance_days', '30', 'number', 'Maximum days in advance bookings can be made'),
('cancellation_notice_hours', '10', 'number', 'Hours notice required for free cancellation'),
('cancellation_fee_percent', '50', 'number', 'Percentage fee for late cancellation'),
('max_shipments_per_booking', '5', 'number', 'Maximum shipments allowed per booking'),
('multi_shipment_discount_percent', '5', 'number', 'Discount for 3+ shipments'),
('tax_rate_percent', '8.875', 'number', 'Sales tax rate (NYC)'),
('default_van_capacity_weight', '1000', 'number', 'Default van capacity in kg'),
('default_van_capacity_volume', '15', 'number', 'Default van capacity in cubic meters');

-- Insert default pricing rules
INSERT INTO pricing_rules (name, description, min_weight, max_weight, base_price, active, priority) VALUES
('Small Shipment', '0-100 kg', 0, 100, 85.00, true, 1),
('Medium Shipment', '101-500 kg', 101, 500, 100.00, true, 2),
('Large Shipment', '501+ kg', 501, 999999, 125.00, true, 3);

-- Insert default CSF and CES locations
INSERT INTO locations (type, name, code, address, city, state, zip_code, latitude, longitude) VALUES
('csf', 'JFK Cargo Screening Facility - Building 14', 'JFK-CSF-B14', 'Building 14, JFK Airport', 'Jamaica', 'NY', '11430', 40.6413, -73.7781),
('csf', 'JFK Cargo Screening Facility - Building 80', 'JFK-CSF-B80', 'Building 80, JFK Airport', 'Jamaica', 'NY', '11430', 40.6437, -73.7764),
('ces', 'JFK Customs Examination Station', 'JFK-CES-MAIN', 'Building 77, JFK Airport', 'Jamaica', 'NY', '11430', 40.6447, -73.7756);

COMMIT;
