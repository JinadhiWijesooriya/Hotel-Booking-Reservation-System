# LuminaStay — Full-Featured Hotel & Travel Booking Platform

A modern, production-ready hotel discovery, interactive map, booking, AI trip planning, and admin operations platform built with:

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS, Leaflet Interactive Maps, Recharts
- **Backend:** Django 5, Django REST Framework, SimpleJWT
- **Database:** PostgreSQL 16 (primary, via `psycopg`) with optional `USE_SQLITE=1` mode for quick local dev

---

## ✨ Key Features

1. **Hotel Discovery & Interactive Maps**
   - Real-time search by city, hotel name, country, or region.
   - Advanced filtering (property type, price range, minimum rating, amenities, free cancellation, breakfast included, sort order).
   - Interactive **Leaflet** split map view with custom live-currency price pill markers, hover synchronization, and popup quick-booking cards.
   - Detailed hotel listings with room selection, photo gallery, amenities, location map, and guest reviews (including posting new reviews).

2. **Booking, Payments & Customer Accounts**
   - Secure online booking flow with promo codes (`WELCOME10`, `LUMINA15`, `SUMMER20`, `VIP25`), dynamic tax calculation, and Stripe-ready payment service (`STRIPE_SECRET_KEY`).
   - JWT-authenticated registration, login, and profile management.
   - **Multi-language** switcher: English (`en`), Spanish (`es`), French (`fr`), German (`de`), Japanese (`ja`), Hindi (`hi`).
   - **Multi-currency** switcher: `USD`, `EUR`, `GBP`, `INR`, `JPY` applied across listings, map markers, checkout, and admin revenue charts.
   - Customer dashboard with bookings, cancellations (with automatic notifications), wishlist, and saved AI itineraries.

3. **AI-Powered Trip Planner**
   - Built-in conversational AI concierge at `/planner`.
   - Extracts destination, duration, travelers, style, and budget from natural language.
   - Generates a day-by-day morning/afternoon/evening itinerary with estimated budget and live matched hotels from PostgreSQL.
   - One-click save to customer account.

4. **Admin Dashboard & Automated Notifications**
   - Revenue & bookings trend charts + top destinations analytics (`/admin`).
   - Reservation management (update status, send one-click check-in reminders).
   - Hotel inventory management (publish new properties, delete listings).
   - **Automated Email & WhatsApp Notification Center**: every booking confirmation, status change, cancellation, or reminder logs both Email and WhatsApp updates (live SMTP & Meta WhatsApp Cloud API ready via `.env`, with sandbox preview stored in DB).

---

## 🔐 Demo Accounts (Pre-seeded)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@luminastay.com` | `admin123` |
| **Guest** | `guest@luminastay.com` | `guest123` |

---

## 🚀 Quick Start with Docker Compose (PostgreSQL + Django + Next.js)

```bash
docker compose up --build
```

- Frontend (Next.js): `http://localhost:3000`
- Backend API (Django): `http://localhost:8000/api`
- Django Admin: `http://localhost:8000/admin`
- PostgreSQL: `localhost:5432`

---

## 💻 Local Development Setup

### 1. Backend (Django + PostgreSQL)

```bash
cd backend
python -m venv venv
venv\Scripts\activate      # Windows (or source venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
```

Configure `backend/.env` (copy from `backend/.env.example`). Ensure PostgreSQL is running and matches `POSTGRES_*` vars (or set `USE_SQLITE=1` for instant zero-setup local testing).

```bash
python manage.py makemigrations bookings
python manage.py migrate
python manage.py seed_data
python manage.py runserver 8000
```

### 2. Frontend (Next.js + TypeScript)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.
