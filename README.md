# Smart Waste Collection & Recycling Platform — Backend

Express API for the Smart Waste Collection & Recycling Platform.

## Implemented

- MongoDB/Mongoose models for users, categories, areas, requests, payments, and notifications
- Customer registration/login with hashed passwords and JWT bearer tokens
- Role middleware for Admin, Operator, and Customer access
- Category, request lifecycle, admin overview, area, operator, payment, and AI routes
- Backend fee calculation from saved category prices and actual collected weights
- Recycling weight validation and request processing transitions
- Environment-variable boundaries for MongoDB, Gemini, Stripe, Cloudinary, and auth secrets
- Stripe Checkout and signed webhook verification when Stripe credentials are present
- Gemini REST adapter with a safe no-key development response
- Cloudinary signed-upload endpoint with a no-key development response
- Notification list/read endpoints and startup MongoDB connection

## Seed demo accounts

Copy `.env.example` to `.env`, add your real `MONGODB_URI`, then run:

```bash
npm run seed
```

The seed is guarded by `DEMO_SEED=true` and creates the Admin, Operator, and Customer demo accounts from the environment values.

## Development branch

`Sabikun`

## Planned stack

- Node.js and Express
- TypeScript
- MongoDB with Mongoose
- JWT verification
- Stripe or SSLCommerz payment integration
- Gemini AI assistant endpoint
