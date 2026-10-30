/* TR/EN texts. Static texts use data-i / data-ia attributes; every new text needs both languages.
   Group names come from categories.json as cat_<id> (button) and CAT_<id> (spec table). */
import tr from './tr.json';
import en from './en.json';
import { CATEGORIES } from '../data/catalog';
import { MECH_EN, type MechColor } from '../data/options';

export type Lang = 'tr' | 'en';
export const I18N: Record<Lang, Record<string, any>> = { tr: { ...tr }, en: { ...en } };
for (const c of CATEGORIES) for (const l of ['tr', 'en'] as Lang[]) {
  I18N[l]['cat_' + c.id] = c.label[l]; I18N[l]['CAT_' + c.id] = c.product[l];
}

export const i18n = { lang: 'tr' as Lang };
export const t = (k: string, v?: Record<string, string>) => {
  let s = (I18N[i18n.lang][k] ?? I18N.tr[k] ?? k);
  if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]);
  return s;
};
export const pct = (n: number) => i18n.lang === 'tr' ? '%' + n : n + '%';
export const mname = (m: MechColor) => i18n.lang === 'en' ? MECH_EN[m.id] : m.name;
export function tv(v: string | null) { // catalogue values into the viewer's language
  if (v == null) return v; if (i18n.lang === 'tr') return v;
  return String(v).replace(/Opsiyonel/g, 'Optional').replace(/\bVar\b/g, 'Yes').replace(/\bYok\b/g, 'No').replace(/\(talebe göre\)/g, '(on demand)')
    .replace(/%(\d+(?:,\d+)?)/g, '$1%').replace(/(\d),(\d)/g, '$1.$2')
    .replace(/Fırça desenli seri/g, 'Brushed series').replace(/Bombeli seri/g, 'Curved series').replace(/Oluklu seri/g, 'Fluted series')
    .replace(/Desenli seri/g, 'Patterned series').replace(/Düz seri/g, 'Flat series')
    .replace(/Ahşap desenli/g, 'wood pattern').replace(/Perfore/g, 'perforated').replace(/\bSerisi\b/g, 'series');
}
/* series name as shown: catalogue name, its Turkish words translated for EN */
export const sname = (s: { name: string }) => tv(s.name);
