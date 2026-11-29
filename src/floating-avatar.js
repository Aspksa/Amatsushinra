import { readLocal, writeLocal } from './storage.js';

const storageKey = 'amatsushinra.avatar-position';
const dragThreshold = 8;
const clamp = (value, max) => Math.max(0, Math.min(value, max));

export function mountFloatingAvatar(button, openChat) {
  const layer = button.parentElement;
  const savedPosition = readLocal(storageKey, {});
  let position = {
    x: Number.isFinite(savedPosition.x) ? clamp(savedPosition.x, 1) : 1,
    y: Number.isFinite(savedPosition.y) ? clamp(savedPosition.y, 1) : 1,
  };
  let gesture = null;
  let suppressPointerClick = false;

  function getLimits() {
    return {
      x: Math.max(0, layer.clientWidth - button.offsetWidth),
      y: Math.max(0, layer.clientHeight - button.offsetHeight),
    };
  }

  function render() {
    const limits = getLimits();
    button.style.left = `${position.x * limits.x}px`;
    button.style.top = `${position.y * limits.y}px`;
  }

  function cancelGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    suppressPointerClick = true;
    gesture = null;
    delete button.dataset.dragging;
    render();
  }

  function move(event) {
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (!gesture.dragged && Math.hypot(dx, dy) < dragThreshold) return;

    gesture.dragged = true;
    button.dataset.dragging = '';
    const limits = getLimits();
    button.style.left = `${clamp(gesture.left + dx, limits.x)}px`;
    button.style.top = `${clamp(gesture.top + dy, limits.y)}px`;
  }

  button.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || gesture) return;
    suppressPointerClick = false;
    gesture = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: button.offsetLeft,
      top: button.offsetTop,
      dragged: false,
    };
    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener('pointermove', (event) => {
    if (gesture?.id === event.pointerId) move(event);
  });

  button.addEventListener('pointerup', (event) => {
    if (gesture?.id !== event.pointerId) return;
    move(event);
    suppressPointerClick = gesture.dragged;
    if (gesture.dragged) {
      const limits = getLimits();
      position = {
        x: limits.x ? clamp(button.offsetLeft / limits.x, 1) : position.x,
        y: limits.y ? clamp(button.offsetTop / limits.y, 1) : position.y,
      };
      writeLocal(storageKey, position);
    }
    gesture = null;
    delete button.dataset.dragging;
    render();
  });

  button.addEventListener('pointercancel', cancelGesture);
  button.addEventListener('lostpointercapture', cancelGesture);
  button.addEventListener('click', (event) => {
    // Keyboard and assistive activation have no pointer click count.
    if (event.detail && suppressPointerClick) return;
    openChat();
  });

  new ResizeObserver(() => {
    if (!gesture) render();
  }).observe(layer);
  render();
}
