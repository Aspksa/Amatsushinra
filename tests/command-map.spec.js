import { expect, test } from '@playwright/test';
import { openNetworkDatabase, readNetwork } from '../server/network-db.js';

const getPlot = (page) => page.getByRole('group', { name: 'Узлы орбитальной сети' });

test('scrolls both command panels independently and opens the map from the hub', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto('/');
  const plot = getPlot(page);
  const hub = plot.getByRole('button', { name: 'Синра — открыть Segundo Cérebro' });
  await expect(hub).toBeVisible();
  const left = page.getByRole('complementary', { name: 'Состояние сети' });
  const right = page.getByRole('complementary', { name: 'Сведения об орбитальной сети' });
  const scrollTop = (rail) => rail.evaluate((element) => element.scrollTop);
  const initial = await plot.boundingBox();

  await left.hover();
  await page.mouse.wheel(0, 350);
  await expect.poll(() => scrollTop(left)).toBeGreaterThan(0);
  const leftPosition = await scrollTop(left);
  expect(await scrollTop(right)).toBe(0);
  await right.hover();
  await page.mouse.wheel(0, 350);
  await expect.poll(() => scrollTop(right)).toBeGreaterThan(0);
  expect(await scrollTop(left)).toBe(leftPosition);
  expect(await plot.boundingBox()).toEqual(initial);

  await hub.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Segundo Cérebro');
  await page.getByRole('link', { name: 'В командный центр' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Командный центр');
});

test('previews links, filters, and reveals sector items when focused in Hex', async ({ page }) => {
  await page.goto('/#map');
  const plot = getPlot(page);
  const layouts = page.getByRole('group', { name: 'Представление' });
  const marker = plot.getByRole('button', { name: 'Кагами' });
  await marker.hover();
  const tooltip = plot.getByRole('tooltip');
  await expect(tooltip).toContainText('Нажмите, чтобы отфильтровать связи');
  await expect(plot.getByRole('button', { name: 'Аматэру' })).toHaveAttribute('data-connected', '');
  await expect(plot.getByRole('button', { name: 'Синра' })).toHaveAttribute('aria-pressed', 'true');

  await marker.click();
  await expect(page.locator('#filter-name')).toHaveText('Кагами');
  await expect(plot.getByRole('button', { name: 'Минамо' })).toHaveAttribute('data-filtered-out', '');
  await page.getByRole('button', { name: 'Снять фильтр' }).click();
  await expect(plot.locator('[data-filtered-out]')).toHaveCount(0);

  await expect(layouts.getByRole('button', { name: 'Кольца' })).toHaveAttribute('aria-pressed', 'true');
  await layouts.getByRole('button', { name: 'Круг' }).click();
  await expect(plot).toHaveAttribute('data-layout', 'circle');
  await layouts.getByRole('button', { name: 'Hex' }).click();
  await expect(plot).toHaveAttribute('data-layout', 'hex');
  const item = page.locator('#sector-items').getByText('Резервные каналы', { exact: true });
  await expect(item).toBeHidden();
  const { x, y, width, height } = await marker.boundingBox();
  await page.mouse.click(x + width / 2 + 36, y + height / 2 + 15);
  await expect(page.getByRole('button', { name: /^Сбросить положение и масштаб/ })).toHaveText('220%');
  await expect(page.locator('#filter-name')).toHaveText('Кагами');
  await expect(item).toBeInViewport();
});

test('uses SQLite through the API and falls back for static hosting', async ({ page, request }) => {
  const response = await request.get('/api/network');
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({
    hubId: 'shinra',
    items: expect.arrayContaining([expect.objectContaining({ name: 'Резервные каналы', nodeId: 'kagami' })]),
  });
  await page.goto('/');
  await expect(page.locator('#network-source')).toHaveText('SQLite · Демо');
  await page.route('**/api/network', (route) => route.fulfill({ status: 404, body: 'Not found' }));
  await page.reload();
  await expect(page.locator('#network-source')).toHaveText('Демо из сборки');
  await expect(getPlot(page).getByRole('button', { name: 'Кагами', exact: true })).toBeVisible();
});

test('persists database rows across reopening without duplicating seed data', ({}, testInfo) => {
  const file = testInfo.outputPath('network.sqlite');
  const initial = openNetworkDatabase(file);
  const original = readNetwork(initial);
  initial.prepare('INSERT INTO sector_items (node_id, name, kind) VALUES (?, ?, ?)')
    .run('kagami', 'Проверка сохранения', 'Тест');
  initial.close();

  const reopened = openNetworkDatabase(file);
  try {
    const network = readNetwork(reopened);
    expect(network.nodes).toEqual(original.nodes);
    expect(network.links).toEqual(original.links);
    expect(network.items).toHaveLength(original.items.length + 1);
    expect(network.items.at(-1)).toMatchObject({ nodeId: 'kagami', name: 'Проверка сохранения' });
  } finally {
    reopened.close();
  }
});
