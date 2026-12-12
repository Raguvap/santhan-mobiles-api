# Santhan Mobiles API

Express, MongoDB and Mongoose API for the separately deployed Santhan Mobiles storefront.

## Local setup

1. Install Node.js 22 and run `npm install`.
2. Copy `.env.example` to `.env`. Set a MongoDB Atlas URI, a random `JWT_SECRET` of at least 32 characters, and `CLIENT_URL=http://localhost:5173`.
3. Optionally configure Cloudinary to enable admin image uploads.
4. Set a strong `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters) in `.env`, then run `npm run seed:admin`. The command creates the first admin and the ten standard product categories. It will not overwrite an existing admin.
5. Start the API with `npm run dev`. The frontend runs separately from `../santham-mobiles-fe`.

MongoDB transactions are used when placing and cancelling orders; use MongoDB Atlas or a local replica set. Stock reservation, order creation and customer updates are committed or rolled back together.

## Deploy to Vercel

Deploy this folder as its own Vercel project. Configure `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (the exact production storefront origin), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally the three Cloudinary variables in Vercel project settings. Use a random secret and do not commit `.env`. `vercel.json` routes requests to the Express serverless entry point. Production cross-origin admin cookies use `SameSite=None; Secure`.

Create the first administrator locally with `npm run seed:admin` against the production database, or run the same script in a trusted deployment environment. Do not expose the database URI, JWT secret or Cloudinary secret in frontend variables.

## API

Public endpoints include product and category browsing, shop details, order creation and order tracking. Admin endpoints require the HttpOnly JWT cookie set by `/api/auth/login`. `/api/admin/dashboard` provides the dashboard summary. Online payments are not enabled.
