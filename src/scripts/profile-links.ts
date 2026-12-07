import { toast } from '@/utils/toast';
import { SOCIAL_LINKS, type SocialLinks } from '@/lib/social-links';

const URL_PATTERN = /^https?:\/\/\S+$/i;

const byId = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T | null;

function isValidHttpUrl(value: string): boolean {
  if (!URL_PATTERN.test(value)) return false;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function initProfileLinks() {
  const form = document.getElementById(
    'social-links-form',
  ) as HTMLFormElement | null;
  const saveBtn = byId<HTMLButtonElement>('save-links-btn');

  if (!form) return;

  const inputs = SOCIAL_LINKS.map((link) => ({
    key: link.key,
    input: form.querySelector<HTMLInputElement>(`input[name="${link.key}"]`),
  }));

  let saving = false;

  const clearInvalidState = () => {
    inputs.forEach(({ input }) => input?.classList.remove('is-invalid'));
  };

  form.addEventListener('input', (event) => {
    const target = event.target;

    if (target instanceof HTMLInputElement) {
      target.classList.remove('is-invalid');
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (saving) return;

    clearInvalidState();

    const links: SocialLinks = {};
    let firstInvalid: HTMLInputElement | null = null;

    for (const { key, input } of inputs) {
      const value = input?.value.trim() ?? '';

      if (value && !isValidHttpUrl(value)) {
        input?.classList.add('is-invalid');

        if (!firstInvalid) firstInvalid = input ?? null;
      }

      links[key] = value;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      toast('Corrija as URLs inválidas antes de salvar.', 'error');
      return;
    }

    saving = true;

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.setAttribute('aria-busy', 'true');
    }

    try {
      const response = await fetch('/api/admin/save-social-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ links }),
        signal: AbortSignal.timeout(30_000),
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          data &&
          typeof data === 'object' &&
          'message' in data &&
          typeof data.message === 'string'
            ? data.message
            : 'Erro ao salvar os links.';

        throw new Error(message);
      }

      // Sincroniza os inputs com os valores efetivamente salvos (trim).
      inputs.forEach(({ key, input }) => {
        if (input) input.value = links[key] ?? '';
      });

      toast('Links atualizados com sucesso!');
    } catch (error) {
      console.error('Erro ao salvar links sociais:', error);

      toast(
        error instanceof Error ? error.message : 'Erro ao salvar os links.',
        'error',
      );
    } finally {
      saving = false;

      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.removeAttribute('aria-busy');
      }
    }
  });
}

document.addEventListener('astro:page-load', initProfileLinks);
