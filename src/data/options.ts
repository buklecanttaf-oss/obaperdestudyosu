/* Mechanism and operating-chain options. Colours are examples until Oba's RAL list arrives (CLAUDE.md §6.3). */
export interface MechColor { id: string; name: string; hex: string; metal?: boolean }
export const MECH_COLORS: MechColor[] = [
  { id: 'beyaz', name: 'Beyaz', hex: '#ebebe7' }, { id: 'antrasit', name: 'Antrasit', hex: '#3b3f44' },
  { id: 'gri', name: 'Gri eloksal', hex: '#b4b7ba', metal: true }, { id: 'bej', name: 'Bej', hex: '#d5cbb8' }];
export const MECH_EN: Record<string, string> = { beyaz: 'White', antrasit: 'Anthracite', gri: 'Grey anodised', bej: 'Beige' };

/* operating chain / cord: pz plastic bead chain, mz metal bead chain, ip braided fabric cord */
export interface CordColor { id: string; name: string; en: string; hex: string; metalOnly?: boolean }
export const CORD_COLORS: CordColor[] = [
  { id: 'beyaz', name: 'Beyaz', en: 'White', hex: '#eeeeea' }, { id: 'gri', name: 'Gri', en: 'Grey', hex: '#a7aaae' },
  { id: 'antrasit', name: 'Antrasit', en: 'Anthracite', hex: '#3a3d41' }, { id: 'bej', name: 'Bej', en: 'Beige', hex: '#d2c6b0' },
  { id: 'krom', name: 'Krom', en: 'Chrome', hex: '#c4c7cc', metalOnly: true }];
export const cordColOk = (type: string, i: number) => CORD_COLORS[i] && (!CORD_COLORS[i].metalOnly || type === 'mz');
