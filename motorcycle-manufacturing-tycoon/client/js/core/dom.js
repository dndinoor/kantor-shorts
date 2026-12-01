// Pembuat elemen DOM kecil. Teks selalu masuk sebagai text node (tidak ada innerHTML) => aman dari XSS.
const PROPS = new Set(['value', 'checked', 'disabled', 'selected', 'readOnly']);

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const clear = (el) => { el.replaceChildren(); return el; };

/** Kosongkan lalu isi elemen. Aman terhadap null/false/array (tidak seperti Element.append bawaan yang menulis "null"). */
export const fill = (el, ...children) => append(clear(el), children);
