const hexDirections = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

function hexPositions(count) {
  const positions = [{ x: 0, y: 0 }];
  for (let ring = 1; positions.length < count; ring++) {
    let q = 0;
    let r = -ring;
    for (const [dq, dr] of hexDirections) {
      for (let step = 0; step < ring && positions.length < count; step++) {
        positions.push({ x: Math.sqrt(3) * (q + r / 2), y: 1.5 * r });
        q += dq;
        r += dr;
      }
    }
  }
  return positions;
}

export function networkLayout(nodes, hub, mode, width, height, { rotation = 0, sectorSize = 100 } = {}) {
  const centerX = width / 2;
  const centerY = height / 2;
  const size = Math.min(width, height);
  const ordered = [hub, ...nodes.filter((node) => node !== hub)];

  if (mode === 'hex') {
    const offsets = hexPositions(ordered.length);
    const widthUnits = 2 * Math.max(...offsets.map(({ x }) => Math.abs(x))) + 2;
    const heightUnits = 2 * Math.max(...offsets.map(({ y }) => Math.abs(y))) + 2.4;
    const spacing = Math.min(width / widthUnits, height / heightUnits);
    return {
      radius: spacing * 0.94 * sectorSize / 100,
      points: new Map(ordered.map((node, index) => [node, {
        x: centerX + offsets[index].x * spacing,
        y: centerY + offsets[index].y * spacing,
      }])),
    };
  }

  if (mode === 'circle') {
    const points = new Map([[hub, { x: centerX, y: centerY }]]);
    for (const [index, node] of ordered.slice(1).entries()) {
      const angle = (index / (ordered.length - 1) - 0.25) * 2 * Math.PI;
      points.set(node, { x: centerX + Math.cos(angle) * width * 0.33, y: centerY + Math.sin(angle) * height * 0.34 });
    }
    return { radius: Math.min(size * 0.112, 2.1 * size / ordered.length) * sectorSize / 100, points };
  }

  const radians = rotation * Math.PI / 180;
  const sine = Math.sin(radians);
  const cosine = Math.cos(radians);
  const points = new Map(nodes.map((node) => {
    const x = node.x - 50;
    const y = node.y - 50;
    return [node, {
      x: centerX + (x * cosine - y * sine) * width / 100,
      y: centerY + (x * sine + y * cosine) * height / 100,
    }];
  }));
  return { radius: 0, points };
}

export function inHexagon(x, y, radius) {
  return Math.abs(x) <= Math.sqrt(3) * radius / 2
    && Math.abs(y) <= radius - Math.abs(x) / Math.sqrt(3);
}
