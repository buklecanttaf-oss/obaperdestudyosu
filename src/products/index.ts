/* Product types. A new type (pleated, venetian…) is a new ProductRenderer registered here. */
import type { ProductRenderer } from './types';
import { roller } from './roller';
import { state } from '../state';

export const PRODUCTS: Record<string, ProductRenderer> = { [roller.id]: roller };
export const product = () => PRODUCTS[state.product];
