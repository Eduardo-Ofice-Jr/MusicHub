import { compressCoverImage } from './image-compression';

export interface CoverUploadResult {
  publicUrl: string;
  fileName: string;
  fileSize: number;
  compressed: boolean;
}

export async function uploadCover(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<CoverUploadResult> {
  const { file: preparedFile, compressed } = await compressCoverImage(file);

  const signRes = await fetch('/api/admin/get-cover-upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: preparedFile.name,
      fileType: preparedFile.type,
      fileSize: preparedFile.size,
    }),
  });

  const signData = await signRes.json().catch(() => ({}));

  if (!signRes.ok) {
    throw new Error(signData.message || 'Erro ao preparar o upload da capa.');
  }

  if (!signData.publicUrl) {
    throw new Error(
      'Não foi possível gerar a URL pública da capa. Verifique a configuração do bucket.',
    );
  }

  await uploadWithProgress(
    signData.signedUrl,
    signData.contentType || preparedFile.type,
    preparedFile,
    onProgress,
  );

  return {
    publicUrl: signData.publicUrl,
    fileName: preparedFile.name,
    fileSize: preparedFile.size,
    compressed,
  };
}

function uploadWithProgress(
  url: string,
  contentType: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open('PUT', url);
    xhr.setRequestHeader(
      'Content-Type',
      contentType || file.type || 'application/octet-stream',
    );

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress((event.loaded / event.total) * 100);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }

      reject(new Error(`Falha no upload da capa (${xhr.status}).`));
    };

    xhr.onerror = () => reject(new Error('Erro de rede durante o upload.'));
    xhr.onabort = () => reject(new Error('Upload cancelado.'));

    xhr.send(file);
  });
}
