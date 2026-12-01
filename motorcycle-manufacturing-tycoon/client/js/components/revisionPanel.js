// Panel revisi komponen: daftar, tambah (bisa terjadwal), hapus.
import { ENTITIES } from '/shared/entities.js';
import { scoped } from '../core/api.js';
import { fill, h } from '../core/dom.js';
import { formatDate } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { openForm } from '../ui/form.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';

export function openRevisionPanel(component, onChange) {
  const host = h('div', {});
  const modal = openModal({ title: `Revisi komponen: ${component.code}`, content: host });

  async function load() {
    const { data } = await scoped.get(`/components/${component.id}/revisions`);
    const rows = data.map((r) => h('tr', {},
      h('td', {}, r.revision_code),
      h('td', {}, formatDate(r.effective_date)),
      h('td', {}, h('span', { class: `badge ${r.is_effective ? 'b-active' : 'b-development'}` }, r.is_effective ? 'Berlaku/Lampau' : 'Terjadwal')),
      h('td', {}, r.change_note || '-'),
      h('td', { class: 'actions' }, h('button', { class: 'icon-btn danger', title: 'Hapus revisi', 'aria-label': `Hapus revisi ${r.revision_code}`, onclick: async () => {
        if (!(await confirmDialog({ message: `Hapus revisi ${r.revision_code}?`, confirmLabel: 'Hapus', danger: true }))) return;
        try { await scoped.del(`/components/${component.id}/revisions/${r.id}`); toast('Revisi dihapus'); await load(); onChange?.(); } catch (e) { toast(e.message, 'error'); }
      } }, icon('trash')))));
    fill(host, 
      h('table', { class: 'data' }, h('thead', {}, h('tr', {}, ['Revisi', 'Tanggal efektif', 'Status', 'Catatan', ''].map((t) => h('th', {}, t)))), h('tbody', {}, rows)),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn primary', onclick: () => openForm({
        def: ENTITIES.revisions, title: 'Tambah revisi',
        onSubmit: async (payload) => { await scoped.post(`/components/${component.id}/revisions`, payload); toast('Revisi ditambahkan'); await load(); onChange?.(); },
      }) }, icon('plus'), ' Tambah revisi')));
  }
  load().catch((e) => { fill(host, h('p', { class: 'empty' }, e.message)); });
  return modal;
}
