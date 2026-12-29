const inquiry = document.querySelector('[data-email-inquiry]');
if (inquiry) {
  const type = inquiry.elements.type;
  const service = inquiry.querySelector('[data-service]');
  const messageResult = inquiry.querySelector('[data-message-result]');
  const emailDraft = inquiry.querySelector('[data-email-draft]');
  const contactEmail = document.querySelector('[data-contact-email]').href;
  if (new URLSearchParams(window.location.search).get('intent') === 'quote') type.value = 'Custom project quote';
  service.hidden = type.value !== 'Custom project quote';
  inquiry.addEventListener('input', () => {
    service.hidden = type.value !== 'Custom project quote';
    messageResult.hidden = true;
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
    const subject = values.get('type');
    const projectType = service.hidden ? '' : values.get('service');
    const body = [
      ...(projectType ? [`Project type: ${projectType}`, ''] : []),
      content,
      '',
      name,
    ].join('\n').replace(/\r?\n/g, '\r\n');
    emailDraft.href = `${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    messageResult.hidden = false;
    window.location.href = emailDraft.href;
  });
  inquiry.querySelector('button[type="submit"]').hidden = false;
}
