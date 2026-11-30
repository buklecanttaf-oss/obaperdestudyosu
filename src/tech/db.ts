/* Data access for the Technical Studio (spec §29): the library merged with the edits made in "Veri Yönetimi". Every screen
   (catalogue, engine, drawings, report) reads through products(), so one change reaches them all. Edits live in this browser
   (localStorage) with a history; team-wide editing needs a server — export the JSON and commit it as the new library. */
import type { F, Product, SpecKey } from './types';
import { PRODUCTS } from './library';

const KEY = 'oba-tech-data';
export interface Change { date: string; productId: string; key: string; from: F<any> | null; to: F<any> }
interface Store { version: number; overrides: Record<string, Partial<Record<SpecKey | 'portfolio', F<any>>>>; history: Change[] }
const empty = (): Store => ({ version: 1, overrides: {}, history: [] });
function load(): Store { try { const s = JSON.parse(localStorage.getItem(KEY) || ''); return s && s.overrides ? s : empty(); } catch { return empty(); } }
function store(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: edits last for this visit */ } }
let S = load();

export function products(): Product[] {
  return PRODUCTS.map(p => {
    const o = S.overrides[p.productId]; if (!o) return p;
    const q: Product = { ...p, specs: { ...p.specs }, dataVersion: p.dataVersion + 1 };
    for (const [k, f] of Object.entries(o)) { if (k === 'portfolio') q.portfolio = f as F<boolean>; else (q.specs as any)[k] = f; }
    return q;
  });
}
export const productById = (id: string) => products().find(p => p.productId === id) ?? null;
export function setField(productId: string, key: SpecKey | 'portfolio', to: F<any>) {
  const p = productById(productId); if (!p) return;
  const from = key === 'portfolio' ? p.portfolio : p.specs[key] ?? null;
  if (JSON.stringify(from) === JSON.stringify(to)) return;
  (S.overrides[productId] ??= {})[key] = to;
  S.history.unshift({ date: new Date().toISOString(), productId, key, from, to }); S.history = S.history.slice(0, 500); S.version++;
  store(S);
}
export const history = () => S.history;
export const dataVersion = () => S.version;
export function exportJSON(): string { return JSON.stringify({ exported: new Date().toISOString(), version: S.version, products: products() }, null, 2); }
export function importJSON(text: string): number {
  const d = JSON.parse(text), list: Product[] = d.products ?? d; let n = 0;
  for (const q of list) { const base = PRODUCTS.find(p => p.productId === q.productId); if (!base) continue;
    for (const [k, f] of Object.entries(q.specs ?? {})) if (JSON.stringify((base.specs as any)[k]) !== JSON.stringify(f)) { setField(q.productId, k as SpecKey, f as F<any>); n++; } }
  return n;
}
export function resetData() { S = empty(); store(S); }
