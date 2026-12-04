const form = document.querySelector('form') as HTMLFormElement | null;
const errorMsg = document.querySelector('#error-msg') as HTMLParagraphElement | null;
const submitBtn = document.querySelector('[data-submit]') as HTMLButtonElement | null;
const toggleBtn = document.querySelector('[data-toggle-password]') as HTMLButtonElement | null;
const passwordInput = document.querySelector('#password') as HTMLInputElement | null;

const showError = (message: string) => {
  if (!errorMsg) return;
  errorMsg.textContent = message;
  errorMsg.hidden = false;
};

const clearError = () => {
  if (!errorMsg) return;
  errorMsg.textContent = '';
  errorMsg.hidden = true;
};

toggleBtn?.addEventListener('click', () => {
  if (!passwordInput) return;

  const isVisible = passwordInput.type === 'text';
  passwordInput.type = isVisible ? 'password' : 'text';

  toggleBtn.setAttribute('aria-pressed', String(!isVisible));
  toggleBtn.setAttribute(
    'aria-label',
    isVisible ? 'Mostrar senha' : 'Ocultar senha',
  );

  toggleBtn.querySelector('.icon-eye')?.toggleAttribute('hidden', !isVisible);
  toggleBtn
    .querySelector('.icon-eye-off')
    ?.toggleAttribute('hidden', isVisible);

  passwordInput.focus({ preventScroll: true });
});

form?.addEventListener('submit', async (event: SubmitEvent) => {
  event.preventDefault();
  clearError();

  if (!form.reportValidity()) return;

  const formData = new FormData(form);
  const data = Object.fromEntries(formData);

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Entrando...';
  }

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json' },
    });

    if (response.ok) {
      window.location.href = '/admin';
      return;
    }

    const result = await response.json().catch(() => null);
    showError(result?.message || 'Credenciais inválidas');
  } catch {
    showError('Erro de conexão com o servidor');
  }

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Entrar no painel';
  }
});
