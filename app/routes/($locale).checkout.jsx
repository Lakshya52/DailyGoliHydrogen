import {useEffect, useRef, useState} from 'react';
import {Link, redirect, useLoaderData} from 'react-router';
import {AlertCircle, CheckCircle2, Lock, ShieldCheck} from 'lucide-react';

let magicCheckoutScriptPromise = null;

/**
 * Loads the Magic Checkout SDK once and resolves with window.Razorpay.
 */
function loadMagicCheckoutScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(
      new Error('Razorpay Magic Checkout can only load in the browser'),
    );
  }

  /** @type {any} */
  const browserWindow = window;

  if (browserWindow.Razorpay) {
    return Promise.resolve(browserWindow.Razorpay);
  }

  if (magicCheckoutScriptPromise) {
    return magicCheckoutScriptPromise;
  }

  magicCheckoutScriptPromise = new Promise((resolve, reject) => {
    const fail = (message) => {
      magicCheckoutScriptPromise = null;
      reject(new Error(message));
    };

    const existing = document.querySelector(
      'script[data-razorpay-magic-checkout]',
    );

    if (existing) {
      existing.addEventListener('load', () => {
        if (browserWindow.Razorpay) {
          resolve(browserWindow.Razorpay);
        } else {
          existing.remove();
          fail('Razorpay Magic Checkout did not initialise');
        }
      });
      existing.addEventListener('error', () => {
        existing.remove();
        fail('Failed to load Razorpay Magic Checkout');
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/magic-checkout.js';
    script.async = true;
    script.dataset.razorpayMagicCheckout = 'true';
    script.onload = () => {
      if (browserWindow.Razorpay) {
        resolve(browserWindow.Razorpay);
      } else {
        script.remove();
        fail('Razorpay Magic Checkout did not initialise');
      }
    };
    script.onerror = () => {
      script.remove();
      fail('Failed to load Razorpay Magic Checkout');
    };

    document.body.appendChild(script);
  });

  return magicCheckoutScriptPromise;
}

export const meta = () => [
  {title: 'DailyGoli | Secure Checkout'},
  {name: 'robots', content: 'noindex, nofollow'},
];

/**
 * @param {Route.LoaderArgs}
 */
export async function loader({context}) {
  const cart = await context.cart.get();

  if (!cart?.lines?.nodes?.length) {
    return redirect('/cart');
  }

  // Razorpay Magic Checkout supports India/INR only. Let Shopify's native
  // checkout handle any other currency instead of failing later.
  if (
    cart.cost?.totalAmount?.currencyCode &&
    cart.cost.totalAmount.currencyCode !== 'INR'
  ) {
    return redirect(cart.checkoutUrl ?? '/cart');
  }

  // Gift cards and subscription selling plans are not represented in the
  // Razorpay cart payload. Native Shopify checkout handles them correctly.
  if (
    cart.appliedGiftCards?.length ||
    cart.lines.nodes.some(
      (line) =>
        line.sellingPlanAllocation ||
        line.lineComponents?.some(
          (component) => component.sellingPlanAllocation,
        ),
    )
  ) {
    return redirect(cart.checkoutUrl ?? '/cart');
  }

  const magicEnabled =
    context.env.RAZORPAY_MAGIC_ENABLED === 'true' &&
    Boolean(context.env.RAZORPAY_KEY_ID) &&
    Boolean(context.env.RAZORPAY_KEY_SECRET);

  // Keep the standard Shopify checkout as a safe fallback when Magic
  // Checkout is disabled or not fully configured.
  if (!magicEnabled) {
    return redirect(cart.checkoutUrl ?? '/cart');
  }

  return {
    fallbackUrl: cart.checkoutUrl ?? '/cart',
  };
}

const STATUS_COPY = {
  loading: {
    title: 'Preparing secure checkout',
    body: 'Please wait while we connect to Razorpay.',
  },
  open: {
    title: 'Secure checkout is open',
    body: 'Complete your payment in the Razorpay window.',
  },
  dismissed: {
    title: 'Checkout closed',
    body: 'Your cart is still saved. You can try again or use the standard checkout.',
  },
  failed: {
    title: 'Payment failed',
    body: 'No money has been deducted. Please try again.',
  },
  confirming: {
    title: 'Confirming your order',
    body: 'Please wait — do not close or refresh this page.',
  },
  'confirm-failed': {
    title: 'Payment received',
    body: 'We could not confirm your order yet. Please do not pay again.',
  },
  error: {
    title: 'Could not start secure checkout',
    body: 'Please try again or continue with the standard checkout.',
  },
};

export default function Checkout() {
  const {fallbackUrl} = useLoaderData();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const autoStarted = useRef(false);
  const paymentResponse = useRef(null);

  async function confirmPayment(response) {
    setStatus('confirming');
    setMessage('');

    try {
      const completeResponse = await fetch('/api/razorpay/magic/complete', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(response),
      });

      const result = await completeResponse.json();

      if (!completeResponse.ok) {
        setStatus('confirm-failed');
        setMessage(
          result?.message ??
            'We received your payment, but could not confirm the order yet.',
        );
        return;
      }

      if (!result?.orderStatusUrl) {
        setStatus('confirm-failed');
        setMessage(
          'Your payment was successful, but the order status page was not returned. Please do not pay again — contact support with your payment id.',
        );
        return;
      }

      // Shopify/Razorpay order status page (external URL).
      window.location.assign(result.orderStatusUrl);
    } catch (error) {
      console.error('[razorpay-magic:client] Complete failed', error);
      setStatus('confirm-failed');
      setMessage(
        'We received your payment, but could not confirm the order yet. Please do not pay again.',
      );
    }
  }

  useEffect(() => {
    // Prevent React StrictMode from creating two Razorpay orders in dev.
    if (retryKey === 0) {
      if (autoStarted.current) return;
      autoStarted.current = true;
    }

    async function startCheckout() {
      setStatus('loading');
      setMessage('');

      try {
        const initResponse = await fetch('/api/razorpay/magic/init', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: '{}',
        });

        const init = await initResponse.json();

        if (!initResponse.ok) {
          setStatus('error');
          setMessage(
            init?.message ??
              'We could not start the secure checkout. Please try again.',
          );
          return;
        }

        const RazorpayCheckout = await loadMagicCheckoutScript();

        const razorpay = new RazorpayCheckout({
          key: init.keyId,
          name: 'DailyGoli',
          order_id: init.orderId,
          show_coupons: true,
          prefill: init.prefill ?? {},
          theme: {
            // Razorpay requires a HEX colour.
            color: '#04361a',
          },
          handler: async (response) => {
            paymentResponse.current = response;
            await confirmPayment(response);
          },
          modal: {
            backdropclose: false,
            ondismiss: () => {
              // Razorpay can fire ondismiss around a successful payment; do
              // not overwrite the confirming/failed state with "closed".
              setStatus((current) =>
                ['confirming', 'confirm-failed', 'failed'].includes(current)
                  ? current
                  : 'dismissed',
              );
            },
          },
        });

        razorpay.on('payment.failed', (response) => {
          setStatus('failed');
          setMessage(
            response?.error?.description ??
              'The payment could not be completed. Please try again.',
          );
        });

        razorpay.open();
        setStatus('open');
      } catch (error) {
        console.error('[razorpay-magic:client] Init failed', error);
        setStatus('error');
        setMessage(
          error?.message ??
            'We could not start the secure checkout. Please try again.',
        );
      }
    }

    startCheckout();
  }, [retryKey]);

  const copy = STATUS_COPY[status] ?? STATUS_COPY.error;
  const body = message || copy.body;
  const isBusy = status === 'loading' || status === 'confirming';
  const canRetry = ['dismissed', 'failed', 'error'].includes(status);
  const canRetryConfirmation =
    status === 'confirm-failed' && Boolean(paymentResponse.current);

  return (
    <main className="min-h-dvh bg-(--bg-light) text-(--color-primary) flex items-center justify-center px-5 pt-[15dvh] pb-20">
      <section className="w-full max-w-lg rounded-3xl border border-(--color-primary)/15 bg-white p-7 shadow-xl md:p-10">
        <div className="mb-7 flex justify-center">
          <img src="/Logo.svg" alt="DailyGoli" className="h-10 w-auto" />
        </div>

        <div className="text-center">
          {isBusy ? (
            <div
              className="mx-auto mb-6 h-12 w-12 animate-spin rounded-full border-4 border-(--color-primary)/15 border-t-(--color-primary)"
              aria-hidden="true"
            />
          ) : status === 'confirm-failed' || status === 'failed' ? (
            <AlertCircle
              className="mx-auto mb-6 h-12 w-12 text-red-600"
              aria-hidden="true"
            />
          ) : status === 'dismissed' ? (
            <ShieldCheck
              className="mx-auto mb-6 h-12 w-12 text-(--color-primary)"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="mx-auto mb-6 h-12 w-12 text-(--color-primary)"
              aria-hidden="true"
            />
          )}

          <h1 className="font-lex-bold text-2xl tracking-tight md:text-3xl">
            {copy.title}
          </h1>
          <p
            role={status === 'failed' || status === 'error' ? 'alert' : undefined}
            className="mt-3 text-sm leading-relaxed opacity-70 md:text-base"
          >
            {body}
          </p>
        </div>

        <div className="mt-7 space-y-3">
          {canRetry ? (
            <button
              type="button"
              onClick={() => setRetryKey((key) => key + 1)}
              className="w-full rounded-xl bg-(--color-primary) px-4 py-3 font-lex-med text-(--white) transition hover:opacity-90"
            >
              Try again
            </button>
          ) : null}

          {canRetryConfirmation ? (
            <button
              type="button"
              onClick={() => confirmPayment(paymentResponse.current)}
              className="w-full rounded-xl bg-(--color-primary) px-4 py-3 font-lex-med text-(--white) transition hover:opacity-90"
            >
              Retry confirmation
            </button>
          ) : null}

          {canRetry ? (
            <a
              href={fallbackUrl}
              className="block w-full rounded-xl border border-(--color-primary) px-4 py-3 text-center font-lex-med text-(--color-primary) transition hover:bg-(--color-primary)/5"
            >
              Continue with standard checkout
            </a>
          ) : null}

          {status === 'open' ? (
            <a
              href={fallbackUrl}
              className="block w-full px-4 py-2 text-center text-xs font-lex-med text-(--color-primary) underline underline-offset-4 opacity-70 transition hover:opacity-100"
            >
              Checkout not opening? Use standard checkout
            </a>
          ) : null}

          {!isBusy ? (
            <Link
              to="/cart"
              className="block w-full px-4 py-2 text-center text-sm font-lex-med text-(--color-primary) underline underline-offset-4 transition hover:opacity-70"
            >
              Back to cart
            </Link>
          ) : null}
        </div>

        <div className="mt-7 flex items-center justify-center gap-2 border-t border-(--color-primary)/10 pt-5 text-xs opacity-55">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Payments are processed securely by Razorpay.</span>
        </div>
      </section>
    </main>
  );
}

/** @typedef {import('./+types/checkout').Route} Route */
