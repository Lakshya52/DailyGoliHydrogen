# Hydrogen template: Skeleton

Hydrogen is Shopify’s stack for headless commerce. Hydrogen is designed to dovetail with [Remix](https://remix.run/), Shopify’s full stack web framework. This template contains a **minimal setup** of components, queries and tooling to get started with Hydrogen.

[Check out Hydrogen docs](https://shopify.dev/custom-storefronts/hydrogen)
[Get familiar with Remix](https://remix.run/docs/en/v1)

## What's included

- Remix
- Hydrogen
- Oxygen
- Vite
- Shopify CLI
- ESLint
- Prettier
- GraphQL generator
- TypeScript and JavaScript flavors
- Minimal setup of components and routes

## Getting started

**Requirements:**

- Node.js version 18.0.0 or higher

```bash
npm create @shopify/hydrogen@latest
```

## Building for production

```bash
npm run build
```

## Local development

```bash
npm run dev
```

## Setup for using Customer Account API (`/account` section)

Follow step 1 and 2 of <https://shopify.dev/docs/custom-storefronts/building-with-the-customer-account-api/hydrogen#step-1-set-up-a-public-domain-for-local-development>

## Razorpay Magic Checkout

The storefront uses Razorpay Magic Checkout for Indian (INR) carts, with
Shopify's native checkout as a fallback.

### Environment variables

Add these to `.env` for local development and to the Oxygen environment for
production:

```bash
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_MAGIC_ENABLED=true
```

- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`: Live API keys from the Razorpay
  Dashboard. Both are server-side only. Never expose the secret in the browser.
- `RAZORPAY_MAGIC_ENABLED`: Set to `true` to enable Magic Checkout. Any other
  value, or missing keys, uses Shopify's native checkout.

### Requirements

- Magic Checkout must be enabled on the Razorpay account.
- The Shopify store must be linked to the Razorpay MID by Razorpay's
  integration team (the Magic app on the store). Until that linking is
  complete, the headless APIs return `Authorization Failed`.
- Use live keys. Test keys may not have Magic Checkout enabled.

### Flow

1. `/checkout` reads the Shopify cart. If the cart is empty, not INR, contains
   gift cards or subscription lines, or Magic Checkout is disabled, the loader
   redirects to `cart.checkoutUrl` (Shopify's native checkout).
2. The checkout page calls `POST /api/razorpay/magic/init`. The server maps the
   Shopify cart to Razorpay's payload and calls:
   - `POST /v1/magic/checkout/shopify?key_id=...`
   - `POST /v1/magic/order/shopify?key_id=...`

   The returned Razorpay order ID is bound to the browser session.
3. The page lazy-loads `https://checkout.razorpay.com/v1/magic-checkout.js` and
   opens the Magic Checkout modal with the order ID, prefill data (name, email,
   phone) and the first applicable Shopify discount code.
4. On payment success, the page sends `razorpay_payment_id`,
   `razorpay_order_id` and `razorpay_signature` to
   `POST /api/razorpay/magic/complete`.
5. The server verifies the signature with `RAZORPAY_KEY_SECRET`, checks the order
   ID against the session, calls
   `POST /v1/1cc/shopify/complete?key_id=...` to create the Shopify order,
   clears the cart cookie and returns Shopify's `order_status_url`.
6. The browser redirects to the Shopify order status page.

### Fallback behavior

Magic Checkout is skipped and Shopify's native checkout is used when:

- `RAZORPAY_MAGIC_ENABLED` is not `true` or either key is missing.
- The cart is empty or not in INR.
- The cart contains a gift card or a subscription/selling-plan line.
- The init call fails before payment. The checkout page shows a retry button and
  a "Continue with standard checkout" link.

If the complete call fails after payment, the page only offers "Retry
confirmation" and never the standard checkout fallback, to avoid a double
payment.

### Entry points

- Cart summary "Proceed to Checkout" links to `/checkout`.
- Product "Buy Now" submits the cart with `checkout=true`; the cart action uses
  `redirectDocument('/checkout')` so the fetcher performs a document navigation.
- `/cart/<variant>:<quantity>` permalinks redirect to `/checkout`.

### Security notes

- `RAZORPAY_KEY_SECRET` is only read on the server. It is used for signature
  verification and never sent to the client.
- The complete endpoint rejects an order ID that does not match the one stored
  in the session and verifies `HMAC-SHA256(order_id|payment_id)` before creating
  the Shopify order.
- The CSP in `app/entry.server.jsx` allows the Razorpay SDK and its
  frames/connections. `form-action` is deliberately not restricted so bank/3DS
  redirects are not blocked.
- Checkout pages are `noindex, nofollow` and API responses use
  `Cache-Control: no-store`.

### Testing checklist

1. Add live keys and restart the dev server.
2. Add a product to the cart and open `/checkout`.
3. Confirm the Magic Checkout modal opens with the correct amount and prefill.
4. Pay with a real (low-value) order and confirm:
   - the Shopify order is created,
   - the cart is cleared,
   - the browser lands on Shopify's order status page.
5. Test dismissing the modal, a failed payment, and an invalid/expired Razorpay
   order. Each should offer retry and the standard checkout fallback.
6. Verify the same flow on the Oxygen deployment with the environment variables
   set there.
