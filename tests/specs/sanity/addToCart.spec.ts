import { test } from '../../fixtures/baseTest';
import { PRODUCT_NAME } from '../../framework/constants/global';
import { AddToCartPage } from '../../framework/pages/AddToCartPage';

test('add to cart', async ({ page }) => {
  await AddToCartPage.addProductToCart(page, PRODUCT_NAME);
});
