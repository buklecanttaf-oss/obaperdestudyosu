/* The digital catalogues (user, Kasım 2026: "dijital katalogları ... bu siteyle uyumlu tarzda güncelle"): Oba's 13 PDF catalogues
   rebuilt from the studio's own data — series, technical values and scanned colours (src/data/*.json, data/options.ts) — so a value
   is written once and the studio, the catalogues and their PDFs show the same. The texts below describe the product type only;
   they state no measurement, standard or performance figure that the data does not hold. NEOWOOD: from Oba's photos and swatch fan (Aralık 2026); its codes and slat data are still to come. */
import type { RoomId } from '../data/scene';

export type Kind = 'fabric' | 'slat' | 'vertical' | 'pleat' | 'rail' | 'ada' | 'tape';
export interface Txt { tr: string; en: string }
export interface Catalog {
  id: string; kind: Kind; cats?: string[]; title: Txt; kicker: Txt; lede: Txt; room: RoomId; pick?: string; // pick: series key for the cover
  src: string; // Oba's original PDF it replaces
}
const T = (tr: string, en: string): Txt => ({ tr, en });

export const CATALOGS: Catalog[] = [
  { id: 'blackout', kind: 'fabric', cats: ['stor'], room: 'living', src: 'STOR Blackout Seriler',
    title: T('Blackout Stor', 'Blackout Roller'), kicker: T('Stor perde', 'Roller blinds'),
    lede: T('Işık geçirmeyen kumaşlar: yatak odaları, çocuk odaları ve sunum alanları için. Kenarlardan sızan ışığı da kesmek için kapalı kasa ve yan kılavuzla birlikte değerlendirin.',
      'Fabrics that block the light: for bedrooms, children\'s rooms and presentation rooms. To stop the light at the edges as well, combine them with a cassette and side guides.') },
  { id: 'duz', kind: 'fabric', cats: ['duz'], room: 'living', src: 'STOR Düz Seriler',
    title: T('Düz Seriler', 'Plain Series'), kicker: T('Stor perde', 'Roller blinds'),
    lede: T('Gün ışığını yumuşatarak içeri alan düz dokulu kumaşlar: odayı karartmadan mahremiyet sağlar.', 'Plain-weave fabrics that soften the daylight: privacy without darkening the room.') },
  { id: 'tul', kind: 'fabric', cats: ['tul'], room: 'living', src: 'TULLE — Tül Stor Serisi',
    title: T('Tül Stor', 'Sheer Roller'), kicker: T('Stor perde', 'Roller blinds'),
    lede: T('Işığı süzen, dışarıyı hafifçe gösteren tül kumaşlar; tek başına ya da çift mekanizmada blackout ile birlikte.', 'Sheer fabrics that filter the light and keep a soft view out; on their own or with a blackout in a double roller.') },
  { id: 'screen', kind: 'fabric', cats: ['screen'], room: 'living', src: 'SCREEN Kumaş',
    title: T('Screen', 'Screen'), kicker: T('Stor perde', 'Roller blinds'),
    lede: T('Açıklık oranına göre dışarıyı gösteren, güneşin parlamasını azaltan teknik kumaşlar; ofisler ve geniş cam yüzeyler için.', 'Technical fabrics that keep the view out by their openness and cut the glare; for offices and large glazing.') },
  { id: 'plise', kind: 'pleat', cats: ['plise'], room: 'living', src: 'Plise Perde',
    title: T('Plise', 'Pleated'), kicker: T('Plise perde', 'Pleated blinds'),
    lede: T('Katlanarak toplanan kumaşlar: küçük yer kaplar, özel ve eğimli pencerelere uyar; üstten ve alttan açılabilir.', 'Fabrics that fold up: they take little room, suit special and sloped windows, and open from the top or the bottom.') },
  { id: 'honeycomb', kind: 'pleat', cats: ['petek', 'petekbo'], room: 'living', src: 'Honeycomb',
    title: T('Honeycomb', 'Honeycomb'), kicker: T('Petek (düet) perde', 'Cellular blinds'),
    lede: T('Petek hücreli yapıdaki kumaşlar; ışığı yumuşatan ve karartan (blackout) seçeneklerle.', 'Fabrics with a honeycomb cell; in light-filtering and blackout versions.') },
  { id: 'alu', kind: 'slat', cats: ['alu'], room: 'living', src: 'Alüminyum Jaluzi',
    title: T('Alüminyum Jaluzi', 'Aluminium Venetian'), kicker: T('Jaluzi', 'Venetian blinds'),
    lede: T('Lamel açısıyla ışığı istediğiniz yöne çeviren alüminyum jaluziler; mutfak ve banyo gibi alanlar için kolay bakım.', 'Aluminium venetians that turn the light where you want it with the slat angle; easy care for kitchens and bathrooms.') },
  { id: 'ahsap', kind: 'slat', cats: ['ahsap'], room: 'living', src: 'Ahşap Jaluzi',
    title: T('Ahşap Jaluzi', 'Wood Venetian'), kicker: T('Jaluzi', 'Venetian blinds'),
    lede: T('Doğal ahşap lameller: odaya sıcak bir doku katar; kurdele (merdiven bandı) ile birlikte de seçilebilir.', 'Natural wood slats that bring warmth to a room; also available with ladder tapes.') },
  { id: 'truwood', kind: 'slat', cats: ['truwood'], room: 'living', src: 'Truwood',
    title: T('Truwood Jaluzi', 'Truwood Venetian'), kicker: T('Jaluzi', 'Venetian blinds'),
    lede: T('Truwood lamelli jaluziler; ahşap jaluzi ile aynı 25 ve 50 mm genişliklerde, kurdele seçeneğiyle.', 'Venetians with Truwood slats, in the same 25 and 50 mm widths as the wood venetian, with ladder tapes as an option.') },
  { id: 'neowood', kind: 'slat', cats: ['neowood'], room: 'living', src: 'NEOWOOD ürün fotoğrafları ve renk kartelası (Aralık 2026)',
    title: T('NEOWOOD Jaluzi', 'NEOWOOD Venetian'), kicker: T('Jaluzi', 'Venetian blinds'),
    lede: T('Fırçalanmış dokulu, ışıltılı yüzeyli NEOWOOD lameller; 24 renk, kurdele ve kasa lamel rengine uygun seçilebilir.', 'NEOWOOD slats with a brushed, sparkling surface; 24 colours, with ladder tape and headrail to match.') },
  { id: 'dikey', kind: 'vertical', cats: ['dkpvc'], room: 'living', src: 'Dikey PVC',
    title: T('Dikey PVC', 'Vertical PVC'), kicker: T('Dikey perde', 'Vertical blinds'),
    lede: T('Yana toplanan PVC lameller: geniş camlar, balkon kapıları ve ofisler için.', 'PVC louvres that stack to the side: for wide glazing, balcony doors and offices.') },
  { id: 'ray', kind: 'rail', room: 'living', src: 'Alüminyum Ray Kataloğu',
    title: T('Alüminyum Ray', 'Aluminium Rails'), kicker: T('Mekanizma', 'Hardware'),
    lede: T('Stor perde için kapalı kasalar, çift mekanizma kasası, etek çıtaları ve renkleri.', 'Cassettes for roller blinds, the double-roller cassette, bottom bars and their colours.') },
  { id: 'ada', kind: 'ada', room: 'living', src: 'Ada Collection',
    title: T('Ada Collection', 'Ada Collection'), kicker: T('Dekoratif alınlık', 'Decorative valance'),
    lede: T('Perdenin mekanizmasını önden saklayan alüminyum alınlık ve açık mekanizmalı stor için dekoratif yan kapaklar.', 'An aluminium valance that hides the mechanism, and decorative side caps for the open roller.') },
  { id: 'kurdele', kind: 'tape', room: 'living', src: 'Kurdelalar',
    title: T('Kurdelalar', 'Ladder Tapes'), kicker: T('Jaluzi aksesuarı', 'Venetian accessory'),
    lede: T('Ahşap ve Truwood jaluziler için merdiven bandı renkleri.', 'Ladder tape colours for wood and Truwood venetians.') },
];
export const catalogById = (id: string) => CATALOGS.find(c => c.id === id) ?? null;
export const coverOf = (c: Catalog) => `katalog/${c.id}.webp`;
/* the example picture of a series (scripts/make-catalog-series.mjs): the blind in a room, in the series' middle colour */
export const exampleColor = (n: number) => Math.floor(n / 2);
export const exampleOf = (k: string) => `katalog/s/${k}.webp`;
export const pdfOf = (c: Catalog, lang: string) => `katalog/oba-${c.id}${lang === 'en' ? '-en' : ''}.pdf`;
