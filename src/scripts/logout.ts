document.addEventListener('click', async (event) => {
  if (!(event.target instanceof Element)) return;

  const button = event.target.closest<HTMLButtonElement>('[data-logout]');
  if (!button || button.disabled) return;

  button.disabled = true;

  try {
    await fetch('/api/logout', { method: 'POST' });
  } finally {
    window.location.href = '/login';
  }
});
