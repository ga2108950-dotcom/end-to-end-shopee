import { test } from '@playwright/test';

import { PRODUCT_NAME } from '../../framework/constants/global';
import AddToCartPage from '../../framework/pages/AddToCartPage';

test('@regression e2e Order Journey', async ({ page }) => {
  await AddToCartPage.addProductToCart(page, PRODUCT_NAME);
});
