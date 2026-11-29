import { devices, expect, test } from '@playwright/test';

const avatarName = 'Открыть чат с Императрицей';

test('opens the same chat from all sections and saves a local message', async ({ page }) => {
  await page.goto('/');
  const avatar = page.getByRole('button', { name: avatarName });
  const dialog = page.getByRole('dialog', { name: 'Императрица' });
  await expect(avatar.locator('img')).toHaveJSProperty('naturalWidth', 1254);

  await avatar.click();
  await expect(dialog).toBeVisible();
  await expect(avatar).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('textbox', { name: 'Сообщение' }).fill('Проверка связи');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog.getByText('Проверка связи')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(avatar).toBeFocused();

  await page.getByRole('link', { name: 'Карта', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Segundo Cérebro');
  await page.getByRole('group', { name: 'Узлы орбитальной сети' }).getByRole('button', { name: 'Кагами' }).click();
  await expect(page.getByRole('heading', { name: 'Кагами' })).toBeVisible();
  await avatar.focus();
  await page.keyboard.press('Enter');
  await expect(dialog.getByText('Проверка связи')).toBeVisible();
  await page.getByRole('button', { name: 'Закрыть чат' }).click();

  await page.getByRole('link', { name: 'Журнал', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Журнал связи' }).getByText('Проверка связи')).toBeVisible();
  await avatar.click();
  await expect(dialog.getByText('Проверка связи')).toBeVisible();
});

test('mouse drag stays put across sections, reload and viewport changes without opening the chat', async ({ page }) => {
  await page.goto('/');
  const avatar = page.getByRole('button', { name: avatarName });
  const initial = await avatar.boundingBox();
  await page.mouse.move(initial.x + initial.width / 2, initial.y + initial.height / 2);
  await page.mouse.down();
  await page.mouse.move(400, 400, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toBeHidden();
  const moved = await avatar.boundingBox();
  expect(moved.x).toBeLessThan(initial.x - 150);
  expect(moved.y).toBeLessThan(initial.y - 150);

  await page.getByRole('link', { name: 'Журнал', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Журнал связи');
  expect(await avatar.boundingBox()).toEqual(moved);
  await page.reload();
  expect(await avatar.boundingBox()).toEqual(moved);

  await page.setViewportSize({ width: 360, height: 600 });
  await expect.poll(async () => (await avatar.boundingBox()).width).toBe(78);
  const resized = await avatar.boundingBox();
  expect(resized.x).toBeGreaterThanOrEqual(0);
  expect(resized.y).toBeGreaterThanOrEqual(0);
  expect(resized.x + resized.width).toBeLessThanOrEqual(360);
  expect(resized.y + resized.height).toBeLessThanOrEqual(600);
  await avatar.click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test.describe('touch interaction', () => {
  const { viewport, deviceScaleFactor, userAgent } = devices['Pixel 7'];
  test.use({ viewport, deviceScaleFactor, userAgent, isMobile: true, hasTouch: true });

  test('distinguishes a touch drag, a cancelled gesture and a tap', async ({ page, context }) => {
    await page.goto('/');
    const avatar = page.getByRole('button', { name: avatarName });
    const dialog = page.getByRole('dialog');
    const session = await context.newCDPSession(page);
    const dispatch = (type, touchPoints = []) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    const center = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    const initial = await avatar.boundingBox();
    const target = { x: 150, y: 370 };

    await dispatch('touchStart', [center(initial)]);
    await dispatch('touchMove', [target]);
    await dispatch('touchEnd');
    await expect(dialog).toBeHidden();
    const moved = await avatar.boundingBox();
    expect(center(moved).x).toBeCloseTo(target.x, 0);
    expect(center(moved).y).toBeCloseTo(target.y, 0);

    await dispatch('touchStart', [center(moved)]);
    await dispatch('touchMove', [{ x: 100, y: 250 }]);
    await dispatch('touchCancel');
    await expect(dialog).toBeHidden();
    expect(await avatar.boundingBox()).toEqual(moved);

    await avatar.tap();
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
  });
});
