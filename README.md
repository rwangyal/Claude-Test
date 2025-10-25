# JFK CSF/CES Shuttle Booking & Tracking Platform

A comprehensive logistics booking and tracking application for WFS shuttle service operating between the Cargo Screening Facility (CSF) and Customs Inspection (CES) at JFK Airport.

## Project Overview

This platform enables freight forwarders to book scheduled shuttle pickups, track shipments in real-time, and allows WFS operations to manage routes, capacity, and performance metrics.

## Tech Stack

### Frontend
- React 18 + TypeScript
- Vite (build tool)
- Tailwind CSS + shadcn/ui
- React Router v6
- Redux Toolkit (state management)
- React Hook Form + Zod (forms & validation)
- Google Maps API (tracking & routing)
- PWA support

### Backend
- Node.js + Express + TypeScript
- PostgreSQL (primary database)
- Redis (caching & real-time)
- JWT authentication
- Prisma ORM
- Swagger/OpenAPI docs

### Infrastructure
- Docker + Docker Compose
- GitHub Actions (CI/CD)
- AWS deployment ready

### Third-Party Integrations
- Stripe (payments)
- Twilio (SMS)
- SendGrid (email)
- AWS S3 (file storage)

## Project Structure

```
├── frontend/           # React frontend application
├── backend/            # Node.js API server
├── database/           # Database schemas and migrations
├── docs/               # Documentation
└── docker-compose.yml  # Docker orchestration
```

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Redis 7+
- Docker & Docker Compose (optional)

### Installation

1. Clone the repository
```bash
git clone <repository-url>
cd Claude-Test
```

2. Install dependencies
```bash
# Install frontend dependencies
cd frontend
npm install

# Install backend dependencies
cd ../backend
npm install
```

3. Set up environment variables
```bash
# Copy example env files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

4. Set up database
```bash
cd backend
npm run db:migrate
npm run db:seed
```

5. Start development servers
```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

### Using Docker

```bash
docker-compose up -d
```

## Features

### Customer Portal
- Browse and book scheduled pickup time slots
- Multi-shipment consolidation
- Real-time shipment tracking
- Booking history and reports
- Rate and review service

### Operations Dashboard
- Daily schedule management
- Vehicle and route assignment
- Capacity monitoring
- Analytics and reporting
- Customer management

### Driver Mobile App
- Daily assignment view
- Turn-by-turn navigation
- Digital proof of delivery (ePOD)
- Photo and signature capture
- Real-time status updates

### Key Capabilities
- Real-time GPS tracking
- Automated route optimization
- Smart cancellation management (10-hour policy)
- Integrated payment processing
- Multi-channel notifications (Email, SMS, Push)
- Comprehensive analytics

## API Documentation

API documentation is available at `/api/docs` when running the backend server.

## Testing

```bash
# Run unit tests
npm test

# Run integration tests
npm run test:integration

# Run E2E tests
npm run test:e2e
```

## Deployment

See [DEPLOYMENT.md](docs/DEPLOYMENT.md) for detailed deployment instructions.

## Contributing

See [CONTRIBUTING.md](docs/CONTRIBUTING.md) for contribution guidelines.

## License

Proprietary - WFS (Worldwide Flight Services)

## Support

For support inquiries:
- Email: support@wfs-shuttle.com
- Documentation: [docs/](docs/)

## Roadmap

### Phase 1 (Current) - JFK Launch
- Core booking and tracking platform
- Customer, operations, and driver portals
- Real-time GPS tracking
- Payment processing

### Phase 2 - Multi-Airport Expansion
- EWR airport support
- Regional route coverage
- Enhanced analytics

### Phase 3 - Marketplace Platform
- Partner trucker integration
- Dynamic pricing
- White-label solution
