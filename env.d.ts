/// <reference types="vite/client" />
/// <reference types="react-router" />
/// <reference types="@shopify/oxygen-workers-types" />
/// <reference types="@shopify/hydrogen/react-router-types" />

declare global {
  interface Env {
    PUBLIC_META_PIXEL_ID: string;
    RAZORPAY_KEY_ID: string;
    RAZORPAY_KEY_SECRET: string;
    RAZORPAY_MAGIC_ENABLED: string;
  }
}

// Enhance TypeScript's built-in typings.
import '@total-typescript/ts-reset';
