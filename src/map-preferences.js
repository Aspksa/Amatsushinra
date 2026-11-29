import { readLocal, writeLocal } from './storage.js';

const storageKey = 'amatsushinra.map-preferences';
const layouts = ['rings', 'circle', 'hex'];

export const palettes = {
  ocean: {
    grid: '#193739', rings: '#254345', ring: '#2d5251', dust: ['#1f4445', '#33796e'],
    active: '#71d8b9', edge: '#294948', sector: ['#2c6761', '#14292c'],
  },
  iris: {
    grid: '#302c48', rings: '#484060', ring: '#5a507a', dust: ['#3f3856', '#796aa2'],
    active: '#c6a6fc', edge: '#453b60', sector: ['#66568d', '#29233c'],
  },
  amber: {
    grid: '#392c22', rings: '#574432', ring: '#6c5339', dust: ['#4c3928', '#8c6642'],
    active: '#ffc585', edge: '#533f31', sector: ['#8b6644', '#30251d'],
  },
};

function isStep(value, min, max, step) {
  return Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0;
}

export function readMapPreferences() {
  const saved = readLocal(storageKey, {});
  return {
    layout: layouts.includes(saved.layout) ? saved.layout : 'rings',
    theme: typeof saved.theme === 'string' && Object.hasOwn(palettes, saved.theme) ? saved.theme : 'ocean',
    labels: saved.labels !== false,
    rotation: isStep(saved.rotation, 0, 345, 15) ? saved.rotation : 0,
    sectorSize: isStep(saved.sectorSize, 65, 105, 5) ? saved.sectorSize : 100,
  };
}

export function mountMapPreferences(panel, preferences, onChange, onRecenter) {
  const theme = panel.querySelector('#map-theme');
  const labels = panel.querySelector('#map-labels');
  const rotation = panel.querySelector('#map-ring-rotation');
  const size = panel.querySelector('#map-sector-size');
  const angle = panel.querySelector('#map-ring-angle');
  const percent = panel.querySelector('#map-sector-percent');
  const feedback = panel.querySelector('#map-save-status');
  theme.value = preferences.theme;
  labels.checked = preferences.labels;
  rotation.value = preferences.rotation;
  size.value = preferences.sectorSize;

  function updateLayoutControls() {
    angle.value = `${preferences.rotation}°`;
    percent.value = `${preferences.sectorSize}%`;
    rotation.disabled = preferences.layout !== 'rings';
    size.disabled = preferences.layout === 'rings';
  }

  panel.querySelector('.map-settings-fields').addEventListener('input', () => {
    preferences.theme = theme.value;
    preferences.labels = labels.checked;
    preferences.rotation = Number(rotation.value);
    preferences.sectorSize = Number(size.value);
    updateLayoutControls();
    feedback.textContent = '';
    onChange();
  });
  panel.querySelector('#map-recenter').addEventListener('click', onRecenter);
  panel.querySelector('#map-save').addEventListener('click', () => {
    feedback.textContent = writeLocal(storageKey, preferences)
      ? 'Настройки сохранены'
      : 'Браузер не разрешил сохранить настройки';
  });
  updateLayoutControls();

  return () => {
    feedback.textContent = '';
    updateLayoutControls();
  };
}
