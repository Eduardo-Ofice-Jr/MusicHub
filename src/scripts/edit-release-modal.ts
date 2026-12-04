import { toast } from '@/utils/toast';
import { formatFileSize } from '@/lib/archive';
import { uploadCover } from '@/lib/cover-upload';

type ReleaseType = 'song' | 'ep';

interface EditReleaseDetail {
  type: ReleaseType;
  id: string;
  card: HTMLElement;
}

const MAX_COVER_SIZE = 20 * 1024 * 1024;
const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function initEditReleaseModal() {
  const modal = document.getElementById(
    'edit-release-modal',
  ) as HTMLDialogElement | null;
  const form = document.getElementById(
    'edit-release-form',
  ) as HTMLFormElement | null;

  if (!modal || !form) return;

  const closeBtn = document.getElementById(
    'close-edit-release-modal-btn',
  ) as HTMLButtonElement | null;
  const cancelBtn = document.getElementById(
    'cancel-edit-release-btn',
  ) as HTMLButtonElement | null;
  const submitBtn = document.getElementById(
    'edit-release-submit-btn',
  ) as HTMLButtonElement | null;
  const submitLabel = submitBtn?.querySelector('span') ?? null;

  const typeBadge = document.getElementById('edit-release-type');
  const subtitle = document.getElementById('edit-release-subtitle');
  const fileNameDisplay = document.getElementById('edit-release-file-name');

  const titleInput = document.getElementById(
    'edit-release-title',
  ) as HTMLInputElement;
  const dateInput = document.getElementById(
    'edit-release-date',
  ) as HTMLInputElement;
  const trackCountInput = document.getElementById(
    'edit-release-track-count',
  ) as HTMLInputElement;
  const trackCountGroup = document.getElementById('edit-track-count-group');
  const descriptionInput = document.getElementById(
    'edit-release-description',
  ) as HTMLTextAreaElement;
  const descriptionGroup = document.getElementById('edit-description-group');

  const coverInput = document.getElementById(
    'edit-release-cover',
  ) as HTMLInputElement;
  const coverPreview = document.getElementById(
    'edit-cover-preview',
  ) as HTMLImageElement | null;
  const coverIcon = document.getElementById(
    'edit-cover-icon',
  ) as SVGElement | null;
  const coverName = document.getElementById('edit-cover-name');
  const coverMeta = document.getElementById('edit-cover-meta');
  const coverAction = document.getElementById('edit-cover-action');

  const progressWrapper = document.getElementById('edit-release-progress');
  const progressBar = document.getElementById('edit-release-progress-bar');
  const progressLabel = document.getElementById('edit-release-progress-label');

  let current: EditReleaseDetail | null = null;
  let coverFile: File | null = null;
  let coverPreviewUrl: string | null = null;
  let currentCoverUrl = '';
  let submitting = false;

  closeBtn?.addEventListener('click', () => {
    if (!submitting) modal.close();
  });

  cancelBtn?.addEventListener('click', () => {
    if (!submitting) modal.close();
  });

  modal.addEventListener('click', (event) => {
    if (event.target === modal && !submitting) modal.close();
  });

  modal.addEventListener('cancel', (event) => {
    if (submitting) event.preventDefault();
  });

  modal.addEventListener('close', resetModal);

  document.addEventListener('release:edit', (event) => {
    const detail = (event as CustomEvent<EditReleaseDetail>).detail;

    if (
      !detail?.card ||
      (detail.type !== 'song' && detail.type !== 'ep') ||
      !detail.id
    ) {
      return;
    }

    openModal(detail);
  });

  coverInput?.addEventListener('change', () => {
    const file = coverInput.files?.[0];

    if (!file) return;

    if (!COVER_TYPES.includes(file.type)) {
      coverInput.value = '';
      toast('Envie a capa em JPG, PNG ou WebP.', 'error');
      return;
    }

    if (file.size > MAX_COVER_SIZE) {
      coverInput.value = '';
      toast('A capa deve ter no máximo 20 MB.', 'error');
      return;
    }

    coverFile = file;
    showCoverObjectUrl(file);
  });

  form.addEventListener('submit', handleSubmit);

  function openModal(detail: EditReleaseDetail) {
    current = detail;

    form.reset();
    coverFile = null;
    currentCoverUrl = detail.card.dataset.coverUrl ?? '';

    setType(detail.type);

    titleInput.value = detail.card.dataset.title ?? '';
    dateInput.value = toDateInput(detail.card.dataset.releasedAt);
    trackCountInput.value = detail.card.dataset.trackCount ?? '';
    descriptionInput.value = detail.card.dataset.description ?? '';

    if (fileNameDisplay) {
      fileNameDisplay.textContent =
        detail.card.dataset.fileName || detail.card.dataset.key || '—';
    }

    setCoverPreview(currentCoverUrl);
    hideProgress();
    setSubmitting(false);

    modal.showModal();
    titleInput.focus();
    titleInput.select();
  }

  function setType(type: ReleaseType) {
    if (typeBadge) {
      typeBadge.textContent = type === 'ep' ? 'EP (compactado)' : 'Faixa (MP3)';
    }

    if (subtitle) {
      subtitle.textContent =
        type === 'ep'
          ? 'Atualiza os dados do EP sem reenviar o arquivo.'
          : 'Atualiza os dados da faixa sem reenviar o arquivo.';
    }

    if (trackCountGroup) trackCountGroup.hidden = type !== 'ep';
    if (descriptionGroup) descriptionGroup.hidden = type !== 'ep';
    trackCountInput.disabled = type !== 'ep';
  }

  function setCoverPreview(url: string) {
    if (coverPreviewUrl) {
      URL.revokeObjectURL(coverPreviewUrl);
      coverPreviewUrl = null;
    }

    if (url) {
      if (coverPreview) {
        coverPreview.src = url;
        coverPreview.hidden = false;
      }

      if (coverIcon) coverIcon.style.display = 'none';
      if (coverName) coverName.textContent = 'Capa atual';
      if (coverMeta) {
        coverMeta.textContent = 'Selecione outra imagem para trocar';
      }
      if (coverAction) coverAction.textContent = 'Trocar';
      return;
    }

    if (coverPreview) {
      coverPreview.hidden = true;
      coverPreview.removeAttribute('src');
    }

    if (coverIcon) coverIcon.style.display = '';
    if (coverName) coverName.textContent = 'Selecionar imagem de capa';
    if (coverMeta) {
      coverMeta.textContent = 'JPG ou PNG · otimizada automaticamente';
    }
    if (coverAction) coverAction.textContent = 'Escolher';
  }

  function showCoverObjectUrl(file: File) {
    if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);

    coverPreviewUrl = URL.createObjectURL(file);

    if (coverPreview) {
      coverPreview.src = coverPreviewUrl;
      coverPreview.hidden = false;
    }

    if (coverIcon) coverIcon.style.display = 'none';
    if (coverName) coverName.textContent = file.name;
    if (coverMeta) {
      coverMeta.textContent = `${formatFileSize(file.size)} · otimizada automaticamente`;
    }
    if (coverAction) coverAction.textContent = 'Trocar';
  }

  function setProgress(percent: number) {
    if (!progressWrapper || !progressBar || !progressLabel) return;

    const safePercent = Math.max(0, Math.min(100, Math.round(percent)));

    progressWrapper.hidden = false;
    progressBar.style.width = `${safePercent}%`;
    progressLabel.textContent = `${safePercent}%`;
  }

  function hideProgress() {
    if (progressWrapper) progressWrapper.hidden = true;
    if (progressBar) progressBar.style.width = '0%';
    if (progressLabel) progressLabel.textContent = '0%';
  }

  function setSubmitting(isSubmitting: boolean) {
    submitting = isSubmitting;

    if (submitBtn) submitBtn.disabled = isSubmitting;
    if (cancelBtn) cancelBtn.disabled = isSubmitting;
    if (closeBtn) closeBtn.disabled = isSubmitting;

    if (submitLabel) {
      submitLabel.textContent = isSubmitting
        ? 'Salvando...'
        : 'Salvar alterações';
    }
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();

    if (submitting || !current) return;

    const title = titleInput.value.trim();

    if (!title) {
      toast('Informe o título do lançamento.', 'error');
      titleInput.focus();
      return;
    }

    setSubmitting(true);

    try {
      let coverUrl = currentCoverUrl;

      if (coverFile) {
        setProgress(5);
        const uploaded = await uploadCover(coverFile, (percent) =>
          setProgress(10 + percent * 0.7),
        );
        coverUrl = uploaded.publicUrl;
      }

      setProgress(90);

      const endpoint =
        current.type === 'ep' ? '/api/admin/edit-ep' : '/api/admin/edit-music';

      const payload =
        current.type === 'ep'
          ? {
              id: current.id,
              title,
              description: descriptionInput.value.trim(),
              trackCount: Number(trackCountInput.value) || 0,
              releasedAt: dateInput.value || undefined,
              coverUrl,
            }
          : {
              id: current.id,
              title,
              releasedAt: dateInput.value || undefined,
              coverUrl,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || 'Erro ao salvar as alterações.');
      }

      setProgress(100);

      toast(
        current.type === 'ep'
          ? 'EP atualizado com sucesso!'
          : 'Música atualizada com sucesso!',
        'success',
      );

      modal.close();
      window.setTimeout(() => window.location.reload(), 300);
    } catch (error) {
      hideProgress();
      toast(
        error instanceof Error
          ? error.message
          : 'Falha ao salvar as alterações. Tente novamente.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function resetModal() {
    current = null;
    coverFile = null;
    currentCoverUrl = '';

    if (coverPreviewUrl) {
      URL.revokeObjectURL(coverPreviewUrl);
      coverPreviewUrl = null;
    }

    form.reset();
    hideProgress();
    setType('song');
    setSubmitting(false);
  }

  function toDateInput(value?: string): string {
    if (!value) return '';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    return date.toISOString().slice(0, 10);
  }

  setType('song');
  hideProgress();
}

document.addEventListener('astro:page-load', initEditReleaseModal);
