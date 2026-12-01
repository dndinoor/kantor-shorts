// Halaman master data generik: pencarian, filter, urut, paging, tambah/ubah/hapus.
import { ENUM_LABELS } from '/shared/entities.js';
import { scoped } from '../core/api.js';
import { fill, h } from '../core/dom.js';
import { enumLabel, formatNumber, formatRupiah } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { openForm, loadOptions } from '../ui/form.js';
import { confirmDialog } from '../ui/modal.js';
import { toast } from '../ui/toast.js';

function cell(col, row) {
  const v = row[col.field];
  let content;
  if (col.money) content = formatRupiah(v);
  else if (col.enum) content = enumLabel(col.enum, v);
  else if (col.field === 'condition_pct' || col.align === 'right') content = typeof v === 'string' && /^-?\d/.test(v) ? formatNumber(v) : (v ?? '-');
  else content = v ?? '-';
  if (col.badge) content = h('span', { class: `badge b-${v}` }, content);
  return h('td', { class: col.align === 'right' || col.money ? 'num' : '' }, content);
}

/**
 * @param {HTMLElement} root
 * @param {{def:object, extraActions?:(row,reload)=>Node[]}} opts
 */
export async function renderCrud(root, { def, extraActions, note }) {
  const q = { q: '', sort: 'code', dir: 'asc', page: 1, limit: 25, filters: {} };
  const tableHost = h('div', { class: 'table-wrap' });
  const pager = h('div', { class: 'pager' });
  let timer;

  const filterEls = await Promise.all((def.filters || []).map(async (f) => {
    const sel = h('select', { 'aria-label': `Filter ${f.label || f.field}`, onchange: () => { q.filters[f.field] = sel.value; q.page = 1; load(); } });
    sel.append(h('option', { value: '' }, `Semua ${f.label || def.fields.find((x) => x.name === f.field)?.label || f.field}`));
    if (f.enum) {
      const def2 = def.fields.find((x) => x.name === f.field);
      const values = def2?.values || Object.keys(ENUM_LABELS[f.enum]);
      values.forEach((v) => sel.append(h('option', { value: v }, enumLabel(f.enum, v))));
    } else if (f.ref) {
      (await loadOptions(f.ref)).forEach((o) => sel.append(h('option', { value: String(o.value) }, o.label)));
    }
    return sel;
  }));

  const search = h('input', { type: 'search', placeholder: def.searchHint, 'aria-label': 'Cari', oninput: () => {
    clearTimeout(timer);
    timer = setTimeout(() => { q.q = search.value.trim(); q.page = 1; load(); }, 250);
  } });

  async function load() {
    const params = new URLSearchParams({ sort: q.sort, dir: q.dir, page: q.page, limit: q.limit });
    if (q.q) params.set('q', q.q);
    for (const [k, v] of Object.entries(q.filters)) if (v) params.set(k, v);
    let res;
    try { res = await scoped.get(`/${def.path}?${params}`); } catch (err) { fill(tableHost, h('p', { class: 'empty' }, err.message)); return; }
    renderTable(res);
  }

  function renderTable({ data, meta }) {
    const head = h('tr', {}, def.columns.map((c) => {
      const sortable = def.sortable?.includes(c.field);
      const active = q.sort === c.field;
      return h('th', { class: `${c.align === 'right' || c.money ? 'num' : ''} ${sortable ? 'sortable' : ''}`, 'aria-sort': active ? (q.dir === 'asc' ? 'ascending' : 'descending') : undefined,
        onclick: sortable ? () => { q.dir = active && q.dir === 'asc' ? 'desc' : 'asc'; q.sort = c.field; load(); } : undefined },
      c.label, active ? (q.dir === 'asc' ? ' ▲' : ' ▼') : '');
    }), h('th', { class: 'actions-col' }, 'Aksi'));
    const rows = data.map((row) => h('tr', {}, def.columns.map((c) => cell(c, row)), h('td', { class: 'actions' },
      ...(extraActions?.(row, load) || []),
      h('button', { class: 'icon-btn', title: 'Ubah', 'aria-label': `Ubah ${row.code}`, onclick: () => edit(row) }, icon('edit')),
      h('button', { class: 'icon-btn danger', title: 'Hapus', 'aria-label': `Hapus ${row.code}`, onclick: () => remove(row) }, icon('trash')))));
    fill(tableHost, data.length
      ? h('table', { class: 'data' }, h('thead', {}, head), h('tbody', {}, rows))
      : h('p', { class: 'empty' }, q.q || Object.values(q.filters).some(Boolean) ? 'Tidak ada data yang cocok dengan pencarian/filter.' : `Belum ada ${def.label.toLowerCase()}. Klik “Tambah”.`));
    const pages = Math.max(1, Math.ceil(meta.total / meta.limit));
    fill(pager, 
      h('span', {}, `${meta.total} data`),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn small', disabled: meta.page <= 1, onclick: () => { q.page--; load(); } }, '‹ Sebelumnya'),
      h('span', {}, `Hal ${meta.page} / ${pages}`),
      h('button', { class: 'btn small', disabled: meta.page >= pages, onclick: () => { q.page++; load(); } }, 'Berikutnya ›'));
  }

  const create = () => openForm({
    def, title: `Tambah ${def.label}`,
    onSubmit: async (payload) => { await scoped.post(`/${def.path}`, payload); toast(`${def.label} ditambahkan`); load(); },
  });
  const edit = (row) => openForm({
    def, title: `Ubah ${def.label}: ${row.code}`, values: row,
    onSubmit: async (payload) => { await scoped.put(`/${def.path}/${row.id}`, payload); toast(`${def.label} diperbarui`); load(); },
  });
  const remove = async (row) => {
    if (!(await confirmDialog({ title: `Hapus ${def.label}`, message: `Hapus ${row.code} — ${row.name}? Tindakan ini tidak dapat dibatalkan.`, confirmLabel: 'Hapus', danger: true }))) return;
    try { await scoped.del(`/${def.path}/${row.id}`); toast(`${def.label} dihapus`); load(); } catch (err) { toast(err.message, 'error'); }
  };

  fill(root, 
    h('div', { class: 'toolbar' },
      h('div', { class: 'search' }, icon('search'), search), ...filterEls,
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn primary', onclick: create }, icon('plus'), ` Tambah ${def.label}`)),
    note ? h('p', { class: 'note' }, note) : null,
    tableHost, pager);
  await load();
}
