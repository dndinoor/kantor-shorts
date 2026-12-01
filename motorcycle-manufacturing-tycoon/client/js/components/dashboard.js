// Dashboard perusahaan: kas, kalender game, ringkasan master data, biaya material hasil roll-up BOM, peringatan.
import { scoped } from '../core/api.js';
import { fill, h } from '../core/dom.js';
import { enumLabel, formatDate, formatNumber, formatRupiah } from '../core/format.js';
import { icon } from '../ui/icons.js';
import { openBomPanel } from './bomPanel.js';

const stat = (label, value, sub) => h('div', { class: 'card stat' }, h('span', { class: 'label' }, label), h('strong', { class: 'big' }, value), sub ? h('span', { class: 'sub' }, sub) : null);

function bars(map, enumName, order) {
  const total = Object.values(map).reduce((a, b) => a + b, 0) || 1;
  return h('div', { class: 'bars' }, order.filter((k) => map[k]).map((k) => h('div', { class: 'bar-row' },
    h('span', { class: 'bar-label' }, enumLabel(enumName, k)),
    h('span', { class: 'bar-track' }, h('span', { class: `bar-fill b-${k}`, style: `width:${Math.round((map[k] / total) * 100)}%` })),
    h('span', { class: 'bar-n' }, map[k]))));
}

export async function renderDashboard(root) {
  const { data } = await scoped.get('/dashboard');
  const { save, totals } = data;
  const prodRows = data.products.map((p) => h('tr', {},
    h('td', {}, h('strong', {}, p.code), ' ', p.name), h('td', {}, enumLabel('category', p.category)),
    h('td', {}, h('span', { class: `badge b-${p.status}` }, enumLabel('status', p.status))),
    h('td', { class: 'num' }, formatRupiah(p.selling_price)), h('td', { class: 'num' }, formatRupiah(p.bom_material_cost)),
    h('td', { class: `num ${p.price_minus_material.startsWith('-') ? 'neg' : ''}` }, formatRupiah(p.price_minus_material)),
    h('td', { class: 'actions' }, h('button', { class: 'btn small', onclick: () => openBomPanel({ type: 'product', id: p.id, code: p.code, name: p.name }, () => renderDashboard(root)) }, icon('tree'), ' BOM'))));
  fill(root, 
    h('div', { class: 'page-head' }, h('h1', {}, save.company_name), h('span', { class: 'sub' }, `${save.industrial_estate} · Save: ${save.name}`)),
    h('div', { class: 'cards' },
      stat('Kas perusahaan', formatRupiah(save.cash_balance), 'Saldo awal permainan'),
      stat('Tanggal game', formatDate(save.game_date), `Hari ke-${save.day_number}`),
      stat('Produk', totals.products, `${totals.bom_lines} baris BOM`),
      stat('Komponen', totals.components, `Make ${data.components_by_sourcing.make || 0} · Buy ${data.components_by_sourcing.buy || 0} · Outsource ${data.components_by_sourcing.outsource || 0}`),
      stat('Mesin', totals.machines, `${totals.machine_types} tipe di katalog`)),
    h('div', { class: 'grid-2' },
      h('section', { class: 'card' }, h('h3', {}, 'Produk & biaya material (roll-up BOM)'),
        h('div', { class: 'table-wrap' }, h('table', { class: 'data compact' },
          h('thead', {}, h('tr', {}, ['Produk', 'Kategori', 'Status', 'Harga jual', 'Material BOM', 'Selisih', ''].map((t, i) => h('th', { class: i >= 3 && i <= 5 ? 'num' : '' }, t)))),
          h('tbody', {}, prodRows))),
        h('p', { class: 'note' }, 'Selisih = harga jual − biaya material saja (belum termasuk tenaga kerja & overhead; biaya tersebut baru dihitung pada tahap Finance).')),
      h('div', { class: 'stack' },
        h('section', { class: 'card' }, h('h3', {}, 'Peringatan'),
          data.alerts.length ? h('ul', { class: 'alerts' }, data.alerts.map((a) => h('li', { class: `alert-${a.level}` }, icon('alert', 16), ' ', a.text)))
            : h('p', { class: 'empty small' }, 'Tidak ada peringatan.')),
        h('section', { class: 'card' }, h('h3', {}, 'Status mesin'), bars(data.machines_by_status, 'machine_status', ['available', 'running', 'maintenance', 'breakdown', 'retired'])))));
}
