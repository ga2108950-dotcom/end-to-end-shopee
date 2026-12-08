import { test, expect } from '@playwright/test';

import { loadOrderId } from '../../framework/utils/orderStore';

const RUN_SELLER_FLOW = process.env.RUN_SELLER_FLOW === '1';

test.describe('Seller Processing and Fulfillment (Alpha) — State, EP, Error Guessing', () => {
  test.skip(!RUN_SELLER_FLOW, 'Seller processing is gated by RUN_SELLER_FLOW=1');

  test('login → find order → accept → upload tracking → fulfill → verify funds & receipt', async ({ page: _page }) => {
    const orderId = loadOrderId();
    test.skip(!orderId, 'No order ID available from buyer flow');

    // TODO: Implement Seller Panel login and processing steps using selectors from the seller portal
    // Placeholder expectation to keep the skeleton
    await expect(orderId!).toBeTruthy();
  });
});
