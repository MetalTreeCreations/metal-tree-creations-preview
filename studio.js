const menu = document.querySelector('.studio-menu');
const navigation = document.querySelector('.studio-nav');

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('is-open', open);
}

menu.hidden = false;
navigation.classList.add('has-toggle');
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});

const inquiry = document.querySelector('[data-inquiry]');
if (inquiry) {
  const type = inquiry.elements.type;
  const service = inquiry.querySelector('[data-service]');
  const messageResult = inquiry.querySelector('[data-message-result]');
  const message = inquiry.querySelector('[data-message]');
  const copyStatus = inquiry.querySelector('[data-copy-status]');
  if (new URLSearchParams(window.location.search).get('intent') === 'quote') type.value = 'Custom project quote';
  service.hidden = type.value !== 'Custom project quote';
  inquiry.addEventListener('input', () => {
    service.hidden = type.value !== 'Custom project quote';
    messageResult.hidden = true;
    copyStatus.textContent = '';
  });
  inquiry.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(inquiry);
    const content = String(values.get('message')).trim();
    const name = String(values.get('name')).trim();
    if (!name || !content) {
      const field = !name ? inquiry.elements.name : inquiry.elements.message;
      field.value = '';
      field.reportValidity();
      return;
    }
    const projectType = service.hidden ? '' : values.get('service');
    message.value = [values.get('type'), projectType, '', content, '', name].filter((line, index) => line || index !== 1).join('\n');
    messageResult.hidden = false;
    message.focus();
  });
  inquiry.querySelector('[data-copy-message]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message.value);
      copyStatus.textContent = 'Draft copied.';
    } catch {
      message.focus();
      message.select();
      copyStatus.textContent = 'Copy the selected text to keep your draft.';
    }
  });
}

