/**
 * Server-only helpers for Razorpay Magic Checkout (headless Shopify flow).
 *
 * Docs: https://razorpay.com/docs/payments/magic-checkout/shopify/custom/web-integration-nextjs
 *
 * The APIs expect the Shopify cart token and numeric Shopify IDs. The rest of
 * the checkout (address, shipping, payment) is handled by Razorpay.
 */

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';
const REQUEST_TIMEOUT_MS = 15_000;

export class RazorpayMagicError extends Error {
  /**
   * @param {string} message
   * @param {{code?: string; status?: number; details?: unknown}} [options]
   */
  constructor(message, {code, status, details} = {}) {
    super(message);
    this.name = 'RazorpayMagicError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/**
 * Magic Checkout is only attempted when the feature flag is on and both
 * server-side keys are present. Otherwise checkout falls back to Shopify.
 *
 * @param {Env} env
 */
export function isMagicCheckoutEnabled(env) {
  return (
    env?.RAZORPAY_MAGIC_ENABLED === 'true' &&
    Boolean(env?.RAZORPAY_KEY_ID) &&
    Boolean(env?.RAZORPAY_KEY_SECRET)
  );
}

/**
 * @param {Env} env
 */
function getConfig(env) {
  const keyId = env?.RAZORPAY_KEY_ID;
  const keySecret = env?.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new RazorpayMagicError('Razorpay is not configured', {
      code: 'NOT_CONFIGURED',
      status: 500,
    });
  }

  return {keyId, keySecret};
}

/**
 * Turn `gid://shopify/ProductVariant/123` into `123`.
 *
 * @param {string} gid
 * @param {string} label
 */
function numericId(gid, label) {
  const value = Number(String(gid ?? '').split('/').pop());

  if (!Number.isSafeInteger(value)) {
    throw new RazorpayMagicError(`Invalid Shopify ${label} id`, {
      code: 'INVALID_SHOPIFY_ID',
      status: 400,
    });
  }

  return value;
}

/**
 * @param {{key: string; value: string}[] | null | undefined} attributes
 */
function attributesToObject(attributes) {
  return Object.fromEntries(
    (attributes ?? [])
      .filter((attribute) => attribute?.key)
      .map((attribute) => [attribute.key, attribute.value ?? '']),
  );
}

/**
 * Build the `cart` object required by POST /magic/checkout/shopify.
 *
 * @param {CartApiQueryFragment} cart
 */
export function buildMagicCartPayload(cart) {
  const currency = cart?.cost?.totalAmount?.currencyCode;

  if (currency && currency !== 'INR') {
    throw new RazorpayMagicError(
      'Razorpay Magic Checkout supports INR carts only',
      {code: 'UNSUPPORTED_CURRENCY', status: 400},
    );
  }

  if (cart?.appliedGiftCards?.length) {
    throw new RazorpayMagicError(
      'Gift cards are not supported by Razorpay Magic Checkout',
      {code: 'UNSUPPORTED_GIFT_CARD', status: 400},
    );
  }

  const lines = cart?.lines?.nodes ?? [];

  if (!lines.length) {
    throw new RazorpayMagicError('Cart is empty', {
      code: 'EMPTY_CART',
      status: 400,
    });
  }

  if (
    lines.some(
      (line) =>
        line?.sellingPlanAllocation ||
        line?.lineComponents?.some(
          (component) => component?.sellingPlanAllocation,
        ),
    )
  ) {
    throw new RazorpayMagicError(
      'Subscriptions are not supported by Razorpay Magic Checkout',
      {code: 'UNSUPPORTED_SELLING_PLAN', status: 400},
    );
  }

  const items = lines.map((line) => {
    const merchandise = line?.merchandise;

    if (!merchandise?.id || !merchandise?.product?.id) {
      throw new RazorpayMagicError(
        'Cart contains a line item that Razorpay checkout cannot handle',
        {code: 'UNSUPPORTED_CART_LINE', status: 400},
      );
    }

    const variantId = numericId(merchandise.id, 'variant');
    const productId = numericId(merchandise.product.id, 'product');

    return {
      // The API calls this a unique item identifier. The documented example
      // uses the same value as variant_id, so keep them aligned.
      id: variantId,
      quantity: line.quantity,
      product_id: productId,
      variant_id: variantId,
      properties: attributesToObject(line.attributes),
    };
  });

  return {
    // gid://shopify/Cart/abc?key=xyz -> abc?key=xyz
    token: String(cart.id).replace(/^gid:\/\/shopify\/Cart\//, ''),
    note: cart.note ?? null,
    attributes: attributesToObject(cart.attributes),
    item_count:
      cart.totalQuantity ??
      items.reduce((total, item) => total + item.quantity, 0),
    items,
  };
}

/**
 * Prefill customer details so Razorpay can speed up address entry.
 *
 * @param {CartApiQueryFragment} cart
 */
export function buildPrefill(cart) {
  const buyer = cart?.buyerIdentity;
  const customer = buyer?.customer;
  const name =
    customer?.displayName ||
    [customer?.firstName, customer?.lastName].filter(Boolean).join(' ');

  /** @type {{name?: string; email?: string; contact?: string; coupon_code?: string}} */
  const prefill = {};

  if (name) prefill.name = name;

  const email = buyer?.email || customer?.email;
  if (email) prefill.email = email;

  if (buyer?.phone) {
    // Razorpay expects +<country code><number>. Keep a leading +, strip the
    // separators customers often type, and convert 00 prefixes.
    const contact = String(buyer.phone).replace(/[^\d+]/g, '');
    if (contact) {
      prefill.contact = contact.startsWith('00')
        ? `+${contact.slice(2)}`
        : contact;
    }
  }

  const coupon = cart?.discountCodes?.find((discount) => discount.applicable);
  if (coupon?.code) prefill.coupon_code = coupon.code;

  return prefill;
}

/**
 * @param {Request} request
 * @param {string} name
 */
function getCookie(request, name) {
  const cookie = request.headers.get('cookie') ?? '';
  const match = cookie.match(
    new RegExp(`(?:^|;\\s*)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=([^;]*)`),
  );

  return match ? decodeURIComponent(match[1]) : undefined;
}

/**
 * Optional attribution data accepted by /magic/order/shopify.
 *
 * @param {Request} request
 */
function buildAnalytics(request) {
  const url = new URL(request.url);
  const sourceUrl = request.headers.get('referer') || url.href;

  const utmParameters = {};
  for (const key of [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
  ]) {
    const value = url.searchParams.get(key);
    if (value) utmParameters[key] = value;
  }

  const gaId = getCookie(request, '_ga');
  const fbp = getCookie(request, '_fbp');
  const fbc = getCookie(request, '_fbc');

  const fbAnalytics =
    fbp || fbc
      ? {
          ...(fbp ? {fbp} : {}),
          ...(fbc ? {fbc} : {}),
          event_source_url: sourceUrl,
        }
      : undefined;

  const analytics = {
    source_url: sourceUrl,
    ...(gaId ? {ga4: {client_id: gaId}} : {}),
    ...(fbAnalytics ? {fb_analytics: fbAnalytics} : {}),
  };

  return {
    analytics,
    ga_id: gaId,
    fb_analytics: fbAnalytics,
    utm_parameters: Object.keys(utmParameters).length
      ? {
          landing_page_url: sourceUrl,
          user_agent: request.headers.get('user-agent') ?? '',
          ...utmParameters,
        }
      : undefined,
  };
}

/**
 * @param {string} path
 * @param {Record<string, unknown>} body
 */
async function razorpayPost(path, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${RAZORPAY_API_BASE}${path}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await response.text();
    let data = null;

    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = {raw: text};
      }
    }

    if (!response.ok) {
      throw new RazorpayMagicError(
        data?.error?.description ||
          data?.error?.reason ||
          data?.message ||
          `Razorpay request failed (${response.status})`,
        {
          code: data?.error?.code || `HTTP_${response.status}`,
          status: response.status,
          details: data,
        },
      );
    }

    if (!data) {
      throw new RazorpayMagicError('Razorpay returned an empty response', {
        code: 'EMPTY_RAZORPAY_RESPONSE',
        status: 502,
      });
    }

    return data;
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new RazorpayMagicError('Razorpay request timed out', {
        code: 'RAZORPAY_TIMEOUT',
        status: 504,
      });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Create the Razorpay checkout id and order id for the current Shopify cart.
 *
 * @param {{
 *   cart: CartApiQueryFragment;
 *   request: Request;
 *   env: Env;
 * }} args
 */
export async function createMagicOrder({cart, request, env}) {
  const {keyId} = getConfig(env);
  const cartPayload = buildMagicCartPayload(cart);

  const checkout = await razorpayPost(
    `/magic/checkout/shopify?key_id=${encodeURIComponent(keyId)}`,
    {cart: cartPayload},
  );

  if (!checkout?.shopify_checkout_id) {
    throw new RazorpayMagicError(
      'Razorpay did not return a Shopify checkout id',
      {code: 'MISSING_CHECKOUT_ID', status: 502, details: checkout},
    );
  }

  const {analytics, ga_id, fb_analytics, utm_parameters} =
    buildAnalytics(request);

  const order = await razorpayPost(
    `/magic/order/shopify?key_id=${encodeURIComponent(keyId)}`,
    {
      shopify_checkout_id: checkout.shopify_checkout_id,
      analytics,
      ...(ga_id ? {ga_id} : {}),
      ...(fb_analytics ? {fb_analytics} : {}),
      ...(utm_parameters ? {utm_parameters} : {}),
    },
  );

  if (!order?.order_id) {
    throw new RazorpayMagicError('Razorpay did not return an order id', {
      code: 'MISSING_ORDER_ID',
      status: 502,
      details: order,
    });
  }

  return {
    keyId,
    orderId: order.order_id,
    shopifyCheckoutId: checkout.shopify_checkout_id,
    prefill: buildPrefill(cart),
    fallbackUrl: cart.checkoutUrl ?? '/cart',
  };
}

/**
 * Verify `razorpay_signature` returned by Checkout.
 *
 * HMAC-SHA256(order_id + "|" + payment_id, key_secret)
 *
 * @param {{
 *   orderId: string;
 *   paymentId: string;
 *   signature: string;
 *   secret: string;
 * }} args
 */
export async function verifyRazorpaySignature({
  orderId,
  paymentId,
  signature,
  secret,
}) {
  if (!orderId || !paymentId || !signature || !secret) return false;

  if (!globalThis.crypto?.subtle) {
    throw new RazorpayMagicError(
      'Web Crypto is not available in this runtime',
      {code: 'CRYPTO_UNAVAILABLE', status: 500},
    );
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign'],
  );

  const digest = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(`${orderId}|${paymentId}`),
  );

  const expected = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

  const received = String(signature).toLowerCase();

  if (expected.length !== received.length) return false;

  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) {
    mismatch |= expected.charCodeAt(index) ^ received.charCodeAt(index);
  }

  return mismatch === 0;
}

/**
 * Finalise the payment in Shopify and return the Shopify order details.
 *
 * @param {{
 *   orderId: string;
 *   paymentId: string;
 *   signature: string;
 *   env: Env;
 * }} args
 */
export async function completeMagicOrder({
  orderId,
  paymentId,
  signature,
  env,
}) {
  const {keyId, keySecret} = getConfig(env);

  const valid = await verifyRazorpaySignature({
    orderId,
    paymentId,
    signature,
    secret: keySecret,
  });

  if (!valid) {
    throw new RazorpayMagicError('Invalid Razorpay payment signature', {
      code: 'INVALID_SIGNATURE',
      status: 400,
    });
  }

  const order = await razorpayPost(
    `/1cc/shopify/complete?key_id=${encodeURIComponent(keyId)}`,
    {
      razorpay_payment_id: paymentId,
      razorpay_order_id: orderId,
    },
  );

  if (!order?.order_status_url) {
    throw new RazorpayMagicError(
      'Shopify order was created but no order status URL was returned',
      {code: 'MISSING_STATUS_URL', status: 502, details: order},
    );
  }

  return order;
}

/** @typedef {import('storefrontapi.generated').CartApiQueryFragment} CartApiQueryFragment */
