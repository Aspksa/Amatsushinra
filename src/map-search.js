function normalize(text) {
  return text.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim();
}

export function mountMapSearch(panel, nodesById, items, onSelect) {
  const form = panel.querySelector('#map-search');
  const input = panel.querySelector('#map-query');
  const results = panel.querySelector('#map-search-results');
  const status = panel.querySelector('#map-search-status');
  const records = [
    ...Array.from(nodesById.values(), (node) => ({ node, item: null, name: node.name, detail: 'Узел' })),
    ...items.map((item) => {
      const node = nodesById.get(item.nodeId);
      return { node, item, name: item.name, detail: `${node.name} · ${item.kind}` };
    }),
  ].map((record) => ({ ...record, title: normalize(record.name), index: normalize(`${record.name} ${record.detail}`) }));
  let matches = [];

  function closeResults() {
    matches = [];
    results.hidden = true;
    results.replaceChildren();
    status.textContent = '';
  }

  function choose(record) {
    input.value = record.name;
    closeResults();
    onSelect(record.node, record.item);
  }

  function updateResults() {
    const query = normalize(input.value);
    if (!query) {
      closeResults();
      return;
    }
    const terms = query.split(/\s+/);
    matches = records.filter((record) => terms.every((term) => record.index.includes(term))).sort((a, b) => {
      const rank = (record) => record.title === query ? 0 : record.title.startsWith(query) ? 1 : record.title.includes(query) ? 2 : 3;
      return rank(a) - rank(b);
    });
    const resultLimit = 10;
    results.replaceChildren(...matches.slice(0, resultLimit).map((record) => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      const name = document.createElement('strong');
      const detail = document.createElement('span');
      button.type = 'button';
      name.textContent = record.name;
      detail.textContent = record.detail;
      button.append(name, detail);
      button.addEventListener('click', () => choose(record));
      row.append(button);
      return row;
    }));
    results.hidden = matches.length === 0;
    if (!matches.length) status.textContent = 'Ничего не найдено';
    else if (matches.length > resultLimit) status.textContent = `Показано ${resultLimit} из ${matches.length}`;
    else status.textContent = `Найдено ${matches.length}`;
  }

  input.addEventListener('input', updateResults);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (matches.length) choose(matches[0]);
  });
  form.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !input.value) return;
    event.preventDefault();
    input.value = '';
    input.focus();
    closeResults();
  });
  document.addEventListener('keydown', (event) => {
    if (panel.hidden || !panel.getClientRects().length || event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    input.focus();
    input.select();
  });

  return () => {
    input.value = '';
    closeResults();
  };
}
