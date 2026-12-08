// tests/framework/constants/global.ts
// Centralized constants for Playwright E2E tests

export const BASE_URL = 'https://ecommerce-us-ppr.se.com/pro/us/en';

export const DELIVERY_METHODS = [
  /Standard Delivery 3 Business Day \+ \$30\.00/,
  /Express Delivery 1-2 business days \+ \$56\.89/,
  /Standard Delivery 5 days \+ \$10\.00/,
  /Standard Delivery 2 days \+ \$200\.00/
];

export const STRIPE_TEST_CARD = {
  holder: 'John Doe',
  number: '4111 1111 1111 1111',
  expiry: '12/30',
  cvc: '123',
};

export const CHECKOUT_TERMS = {
  seTerms: /SE Terms of Use/i,
  saleTerms: /Terms of Sale/i,
};

export const ORDER_CONFIRMATION_TEXT = /thank you for your order|order confirmation/i;

// Product constants
export const PRODUCT_NAME = 'AR8136BLK'; // Default product SKU for testing

// Add more constants as needed for maintainability
