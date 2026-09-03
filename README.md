# Hotel Booking API

REST API for a hotel booking system built with **Node.js**, **Express**, **PostgreSQL**, **Redis cache**, and **BullMQ** background jobs.

## Stack

| Layer | Technology |
| --- | --- |
| HTTP | Express.js |
| Database | PostgreSQL + Sequelize |
| Cache | Redis (`ioredis`) |
| Jobs | BullMQ (Redis-backed queues) |
| Payments | Razorpay |
| Auth | JWT + bcrypt |

## Features

OYO-style hotel booking APIs:

- Home feed: cities, localities, collections (Capital O, Townhouse, SPOT ON, Home, SilverKey, …), offers, coupons
- Search like OYO: city/locality/text, dates, guests, rooms, near-me, price/star/amenity/collection filters, couple-friendly, pay-at-hotel, free cancellation, sort
- Hotel details with gallery, policies, nearby landmarks, similar hotels, live room pricing + GST
- Overnight and hourly (day-use) stays
- Coupons, Wizard membership (extra 10% off + 5% wallet cashback)
- Wishlist, GST invoice, guest details
- Pay now (Razorpay) or pay at hotel
- Free cancellation window with policy-based refunds
- List your property (partner dashboard)
- Redis cache, BullMQ jobs, Razorpay webhooks

## Run locally

You need **Node.js 18+**, **PostgreSQL**, and **Redis**. The easiest way to get the databases is Docker:

```bash
docker compose up -d
cp .env.example .env
npm install
npm run seed
npm run dev
```

API: `http://localhost:3000`

### React frontend (OYO-style UI)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

UI: `http://localhost:5173` (Vite proxies `/api` to the Express server on port 3000)

Or from the repo root after installing frontend deps: `npm run dev:web`

## Deploy (GitHub Actions + Docker)

Production Docker stack publishes this app on **port 9000**. Postgres and Redis stay on the Docker network only.

Pushes to `main` build images in GitHub Actions, push them to `ghcr.io`, then SSH to the server and run `docker compose pull`.

**Full step-by-step guide:** [deploy/README.md](deploy/README.md) (includes **blue-green** zero-downtime deploy)

Quick path:

1. Repo is on GitHub: `https://github.com/avinashims/hotelbooking`
2. On the server: `bash deploy/setup-blue-green.sh`
3. Open `http://YOUR_SERVER_IP:9000`
4. Add GitHub secrets `DROPLET_HOST`, `DROPLET_USER`, `DROPLET_SSH_KEY` so later pushes to `main` redeploy with zero downtime

Seeded accounts:

- Admin: `admin@hotelbooking.dev` / `admin123`
- Guest (Wizard): `guest@hotelbooking.dev` / `guest123`
- Partner: `partner@hotelbooking.dev` / `partner123`

Coupons: `WELCOME50`, `OYO20`, `WIZARD10`, `MUMBAI15`

Workers start inside the API process by default (`RUN_WORKERS=true`). To run them separately:

```bash
RUN_WORKERS=false npm run dev
npm run worker
```

## Booking flow

1. Home: `GET /api/home`
2. Autocomplete: `GET /api/search/suggest?q=andh`
3. Search: `GET /api/search?city=Mumbai&checkIn=2026-09-01&checkOut=2026-09-03&guests=2&sort=price_asc`
4. Hotel details: `GET /api/hotels/:id?checkIn=2026-09-01&checkOut=2026-09-03`
5. Optional coupon: `POST /api/coupons/validate`
6. Book: `POST /api/bookings` with `paymentMethod: "prepaid"` or `"pay_at_hotel"`
7. Prepaid: complete Razorpay Checkout, then `POST /api/payments/verify`
8. Manage: `GET /api/bookings?tab=upcoming`, cancel, invoice `GET /api/bookings/:id/invoice`

Prices are in **INR** (GST 0/12/18% by room tariff). Get test keys from the [Razorpay Dashboard](https://dashboard.razorpay.com/app/keys).

Cached hotel/availability keys are invalidated when hotels, rooms, or bookings change.

## API

All JSON responses use `{ success, data }` (or `{ success, message }`). Send JWT as `Authorization: Bearer <token>`.

### Auth

| Method | Path | Auth |
| --- | --- | --- |
| POST | `/api/auth/register` | public |
| POST | `/api/auth/register-partner` | public (list your property) |
| POST | `/api/auth/login` | public |
| GET | `/api/auth/me` | guest/admin/partner |
| PATCH | `/api/auth/me` | profile / GSTIN |
| POST | `/api/auth/wizard` | join Wizard |

```json
POST /api/auth/register
{ "name": "Ada", "email": "ada@example.com", "password": "secret1", "phone": "9990001111" }

POST /api/auth/login
{ "email": "guest@hotelbooking.dev", "password": "guest123" }
```

### Home, search, collections

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/home` | public |
| GET | `/api/cities` | public |
| GET | `/api/cities/:slug` | public |
| GET | `/api/collections` | public |
| GET | `/api/offers` | public |
| GET | `/api/search/suggest?q=` | public |
| GET | `/api/search` | optional JWT |
| POST | `/api/coupons/validate` | guest |
| GET | `/api/wishlist` | guest |
| POST | `/api/wishlist/:hotelId` | guest |

Search query params: `city`, `locality`, `q`, `checkIn`, `checkOut`, `guests`, `rooms`, `lat`, `lng`, `radiusKm`, `minPrice`, `maxPrice`, `stars`, `amenities`, `collection`, `coupleFriendly`, `payAtHotel`, `freeCancellation`, `minRating`, `stayType=hourly`, `hours`, `sort=popularity|price_asc|price_desc|rating`, `page`, `limit`.

### Partner (list your property)

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/partner/hotels` | partner |
| POST | `/api/partner/hotels` | partner |
| PUT | `/api/partner/hotels/:id` | partner |
| POST | `/api/partner/hotels/:hotelId/rooms` | partner |
| GET | `/api/partner/bookings` | partner |

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/hotels` | public |
| GET | `/api/hotels/:id` | public |
| POST | `/api/hotels` | admin |
| PUT | `/api/hotels/:id` | admin |
| DELETE | `/api/hotels/:id` | admin |

Query params for list: `city`, `q`, `minStars`, `page`, `limit`.

```json
POST /api/hotels
{
  "name": "Hill View Resort",
  "city": "Manali",
  "country": "India",
  "address": "1 Mall Road",
  "starRating": 4,
  "amenities": ["wifi", "parking"]
}
```

### Rooms

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/hotels/:hotelId/rooms` | public |
| POST | `/api/hotels/:hotelId/rooms` | admin |
| GET | `/api/rooms/:id` | public |
| GET | `/api/rooms/:id/availability` | public |
| PUT | `/api/rooms/:id` | admin |
| DELETE | `/api/rooms/:id` | admin |

Room types: `single`, `double`, `twin`, `deluxe`, `suite`.

```json
POST /api/hotels/:hotelId/rooms
{
  "name": "Garden Double",
  "type": "double",
  "pricePerNight": 110,
  "maxGuests": 2,
  "quantity": 6
}
```

### Bookings

| Method | Path | Auth |
| --- | --- | --- |
| POST | `/api/bookings` | guest |
| GET | `/api/bookings?tab=upcoming` | guest (own) |
| GET | `/api/bookings/:id/invoice` | owner/admin |
| GET | `/api/bookings/:id` | owner/admin |
| POST | `/api/bookings/:id/pay` | owner/admin |
| POST | `/api/bookings/:id/confirm` | admin (manual / cash) |
| POST | `/api/bookings/:id/cancel` | owner/admin |
| GET | `/api/bookings/admin` | admin |

```json
POST /api/bookings
{
  "roomId": "<room id>",
  "checkIn": "2026-09-01",
  "checkOut": "2026-09-04",
  "guests": 2,
  "roomsBooked": 1,
  "paymentMethod": "pay_at_hotel",
  "couponCode": "OYO20",
  "guestsInfo": [{ "name": "Ada", "phone": "9990001111", "email": "ada@example.com" }],
  "gstInvoice": { "gstin": "27AAAAA0000A1Z5", "companyName": "Ada Travels" },
  "specialRequests": "Late check-in"
}
```

Response includes `checkout` for Razorpay:

```json
{
  "success": true,
  "data": { "_id": "...", "status": "pending", "totalPrice": 540 },
  "checkout": {
    "keyId": "rzp_test_xxx",
    "orderId": "order_xxx",
    "amount": 54000,
    "currency": "INR",
    "name": "Hotel Booking",
    "prefill": { "name": "Guest User", "email": "guest@hotelbooking.dev" }
  }
}
```

Statuses: `pending` → `confirmed` | `expired` | `cancelled` → `completed` after checkout.

### Payments (Razorpay)

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/payments/config` | public |
| POST | `/api/payments/verify` | guest |
| POST | `/api/payments/webhook` | Razorpay signature |

```json
POST /api/payments/verify
{
  "bookingId": "<booking id>",
  "razorpay_order_id": "order_xxx",
  "razorpay_payment_id": "pay_xxx",
  "razorpay_signature": "hex_hmac"
}
```

Frontend Checkout:

```js
const rzp = new Razorpay({
  key: checkout.keyId,
  amount: checkout.amount,
  currency: checkout.currency,
  name: checkout.name,
  description: checkout.description,
  order_id: checkout.orderId,
  prefill: checkout.prefill,
  notes: checkout.notes,
  handler: async (response) => {
    await fetch('/api/payments/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bookingId,
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature,
      }),
    });
  },
});
rzp.open();
```

In the Razorpay dashboard, set the webhook URL to `https://<your-host>/api/payments/webhook` with events `payment.captured`, `payment.failed`, and `refund.processed`. Localhost needs a tunnel such as ngrok. Test cards: https://razorpay.com/docs/payments/payments/test-card-details/

### Reviews

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/hotels/:hotelId/reviews` | public |
| POST | `/api/hotels/:hotelId/reviews` | guest (own booking) |

```json
POST /api/hotels/:hotelId/reviews
{ "bookingId": "<booking id>", "rating": 5, "comment": "Great stay" }
```

### Health

`GET /api/health` returns PostgreSQL, Redis, and Razorpay configuration status.

## Background jobs

| Queue | Job | What it does |
| --- | --- | --- |
| `bookings` | `expire-hold` | Expires an unpaid hold after `BOOKING_HOLD_MINUTES` |
| `bookings` | `notify` | Logs a booking notification (swap in email/SMS later) |
| `bookings` | `refund` | Refunds a captured Razorpay payment after cancel |
| `maintenance` | `expire-holds` | Sweeps leftover pending holds every minute |
| `maintenance` | `complete-stays` | Marks confirmed bookings `completed` after checkout |
| `maintenance` | `warm-hotel-cache` | Refreshes Redis with top hotels every 5 minutes |

Notification jobs currently log to the console so you can plug in SendGrid, SES, or SMS without changing the queue contract.

## Project layout

```
src/
  config/          env, PostgreSQL, Redis
  models/          User, Hotel, Room, Booking, Review
  routes/          REST endpoints
  controllers/
  services/        cache, availability, booking, payment
  jobs/            BullMQ queues, workers, processors
  middleware/      auth, validation, errors
  server.js
```

## Environment

See `.env.example`. Important values:

- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string (cache + job queue)
- `JWT_SECRET` — signing key
- `BOOKING_HOLD_MINUTES` — unpaid hold window (default 15)
- `CACHE_TTL_HOTELS` / `CACHE_TTL_HOTEL` / `CACHE_TTL_AVAILABILITY` — Redis TTLs in seconds
- `RUN_WORKERS` — start BullMQ workers in the API process
- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` — Razorpay API keys (test or live)
- `RAZORPAY_WEBHOOK_SECRET` — webhook signing secret from the Razorpay dashboard
- `RAZORPAY_CURRENCY` — default `INR`
