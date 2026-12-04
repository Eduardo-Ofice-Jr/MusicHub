import { toast } from '@/utils/toast';

function initEpActions() {
  const container = document.getElementById('ep-container');
  const deleteModal = document.getElementById(
    'delete-ep-modal',
  ) as HTMLDialogElement;
  const confirmDeleteBtn = document.getElementById('confirm-ep-delete');
  const cancelDeleteBtn = document.getElementById('cancel-ep-delete');

  if (!container) return;

  let itemToDelete: { id: string; fileKey: string; card: HTMLElement } | null =
    null;

  container.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest('button');
    if (!btn) return;

    const card = btn.closest('.ep-card') as HTMLElement;
    if (!card) return;

    const id = card.dataset.id;
    const fileKey = card.dataset.key;

    if (btn.classList.contains('edit-btn') && id) {
      document.dispatchEvent(
        new CustomEvent('release:edit', {
          detail: { type: 'ep', id, card },
        }),
      );
    }

    if (btn.classList.contains('delete-btn') && id && fileKey) {
      itemToDelete = { id, fileKey, card };
      deleteModal?.showModal();
    }
  });

  confirmDeleteBtn?.addEventListener('click', async () => {
    if (!itemToDelete) return;

    const { id, fileKey, card } = itemToDelete;

    try {
      const res = await fetch('/api/admin/delete-ep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, fileKey }),
      });

      if (res.ok) {
        const downloads = Number(card.dataset.downloads ?? 0);
        card.remove();
        document.dispatchEvent(
          new CustomEvent('catalog:removed', {
            detail: { type: 'eps', downloads },
          }),
        );
        toast('EP removido com sucesso!', 'success');
      } else {
        const data = await res.json().catch(() => ({}));
        toast(data.message || 'Erro ao excluir o EP.', 'error');
      }
    } catch {
      toast('Erro ao processar a exclusão.', 'error');
    } finally {
      deleteModal?.close();
      itemToDelete = null;
    }
  });

  cancelDeleteBtn?.addEventListener('click', () => {
    deleteModal?.close();
    itemToDelete = null;
  });
}

document.addEventListener('astro:page-load', initEpActions);
