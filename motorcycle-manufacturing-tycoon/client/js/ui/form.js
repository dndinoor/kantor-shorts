// Form generik dari definisi entitas (shared/entities.js). Validasi frontend memakai validator yang SAMA dengan backend.
import { ENTITIES, ENUM_LABELS } from '/shared/entities.js';
import { validateEntity } from '/shared/validate.js';
import { ApiError, scoped } from '../core/api.js';
import { h } from '../core/dom.js';
import { toast } from './toast.js';
import { openModal } from './modal.js';

const inputMode = { int: 'numeric', decimal: 'decimal' };

export async function loadOptions(refKey) {
  const def = ENTITIES[refKey];
  const res = await scoped.get(`/${def.path}?limit=200&sort=code`);
  return res.data.map((r) => ({ value: r.id, label: `${r.code} — ${r.name}`, row: r }));
}

function buildControl(f, value, options) {
  const common = { id: `f-${f.name}`, name: f.name, 'aria-describedby': `e-${f.name}` };
  if (f.type === 'enum') {
    const labels = ENUM_LABELS[f.enum] || {};
    const sel = h('select', common, !f.required || value === '' || value == null ? h('option', { value: '' }, f.required ? '— pilih —' : '— kosong —') : null,
      f.values.map((v) => h('option', { value: v, selected: String(value) === String(v) }, labels[v] ?? v)));
    if (f.required && (value === '' || value == null)) sel.value = '';
    return sel;
  }
  if (f.type === 'fk') {
    const sel = h('select', common, h('option', { value: '' }, '— pilih —'));
    (options || []).forEach((o) => sel.append(h('option', { value: String(o.value), selected: String(value) === String(o.value) }, o.label)));
    return sel;
  }
  if (f.type === 'text') return h('textarea', { ...common, rows: 3, maxlength: f.max }, value ?? '');
  if (f.type === 'date') return h('input', { ...common, type: 'date', value: value ?? '' });
  return h('input', { ...common, type: 'text', inputmode: inputMode[f.type], maxlength: f.type === 'string' ? f.max : undefined, value: value ?? '', autocomplete: 'off' });
}

/**
 * Buka form modal untuk membuat/mengubah data.
 * @param {object} o
 * @param {object} o.def           definisi entitas (ENTITIES.x)
 * @param {string} o.title
 * @param {object} [o.values]      nilai awal (mode ubah)
 * @param {object} [o.fixed]       nilai tetap yang ikut dikirim tapi tidak ditampilkan (mis. induk BOM)
 * @param {string[]} [o.hide]      nama field yang tidak ditampilkan
 * @param {Record<string,Array>} [o.options]  opsi untuk field fk/enum yang disediakan pemanggil
 * @param {(name,value,api)=>void} [o.onFieldChange]
 * @param {(payload)=>Promise} o.onSubmit
 */
export async function openForm({ def, title, values = {}, fixed = {}, hide = [], options = {}, onFieldChange, onSubmit, submitLabel = 'Simpan' }) {
  const shown = def.fields.filter((f) => !hide.includes(f.name) && !(f.name in fixed));
  for (const f of shown) {
    if (f.type === 'fk' && !options[f.name]) options[f.name] = await loadOptions(f.ref);
  }
  const controls = new Map();
  const errorEls = new Map();
  const banner = h('div', { class: 'form-banner', role: 'alert', hidden: true });

  const grid = h('div', { class: 'form-grid' }, shown.map((f) => {
    const initial = values[f.name] !== undefined && values[f.name] !== null ? values[f.name] : (f.default ?? '');
    const control = buildControl(f, initial, options[f.name]);
    controls.set(f.name, control);
    const err = h('div', { class: 'field-error', id: `e-${f.name}` });
    errorEls.set(f.name, err);
    control.addEventListener('input', () => { err.textContent = ''; control.classList.remove('invalid'); });
    control.addEventListener('change', () => onFieldChange?.(f.name, control.value, formApi));
    return h('div', { class: `field ${f.wide ? 'wide' : ''}` },
      h('label', { for: `f-${f.name}` }, f.label, f.required ? h('span', { class: 'req', 'aria-hidden': 'true' }, ' *') : null),
      control, err);
  }));

  const formApi = {
    get: (name) => controls.get(name)?.value,
    set: (name, v) => { const c = controls.get(name); if (c) c.value = v; },
  };

  function showErrors(details = {}, general) {
    let any = false;
    for (const [name, msg] of Object.entries(details)) {
      const el = errorEls.get(name);
      if (el) { el.textContent = msg; controls.get(name).classList.add('invalid'); any = true; }
    }
    const orphan = Object.entries(details).filter(([n]) => !errorEls.has(n)).map(([, m]) => m);
    const text = [general, ...orphan].filter(Boolean).join(' ');
    banner.hidden = !text; banner.textContent = text;
    if (any) [...controls.values()].find((c) => c.classList.contains('invalid'))?.focus();
  }

  const submitBtn = h('button', { class: 'btn primary', type: 'submit' }, submitLabel);
  const form = h('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    for (const el of errorEls.values()) el.textContent = '';
    for (const c of controls.values()) c.classList.remove('invalid');
    banner.hidden = true;
    const raw = { ...fixed };
    for (const [name, c] of controls) raw[name] = c.value;
    const { values: clean, errors } = validateEntity(def, raw);   // validasi frontend (aturan sama dengan backend)
    if (Object.keys(errors).length) { showErrors(errors, 'Periksa isian yang ditandai.'); return; }
    submitBtn.disabled = true;
    try {
      await onSubmit(clean);
      modal.close();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 422 || err.status === 409)) showErrors(err.details, err.message);
      else { showErrors({}, err.message || 'Terjadi kesalahan'); toast(err.message || 'Terjadi kesalahan', 'error'); }
    } finally { submitBtn.disabled = false; }
  } },
  banner, grid,
  h('div', { class: 'form-actions' }, h('button', { class: 'btn', type: 'button', onclick: () => modal.close() }, 'Batal'), submitBtn));

  const modal = openModal({ title, content: form, wide: shown.length > 6 });
  return { modal, api: formApi };
}
