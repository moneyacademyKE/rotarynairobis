import { test, expect } from '@playwright/test';

test.describe('Fixed footer menu + starfield background', () => {
  test('Footer lists the five pages dropped from the header nav', async ({ page }) => {
    await page.goto('/rcns/');
    await page.waitForLoadState('domcontentloaded');

    const footer = page.locator('.site-footer');
    await expect(footer).toBeVisible();
    await expect(footer).toHaveCSS('position', 'fixed');
    await expect(footer).toHaveCSS('bottom', '0px');

    const links = page.locator('.footer-link');
    await expect(links).toHaveCount(5);
    await expect(links).toHaveText(['Home', 'Birthdays', 'Foundation', 'RCNS', 'RI History']);
    await expect(links.nth(3)).toHaveAttribute('href', '/rcns/');
    await expect(links.nth(3)).toHaveClass(/active/);
    await expect(links.nth(3)).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.footer-link.active')).toHaveCount(1);
  });

  test('Header nav stays at four items', async ({ page }) => {
    await page.goto('/rcns/');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('.category-pills .pill-btn')).toHaveText([
      'Events',
      'Photos',
      'Recaps',
      'About',
    ]);
  });

  test('Body carries the starfield background again', async ({ page }) => {
    await page.goto('/tiktok/');
    await page.waitForLoadState('domcontentloaded');
    const backgroundImage = await page.evaluate(
      () => getComputedStyle(document.body).backgroundImage
    );
    expect(backgroundImage).toContain('data:image/svg+xml');
    const attachment = await page.evaluate(
      () => getComputedStyle(document.body).backgroundAttachment
    );
    expect(attachment).toBe('fixed');
  });

  test('Main content reserves the footer height', async ({ page }) => {
    await page.goto('/tiktok/');
    await page.waitForLoadState('domcontentloaded');
    const { paddingBottom, footerHeight } = await page.evaluate(() => ({
      paddingBottom: parseFloat(getComputedStyle(document.querySelector('.main-content')!).paddingBottom),
      footerHeight: document.querySelector('.site-footer')!.getBoundingClientRect().height,
    }));
    expect(paddingBottom).toBeGreaterThanOrEqual(footerHeight);
  });

  test('Footer fits a 360px phone without clipping or overflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/birthdays/');
    await page.waitForLoadState('domcontentloaded');

    const { scrollWidth, clientWidth } = await page.evaluate(() => {
      const nav = document.querySelector('.footer-nav') as HTMLElement;
      return { scrollWidth: nav.scrollWidth, clientWidth: nav.clientWidth };
    });
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);

    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflows).toBe(false);

    await expect(page.locator('.footer-link.active')).toHaveText('Birthdays');
  });
});
