/* Mechanism colours and profiles: Oba aluminium rail catalogue ("Alüminyum Ray Kataloğu", 2026, s.3 and s.13–16) and the Ada Collection
   catalogue (s.2: large flat colour squares; the rail catalogue's small dots have Vizon and Bronz swapped, so Ada's values are used for
   the shared names). No RAL codes are given. Order matters: saved views and links keep the index (0–2 kept the earlier meaning).
   `metal`: drawn as a satin metal on the 3D stage (render/three3d.ts finish). Vizon / Bronz follow the rail catalogue's colour dots
   (s.13–15, sampled): Vizon a dark grey-brown, Bronz a light champagne, drawn as a champagne metal (Oba's showroom photos agree); the
   Ada catalogue's boxes had them the other way round. User's decision, Kasım 2026. */
/* surface of each finish on the 3D stages (render/three3d.ts finish): metalness, roughness, how much of the room it reflects, and for a
   metal the colour of the metal itself. ASSUMPTION (Oba gives colour names only): white / cream / beige / mink / brown are satin powder
   coat; anthracite and black the slightly metallic "fine texture" powder used on aluminium profiles; bronze an anodised bronze
   metal (user, Kasım 2026: "bronz, bronz gibi gözükmeli, mat kahve gibi duruyor") */
export interface Surface { metal: number; rough: number; env: number; f0?: string }
export interface MechColor { id: string; name: string; hex: string; metal?: boolean; surf?: Surface }
export const MECH_COLORS: MechColor[] = [
  { id: 'beyaz', name: 'Beyaz', hex: '#f1efe9' } /* white powder coat (≈ RAL 9016), not optical white: pure #fff read as stark (user) */, { id: 'antrasit', name: 'Antrasit', hex: '#383e42', surf: { metal: 0.35, rough: 0.36, env: 1 } },
  { id: 'gri', name: 'Gri', hex: '#aeafad', surf: { metal: 0.25, rough: 0.38, env: 0.9 } },
  { id: 'krem', name: 'Krem', hex: '#e2d9c6' }, { id: 'siyah', name: 'Siyah', hex: '#0a0a0a', surf: { metal: 0.2, rough: 0.34, env: 1 } }, { id: 'vizon', name: 'Vizon', hex: '#6d645a', surf: { metal: 0.15, rough: 0.36, env: 0.9 } },
  { id: 'bronz', name: 'Bronz', hex: '#d9bf94', metal: true, surf: { metal: 1, rough: 0.22, env: 1.6, f0: '#b9ab8f' } }, { id: 'kahve', name: 'Kahve', hex: '#996742' }, { id: 'bej', name: 'Bej', hex: '#d1c4ba' }];
/* satin powder coat: a soft sheen, the room's light only at grazing angles */
export const POWDER: Surface = { metal: 0, rough: 0.4, env: 0.6 };
// Ada's wood finishes (Açık Meşe, Koyu Meşe) are left out until Oba sends a photo of the real finish (the catalogue swatch looked fake)
export const MECH_EN: Record<string, string> = { beyaz: 'White', antrasit: 'Anthracite', gri: 'Grey', krem: 'Cream', siyah: 'Black', vizon: 'Mink', bronz: 'Bronze', kahve: 'Brown', bej: 'Beige' };
const SQUARE = ['beyaz', 'siyah', 'krem', 'vizon', 'bronz', 'gri', 'antrasit'], ROUNDED = ['beyaz', 'siyah', 'krem', 'kahve', 'gri', 'antrasit'];

/* closed cassettes for the roller blind: size of the cross-section in mm (w: depth from the wall, h: height) from the drawings */
export interface Cassette { id: string; name: string; en: string; shape: 'kare' | 'oval'; w: number; h: number; colors: string[] }
export const CASSETTES: Cassette[] = [
  { id: '5005', name: 'Küçük kare kapalı kasa', en: 'Small square cassette', shape: 'kare', w: 70, h: 75, colors: SQUARE },
  { id: '5010', name: 'Büyük kare kapalı kasa', en: 'Large square cassette', shape: 'kare', w: 80, h: 90, colors: SQUARE },
  { id: '5002', name: 'Küçük kapalı kasa', en: 'Small rounded cassette', shape: 'oval', w: 70, h: 80, colors: ROUNDED },
  { id: '5001', name: 'Büyük kapalı kasa', en: 'Large rounded cassette', shape: 'oval', w: 85, h: 90, colors: ROUNDED }];
/* the double roller blind (two rolls) sits in the double square cassette */
export const DUAL_CASSETTE: Cassette = { id: '3071', name: 'Çiftli kare kapalı kasa', en: 'Double square cassette', shape: 'kare', w: 55, h: 120, colors: SQUARE };
/* ASSUMPTION: the venetian and pleated blinds' headrails are not in this catalogue; drawn as the large square cassette */
export const BLIND_CASSETTE = CASSETTES[1];

/* bottom bars of the roller blind (etek çıtası): h = height seen from the room, d = depth, mm */
export interface BottomBar { id: string; name: string; en: string; shape: 'kare' | 'yuvarlak'; h: number; d: number; colors: string[] }
export const BOTTOM_BARS: BottomBar[] = [
  { id: '2028', name: 'Kare etek çıtası', en: 'Flat bottom bar', shape: 'kare', h: 45, d: 10, colors: SQUARE },
  { id: '2037', name: 'Yuvarlak etek çıtası', en: 'Round bottom bar', shape: 'yuvarlak', h: 20, d: 20, colors: SQUARE }];
/* Ada Collection decorative valance (alınlık): a 92 mm aluminium front panel on brackets, 5 cm wider than the blind, in front of its
   mechanism (Ada Collection catalogue s.4–9; profile drawing s.5: 92 mm high, top lip 16.8 mm, bottom lip 5.5 mm, wall 1.3 mm).
   Brackets 13 or 18 cm; 13 cm is drawn (the 18 cm one is for an S-fold curtain behind it). */
export interface Valance { id: string; name: string; type: string; cats?: string[] }
export const VALANCES: Valance[] = [
  { id: 'ada15', name: 'Ada 15', type: 'stor' }, { id: 'ada10', name: 'Ada 10', type: 'jaluzi', cats: ['ahsap', 'truwood'] }, { id: 'ada20', name: 'Ada 20', type: 'dikey' }];
export const VALANCE_COLORS = ['beyaz', 'krem', 'gri', 'antrasit', 'siyah', 'bronz', 'vizon']; // s.4 (the two oak finishes left out for now)
export const VALANCE = { h: 92, topLip: 16.8, botLip: 5.5, wall: 1.3, bracket: 130, bracketCurtain: 180, wider: 50 }; // mm
/* a curtain in front of the blind under the same valance (Oba showroom: Ada with a pinch-pleated sheer drawn to one side, the 18 cm bracket
   the catalogue recommends for S-fold). Oba does not make sheers: it is drawn as a REPRESENTATIVE one, with no choice of fabric or colour.
   ASSUMPTION: stacked on the left, 45 cm wide, a fold every ~11 cm and ~9 cm deep (gathered, as in the showroom photos), a neutral off-white
   sheer (the Vual 8730 tile). opacity: one layer seen square-on; where the cloth turns away it reads denser (more layers on the line of sight) */
export const CURTAIN = { width: 0.45, pitch: 0.11, depth: 0.045, z: 0.12, tile: 'tilehi/vual-8730.jpg', opacity: 0.5 };

/* decorative side caps for the roller blind without cassette (Ada Collection s.10–11, "tekli / çiftli yan kapak"): the roll's ends sit
   in two aluminium blocks; the fabric is rolled the other way round (it leaves the roll on the room side). Sizes: render/profiles.ts CAP */
export const SIDE_CAPS = [{ id: 'oval', name: 'Oval yan kapak', en: 'Rounded side caps' }, { id: 'kare', name: 'Kare yan kapak', en: 'Square side caps' }];
export const SIDE_CAP_COLORS = ['beyaz', 'siyah', 'bej', 'bronz'];

/* vertical blind rail (s.3) */
export const VERTICAL_RAIL_COLORS = ['beyaz', 'siyah', 'gri'];

/* operating chain / cord: pz plastic bead chain, mz metal bead chain, ip braided fabric cord */
export interface CordColor { id: string; name: string; en: string; hex: string; metalOnly?: boolean }
export const CORD_COLORS: CordColor[] = [
  { id: 'beyaz', name: 'Beyaz', en: 'White', hex: '#eeeeea' }, { id: 'gri', name: 'Gri', en: 'Grey', hex: '#a7aaae' },
  { id: 'antrasit', name: 'Antrasit', en: 'Anthracite', hex: '#3a3d41' }, { id: 'bej', name: 'Bej', en: 'Beige', hex: '#d2c6b0' },
  { id: 'krom', name: 'Krom', en: 'Chrome', hex: '#c4c7cc', metalOnly: true }];
export const cordColOk = (type: string, i: number) => CORD_COLORS[i] && (!CORD_COLORS[i].metalOnly || type === 'mz');

/* venetian ladder: thin cord, or fabric tape (wood and Truwood blinds). Tape colours are EXAMPLES until Oba's list arrives */
export const TAPE_COLORS: CordColor[] = [ // Oba's ladder tapes (Kurdelalar.pdf, Kasım 2026); hex measured on its photos
  { id: 'beyaz', name: 'Beyaz', en: 'White', hex: '#efecea' }, { id: 'krem', name: 'Krem', en: 'Cream', hex: '#bbb6a8' },
  { id: 'bej', name: 'Bej', en: 'Beige', hex: '#a39c8a' }, { id: 'gri', name: 'Gri', en: 'Grey', hex: '#848581' },
  { id: 'zebrano', name: 'Zebrano', en: 'Zebrano', hex: '#908c82' }, { id: 'acikmese', name: 'Açık Meşe', en: 'Light Oak', hex: '#78583b' },
  { id: 'ceviz', name: 'Ceviz', en: 'Walnut', hex: '#694b3e' }, { id: 'siyah', name: 'Siyah', en: 'Black', hex: '#121311' },
  { id: 'antrasit', name: 'Antrasit', en: 'Anthracite', hex: '#262725' }];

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
