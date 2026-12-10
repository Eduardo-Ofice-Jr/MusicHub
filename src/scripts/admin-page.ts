import './music-action.ts';
import './ep-action.ts';

const numberFormatter = new Intl.NumberFormat('pt-BR');

function initAdminCatalog() {
  const tabs = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-admin-tab]'),
  );
  const panels: Record<string, HTMLElement | null> = {
    songs: document.getElementById('songs-panel'),
    eps: document.getElementById('eps-panel'),
    profile: document.getElementById('profile-panel'),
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
