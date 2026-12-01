// State aplikasi minimal + pub/sub. Save game aktif diingat di localStorage (hanya kenyamanan; sumber data = server).
const KEY = 'mmt.saveId';
const listeners = new Set();

function readStored() { try { return Number(localStorage.getItem(KEY)) || null; } catch { return null; } }
function writeStored(v) { try { v ? localStorage.setItem(KEY, String(v)) : localStorage.removeItem(KEY); } catch { /* diabaikan */ } }

export const state = { saveId: readStored(), saves: [] };

export function setSaves(saves) {
  state.saves = saves;
  if (!saves.some((s) => s.id === state.saveId)) state.saveId = saves[0]?.id ?? null;
  writeStored(state.saveId);
  emit();
}
export function selectSave(id) { state.saveId = id; writeStored(id); emit(); }
export const currentSave = () => state.saves.find((s) => s.id === state.saveId) || null;
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const emit = () => listeners.forEach((fn) => fn());
