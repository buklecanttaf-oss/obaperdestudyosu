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

/* venetian ladder: thin cord, or fabric tape (wood and Truwood blinds). Tape colours are EXAMPLES until Oba's list arrives */
export const TAPE_COLORS: CordColor[] = [
  { id: 'beyaz', name: 'Beyaz', en: 'White', hex: '#efece6' }, { id: 'krem', name: 'Krem', en: 'Cream', hex: '#e6dcc6' },
  { id: 'bej', name: 'Bej', en: 'Beige', hex: '#cdb999' }, { id: 'akahve', name: 'Açık kahve', en: 'Light brown', hex: '#9c7650' },
  { id: 'kkahve', name: 'Koyu kahve', en: 'Dark brown', hex: '#5a3d2b' }, { id: 'antrasit', name: 'Antrasit', en: 'Anthracite', hex: '#3b3c3e' },
  { id: 'siyah', name: 'Siyah', en: 'Black', hex: '#1d1d1f' }];

/* wall colours: '' keeps the photo's own wall; the rest are generic paint shades (no brand), plus a free picker */
export interface WallColor { id: string; name: string; en: string; hex: string }
export const WALL_COLORS: WallColor[] = [
  { id: 'orijinal', name: 'Orijinal', en: 'Original', hex: '' },
  { id: 'kirikbeyaz', name: 'Kırık beyaz', en: 'Off-white', hex: '#eee9df' }, { id: 'acikgri', name: 'Açık gri', en: 'Light grey', hex: '#d2d3cf' },
  { id: 'kum', name: 'Kum beji', en: 'Sand', hex: '#d8c6ab' }, { id: 'adacayi', name: 'Adaçayı', en: 'Sage', hex: '#b3bca3' },
  { id: 'tozmavi', name: 'Toz mavi', en: 'Dusty blue', hex: '#aebbc6' }, { id: 'kiremit', name: 'Kiremit', en: 'Terracotta', hex: '#b9795d' },
  { id: 'antrasit', name: 'Antrasit', en: 'Anthracite', hex: '#5b5e61' }];

/* "Contact us" (studio panel) opens a mail to this address (confirmed by the user, November 2026). */
export const CONTACT_EMAIL = 'info@obaperdesan.com.tr';
