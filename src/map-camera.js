const minScale = 1;
const maxScale = 3;
const zoomStep = 1.25;
const dragThreshold = 6;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function measure(points) {
  const [first, second] = points.values();
  if (!second) return { x: first.x, y: first.y, distance: 0 };
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y),
  };
}

export function mountMapCamera(plot) {
  const world = plot.querySelector('#orbit-world');
  const controls = document.querySelector('#map-controls');
  const zoomOut = document.querySelector('#map-zoom-out');
  const zoomIn = document.querySelector('#map-zoom-in');
  const resetButton = document.querySelector('#map-reset');
  const pointers = new Map();
  let view = { x: 0, y: 0, scale: 1 };
  let enabled = false;
  let previous = null;
  let suppressClick = false;

  function render() {
    if (!enabled) {
      world.style.removeProperty('transform');
      world.style.removeProperty('--marker-scale');
      delete plot.dataset.closeup;
      return;
    }

    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
    world.style.setProperty('--marker-scale', 1 / view.scale);
    plot.toggleAttribute('data-closeup', view.scale >= 1.65);
    const percent = `${Math.round(view.scale * 100)}%`;
    if (resetButton.textContent !== percent) resetButton.textContent = percent;
    resetButton.setAttribute('aria-label', `Сбросить положение и масштаб (${percent})`);
    zoomOut.setAttribute('aria-disabled', String(view.scale === minScale));
    zoomIn.setAttribute('aria-disabled', String(view.scale === maxScale));
  }

  function update(x, y, scale = view.scale, animate = false) {
    if (!plot.clientWidth || !plot.clientHeight) return;
    const panRange = (scale - 1) / 2 + 0.2;
    const limitX = plot.clientWidth * panRange;
    const limitY = plot.clientHeight * panRange;
    view = { x: clamp(x, -limitX, limitX), y: clamp(y, -limitY, limitY), scale };
    world.classList.toggle('focusing', animate);
    render();
  }

  function zoom(factor, x = 0, y = 0, nextX = x, nextY = y) {
    const scale = clamp(view.scale * factor, minScale, maxScale);
    const ratio = scale / view.scale;
    update(nextX + (view.x - x) * ratio, nextY + (view.y - y) * ratio, scale);
  }

  zoomOut.addEventListener('click', () => zoom(1 / zoomStep));
  zoomIn.addEventListener('click', () => zoom(zoomStep));
  resetButton.addEventListener('click', () => update(0, 0, 1));

  plot.addEventListener('wheel', (event) => {
    if (!enabled || event.ctrlKey || event.metaKey || !event.deltaY) return;
    if (view.scale === minScale && event.deltaY > 0) return;
    event.preventDefault();
    const plotRect = plot.getBoundingClientRect();
    const multiplier = [1, 16, plot.clientHeight][event.deltaMode] ?? 1;
    const delta = clamp(event.deltaY * multiplier, -160, 160);
    zoom(Math.exp(-delta * 0.002), event.clientX - plotRect.left - plotRect.width / 2,
      event.clientY - plotRect.top - plotRect.height / 2);
  }, { passive: false });

  plot.addEventListener('pointerdown', (event) => {
    if (!enabled || event.button !== 0 || pointers.size >= 2) return;
    suppressClick = pointers.size > 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    previous = measure(pointers);
    // Touch already captures implicitly. Capture mouse drags at the original click target.
    if (event.pointerType === 'mouse') event.target.setPointerCapture(event.pointerId);
  });

  function move(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const next = measure(pointers);
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;

    if (!suppressClick && Math.hypot(dx, dy) < dragThreshold) return;
    suppressClick = true;
    plot.dataset.panning = '';
    if (pointers.size === 2 && previous.distance > 0) {
      const rect = plot.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      zoom(next.distance / previous.distance, previous.x - centerX, previous.y - centerY,
        next.x - centerX, next.y - centerY);
    } else {
      update(view.x + dx, view.y + dy);
    }
    previous = next;
  }

  function endGesture(event) {
    if (!pointers.delete(event.pointerId)) return;
    previous = pointers.size ? measure(pointers) : null;
    if (!previous) delete plot.dataset.panning;
  }

  plot.addEventListener('pointermove', move);
  plot.addEventListener('pointerup', endGesture);
  plot.addEventListener('pointercancel', endGesture);
  plot.addEventListener('lostpointercapture', endGesture);
  plot.addEventListener('click', (event) => {
    if (!enabled || !suppressClick || !event.detail) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  const keyboardActions = {
    ArrowLeft: () => update(view.x - 50, view.y),
    ArrowRight: () => update(view.x + 50, view.y),
    ArrowUp: () => update(view.x, view.y - 50),
    ArrowDown: () => update(view.x, view.y + 50),
    '+': () => zoom(zoomStep),
    '=': () => zoom(zoomStep),
    '-': () => zoom(1 / zoomStep),
    Home: () => update(0, 0, 1),
  };

  plot.addEventListener('keydown', (event) => {
    if (!enabled || event.target !== plot || event.ctrlKey || event.metaKey || event.altKey) return;
    if (!Object.hasOwn(keyboardActions, event.key)) return;
    event.preventDefault();
    keyboardActions[event.key]();
  });

  plot.addEventListener('focusin', (event) => {
    if (!enabled || !event.target.matches('.orbit-node:focus-visible')) return;
    const plotRect = plot.getBoundingClientRect();
    const marker = event.target.getBoundingClientRect();
    const left = plotRect.left - marker.left + 8;
    const right = plotRect.right - marker.right - 8;
    const top = plotRect.top - marker.top + 8;
    const bottom = plotRect.bottom - marker.bottom - 26;
    update(view.x + clamp(0, left, right), view.y + clamp(0, top, bottom));
  });

  new ResizeObserver(() => {
    if (enabled) update(view.x, view.y);
  }).observe(plot);

  function setEnabled(isEnabled) {
    enabled = isEnabled;
    controls.hidden = !enabled;
    if (enabled) {
      plot.tabIndex = 0;
      plot.setAttribute('aria-describedby', 'map-help');
      update(view.x, view.y);
    } else {
      pointers.clear();
      previous = null;
      delete plot.dataset.panning;
      plot.removeAttribute('tabindex');
      plot.removeAttribute('aria-describedby');
      world.classList.remove('focusing');
      render();
    }
  }
  return {
    setEnabled,
    reset: () => update(0, 0, 1),
    focusAt(x, y) {
      const scale = 2.2;
      update((plot.clientWidth / 2 - x) * scale, (plot.clientHeight / 2 - y) * scale, scale, true);
    },
  };
}
