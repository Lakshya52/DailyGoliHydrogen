import {
  completeMagicOrder,
  isMagicCheckoutEnabled,
  RazorpayMagicError,
} from '~/lib/razorpay-magic.server';

/**
 * @param {unknown} data
 * @param {number} [status]
 * @param {Headers} [headers]
 */
function json(data, status = 200, headers = new Headers()) {
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');

  return new Response(JSON.stringify(data), {status, headers});
}

/**
 * Finalises a successful Razorpay payment by creating the Shopify order.
 *
 * POST /api/razorpay/magic/complete
 *
 * Body: {razorpay_payment_id, razorpay_order_id, razorpay_signature}
 *
 * @param {Route.ActionArgs}
 */
export async function action({request, context}) {
  if (request.method !== 'POST') {
    return json({error: 'METHOD_NOT_ALLOWED'}, 405);
  }

  if (!isMagicCheckoutEnabled(context.env)) {
    return json({error: 'MAGIC_CHECKOUT_DISABLED'}, 503);
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return json({error: 'INVALID_JSON'}, 400);
  }

  const paymentId = body?.razorpay_payment_id;
  const orderId = body?.razorpay_order_id;
  const signature = body?.razorpay_signature;

  if (
    typeof paymentId !== 'string' ||
    typeof orderId !== 'string' ||
    typeof signature !== 'string' ||
    !paymentId ||
    !orderId ||
    !signature
  ) {
    return json({error: 'INVALID_PAYLOAD'}, 400);
  }

  // The order id must be the one we created for this browser session.
  // Do not trust an order id supplied only by the client.
  const sessionOrderId = context.session.get('razorpayOrderId');

  if (!sessionOrderId || sessionOrderId !== orderId) {
    return json({error: 'ORDER_MISMATCH'}, 400);
  }

  try {
    const order = await completeMagicOrder({
      orderId: sessionOrderId,
      paymentId,
      signature,
      env: context.env,
    });

    // Keep the order id in the session so a client that lost this successful
    // response can retry the confirmation. The next /init overwrites it.

    // The Shopify cart has been converted into an order; clear the cookie so
    // the storefront starts with a fresh cart on the next visit.
    const headers = context.cart.setCartId('');

    return json(
      {
        shopifyOrderId: order.id ?? null,
        orderNumber: order.order_id ?? null,
        paymentId: order.payment_id ?? paymentId,
        orderStatusUrl: order.order_status_url,
      },
      200,
      headers,
    );
  } catch (error) {
    const status =
      error instanceof RazorpayMagicError && error.status
        ? error.status
        : 502;

    console.error('[razorpay-magic:complete]', {
      code: error?.code,
      status,
      message: error?.message,
      details: error?.details,
    });

    return json(
      {
        error: error?.code ?? 'COMPLETE_FAILED',
        message:
          error?.message ??
          'We received your payment, but could not confirm the order yet.',
      },
      status >= 400 && status < 500 ? status : 502,
    );
  }
}

/** @typedef {import('./+types/api.razorpay.magic.complete').Route} Route */
