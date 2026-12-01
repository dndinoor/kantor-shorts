// Panel BOM multi-level: pohon ledakan + roll-up biaya, serta CRUD baris BOM tingkat langsung.
import { ENTITIES } from '/shared/entities.js';
import { scoped } from '../core/api.js';
import { fill, h } from '../core/dom.js';
import { formatDate, formatNumber, formatRupiah } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { openForm, loadOptions } from '../ui/form.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';

function treeRows(nodes, out = []) {
  for (const n of nodes) {
    out.push(h('tr', {},
      h('td', { class: 'tree-cell', style: `padding-left:${8 + (n.level - 1) * 18}px` },
        n.children.length ? '▾ ' : '• ', h('strong', {}, n.code), ' ', n.name,
        n.bom_ignored ? h('span', { class: 'hint' }, ' (BOM diabaikan: sourcing bukan Make)') : null),
      h('td', { class: 'num' }, formatNumber(n.qty_per_parent)),
      h('td', { class: 'num' }, formatNumber(n.qty_per_unit)),
      h('td', {}, n.uom),
      h('td', {}, h('span', { class: `badge b-${n.sourcing}` }, n.sourcing)),
      h('td', { class: 'num' }, formatNumber(n.scrap_allowance_pct) + '%'),
      h('td', {}, n.revision),
      h('td', { class: 'num' }, formatRupiah(n.unit_cost), n.cost_basis === 'rollup' ? h('span', { class: 'hint' }, ' ∑') : null),
      h('td', { class: 'num' }, formatRupiah(n.line_cost))));
    for (const a of n.alternatives) {
      out.push(h('tr', { class: 'alt-row' }, h('td', { colspan: 9, style: `padding-left:${26 + (n.level - 1) * 18}px` },
        `↳ alternatif: ${a.code} — ${a.name} (${formatNumber(a.quantity)} ${a.uom}, ${formatRupiah(a.unit_cost)})`)));
    }
    treeRows(n.children, out);
  }
  return out;
}

/** @param {{type:'product'|'component', id:number, code:string, name:string}} parent */
export function openBomPanel(parent, onChange) {
  const host = h('div', {});
  const modal = openModal({ title: `BOM: ${parent.code}`, content: host, wide: true });
  let current = parent;

  async function load() {
    const { data } = await scoped.get(`/bom/${current.type}/${current.id}`);
    modal.setTitle(`BOM ${current.type === 'product' ? 'produk' : 'komponen'}: ${data.parent.code} — ${data.parent.name}`);
    const treeTable = data.tree.length
      ? h('table', { class: 'data compact' },
        h('thead', {}, h('tr', {}, ['Struktur', 'Qty/induk', 'Qty/unit produk', 'UoM', 'Sourcing', 'Scrap', 'Rev', 'Biaya satuan', 'Biaya baris'].map((t, i) => h('th', { class: i >= 1 && i !== 3 && i !== 4 && i !== 6 ? 'num' : '' }, t)))),
        h('tbody', {}, treeRows(data.tree)))
      : h('p', { class: 'empty' }, 'BOM belum memiliki baris aktif pada tanggal game ini.');

    const direct = data.lines.map((l) => h('tr', {},
      h('td', {}, h('strong', {}, l.child_code), ' ', l.child_name),
      h('td', { class: 'num' }, formatNumber(l.quantity)), h('td', {}, l.uom),
      h('td', { class: 'num' }, formatNumber(l.scrap_allowance_pct) + '%'), h('td', {}, l.revision),
      h('td', {}, `${formatDate(l.effective_from)} → ${l.effective_to ? formatDate(l.effective_to) : '∞'}`),
      h('td', {}, l.alternative_group ? `${l.alternative_group} · ${l.is_primary ? 'utama' : 'alternatif'}` : '-'),
      h('td', { class: 'actions' },
        h('button', { class: 'icon-btn', title: 'Lihat BOM komponen ini', 'aria-label': `BOM ${l.child_code}`, onclick: () => { current = { type: 'component', id: l.child_component_id, code: l.child_code, name: l.child_name }; load(); } }, icon('tree')),
        h('button', { class: 'icon-btn', title: 'Ubah', 'aria-label': `Ubah baris ${l.child_code}`, onclick: () => editLine(l) }, icon('edit')),
        h('button', { class: 'icon-btn danger', title: 'Hapus', 'aria-label': `Hapus baris ${l.child_code}`, onclick: () => removeLine(l) }, icon('trash')))));

    fill(host, 
      current.type === 'component' && parent.id !== current.id
        ? h('button', { class: 'btn small', onclick: () => { current = parent; load(); } }, `‹ Kembali ke ${parent.code}`) : null,
      h('div', { class: 'bom-summary' },
        h('div', {}, h('span', { class: 'label' }, 'Biaya material per unit (roll-up)'), h('strong', { class: 'big' }, formatRupiah(data.unit_material_cost))),
        h('div', {}, h('span', { class: 'label' }, 'Berlaku pada tanggal game'), h('strong', {}, formatDate(data.as_of)))),
      h('p', { class: 'note' }, 'Roll-up: komponen Make dengan BOM dihitung dari anak-anaknya (∑); Buy/Outsource memakai biaya standar dan sub-BOM-nya tidak diledakkan. Scrap allowance menaikkan kebutuhan secara bertingkat.'),
      h('div', { class: 'table-wrap' }, treeTable),
      h('h3', {}, 'Baris BOM tingkat ini (semua revisi & tanggal)'),
      h('div', { class: 'table-wrap' }, direct.length
        ? h('table', { class: 'data compact' }, h('thead', {}, h('tr', {}, ['Komponen', 'Qty', 'UoM', 'Scrap', 'Rev', 'Efektif', 'Grup alternatif', ''].map((t) => h('th', {}, t)))), h('tbody', {}, direct))
        : h('p', { class: 'empty' }, 'Belum ada baris.')),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn primary', onclick: addLine }, icon('plus'), ' Tambah baris BOM')));
  }

  async function lineForm(title, values, onSubmit) {
    const options = { child_component_id: (await loadOptions('components')).filter((o) => !(current.type === 'component' && o.value === current.id)) };
    const uomOf = new Map(options.child_component_id.map((o) => [String(o.value), o.row.uom]));
    return openForm({
      def: ENTITIES.bomLines, title, values, options, hide: ['parent_type', 'parent_id'],
      fixed: { parent_type: current.type, parent_id: current.id },
      onFieldChange: (name, value, api) => { if (name === 'child_component_id' && uomOf.has(value)) api.set('uom', uomOf.get(value)); },
      onSubmit,
    });
  }
  const addLine = () => lineForm('Tambah baris BOM', { quantity: '1', uom: 'pcs', effective_from: '' }, async (payload) => {
    await scoped.post('/bom-lines', payload); toast('Baris BOM ditambahkan'); await load(); onChange?.();
  });
  const editLine = (l) => lineForm('Ubah baris BOM', { ...l, is_primary: l.is_primary ? '1' : '0' }, async (payload) => {
    await scoped.put(`/bom-lines/${l.id}`, payload); toast('Baris BOM diperbarui'); await load(); onChange?.();
  });
  const removeLine = async (l) => {
    if (!(await confirmDialog({ message: `Hapus ${l.child_code} dari BOM ini?`, confirmLabel: 'Hapus', danger: true }))) return;
    try { await scoped.del(`/bom-lines/${l.id}`); toast('Baris BOM dihapus'); await load(); onChange?.(); } catch (e) { toast(e.message, 'error'); }
  };

  load().catch((e) => { fill(host, h('p', { class: 'empty' }, e.message)); });
  return modal;
}
