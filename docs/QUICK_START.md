# Quick Start Guide

## Get Up and Running in 5 Minutes

### 1. Prerequisites Check

Make sure you have installed:
- Docker Desktop (recommended) OR
- Node.js 18+, PostgreSQL 14+, Redis 7+

### 2. Clone and Setup

```bash
cd Claude-Test

# Copy environment files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 3. Start with Docker (Easiest)

```bash
# Start all services
docker-compose up -d

# Wait 30 seconds for services to initialize

# Initialize database
docker exec -i wfs-shuttle-db psql -U wfs_user -d wfs_shuttle < database/schema.sql

# Create sample time slots for the next 14 days
(cd backend && npm install && npm run db:seed)

# Check if services are running
docker-compose ps
```

### 4. Access the Application

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000/api
- **Health Check**: http://localhost:3000/health

### 5. Create Your First Account

1. Go to http://localhost:5173/register
2. Fill in the registration form:
   - First Name: John
   - Last Name: Doe
   - Email: john@example.com
   - Phone: +1 (555) 123-4567
   - Password: Test@1234
3. Click "Create account"
4. You'll be automatically logged in

Sign-up creates customer accounts only. To create the first admin and staff accounts, see [ACCOUNTS.md](ACCOUNTS.md).

### 6. Explore the Dashboard

- View your dashboard
- Navigate through the sidebar
- Book a pickup, then view or cancel it under My Bookings

## Alternative: Manual Setup

### Backend

```bash
cd backend
npm install
cp .env.example .env

# Set up PostgreSQL database
createdb wfs_shuttle
psql -d wfs_shuttle -f ../database/schema.sql

# Create sample time slots for the next 14 days (or: npm run db:seed -- 30)
npm run db:seed

# Start server
npm run dev
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env

# Start dev server
npm run dev
```

## Troubleshooting

### Docker Issues

**Problem**: Services won't start
```bash
# Check logs
docker-compose logs

# Restart services
docker-compose down
docker-compose up -d
```

**Problem**: Database connection failed
```bash
# Ensure database is initialized
docker exec -i wfs-shuttle-db psql -U wfs_user -d wfs_shuttle < database/schema.sql
```

### Manual Setup Issues

**Problem**: Port already in use
```bash
# Change ports in:
# - backend/.env (PORT=3001)
# - frontend/vite.config.ts (port: 5174)
```

**Problem**: Database connection error
```bash
# Check PostgreSQL is running
psql --version
pg_isready

# Check connection string in backend/.env
DATABASE_URL=postgresql://user:password@localhost:5432/wfs_shuttle
```

## Running the Backend Tests

The tests rebuild a separate database from `database/schema.sql` on every run.

```bash
createdb -h localhost -U wfs_user wfs_shuttle_test
cd backend
npm test

# To use another database, whose name must contain "test":
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/my_test_db npm test
```

## Development Tips

### Hot Reload

Both frontend and backend support hot reload:
- Frontend: Changes reflect immediately
- Backend: Server restarts automatically on file changes

### View Logs

```bash
# Docker logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Manual logs
# Backend logs to console and logs/app.log
# Frontend logs to browser console
```

### Stop Services

```bash
# Docker
docker-compose down

# Manual
# Ctrl+C in each terminal
```

## What's Next?

Check out `docs/IMPLEMENTATION_GUIDE.md` for:
- Complete feature list
- Development roadmap
- Architecture details
- API documentation

## Need Help?

1. Check `docs/IMPLEMENTATION_GUIDE.md`
2. Review `.env.example` files for configuration
3. Look at existing code examples
4. Check Docker logs for errors

**Happy coding!** 🚀
