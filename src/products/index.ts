/* Product types. A new type (pleated, vertical…) is a new ProductRenderer registered here and a `type` in
   src/data/categories.json. The type of each side follows from its selection. */
import type { ProductRenderer } from './types';
import { roller } from './roller';
import { venetian } from './venetian';
import { state } from '../state';
import { SERIES, typeOf } from '../data/catalog';

export const PRODUCTS: Record<string, ProductRenderer> = { [roller.id]: roller, [venetian.id]: venetian };
export const product = () => PRODUCTS[typeOf(SERIES[state.series])];
/* controls shown: those of the product on side A, plus side B in compare mode */
export function activeControls() {
  const ids = new Set(PRODUCTS[typeOf(SERIES[state.sel.A.series])].controls);
  if (state.cmp) for (const c of PRODUCTS[typeOf(SERIES[state.sel.B.series])].controls) ids.add(c);
  return ids;
}
