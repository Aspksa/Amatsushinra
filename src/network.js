import { mountMapCamera } from './map-camera.js';

const nodes = [
  { id: 'shinra', name: 'Синра', x: 50, y: 50, state: 'online', description: 'Центральный узел орбитальной сети.' },
  { id: 'takamadjo', name: 'Такамадзё', x: 50, y: 15, state: 'online', description: 'Координация наблюдений в северном секторе.' },
  { id: 'amateru', name: 'Аматэру', x: 79, y: 31, state: 'online', description: 'Основной ретранслятор открытых каналов.' },
  { id: 'kagami', name: 'Кагами', x: 78, y: 70, state: 'standby', description: 'Резервный ретранслятор, готовый к активации.' },
  { id: 'fujin', name: 'Фудзин', x: 50, y: 85, state: 'online', description: 'Станция дальней орбитальной навигации.' },
  { id: 'tsukiyo', name: 'Цукиё', x: 22, y: 70, state: 'offline', description: 'Последний сеанс связи с узлом завершён.' },
  { id: 'minamo', name: 'Минамо', x: 21, y: 31, state: 'online', description: 'Узел сбора телеметрии в западном секторе.' },
];

const [hub, ...satellites] = nodes;
const nodesById = new Map(nodes.map((node) => [node.id, node]));
const links = [
  ...satellites.map((node) => [hub, node]),
  ...[
    ['takamadjo', 'amateru'],
    ['amateru', 'kagami'],
    ['kagami', 'fujin'],
    ['fujin', 'tsukiyo'],
    ['tsukiyo', 'minamo'],
    ['minamo', 'takamadjo'],
  ].map(([first, second]) => [nodesById.get(first), nodesById.get(second)]),
];
const states = { online: 'На связи', standby: 'Ожидание', offline: 'Нет связи' };

export function mountNetwork() {
  const plot = document.querySelector('#network-plot');
  const canvas = document.querySelector('#orbit-canvas');
  const context = canvas.getContext('2d');
  const map = document.querySelector('#orbit-nodes');
  const list = document.querySelector('#node-list');
  const selectedState = document.querySelector('#selected-state');
  const selectedName = document.querySelector('#selected-name');
  const selectedDescription = document.querySelector('#selected-description');
  const selectedLinks = document.querySelector('#selected-links');
  document.querySelector('#node-count').textContent = nodes.length;

  let selectedNode = hub;
  function draw() {
    const { clientWidth: width, clientHeight: height } = plot;
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const centerX = width / 2;
    const centerY = height / 2;
    const scaleX = width * 0.34;
    const scaleY = height * 0.4;

    for (let i = 0; i < 145; i++) {
      const x = ((i * 73 % 151) / 151) * width;
      const y = ((i * 107 % 157) / 157) * height;
      context.fillStyle = i % 7 ? '#1f4445' : '#33796e';
      context.fillRect(x, y, i % 7 ? 1 : 2, 1);
    }

    context.strokeStyle = '#193739';
    context.beginPath();
    context.moveTo(centerX, 0);
    context.lineTo(centerX, height);
    context.moveTo(0, centerY);
    context.lineTo(width, centerY);
    context.stroke();

    for (const radius of [0.32, 0.56, 0.87, 1, 1.13]) {
      context.beginPath();
      context.setLineDash(radius === 0.87 ? [] : [2, 5]);
      context.strokeStyle = radius === 0.87 ? '#2d5251' : '#254345';
      context.ellipse(centerX, centerY, scaleX * radius, scaleY * radius, 0, 0, Math.PI * 2);
      context.stroke();
    }

    function drawLink([first, second], emphasized) {
      context.beginPath();
      context.lineWidth = emphasized ? 1.7 : 1;
      context.strokeStyle = emphasized ? '#71d8b9' : '#294948';
      context.setLineDash(emphasized || first === hub ? [] : [3, 5]);
      context.moveTo(width * first.x / 100, height * first.y / 100);
      context.lineTo(width * second.x / 100, height * second.y / 100);
      context.stroke();
    }

    const activeLinks = [];
    for (const link of links) {
      if (link.includes(selectedNode)) activeLinks.push(link);
      else drawLink(link, false);
    }
    for (const link of activeLinks) drawLink(link, true);
  }

  function select(node) {
    selectedNode = node;
    const neighbors = new Set(links.filter((link) => link.includes(node)).map(([first, second]) =>
      first === node ? second : first,
    ));
    for (const { node: entry, marker, row } of buttons) {
      const selected = String(entry === node);
      marker.setAttribute('aria-pressed', selected);
      marker.toggleAttribute('data-connected', neighbors.has(entry));
      row.setAttribute('aria-pressed', selected);
    }
    selectedState.dataset.state = node.state;
    selectedState.textContent = states[node.state];
    selectedName.textContent = node.name;
    selectedDescription.textContent = node.description;
    selectedLinks.textContent = [...neighbors].map((neighbor) => neighbor.name).join(', ');
    draw();
  }

  const buttons = nodes.map((node) => {
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = node === hub ? 'orbit-node orbit-center' : 'orbit-node';
    marker.dataset.state = node.state;
    marker.style.left = `${node.x}%`;
    marker.style.top = `${node.y}%`;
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
    row.append(dot, name, state);
    list.append(row);

    marker.addEventListener('click', () => select(node));
    row.addEventListener('click', () => select(node));
    return { node, marker, row };
  });

  select(selectedNode);
  new ResizeObserver(draw).observe(plot);
  return mountMapCamera(plot);
}
