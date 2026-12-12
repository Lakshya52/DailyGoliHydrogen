import {
  createMagicOrder,
  isMagicCheckoutEnabled,
  RazorpayMagicError,
} from '~/lib/razorpay-magic.server';

/**
 * @param {unknown} data
 * @param {number} [status]
 */
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * Starts a Razorpay Magic Checkout session for the current Shopify cart.
 *
 * POST /api/razorpay/magic/init
 *
 * @param {Route.ActionArgs}
 */
export async function action({request, context}) {
  if (request.method !== 'POST') {
    return json({error: 'METHOD_NOT_ALLOWED'}, 405);
  }

  const {cart, env} = context;

  if (!isMagicCheckoutEnabled(env)) {
    return json({error: 'MAGIC_CHECKOUT_DISABLED'}, 503);
  }

  let currentCart;

  try {
    currentCart = await cart.get();
  } catch (error) {
    console.error('[razorpay-magic:init] Failed to read cart', error);
    return json({error: 'CART_UNAVAILABLE'}, 500);
  }

  if (!currentCart?.lines?.nodes?.length) {
    return json({error: 'EMPTY_CART'}, 400);
  }

  try {
    const result = await createMagicOrder({
      cart: currentCart,
      request,
      env,
    });

    // Bind the Razorpay order to this browser session so the complete
    // endpoint cannot be tricked into using a different order id.
    context.session.set('razorpayOrderId', result.orderId);

    return json(result);
  } catch (error) {
    const status =
      error instanceof RazorpayMagicError && error.status
        ? error.status
        : 502;

    console.error('[razorpay-magic:init]', {
      code: error?.code,
      status,
      message: error?.message,
      details: error?.details,
    });

    return json(
      {
        error: error?.code ?? 'INIT_FAILED',
        message:
          error?.message ??
          'We could not start the secure checkout. Please try again.',
        fallbackUrl: currentCart.checkoutUrl ?? '/cart',
      },
      status >= 400 && status < 500 ? status : 502,
    );
  }
}

/** @typedef {import('./+types/api.razorpay.magic.init').Route} Route */
