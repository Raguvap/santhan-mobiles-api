# Santhan Mobiles API

Express, MongoDB and Mongoose API for the separately deployed Santhan Mobiles storefront.

## Local setup

1. Install Node.js 22 and run `npm install`.
2. Copy `.env.example` to `.env`. Set a MongoDB Atlas URI, a random `JWT_SECRET` of at least 32 characters, and `CLIENT_URL=http://localhost:5173`.
3. Optionally configure Cloudinary to enable admin image uploads.
4. Set a strong `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters) in `.env`, then run `npm run seed:admin`. The command creates the first admin and the ten standard product categories. It will not overwrite an existing admin.
5. Start the API with `npm run dev`. This runs `src/local.js`; `src/server.js` only exports the Express app for Vercel. The frontend runs separately from `../santham-mobiles-fe`.

MongoDB transactions are used when placing and cancelling orders; use MongoDB Atlas or a local replica set. Stock reservation, order creation and customer updates are committed or rolled back together.

Run the backend regression suite with `npm test`. It uses mocked models for customer signup, authorization, idempotent checkout, ownership checks and stock failure paths; it does not write to MongoDB.

## Deploy to Vercel

Deploy this folder as its own Vercel project with the project root set to this directory and the Express framework preset detected from `src/server.js`. Vercel’s Express integration serves the exported app as a serverless function; no `app.listen()` runs in production, and no custom `builds`/`routes` configuration is needed. Use Node.js 22 in Vercel project settings.

Configure `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` (the exact production storefront origin) in Vercel. Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to enable image uploads. `ADMIN_EMAIL` and `ADMIN_PASSWORD` are needed only when running the seed script; create the production admin from a trusted environment. Use a random JWT secret and never commit `.env`. Production cross-origin admin cookies use `SameSite=None; Secure`.

The root and `/api/health` endpoints do not require MongoDB. `/api/health/db` performs a real MongoDB ping and returns HTTP 503 with a safe database status if the connection fails.

Create the first administrator locally with `npm run seed:admin` against the production database, or run the same script in a trusted deployment environment. Do not expose the database URI, JWT secret or Cloudinary secret in frontend variables.

## API

Customers can create an account at `/api/auth/signup`, sign in at `/api/auth/customer/login`, and use the `sm_customer` HttpOnly cookie for their profile, persistent cart, checkout and own-order endpoints. Authenticated checkout uses `POST /api/orders/checkout`; it reads cart contents and current prices from MongoDB, reserves stock and clears the cart in a transaction, and accepts an `Idempotency-Key` header. The earlier `POST /api/orders` guest-checkout API remains available for compatibility. Customer account checkout is cash on delivery only; customers can cancel pending orders.

Product and category browsing, shop details and order tracking remain available as public endpoints. Admin endpoints continue to use the separate `sm_admin` HttpOnly cookie set by `/api/auth/login`; `/api/admin/dashboard` provides the dashboard summary. Online payments are not enabled.
