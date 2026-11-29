import { expect, test } from '@playwright/test';

const getPlot = (page) => page.getByRole('group', { name: 'Узлы орбитальной сети' });
const getSearch = (page) => page.getByRole('searchbox', { name: 'Поиск по карте' });
const getZoom = (page) => page.getByRole('button', { name: /^Сбросить положение и масштаб/ });

test('finds nodes and sector items and centers the selected result', async ({ page }) => {
  await page.goto('/#map');
  const plot = getPlot(page);
  const search = getSearch(page);
  await expect(search).toBeVisible();
  await page.keyboard.press('/');
  await expect(search).toBeFocused();
  await search.fill('цукие');
  await page.getByRole('button', { name: 'Цукиё Узел' }).click();
  await expect(page.locator('#filter-name')).toHaveText('Цукиё');
  await expect(getZoom(page)).toHaveText('220%');
  await expect(plot).toBeFocused();

  await page.keyboard.press('/');
  await search.fill('резерв каналы');
  await expect(page.getByRole('list', { name: 'Результаты поиска' })).toContainText('Резервные каналы');
  await search.press('Enter');
  await expect(page.locator('#filter-name')).toHaveText('Кагами');
  await expect(page.locator('#network-items [data-search-match]')).toContainText('Резервные каналы');
  await expect(plot.locator('.sector-item[data-search-match] span')).toBeInViewport();
  await expect(plot.locator('.sector-item:visible')).toHaveCount(1);

  await page.keyboard.press('/');
  await search.fill('Несуществующий результат');
  await expect(page.locator('#map-search-status')).toHaveText('Ничего не найдено');
  await search.press('Escape');
  await expect(search).toHaveValue('');
  await expect(page.locator('#map-search-status')).toBeEmpty();
});

test('applies and saves layout settings, hides labels, and recenters the map', async ({ page }) => {
  await page.goto('/#map');
  const plot = getPlot(page);
  const marker = plot.getByRole('button', { name: 'Такамадзё' });
  await expect(marker).toBeVisible();
  await page.getByText('Настройки отображения', { exact: true }).click();
  const rotation = page.getByRole('slider', { name: /Поворот колец/ });
  const size = page.getByRole('slider', { name: /Размер секторов/ });
  await expect(size).toBeDisabled();
  const beforeRotation = await marker.evaluate((element) => element.style.left);
  await rotation.press('ArrowRight');
  await expect(page.locator('#map-ring-angle')).toHaveText('15°');
  expect(await marker.evaluate((element) => element.style.left)).not.toBe(beforeRotation);

  await page.getByRole('button', { name: 'Hex' }).click();
  await expect(rotation).toBeDisabled();
  const point = plot.locator('.sector-item').first();
  const originalSize = await point.evaluate((element) => element.style.left);
  await size.press('Home');
  await expect(page.locator('#map-sector-percent')).toHaveText('65%');
  expect(await point.evaluate((element) => element.style.left)).not.toBe(originalSize);
  await page.getByLabel('Палитра').selectOption('iris');
  await expect(plot).toHaveAttribute('data-theme', 'iris');
  await page.getByLabel('Подписи при приближении').uncheck();
  await page.getByRole('button', { name: 'Сохранить настройки' }).click();
  await expect(page.locator('#map-save-status')).toHaveText('Настройки сохранены');

  await page.reload();
  await expect(plot).toHaveAttribute('data-layout', 'hex');
  await expect(plot).toHaveAttribute('data-theme', 'iris');
  await expect(plot).toHaveAttribute('data-hide-labels', '');
  await plot.getByRole('button', { name: 'Кагами' }).click();
  await expect(getZoom(page)).toHaveText('220%');
  const label = page.locator('#sector-items').getByText('Резервные каналы', { exact: true });
  await expect(label).toBeHidden();
  await page.getByText('Настройки отображения', { exact: true }).click();
  await expect(size).toHaveValue('65');
  await expect(rotation).toHaveValue('15');
  await page.getByLabel('Подписи при приближении').check();
  await expect(label).toBeVisible();
  await page.getByRole('button', { name: 'По центру' }).click();
  await expect(getZoom(page)).toHaveText('100%');
});
