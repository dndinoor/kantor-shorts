// Bar save game: pilih/muat, game baru, simpan sebagai (duplikat), ganti nama, hapus.
import { ENTITIES } from '/shared/entities.js';
import { api } from '../core/api.js';
import { fill, h } from '../core/dom.js';
import { formatDate, formatRupiah } from '../core/format.js';
import { currentSave, selectSave, setSaves, state } from '../core/state.js';
import { icon } from '../ui/icons.js';
import { openForm } from '../ui/form.js';
import { confirmDialog } from '../ui/modal.js';
import { toast } from '../ui/toast.js';

export async function refreshSaves(selectId) {
  const { data } = await api.get('/saves');
  setSaves(data);
  if (selectId) selectSave(selectId);
}

export const openNewGame = () => openForm({
  def: ENTITIES.saves, title: 'Game baru', submitLabel: 'Mulai permainan', values: { name: `Save ${new Date().toISOString().slice(0, 10)}` },
  onSubmit: async (payload) => {
    const { data } = await api.post('/saves', payload);
    await refreshSaves(data.id);
    toast('Game baru dibuat dengan data awal pabrik');
  },
});

export function renderSaveBar(root) {
  const save = currentSave();
  const select = h('select', { 'aria-label': 'Pilih save game', onchange: () => selectSave(Number(select.value)) },
    state.saves.map((s) => h('option', { value: s.id, selected: s.id === state.saveId }, s.name)));
  const btn = (name, label, fn) => h('button', { class: 'btn small', title: label, onclick: fn }, icon(name, 16), h('span', { class: 'btn-text' }, ` ${label}`));
  fill(root, 
    save ? h('div', { class: 'topstat' }, h('span', { class: 'label' }, 'Tanggal'), h('strong', {}, formatDate(save.game_date))) : null,
    save ? h('div', { class: 'topstat' }, h('span', { class: 'label' }, 'Kas'), h('strong', {}, formatRupiah(save.cash_balance))) : null,
    h('span', { class: 'spacer' }),
    h('label', { class: 'save-select' }, icon('save', 16), select),
    btn('plus', 'Game baru', openNewGame),
    save ? btn('copy', 'Simpan sebagai', () => openForm({
      def: ENTITIES.saveRename, title: 'Simpan sebagai (salin save game)', values: { name: `${save.name} (salinan)` }, submitLabel: 'Salin',
      onSubmit: async (p) => { const { data } = await api.post(`/saves/${save.id}/duplicate`, p); await refreshSaves(data.id); toast('Save game disalin'); },
    })) : null,
    save ? btn('edit', 'Ganti nama', () => openForm({
      def: ENTITIES.saveRename, title: 'Ganti nama save game', values: { name: save.name },
      onSubmit: async (p) => { await api.put(`/saves/${save.id}`, p); await refreshSaves(); toast('Nama save diperbarui'); },
    })) : null,
    save ? btn('trash', 'Hapus', async () => {
      if (!(await confirmDialog({ title: 'Hapus save game', message: `Hapus save "${save.name}" beserta seluruh datanya? Tidak dapat dibatalkan.`, confirmLabel: 'Hapus save', danger: true }))) return;
      try { await api.del(`/saves/${save.id}`); await refreshSaves(); toast('Save game dihapus'); } catch (e) { toast(e.message, 'error'); }
    }) : null);
}
