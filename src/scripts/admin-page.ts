import './music-action.ts';
import './ep-action.ts';
import { toast } from '@/utils/toast';
import { compressCoverImage } from '@/lib/image-compression';

const numberFormatter = new Intl.NumberFormat('pt-BR');

function initProfileImageUpload() {
  const fileInput = document.getElementById(
	'profile-file-input',
  ) as HTMLInputElement | null;
  const previewImg = document.getElementById(
	'profile-preview-img',
  ) as HTMLImageElement | null;
  const progressWrapper = document.getElementById(
	'profile-progress',
  ) as HTMLDivElement | null;
  const progressBar = document.getElementById(
	'profile-progress-bar',
  ) as HTMLDivElement | null;
  const progressLabel = document.getElementById(
	'profile-progress-label',
  ) as HTMLSpanElement | null;

  if (!fileInput) return;

  let previewUrl: string | null = null;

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

  fileInput.addEventListener('change', async () => {
	const file = fileInput.files?.[0];
	if (!file) return;

	if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
	  fileInput.value = '';
	  toast('Envie a imagem em JPG, PNG ou WebP.', 'error');
	  return;
	}

	// Show preview
	if (previewUrl) URL.revokeObjectURL(previewUrl);
	previewUrl = URL.createObjectURL(file);
	previewImg?.setAttribute('src', previewUrl);

	// Compress
	setProgress(3);
	const { file: preparedFile } = await compressCoverImage(file);

	// Get signed URL
	setProgress(5);
	const signRes = await fetch('/api/admin/get-profile-upload-url', {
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
	  toast(signData.message || 'Erro ao preparar o upload.', 'error');
	  hideProgress();
	  return;
	}

	// Upload to R2
	await new Promise<void>((resolve, reject) => {
	  const xhr = new XMLHttpRequest();
	  xhr.open('PUT', signData.signedUrl);
	  xhr.setRequestHeader(
		'Content-Type',
		signData.contentType || preparedFile.type || 'image/jpeg',
	  );
	  xhr.upload.onprogress = (progressEvent) => {
		if (progressEvent.lengthComputable) {
		  setProgress(5 + (progressEvent.loaded / progressEvent.total) * 90);
		}
	  };
	  xhr.onload = () => {
		if (xhr.status >= 200 && xhr.status < 300) {
		  resolve();
		} else {
		  reject(new Error(`Upload falhou (${xhr.status}).`));
		}
	  };
	  xhr.onerror = () => reject(new Error('Erro de rede durante o upload.'));
	  xhr.send(preparedFile);
	});

	setProgress(96);

	// Save metadata to MongoDB
	const saveRes = await fetch('/api/admin/save-profile-image', {
	  method: 'POST',
	  headers: { 'Content-Type': 'application/json' },
	  body: JSON.stringify({ publicUrl: signData.publicUrl }),
	});

	const saveData = await saveRes.json().catch(() => ({}));

	if (!saveRes.ok) {
	  toast(saveData.message || 'Erro ao salvar a imagem.', 'error');
	  hideProgress();
	  return;
	}

	setProgress(100);
	toast('Imagem de perfil atualizada com sucesso!', 'success');

	// Update preview with cache-busting
	const timestamp = Date.now();
	previewImg?.setAttribute(
	  'src',
	  `${signData.publicUrl}?v=${timestamp}`,
	);

	setTimeout(hideProgress, 1500);
  });
}

function initAdminCatalog() {
  const tabs = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-admin-tab]'),
  );
  const panels: Record<string, HTMLElement | null> = {
    songs: document.getElementById('songs-panel'),
    eps: document.getElementById('eps-panel'),
  };
  const viewToggle = document.getElementById('view-toggle');
  const musicContainer = document.getElementById('music-container');
  const listBtn = document.getElementById('list-view-btn');
  const gridBtn = document.getElementById('grid-view-btn');
  const addBtn = document.getElementById('open-modal-btn');

  let activeTab = 'songs';

  function setTab(tab: string) {
    activeTab = tab;

    tabs.forEach((button) => {
      const isActive = button.dataset.adminTab === tab;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-selected', String(isActive));
    });

    Object.entries(panels).forEach(([name, panel]) => {
      if (panel) panel.hidden = name !== tab;
    });

    if (viewToggle) viewToggle.hidden = tab !== 'songs';
  }

  tabs.forEach((button) => {
    button.addEventListener('click', () => {
      setTab(button.dataset.adminTab ?? 'songs');
    });
  });

  function setView(view: string) {
    musicContainer?.setAttribute('data-view', view);
    localStorage.setItem('admin-music-view', view);
    listBtn?.classList.toggle('is-active', view === 'list');
    gridBtn?.classList.toggle('is-active', view === 'grid');
  }

  const savedView = localStorage.getItem('admin-music-view') || 'list';
  setView(savedView);

  listBtn?.addEventListener('click', () => setView('list'));
  gridBtn?.addEventListener('click', () => setView('grid'));

  addBtn?.addEventListener('click', () => {
    const modal = document.getElementById(
      'release-modal',
    ) as HTMLDialogElement | null;

    if (!modal) return;

    modal.dispatchEvent(
      new CustomEvent('release:open', {
        detail: { type: activeTab === 'eps' ? 'ep' : 'song' },
      }),
    );

    if (!modal.open) modal.showModal();
  });

  document.addEventListener('catalog:removed', (event) => {
    const {
      type,
      downloads = 0,
      plays = 0,
    } = (
      event as CustomEvent<{
        type: 'songs' | 'eps';
        downloads?: number;
        plays?: number;
      }>
    ).detail;

    const countEl = document.getElementById(`${type}-tab-count`);
    const statEl = document.getElementById(
      type === 'songs' ? 'stat-songs' : 'stat-eps',
    );
    const totalEl = document.getElementById('stat-downloads');
    const playsEl = document.getElementById('stat-plays');

    const decrement = (element: HTMLElement | null) => {
      if (!element) return;
      const current = Number(element.textContent?.replace(/\D/g, '')) || 0;
      element.textContent = numberFormatter.format(Math.max(0, current - 1));
    };

    const decrementBy = (element: HTMLElement | null, amount: number) => {
      if (!element) return;
      const current = Number(element.textContent?.replace(/\D/g, '')) || 0;
      element.textContent = numberFormatter.format(
        Math.max(0, current - amount),
      );
    };

    decrement(countEl);
    decrement(statEl);
    decrementBy(totalEl, downloads);
    decrementBy(playsEl, plays);

    const list = document.getElementById(
      type === 'songs' ? 'music-container' : 'ep-container',
    );
    const empty = document.querySelector<HTMLElement>(`[data-empty="${type}"]`);
    if (list && empty) {
      empty.hidden = list.querySelector('.card, .ep-card') !== null;
    }
  });
}

document.addEventListener('astro:page-load', initAdminCatalog);
document.addEventListener('astro:page-load', initProfileImageUpload);
