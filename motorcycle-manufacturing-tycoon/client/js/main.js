// Shell aplikasi: sidebar, topbar (save game), router hash, dan render halaman.
import { ENTITIES } from '/shared/entities.js';
import { api } from './core/api.js';
import { fill, h } from './core/dom.js';
import { state, subscribe, setSaves } from './core/state.js';
import { openBomPanel } from './components/bomPanel.js';
import { renderCrud } from './components/crudPage.js';
import { renderDashboard } from './components/dashboard.js';
import { openRevisionPanel } from './components/revisionPanel.js';
import { openNewGame, renderSaveBar } from './components/saveBar.js';
import { icon } from './ui/icons.js';

// [route, label, icon, versi rilis bila belum tersedia]
const NAV = [
  ['dashboard', 'Dashboard', 'dashboard'], ['factory', 'Factory', 'factory', 'v1.0'], ['production', 'Production', 'production', 'v0.6'],
  ['ppic', 'PPIC', 'ppic', 'v0.5'], ['warehouse', 'Warehouse', 'warehouse', 'v0.4'], ['purchasing', 'Purchasing', 'purchasing', 'v0.3'],
  ['suppliers', 'Suppliers', 'suppliers', 'v0.3'], ['products', 'Products', 'products'], ['machines', 'Machines', 'machines'],
  ['employees', 'Employees', 'employees', 'v0.7'], ['qc', 'Quality Control', 'quality', 'v0.8'], ['maintenance', 'Maintenance', 'maintenance', 'v0.9'],
  ['logistics', 'Logistics', 'logistics', 'v1.0'], ['dealers', 'Dealers', 'dealers', 'v1.0'], ['finance', 'Finance', 'finance', 'v0.9'],
  ['rnd', 'Research and Development', 'rnd', 'v1.0'], ['reports', 'Reports', 'reports', 'v1.0'],
];

const app = document.getElementById('app');
const sidebar = h('nav', { class: 'sidebar', 'aria-label': 'Navigasi utama' });
const topbar = h('header', { class: 'topbar' });
const main = h('main', { class: 'content', id: 'content' });
app.append(sidebar, h('div', { class: 'shell' }, topbar, main));

const route = () => (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/');

function renderSidebar() {
  const [active] = route();
  fill(sidebar, 
    h('div', { class: 'brand' }, icon('factory', 22), h('div', {}, h('strong', {}, 'MMT'), h('small', {}, 'Motorcycle Manufacturing Tycoon'))),
    ...NAV.map(([key, label, ic, soon]) => soon
      ? h('span', { class: 'nav-item disabled', title: `Tersedia pada ${soon}`, 'aria-disabled': 'true' }, icon(ic), h('span', {}, label), h('em', {}, soon))
      : h('a', { class: `nav-item ${active === key ? 'active' : ''}`, href: `#/${key}`, 'aria-current': active === key ? 'page' : undefined }, icon(ic), h('span', {}, label))),
    h('div', { class: 'version' }, 'v0.2 · Master Data & Save Game'));
}

function tabs(items, active) {
  return h('div', { class: 'tabs', role: 'tablist' }, items.map(([href, label]) =>
    h('a', { class: `tab ${active === href ? 'active' : ''}`, href: `#/${href}`, role: 'tab', 'aria-selected': active === href }, label)));
}

async function renderPage() {
  renderSidebar();
  const [page, sub] = route();
  if (!state.saveId) { renderWelcome(); return; }
  const body = h('div', {});
  fill(main, body);
  try {
    if (page === 'dashboard') await renderDashboard(body);
    else if (page === 'products') {
      const isComp = sub === 'components';
      const host = h('div', {});
      fill(body, h('div', { class: 'page-head' }, h('h1', {}, 'Products')), tabs([['products', 'Produk'], ['products/components', 'Komponen']], isComp ? 'products/components' : 'products'), host);
      if (!isComp) {
        await renderCrud(host, { def: ENTITIES.products, note: 'Produk memiliki BOM multi-level. Biaya produksi standar bersifat input; biaya material hasil roll-up BOM ada pada tombol BOM.',
          extraActions: (row) => [h('button', { class: 'icon-btn', title: 'BOM', 'aria-label': `BOM ${row.code}`, onclick: () => openBomPanel({ type: 'product', id: row.id, code: row.code, name: row.name }) }, icon('tree'))] });
      } else {
        await renderCrud(host, { def: ENTITIES.components, note: 'Make/Buy/Outsource menentukan apakah BOM sebuah komponen diledakkan. Part number & revisi dipakai oleh BOM.',
          extraActions: (row, reload) => [
            row.component_type !== 'raw_material' ? h('button', { class: 'icon-btn', title: 'BOM', 'aria-label': `BOM ${row.code}`, onclick: () => openBomPanel({ type: 'component', id: row.id, code: row.code, name: row.name }, reload) }, icon('tree')) : null,
            h('button', { class: 'icon-btn', title: 'Revisi', 'aria-label': `Revisi ${row.code}`, onclick: () => openRevisionPanel(row, reload) }, icon('history'))] });
      }
    } else if (page === 'machines') {
      const isTypes = sub === 'types';
      const host = h('div', {});
      fill(body, h('div', { class: 'page-head' }, h('h1', {}, 'Machines')), tabs([['machines', 'Mesin'], ['machines/types', 'Katalog tipe mesin']], isTypes ? 'machines/types' : 'machines'), host);
      await renderCrud(host, isTypes
        ? { def: ENTITIES.machineTypes, note: 'Cycle time dan availability dasar nanti menentukan kapasitas workstation (bottleneck) pada v0.6.' }
        : { def: ENTITIES.machines, note: 'Penambahan mesin di v0.2 belum memotong kas; pembelian mesin lewat Purchasing/Finance hadir di tahap berikutnya.' });
    } else {
      fill(body, h('p', { class: 'empty' }, 'Halaman tidak ditemukan.'));
    }
  } catch (err) {
    fill(body, h('div', { class: 'card' }, h('p', { class: 'form-banner' }, err.message)));
  }
}

function renderWelcome() {
  fill(main, h('div', { class: 'welcome card' },
    h('h1', {}, 'Selamat datang di Motorcycle Manufacturing Tycoon'),
    h('p', {}, 'Bangun PT Bayu Karya Motor dari pabrik perakitan kecil menjadi produsen sepeda motor besar. Mulai dengan membuat save game baru.'),
    h('button', { class: 'btn primary', onclick: openNewGame }, icon('plus'), ' Game baru')));
}

subscribe(() => { renderSaveBar(topbar); renderPage(); });
window.addEventListener('hashchange', renderPage);

try {
  const { data } = await api.get('/saves');
  setSaves(data);
} catch (err) {
  fill(main, h('div', { class: 'card' }, h('p', { class: 'form-banner' }, err.message)));
}
