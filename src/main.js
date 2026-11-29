import './styles.css';
import { mountFloatingAvatar } from './floating-avatar.js';
import { mountLocalChat } from './local-chat.js';
import { mountNetwork } from './network.js';

const sections = new Map([
  ['overview', { title: 'Командный центр', description: 'Состояние узлов и каналы связи' }],
  ['map', { title: 'Карта сети', description: 'Узлы и орбитальные связи' }],
  ['journal', { title: 'Журнал связи', description: 'Сообщения, сохранённые в этом браузере' }],
]);
const sectionLinks = document.querySelectorAll('[data-section]');
const title = document.querySelector('#page-title');
const description = document.querySelector('#page-description');
const network = document.querySelector('#network-view');
const journal = document.querySelector('#journal-view');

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
  setMapInteractive(section === 'map');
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
const setMapInteractive = mountNetwork();
renderSection();
window.addEventListener('hashchange', renderSection);
