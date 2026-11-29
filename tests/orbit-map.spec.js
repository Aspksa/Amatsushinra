import { devices, expect, test } from '@playwright/test';

const getPlot = (page) => page.getByRole('group', { name: 'Узлы орбитальной сети' });
const getReset = (page) => page.getByRole('button', { name: /^Сбросить положение и масштаб/ });

async function center(locator) {
  const { x, y, width, height } = await locator.boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
}

async function offsetFromPlot(plot, marker) {
  const origin = await center(plot);
  const position = await center(marker);
  return { x: position.x - origin.x, y: position.y - origin.y };
}

test('zooms at the pointer, pans from a marker, and resets with keyboard or buttons', async ({ page }) => {
  await page.goto('/#map');
  const plot = getPlot(page);
  const reset = getReset(page);
  const marker = plot.getByRole('button', { name: 'Аматэру' });
  const initial = await center(marker);
  const initialOffset = await offsetFromPlot(plot, marker);

  await page.mouse.move(initial.x, initial.y);
  await page.mouse.wheel(0, -120);
  await expect(reset).toHaveText('127%');
  const zoomed = await center(marker);
  expect(zoomed.x).toBeCloseTo(initial.x, 0);
  expect(zoomed.y).toBeCloseTo(initial.y, 0);

  await page.mouse.down();
  await page.mouse.move(initial.x - 110, initial.y + 60, { steps: 8 });
  await page.mouse.up();
  await expect(plot.getByRole('button', { name: 'Синра' })).toHaveAttribute('aria-pressed', 'true');
  const panned = await center(marker);
  expect(panned.x).toBeCloseTo(initial.x - 110, 0);
  expect(panned.y).toBeCloseTo(initial.y + 60, 0);

  await marker.click();
  await expect(page.getByRole('heading', { name: 'Аматэру' })).toBeVisible();
  await reset.click();
  await expect(reset).toHaveText('100%');
  expect(await offsetFromPlot(plot, marker)).toEqual(initialOffset);

  await page.getByRole('button', { name: 'Увеличить масштаб' }).click();
  await expect(reset).toHaveText('125%');
  await plot.focus();
  const beforeKey = await center(marker);
  await page.keyboard.press('ArrowLeft');
  expect((await center(marker)).x).toBeCloseTo(beforeKey.x - 50, 0);
  await page.keyboard.press('Home');
  await expect(reset).toHaveText('100%');
  expect(await offsetFromPlot(plot, marker)).toEqual(initialOffset);

  await page.getByRole('link', { name: 'Обзор', exact: true }).click();
  await expect(reset).toBeHidden();
});

test('updates the detail card, connected markers, and every highlighted edge', async ({ page }) => {
  await page.goto('/#map');
  const plot = getPlot(page);
  await page.getByRole('complementary', { name: 'Сведения об орбитальной сети' })
    .getByRole('button', { name: 'Кагами Ожидание' }).click();
  await expect(page.locator('#selected-links')).toHaveText('Синра, Аматэру, Фудзин');
  await expect(plot.locator('[data-connected]')).toHaveCount(3);
  for (const name of ['Синра', 'Аматэру', 'Фудзин']) {
    await expect(plot.getByRole('button', { name })).toHaveAttribute('data-connected', '');
  }

  const highlighted = await page.locator('#orbit-canvas').evaluate((canvas, midpoints) => {
    const context = canvas.getContext('2d');
    return midpoints.map(([x, y]) => {
      const { data } = context.getImageData(Math.round(canvas.width * x) - 2,
        Math.round(canvas.height * y) - 2, 5, 5);
      return data.some((value, index) => index % 4 === 1 && value > 175);
    });
  }, [[0.64, 0.60], [0.785, 0.505], [0.64, 0.775], [0.36, 0.60]]);
  expect(highlighted).toEqual([true, true, true, false]);
});

test.describe('mobile map', () => {
  const { viewport, deviceScaleFactor, userAgent } = devices['Pixel 7'];
  test.use({ viewport, deviceScaleFactor, userAgent, isMobile: true, hasTouch: true });

  async function touchInput(page, context) {
    const session = await context.newCDPSession(page);
    return (type, touchPoints = []) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  }

  test('pinches and resets the map, then selects a node with a tap', async ({ page, context }) => {
    await page.goto('/#map');
    const plot = getPlot(page);
    const reset = getReset(page);
    const dispatch = await touchInput(page, context);
    const position = await center(plot);
    const x = Math.round(position.x);
    const y = Math.round(position.y);
    await dispatch('touchStart', [{ x: x - 35, y, id: 0 }, { x: x + 35, y, id: 1 }]);
    await dispatch('touchMove', [{ x: x - 70, y, id: 0 }, { x: x + 70, y, id: 1 }]);
    await dispatch('touchEnd');
    await expect(reset).toHaveText('200%');
    await reset.tap();
    await expect(reset).toHaveText('100%');
    await plot.getByRole('button', { name: 'Кагами' }).tap();
    await expect(page.getByRole('heading', { name: 'Кагами' })).toBeVisible();
  });

  test('pans with one finger without changing the selected node', async ({ page, context }) => {
    await page.goto('/#map');
    const plot = getPlot(page);
    const dispatch = await touchInput(page, context);
    const kagami = plot.getByRole('button', { name: 'Кагами' });
    await kagami.tap();
    await expect(kagami).toHaveAttribute('aria-pressed', 'true');
    const hub = plot.getByRole('button', { name: 'Синра' });
    const beforePan = await center(hub);
    await dispatch('touchStart', [beforePan]);
    await dispatch('touchMove', [{ x: beforePan.x - 40, y: beforePan.y + 30 }]);
    await dispatch('touchEnd');
    const panned = await center(hub);
    expect(panned.x).toBeCloseTo(beforePan.x - 40, 0);
    expect(panned.y).toBeCloseTo(beforePan.y + 30, 0);

    await expect(kagami).toHaveAttribute('aria-pressed', 'true');
  });
});
