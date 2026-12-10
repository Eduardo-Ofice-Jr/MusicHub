import { compressCoverImage } from '@/lib/image-compression';
import { toast } from '@/utils/toast';

interface SignedUploadResponse {
  signedUrl: string;
  publicUrl: string;
  contentType?: string;
}

const byId = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T | null;

async function postJson<T>(
  url: string,
  body: unknown,
  fallbackMessage: string,
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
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
        : fallbackMessage;

    throw new Error(message);
  }

  return data as T;
}

function uploadWithProgress(
  url: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open('PUT', url);
    xhr.timeout = 5 * 60_000;
    xhr.setRequestHeader(
      'Content-Type',
      contentType || file.type || 'application/octet-stream',
    );

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        onProgress((event.loaded / event.total) * 100);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
        return;
      }

      reject(new Error(`Falha no upload do arquivo (${xhr.status}).`));
    });

    xhr.addEventListener('error', () =>
      reject(new Error('Erro de rede durante o upload.')),
    );
    xhr.addEventListener('abort', () => reject(new Error('Upload cancelado.')));
    xhr.addEventListener('timeout', () =>
      reject(new Error('O upload demorou demais e foi cancelado.')),
    );

    xhr.send(file);
  });
}

function initProfileUpload() {
  const fileInput = byId<HTMLInputElement>('profile-file-input');
  const fileLabel = byId<HTMLLabelElement>('profile-file-label');
  const progressBar = byId<HTMLDivElement>('profile-progress-bar');
  const progressLabel = byId<HTMLSpanElement>('profile-progress-label');
  const progressWrapper = byId<HTMLDivElement>('profile-progress');
  const previewImg = byId<HTMLImageElement>('profile-preview-img');

  if (!fileInput) return;

  let isUploading = false;
  let previewObjectUrl: string | null = null;

  const setProgress = (percent: number) => {
    const value = Math.min(100, Math.max(0, percent));

    if (progressBar) progressBar.style.width = `${value}%`;
    if (progressLabel) progressLabel.textContent = `${Math.round(value)}%`;
  };

  const setPreview = (src: string, isObjectUrl = false) => {
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);

    previewObjectUrl = isObjectUrl ? src : null;

    if (previewImg) previewImg.src = src;
  };

  const setUploading = (uploading: boolean) => {
    fileInput.disabled = uploading;
    fileLabel?.classList.toggle('is-uploading', uploading);

    if (progressWrapper) progressWrapper.hidden = !uploading;

    if (!uploading) setProgress(0);
  };

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];

    if (!file || isUploading) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      fileInput.value = '';
      toast('Envie a imagem em JPG, PNG ou WebP.', 'error');
      return;
    }

    isUploading = true;
    setUploading(true);
    setProgress(3);
    previewImg?.classList.add('updating');
    setPreview(URL.createObjectURL(file), true);

    try {
      // Sempre converte para WebP: o bucket guarda apenas
      // profiles/profile.webp (extensão e Content-Type coerentes).
      const { file: preparedFile } = await compressCoverImage(file, {
        forceWebp: true,
      });

      setProgress(8);

      const signData = await postJson<Partial<SignedUploadResponse>>(
        '/api/admin/get-profile-upload-url',
        {
          fileName: preparedFile.name,
          fileType: preparedFile.type,
          fileSize: preparedFile.size,
        },
        'Erro ao preparar o upload da imagem de perfil.',
      );

      const signedUrl = signData?.signedUrl;
      const publicUrl = signData?.publicUrl;

      if (!signedUrl || !publicUrl) {
        throw new Error(
          'Não foi possível gerar a URL de upload da imagem de perfil. Verifique a configuração do bucket.',
        );
      }

      await uploadWithProgress(
        signedUrl,
        preparedFile,
        signData.contentType ?? preparedFile.type,
        (percent) => setProgress(8 + (percent / 100) * 88),
      );

      setProgress(97);

      await postJson(
        '/api/admin/save-profile-image',
        { publicUrl },
        'Erro ao salvar a imagem de perfil.',
      );

      setPreview(`${publicUrl}?v=${Date.now()}`);

      document.dispatchEvent(
        new CustomEvent('profile-image:updated', {
          detail: { publicUrl },
        }),
      );

      toast('Imagem de perfil atualizada com sucesso!');
    } catch (error) {
      console.error('Erro ao fazer upload da imagem de perfil:', error);

      toast(
        error instanceof Error
          ? error.message
          : 'Erro ao fazer upload da imagem de perfil.',
        'error',
      );

      // Restaura a última imagem salva caso a prévia local não possa ser mantida.
      if (previewImg?.src.startsWith('blob:')) {
        const savedSrc = previewImg.dataset.savedSrc;

        if (savedSrc) setPreview(savedSrc);
      }
    } finally {
      isUploading = false;
      fileInput.value = '';
      setUploading(false);
      previewImg?.classList.remove('updating');
    }
  });

  // Guarda a URL atual (servidor) para restaurar em caso de falha.
  const rememberSavedSrc = () => {
    if (previewImg && !previewImg.src.startsWith('blob:')) {
      previewImg.dataset.savedSrc = previewImg.src;
    }
  };

  rememberSavedSrc();
  previewImg?.addEventListener('load', rememberSavedSrc);
}

document.addEventListener('astro:page-load', initProfileUpload);
