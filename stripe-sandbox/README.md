# Brasa Stripe checkout prototype

This branch adds a server-backed, sandbox-only checkout to the existing cart. The public GitHub Pages demo has no payment endpoint. Serve the prototype on a private or access-controlled host with Node.js 24 or later.

- Run `npm ci` and `npm start` from this directory.
- Configure `STRIPE_SANDBOX_KEY` in the host's secret store. Use a restricted sandbox key with Checkout Sessions write permission. The server accepts restricted test keys only.
- Set `STRIPE_PROTOTYPE_ORIGIN` to the exact origin of the prototype host. The local default is `http://localhost:8788`.
- Configure the sandbox webhook for `/api/stripe-webhook` and set its signing secret as `STRIPE_SANDBOX_WEBHOOK_SECRET`. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `checkout.session.async_payment_failed`. The prototype logs results for its own signed test events.
- Run a payment-only test first. After the sandbox tax address and sandbox registration are configured, set `STRIPE_SANDBOX_AUTOMATIC_TAX=true` to test Stripe Tax. Use Stripe test payment details and sample customer information throughout.

The Brasa sandbox prices are $100 USD each. Checkout uses server-selected Price IDs, and the return page does not confirm payment. Before real orders, deploy the store on an ecommerce-capable host, confirm final prices and delivery or pickup, verify live Stripe Tax configuration, and connect verified webhook events to durable, idempotent order fulfillment.
