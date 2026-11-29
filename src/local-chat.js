import { readLocal, writeLocal } from './storage.js';

const storageKey = 'amatsushinra.messages';
const timeFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' });

export function mountLocalChat(openers) {
  const dialog = document.querySelector('#chat');
  const form = document.querySelector('#chat-form');
  const input = document.querySelector('#message-input');
  const chatLog = document.querySelector('#chat-messages');
  const journal = document.querySelector('#journal-messages');
  const saved = readLocal(storageKey, []);
  const messages = Array.isArray(saved) ? saved.filter((message) =>
    typeof message?.text === 'string' && Number.isFinite(new Date(message.time).getTime()),
  ) : [];

  function appendMessage(container, message) {
    const item = document.createElement('article');
    item.className = 'message';
    const time = document.createElement('time');
    const date = new Date(message.time);
    time.dateTime = date.toISOString();
    time.textContent = timeFormat.format(date);
    const text = document.createElement('p');
    text.textContent = message.text;
    item.append(time, text);
    container.append(item);
  }

  function renderLog(container, emptyMessage) {
    if (messages.length) {
      for (const message of messages) appendMessage(container, message);
    } else {
      const empty = document.createElement('p');
      empty.className = 'empty-log';
      empty.textContent = emptyMessage;
      container.append(empty);
    }
  }

  renderLog(chatLog, 'Здесь появятся сохранённые сообщения.');
  renderLog(journal, 'Здесь появятся сообщения, сохранённые в чате.');

  function openChat() {
    if (dialog.open) return;
    dialog.showModal();
    chatLog.scrollTop = chatLog.scrollHeight;
    for (const opener of openers) opener.setAttribute('aria-expanded', 'true');
  }

  document.querySelector('#close-chat').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    for (const opener of openers) opener.setAttribute('aria-expanded', 'false');
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    if (messages.length === 0) {
      chatLog.replaceChildren();
      journal.replaceChildren();
    }
    const message = { text, time: Date.now() };
    messages.push(message);
    writeLocal(storageKey, messages);
    appendMessage(chatLog, message);
    appendMessage(journal, message);
    chatLog.scrollTop = chatLog.scrollHeight;
    form.reset();
    input.focus();
  });

  return openChat;
}
