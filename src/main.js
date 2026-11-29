import './styles.css';
import { mountFloatingAvatar } from './floating-avatar.js';
import { mountLocalChat } from './local-chat.js';
import { mountNetwork } from './network.js';
import demoNetwork from './data/network.json';

const sections = new Map([
  ['overview', { title: 'Командный центр', description: 'Состояние узлов и каналы связи' }],
  ['map', { title: 'Segundo Cérebro', description: 'Подробная карта сети' }],
  ['journal', { title: 'Журнал связи', description: 'Сообщения, сохранённые в этом браузере' }],
]);
const sectionLinks = document.querySelectorAll('[data-section]');
const title = document.querySelector('#page-title');
const description = document.querySelector('#page-description');
const network = document.querySelector('#network-view');
const journal = document.querySelector('#journal-view');
const back = document.querySelector('#back-to-command');
const openJournal = document.querySelector('#open-journal');
let setMapInteractive;
let currentSection;

function renderSection() {
  const hash = location.hash.slice(1);
  const section = sections.has(hash) ? hash : 'overview';
  const content = sections.get(section);
  title.textContent = content.title;
  description.textContent = content.description;
  document.title = `${content.title} — Amatsushinra`;
  network.hidden = section === 'journal';
  journal.hidden = section !== 'journal';
  network.classList.toggle('map-view', section === 'map');
  back.hidden = section !== 'map';
  openJournal.hidden = section === 'map';
  setMapInteractive?.(section === 'map');
  if (section !== currentSection && currentSection) window.scrollTo(0, 0);
  currentSection = section;
  for (const link of sectionLinks) {
    if (link.dataset.section === section) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

const avatar = document.querySelector('#floating-avatar');
const chatButton = document.querySelector('#open-chat');
const openChat = mountLocalChat([avatar, chatButton]);
chatButton.addEventListener('click', openChat);
mountFloatingAvatar(avatar, openChat);
renderSection();
window.addEventListener('hashchange', renderSection);

async function loadNetwork() {
  try {
    const response = await fetch(new URL('api/network', document.baseURI), { signal: AbortSignal.timeout(2500) });
    if (response.ok && response.headers.get('Content-Type')?.includes('application/json')) {
      return { data: await response.json(), database: true };
    }
  } catch {
    // A static deployment can still use the bundled demo network.
  }
  return { data: demoNetwork, database: false };
}

const { data, database } = await loadNetwork();
setMapInteractive = mountNetwork(data);
document.querySelector('#network-source').textContent = database ? 'SQLite · Демо' : 'Демо из сборки';
network.removeAttribute('aria-busy');
renderSection();
