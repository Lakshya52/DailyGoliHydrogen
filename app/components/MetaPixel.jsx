import {useEffect, useRef} from 'react';
import {useLocation} from 'react-router';
import {AnalyticsEvent, useAnalytics} from '@shopify/hydrogen';

function initializeMetaPixel(pixelId) {
  if (typeof window === 'undefined' || window.fbq || !pixelId) return;

  const fbq = function (...args) {
    if (fbq.callMethod) {
      fbq.callMethod.apply(fbq, args);
    } else {
      fbq.queue.push(args);
    }
  };

  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = '2.0';
  window.fbq = fbq;
  window._fbq = fbq;
  fbq('init', pixelId);

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
}

export function trackMetaEvent(canTrack, eventName, parameters) {
  if (!canTrack() || typeof window.fbq !== 'function') return;
  window.fbq('track', eventName, parameters);
}

export function MetaPixel({pixelId}) {
  const {canTrack, publish, register, shop, subscribe} = useAnalytics();
  const location = useLocation();
  const lastPageKey = useRef(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    initializeMetaPixel(pixelId);

    subscribe(AnalyticsEvent.PAGE_VIEWED, () => {
      trackMetaEvent(canTrack, 'PageView');
    });

    subscribe(AnalyticsEvent.PRODUCT_VIEWED, ({products}) => {
      const product = products?.[0];
      if (!product) return;

      const value = Number(product.price);
      trackMetaEvent(canTrack, 'ViewContent', {
        content_ids: product.variantId ? [product.variantId] : [product.id],
        content_type: 'product',
        content_name: product.title,
        ...(Number.isFinite(value) ? {value} : {}),
        currency: shop?.currency || 'INR',
      });
    });

    subscribe(AnalyticsEvent.PRODUCT_ADD_TO_CART, ({currentLine}) => {
      if (!currentLine) return;

      const merchandise = currentLine.merchandise;
      const amount = currentLine.cost?.totalAmount?.amount;
      const value = amount == null ? undefined : Number(amount);
      trackMetaEvent(canTrack, 'AddToCart', {
        ...(merchandise?.id ? {content_ids: [merchandise.id]} : {}),
        content_type: 'product',
        ...(Number.isFinite(value) ? {value} : {}),
        currency: currentLine.cost?.totalAmount?.currencyCode || shop?.currency || 'INR',
      });
    });

    const {ready} = register('Meta Pixel');
    ready();
  }, [canTrack, pixelId, register, shop, subscribe]);

  useEffect(() => {
    const pageKey = `${location.pathname}${location.search}`;
    if (lastPageKey.current === pageKey) return;

    lastPageKey.current = pageKey;
    publish(AnalyticsEvent.PAGE_VIEWED, {url: window.location.href});
  }, [location.pathname, location.search, publish]);

  return null;
}
