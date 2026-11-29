const nodes = [
  { name: 'Синра', x: 50, y: 50, state: 'online', description: 'Центральный узел орбитальной сети.' },
  { name: 'Такамадзё', x: 50, y: 15, state: 'online', description: 'Координация наблюдений в северном секторе.' },
  { name: 'Аматэру', x: 79, y: 31, state: 'online', description: 'Основной ретранслятор открытых каналов.' },
  { name: 'Кагами', x: 78, y: 70, state: 'standby', description: 'Резервный ретранслятор, готовый к активации.' },
  { name: 'Фудзин', x: 50, y: 85, state: 'online', description: 'Станция дальней орбитальной навигации.' },
  { name: 'Цукиё', x: 22, y: 70, state: 'offline', description: 'Последний сеанс связи с узлом завершён.' },
  { name: 'Минамо', x: 21, y: 31, state: 'online', description: 'Узел сбора телеметрии в западном секторе.' },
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
  document.querySelector('#node-count').textContent = nodes.length;

  let selectedNode = nodes[0];
  function draw() {
    const { width, height } = plot.getBoundingClientRect();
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

    context.setLineDash([]);
    for (const node of nodes.slice(1)) {
      context.beginPath();
      context.lineWidth = node === selectedNode ? 1.5 : 1;
      context.strokeStyle = node === selectedNode ? '#61c8aa' : '#244744';
      context.moveTo(centerX, centerY);
      context.lineTo(width * node.x / 100, height * node.y / 100);
      context.stroke();
    }
  }

  function select(node) {
    selectedNode = node;
    for (const pair of buttons) {
      for (const button of pair.elements) button.setAttribute('aria-pressed', String(pair.node === node));
    }
    selectedState.dataset.state = node.state;
    selectedState.textContent = states[node.state];
    selectedName.textContent = node.name;
    selectedDescription.textContent = node.description;
    draw();
  }

  const buttons = nodes.map((node, index) => {
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = index === 0 ? 'orbit-node orbit-center' : 'orbit-node';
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
    return { node, elements: [marker, row] };
  });

  select(selectedNode);
  new ResizeObserver(draw).observe(plot);
}
