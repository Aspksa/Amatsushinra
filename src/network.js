import { mountMapCamera } from './map-camera.js';
import { mountMapPreferences, palettes, readMapPreferences } from './map-preferences.js';
import { mountMapSearch } from './map-search.js';
import { inHexagon, networkLayout } from './network-layout.js';

const states = { online: 'На связи', standby: 'Ожидание', offline: 'Нет связи' };
const sectorColors = {
  standby: ['#82684c', '#242522'],
  offline: ['#79575d', '#242126'],
};

export function mountNetwork({ hubId, nodes, links: nodeLinks, items }) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const hub = byId.get(hubId);
  const links = nodeLinks.map(([a, b]) => [byId.get(a), byId.get(b)]);
  const neighbors = new Map(nodes.map((node) => [node, new Set()]));
  for (const [a, b] of links) {
    neighbors.get(a).add(b);
    neighbors.get(b).add(a);
  }

  const plot = document.querySelector('#network-plot');
  const canvas = document.querySelector('#orbit-canvas');
  const context = canvas.getContext('2d');
  const world = document.querySelector('#orbit-world');
  const map = document.querySelector('#orbit-nodes');
  const mapItems = document.querySelector('#sector-items');
  const list = document.querySelector('#node-list');
  const selectedState = document.querySelector('#selected-state');
  const selectedPanel = document.querySelector('#selected-node');
  const selectedName = document.querySelector('#selected-name');
  const selectedDescription = document.querySelector('#selected-description');
  const selectedLinks = document.querySelector('#selected-links');
  const selectedItems = document.querySelector('#network-items');
  const tooltip = document.querySelector('#node-tooltip');
  const tooltipName = document.querySelector('#tooltip-name');
  const tooltipDescription = document.querySelector('#tooltip-description');
  const tooltipAction = document.querySelector('#tooltip-action');
  const layoutPanel = document.querySelector('#layout-panel');
  const layoutButtons = layoutPanel.querySelectorAll('[data-layout]');
  const commandRail = document.querySelector('#command-rail');
  const detailRail = document.querySelector('#detail-rail');
  const nodesPanel = document.querySelector('#nodes-panel');
  const filterPanel = document.querySelector('#map-filter');
  const filterName = document.querySelector('#filter-name');
  const clearFilter = document.querySelector('#clear-filter');
  const mapDescription = document.querySelector('#map-description');
  const mapPanel = plot.closest('.map-panel');
  const narrowScreen = matchMedia('(max-width: 605px)');
  const canHover = matchMedia('(hover: hover)');
  document.querySelector('#node-count').textContent = nodes.length;

  const camera = mountMapCamera(plot);
  const preferences = readMapPreferences();
  let palette = palettes.ocean;
  let selectedNode = hub;
  let selectedItem = null;
  let previewNode = null;
  let filterNode = null;
  let activeLayout = 'rings';
  let interactive = false;
  let geometry;

  function draw() {
    const { clientWidth: width, clientHeight: height } = plot;
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    const { points, radius } = geometry;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    for (let i = 0; i < 145; i++) {
      const x = ((i * 73 % 151) / 151) * width;
      const y = ((i * 107 % 157) / 157) * height;
      context.fillStyle = palette.dust[Number(i % 7 === 0)];
      context.fillRect(x, y, i % 7 ? 1 : 2, 1);
    }

    if (activeLayout === 'rings') {
      drawRings(context, width, height, palette);
    } else {
      for (const [node, center] of points) {
        drawSector(context, center, radius, activeLayout, sectorColors[node.state] ?? palette.sector, isFiltered(node));
      }
    }

    const emphasizedNode = previewNode ?? selectedNode;
    const highlighted = [];
    for (const link of links) {
      if (link.includes(emphasizedNode)) highlighted.push(link);
      else if (!filterNode) drawLink(link, false);
    }
    for (const link of highlighted) drawLink(link, true);

    function drawLink([first, second], emphasized) {
      if (isFiltered(first) || isFiltered(second)) return;
      context.beginPath();
      context.lineWidth = emphasized ? 1.7 : 1;
      context.strokeStyle = emphasized ? palette.active : palette.edge;
      context.setLineDash(emphasized || first === hub ? [] : [3, 5]);
      context.moveTo(points.get(first).x, points.get(first).y);
      context.lineTo(points.get(second).x, points.get(second).y);
      context.stroke();
    }
  }

  function isFiltered(node) {
    return filterNode && node !== filterNode && !neighbors.get(filterNode).has(node);
  }

  function arrange() {
    if (!plot.clientWidth || !plot.clientHeight) return;
    geometry = networkLayout(nodes, hub, activeLayout, plot.clientWidth, plot.clientHeight, interactive ? preferences : undefined);
    const itemRadius = (geometry.radius || 40) * 0.65;
    for (const [node, { marker, mapPoints }] of entries) {
      const center = geometry.points.get(node);
      marker.style.left = `${center.x}px`;
      marker.style.top = `${center.y}px`;
      for (const [index, point] of mapPoints.entries()) {
        const angle = (index + 0.2) * 2 * Math.PI / mapPoints.length;
        const x = Math.cos(angle) * itemRadius;
        const y = Math.sin(angle) * itemRadius;
        point.style.left = `${center.x + x}px`;
        point.style.top = `${center.y + y}px`;
        point.toggleAttribute('data-label-left', x > 0);
      }
    }
    draw();
    positionTooltip();
  }

  function positionTooltip() {
    if (!previewNode) return;
    const panel = plot.getBoundingClientRect();
    const marker = entries.get(previewNode).marker.getBoundingClientRect();
    const tip = tooltip.getBoundingClientRect();
    const x = marker.right - panel.left + 12;
    const left = x + tip.width > panel.width - 8 ? marker.left - panel.left - tip.width - 12 : x;
    const top = marker.top - panel.top - 6;
    tooltip.style.left = `${Math.max(8, Math.min(left, panel.width - tip.width - 8))}px`;
    tooltip.style.top = `${Math.max(8, Math.min(top, panel.height - tip.height - 8))}px`;
  }

  function renderHighlights() {
    const connected = neighbors.get(previewNode ?? selectedNode);
    for (const [node, { marker, mapPoints }] of entries) {
      marker.toggleAttribute('data-connected', connected.has(node) && !isFiltered(node));
      marker.toggleAttribute('data-preview', node === previewNode);
      marker.toggleAttribute('data-filtered-out', Boolean(isFiltered(node)));
      for (const point of mapPoints) {
        point.hidden = Boolean(isFiltered(node));
        point.toggleAttribute('data-label', !filterNode || node === filterNode);
        point.toggleAttribute('data-search-match', node === selectedNode && point.dataset.itemName === selectedItem?.name);
      }
    }
    if (geometry && plot.clientWidth) draw();
  }

  function preview(node) {
    if (node && isFiltered(node)) node = null;
    if (node === previewNode) return;
    if (previewNode) entries.get(previewNode).marker.removeAttribute('aria-describedby');
    previewNode = node;
    tooltip.hidden = !node;
    if (node) {
      tooltipName.textContent = node.name;
      tooltipDescription.textContent = node.description;
      tooltipAction.textContent = interactive
        ? node === filterNode ? 'Нажмите, чтобы снять фильтр' : 'Нажмите, чтобы отфильтровать связи'
        : node === hub ? 'Нажмите, чтобы открыть Segundo Cérebro' : states[node.state];
      entries.get(node).marker.setAttribute('aria-describedby', tooltip.id);
      positionTooltip();
    }
    renderHighlights();
  }

  function renderItems() {
    const relevantItems = interactive ? items.filter((item) => item.nodeId === selectedNode.id) : items;
    selectedItems.replaceChildren(...relevantItems.map((item) => {
      const row = document.createElement('li');
      const name = document.createElement('strong');
      const category = document.createElement('span');
      name.textContent = item.name;
      category.textContent = interactive ? item.kind : byId.get(item.nodeId).name;
      row.toggleAttribute('data-search-match', interactive && selectedItem === item);
      row.append(name, category);
      return row;
    }));
  }

  function select(node, item = null) {
    selectedNode = node;
    selectedItem = item;
    for (const [entry, { marker, row }] of entries) {
      const selected = String(entry === node);
      if (entry === hub && !interactive) marker.removeAttribute('aria-pressed');
      else marker.setAttribute('aria-pressed', selected);
      row.setAttribute('aria-pressed', selected);
    }
    selectedState.dataset.state = node.state;
    selectedState.textContent = states[node.state];
    selectedName.textContent = node.name;
    selectedDescription.textContent = node.description;
    selectedLinks.textContent = [...neighbors.get(node)].map((neighbor) => neighbor.name).join(', ') || 'Связей нет';
    filterPanel.hidden = !filterNode;
    filterName.textContent = filterNode?.name ?? '';
    renderItems();
    renderHighlights();
  }

  function activate(node) {
    if (!interactive && node === hub) {
      location.hash = 'map';
      return;
    }

    preview(null);
    if (interactive) filterNode = filterNode === node ? null : node;
    select(node);
    if (filterNode && activeLayout === 'hex') {
      const point = geometry.points.get(node);
      camera.focusAt(point.x, point.y);
    }
  }

  function tileAt(event) {
    if (activeLayout !== 'hex' || !geometry) return null;
    const rect = world.getBoundingClientRect();
    const x = (event.clientX - rect.left) * plot.clientWidth / rect.width;
    const y = (event.clientY - rect.top) * plot.clientHeight / rect.height;
    for (const [node, point] of geometry.points) {
      if (inHexagon(x - point.x, y - point.y, geometry.radius)) return node;
    }
    return null;
  }

  function markerNode(target) {
    return byId.get(target.closest('.orbit-node')?.dataset.nodeId);
  }

  const entries = new Map(nodes.map((node) => {
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = node === hub ? 'orbit-node orbit-center' : 'orbit-node';
    marker.dataset.nodeId = node.id;
    marker.dataset.state = node.state;
    marker.setAttribute('aria-label', node.name);
    const target = document.createElement('span');
    target.className = 'orbit-target';
    target.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'orbit-label';
    label.textContent = node.name;
    marker.append(target, label);
    map.append(marker);

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'node-row';
    row.dataset.state = node.state;
    const dot = document.createElement('span');
    dot.className = 'status-dot';
    const name = document.createElement('span');
    name.textContent = node.name;
    const state = document.createElement('span');
    state.className = 'row-state';
    state.textContent = states[node.state];
    const description = document.createElement('span');
    description.className = 'row-description';
    description.textContent = node.description;
    row.setAttribute('aria-label', `${node.name} ${state.textContent}`);
    row.append(dot, name, state, description);
    list.append(row);

    const mapPoints = items.filter((item) => item.nodeId === node.id).map((item) => {
      const point = document.createElement('span');
      point.className = 'sector-item';
      point.dataset.state = node.state;
      point.dataset.itemName = item.name;
      const label = document.createElement('span');
      label.textContent = item.name;
      point.append(label);
      mapItems.append(point);
      return point;
    });

    marker.addEventListener('click', () => activate(node));
    row.addEventListener('click', () => {
      preview(null);
      filterNode = null;
      select(node);
    });
    return [node, { marker, row, mapPoints }];
  }));

  function setLayout(mode) {
    preview(null);
    activeLayout = mode;
    plot.dataset.layout = mode;
    for (const button of layoutButtons) button.setAttribute('aria-pressed', String(button.dataset.layout === mode));
    arrange();
  }

  function applyPreferences() {
    const theme = interactive ? preferences.theme : 'ocean';
    palette = palettes[theme];
    plot.dataset.theme = theme;
    plot.toggleAttribute('data-hide-labels', interactive && !preferences.labels);
    setLayout(interactive ? preferences.layout : 'rings');
  }

  const syncPreferences = mountMapPreferences(layoutPanel, preferences, applyPreferences, () => {
    preview(null);
    camera.reset();
  });

  const clearSearch = mountMapSearch(layoutPanel, byId, items, (node, item) => {
    preview(null);
    filterNode = node;
    select(node, item);
    const point = geometry?.points.get(node);
    if (point) camera.focusAt(point.x, point.y);
    plot.focus({ preventScroll: true });
    if (narrowScreen.matches) plot.scrollIntoView({ block: 'nearest' });
  });

  for (const button of layoutButtons) {
    button.addEventListener('click', () => {
      if (preferences.layout === button.dataset.layout) return;
      preferences.layout = button.dataset.layout;
      camera.reset();
      syncPreferences();
      applyPreferences();
    });
  }

  plot.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') {
      preview(event.buttons ? null : markerNode(event.target) ?? tileAt(event));
      positionTooltip();
    }
  });
  plot.addEventListener('pointerleave', () => preview(null));
  plot.addEventListener('wheel', () => preview(null), { passive: true });
  plot.addEventListener('focusin', (event) => {
    if (event.target.matches('.orbit-node:focus-visible')) preview(markerNode(event.target));
  });
  plot.addEventListener('focusout', () => preview(null));
  plot.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') preview(null);
  });
  plot.addEventListener('click', (event) => {
    if (event.target.closest('.orbit-node')) return;
    const node = tileAt(event);
    if (node) activate(node);
  });

  clearFilter.addEventListener('click', () => {
    filterNode = null;
    preview(null);
    select(selectedNode);
    camera.reset();
    layoutPanel.querySelector('[aria-pressed="true"]').focus();
  });

  new ResizeObserver(arrange).observe(plot);

  function placeLayoutPanel() {
    if (interactive && narrowScreen.matches) mapPanel.before(layoutPanel);
    else if (layoutPanel.parentElement !== detailRail) detailRail.prepend(layoutPanel);
  }

  function describeMap() {
    if (!interactive) mapDescription.textContent = `Откройте подробную карту через узел «${hub.name}»`;
    else mapDescription.textContent = canHover.matches
      ? 'Наведите на узел для подсказки. Нажмите, чтобы отфильтровать связи.'
      : 'Нажмите на узел, чтобы отфильтровать связи.';
  }

  narrowScreen.addEventListener('change', placeLayoutPanel);
  canHover.addEventListener('change', describeMap);

  return function setMapInteractive(enabled) {
    interactive = enabled;
    commandRail.hidden = enabled;
    layoutPanel.hidden = !enabled;
    detailRail.tabIndex = enabled ? -1 : 0;
    if (enabled && nodesPanel.parentElement !== detailRail) selectedPanel.after(nodesPanel);
    if (!enabled && nodesPanel.parentElement !== commandRail) commandRail.append(nodesPanel);
    if (!enabled) {
      filterNode = null;
      clearSearch();
    }
    placeLayoutPanel();
    describeMap();
    entries.get(hub).marker.setAttribute('aria-label', enabled ? hub.name : `${hub.name} — открыть Segundo Cérebro`);
    camera.setEnabled(enabled);
    applyPreferences();
    select(selectedNode);
  };
}

function drawRings(context, width, height, palette) {
  const x = width / 2;
  const y = height / 2;
  context.strokeStyle = palette.grid;
  context.beginPath();
  context.moveTo(x, 0);
  context.lineTo(x, height);
  context.moveTo(0, y);
  context.lineTo(width, y);
  context.stroke();

  for (const radius of [0.32, 0.56, 0.87, 1, 1.13]) {
    context.beginPath();
    context.setLineDash(radius === 0.87 ? [] : [2, 5]);
    context.strokeStyle = radius === 0.87 ? palette.ring : palette.rings;
    context.ellipse(x, y, width * 0.34 * radius, height * 0.4 * radius, 0, 0, Math.PI * 2);
    context.stroke();
  }
}

function drawSector(context, { x, y }, radius, mode, [outline, surface], faded) {
  context.save();
  context.globalAlpha = faded ? 0.18 : 1;
  context.beginPath();
  if (mode === 'circle') {
    context.arc(x, y, radius, 0, Math.PI * 2);
  } else {
    for (let side = 0; side < 6; side++) {
      const angle = (-0.5 + side / 3) * Math.PI;
      const cornerX = x + Math.cos(angle) * radius;
      const cornerY = y + Math.sin(angle) * radius;
      if (!side) context.moveTo(cornerX, cornerY);
      else context.lineTo(cornerX, cornerY);
    }
    context.closePath();
  }
  context.fillStyle = surface;
  context.strokeStyle = outline;
  context.fill();
  context.stroke();
  context.restore();
}
