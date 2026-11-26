/* Product types. A new type (pleated, vertical…) is a new ProductRenderer registered here and a `type` in
   src/data/categories.json. The type of each side follows from its selection. */
import type { ProductRenderer } from './types';
import { roller } from './roller';
import { venetian } from './venetian';
import { vertical } from './vertical';
import { pleated } from './pleated';
import { state, withSide } from '../state';
import { SERIES, typeOf } from '../data/catalog';
import { valanceFor } from '../render/valance3d';

export const PRODUCTS: Record<string, ProductRenderer> = { [roller.id]: roller, [venetian.id]: venetian, [vertical.id]: vertical, [pleated.id]: pleated };
export const product = () => PRODUCTS[typeOf(SERIES[state.series])];
/* controls shown: those of the product on side A, plus side B in compare mode */
export function activeControls() {
  const of = (side: 'A' | 'B') => withSide(side, () => { const c = PRODUCTS[typeOf(SERIES[state.series])].controls; return typeof c === 'function' ? c() : c; });
  const ids = new Set(of('A'));
  if (state.cmp) for (const c of of('B')) ids.add(c);
  if (valanceFor()) { ids.add('ust'); if (state.ada) { ids.add('acol'); ids.add('tul'); } } // with the valance: its colour, the representative sheer // Ada valance: roller, wooden/Truwood venetian, vertical
  return ids;
}
