import { toast } from '@/utils/toast';
import {
  ARCHIVE_EXTENSIONS,
  MAX_ARCHIVE_SIZE,
  formatFileSize,
  getFileExtension,
  isArchiveExtension,
} from '@/lib/archive';
import {
  AUDIO_EXTENSIONS,
  MAX_AUDIO_SIZE,
  isAudioExtension,
} from '@/lib/audio';
import { compressCoverImage } from '@/lib/image-compression';

type ReleaseType = 'song' | 'ep';

const MAX_COVER_SIZE = 20 * 1024 * 1024;

const AUDIO_ACCEPT = AUDIO_EXTENSIONS.map((ext) => `.${ext}`).join(',');
const ARCHIVE_ACCEPT = `${ARCHIVE_EXTENSIONS.map((ext) => `.${ext}`).join(',')},application/zip,application/vnd.rar,application/x-7z-compressed,application/x-tar,application/gzip,application/x-bzip2`;

function initReleaseModal() {
  const modal = document.getElementById('release-modal') as HTMLDialogElement;
  const form = document.getElementById('release-form') as HTMLFormElement;

  if (!modal || !form) return;

  const closeBtn = document.getElementById(
    'close-release-modal-btn',
  ) as HTMLButtonElement | null;
  const cancelBtn = document.getElementById(
    'cancel-release-btn',
  ) as HTMLButtonElement | null;
  const submitBtn = document.getElementById(
    'release-submit-btn',
  ) as HTMLButtonElement | null;
  const submitLabel = submitBtn?.querySelector('span') ?? null;

  const titleInput = document.getElementById(
    'release-title',
  ) as HTMLInputElement;
  const dateInput = document.getElementById('release-date') as HTMLInputElement;
  const trackCountInput = document.getElementById(
    'release-track-count',
  ) as HTMLInputElement;
  const typeInputs = Array.from(
    form.querySelectorAll<HTMLInputElement>('input[name="releaseType"]'),
  );

  const fileInput = document.getElementById('release-file') as HTMLInputElement;
  const dropZone = document.getElementById('release-drop-zone');
  const fileHint = document.getElementById('release-file-hint');
  const fileNameDisplay = document.getElementById('release-file-name');
  const fileSizeDisplay = document.getElementById('release-file-size');

  const coverInput = document.getElementById(
    'release-cover',
  ) as HTMLInputElement;
  const coverPreview = document.getElementById(
    'cover-preview',
  ) as HTMLImageElement | null;
  const coverIcon = document.getElementById('cover-icon') as SVGElement | null;
  const coverName = document.getElementById('cover-name');
  const coverMeta = document.getElementById('cover-meta');
  const coverAction = document.getElementById('cover-action');

  const progressWrapper = document.getElementById('release-progress');
  const progressBar = document.getElementById('release-progress-bar');
  const progressLabel = document.getElementById('release-progress-label');

  let releaseType: ReleaseType = 'song';
  let coverFile: File | null = null;
  let coverPreviewUrl: string | null = null;
  let submitting = false;

  closeBtn?.addEventListener('click', () => modal.close());
  cancelBtn?.addEventListener('click', () => modal.close());

  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.close();
  });

  modal.addEventListener('cancel', (event) => {
    if (submitting) event.preventDefault();
  });

  modal.addEventListener('close', resetForm);

  modal.addEventListener('release:open', (event) => {
    resetForm();
    const requestedType = (event as CustomEvent<{ type?: ReleaseType }>).detail
      ?.type;
    setType(requestedType === 'ep' ? 'ep' : 'song');
  });

  typeInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      setType(input.value === 'ep' ? 'ep' : 'song');
    });
  });

  // Arquivo de áudio ou pacote
  dropZone?.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropZone.classList.add('drag-over');
  });

  dropZone?.addEventListener('dragleave', () =>
    dropZone.classList.remove('drag-over'),
  );

  dropZone?.addEventListener('drop', (event) => {
    event.preventDefault();
    dropZone.classList.remove('drag-over');

    const files = event.dataTransfer?.files;
    const file = files?.[0];

    if (!file || !files) return;

    const error = validateReleaseFile(file);

    if (error) {
      toast(error, 'error');
      return;
    }

    fileInput.files = files;
    updateFileUI(file);
  });

  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];

    if (!file) return;

    const error = validateReleaseFile(file);

    if (error) {
      fileInput.value = '';
      resetFileUI();
      toast(error, 'error');
      return;
    }

    updateFileUI(file);
  });

  // Capa
  coverInput?.addEventListener('change', () => {
    const file = coverInput.files?.[0];

    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      coverInput.value = '';
      resetCoverUI();
      toast('Envie a capa em JPG, PNG ou WebP.', 'error');
      return;
    }

    if (file.size > MAX_COVER_SIZE) {
      coverInput.value = '';
      resetCoverUI();
      toast('A capa deve ter no máximo 20 MB.', 'error');
      return;
    }

    coverFile = file;
    updateCoverUI(file);
  });

  form.addEventListener('submit', handleSubmit);

  function setType(type: ReleaseType) {
    releaseType = type;

    fileInput.accept = type === 'ep' ? ARCHIVE_ACCEPT : AUDIO_ACCEPT;
    trackCountInput.disabled = type !== 'ep';

    if (fileHint) {
      fileHint.textContent =
        type === 'ep'
          ? 'ou arraste o arquivo compactado aqui'
          : 'ou arraste o áudio (.MP3) aqui';
    }

    // O arquivo escolhido deixa de ser válido ao trocar o tipo.
    fileInput.value = '';
    resetFileUI();
  }

  function validateReleaseFile(file: File): string | null {
    const extension = getFileExtension(file.name);

    if (releaseType === 'ep') {
      if (!isArchiveExtension(extension)) {
        return `Formato não suportado. Use ${ARCHIVE_EXTENSIONS.map((ext) => `.${ext}`).join(', ')}.`;
      }

      if (file.size > MAX_ARCHIVE_SIZE) {
        return 'O arquivo compactado deve ter no máximo 2 GB.';
      }
    } else {
      if (!isAudioExtension(extension)) {
        return `Formato não suportado. Use ${AUDIO_EXTENSIONS.map((ext) => `.${ext}`).join(', ')}.`;
      }

      if (file.size > MAX_AUDIO_SIZE) {
        return 'O áudio deve ter no máximo 1 GB.';
      }
    }

    if (file.size === 0) {
      return 'O arquivo selecionado está vazio.';
    }

    return null;
  }

  function updateFileUI(file: File) {
    if (fileNameDisplay) fileNameDisplay.textContent = file.name;
    if (fileSizeDisplay) {
      fileSizeDisplay.textContent = `${formatFileSize(file.size)} • pronto para envio`;
    }
    dropZone?.classList.add('has-file');
  }

  function resetFileUI() {
    if (fileNameDisplay) {
      fileNameDisplay.textContent = 'Nenhum arquivo selecionado';
    }
    if (fileSizeDisplay) fileSizeDisplay.textContent = '';
    dropZone?.classList.remove('has-file');
  }

  function updateCoverUI(file: File) {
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

  function resetCoverUI() {
    coverFile = null;

    if (coverPreviewUrl) {
      URL.revokeObjectURL(coverPreviewUrl);
      coverPreviewUrl = null;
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
    if (coverInput) coverInput.value = '';
  }

  function setProgress(percent: number) {
    if (!progressWrapper || !progressBar || !progressLabel) return;

    progressWrapper.hidden = false;
    const safePercent = Math.max(0, Math.min(100, Math.round(percent)));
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
        ? 'Publicando...'
        : 'Publicar lançamento';
    }
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();

    if (submitting) return;

    const title = titleInput.value.trim();
    const file = fileInput.files?.[0];
    const releasedAt = dateInput.value;

    if (!title) {
      toast('Informe o título do lançamento.', 'error');
      titleInput.focus();
      return;
    }

    if (!file) {
      toast(
        releaseType === 'ep'
          ? 'Selecione o arquivo compactado do EP.'
          : 'Selecione o arquivo de áudio da faixa.',
        'error',
      );
      return;
    }

    const validationError = validateReleaseFile(file);

    if (validationError) {
      toast(validationError, 'error');
      return;
    }

    setSubmitting(true);
    setProgress(0);

    try {
      let coverUrl = '';

      if (coverFile) {
        setProgress(3);
        const { file: preparedCover, compressed } =
          await compressCoverImage(coverFile);

        if (coverMeta) {
          coverMeta.textContent = `${formatFileSize(preparedCover.size)} · ${
            compressed ? 'otimizada' : 'pronta para envio'
          }`;
        }

        const coverSignRes = await fetch('/api/admin/get-cover-upload-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: preparedCover.name,
            fileType: preparedCover.type,
            fileSize: preparedCover.size,
          }),
        });

        const coverSignData = await coverSignRes.json().catch(() => ({}));

        if (!coverSignRes.ok) {
          throw new Error(
            coverSignData.message || 'Erro ao preparar o upload da capa.',
          );
        }

        if (!coverSignData.publicUrl) {
          throw new Error(
            'Não foi possível gerar a URL pública da capa. Verifique a configuração do bucket.',
          );
        }

        await uploadWithProgress(
          coverSignData.signedUrl,
          coverSignData.contentType,
          preparedCover,
          (percent) => setProgress(5 + percent * 0.2),
        );

        coverUrl = coverSignData.publicUrl;
        setProgress(25);
      }

      const fileEndpoint =
        releaseType === 'ep'
          ? '/api/admin/get-ep-upload-url'
          : '/api/admin/get-upload-url';

      const signRes = await fetch(fileEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
        }),
      });

      const signData = await signRes.json().catch(() => ({}));

      if (!signRes.ok) {
        throw new Error(
          signData.message || 'Erro ao preparar o upload do arquivo.',
        );
      }

      const uploadBase = coverUrl ? 25 : 5;

      await uploadWithProgress(
        signData.signedUrl,
        signData.contentType || file.type,
        file,
        (percent) => setProgress(uploadBase + percent * (coverUrl ? 0.7 : 0.9)),
      );

      setProgress(96);

      const trackCount = Number(trackCountInput.value) || 0;
      const saveEndpoint =
        releaseType === 'ep'
          ? '/api/admin/save-ep-metadata'
          : '/api/admin/save-metadata';

      const payload =
        releaseType === 'ep'
          ? {
              title,
              trackCount,
              releasedAt: releasedAt || undefined,
              coverUrl,
              fileKey: signData.key,
              originalFileName: file.name,
              fileSize: file.size,
              fileType: signData.contentType || file.type,
            }
          : {
              title,
              releasedAt: releasedAt || undefined,
              coverUrl,
              musicKey: signData.key,
              originalFileName: file.name,
            };

      const saveRes = await fetch(saveEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const saveData = await saveRes.json().catch(() => ({}));

      if (!saveRes.ok) {
        throw new Error(
          saveData.message || 'Erro ao salvar os dados do lançamento.',
        );
      }

      setProgress(100);
      toast(
        releaseType === 'ep'
          ? 'EP publicado com sucesso!'
          : 'Faixa publicada com sucesso!',
        'success',
      );
      modal.close();
      window.location.reload();
    } catch (error) {
      console.error({ error });
      hideProgress();
      toast(
        error instanceof Error
          ? error.message
          : 'Falha ao publicar o lançamento. Tente novamente.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    form.reset();
    setType('song');
    trackCountInput.value = '';
    resetCoverUI();
    hideProgress();
  }

  function uploadWithProgress(
    url: string,
    contentType: string,
    file: File,
    onProgress: (percent: number) => void,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      xhr.open('PUT', url);
      xhr.setRequestHeader(
        'Content-Type',
        contentType || file.type || 'application/octet-stream',
      );

      xhr.upload.onprogress = (progressEvent) => {
        if (progressEvent.lengthComputable) {
          onProgress((progressEvent.loaded / progressEvent.total) * 100);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve();
          return;
        }

        reject(new Error(`Falha no upload do arquivo (${xhr.status}).`));
      };

      xhr.onerror = () => reject(new Error('Erro de rede durante o upload.'));
      xhr.onabort = () => reject(new Error('Upload cancelado.'));

      xhr.send(file);
    });
  }

  // Estado inicial
  setType('song');
  resetFileUI();
  resetCoverUI();
}

document.addEventListener('astro:page-load', initReleaseModal);
