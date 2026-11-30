/* OBA's own YouTube videos (channel @obaperdesan, list read from the public channel and search pages on 30.11.2026).
   Titles are the channel's; the videos were NOT watched, so no measurement or time code is taken from them. */
import type { Family, Txt } from './types';

export type VideoKind = 'montaj' | 'urun' | 'motor' | 'aksesuar';
export interface YtVideo { id: string; title: Txt; kind: VideoKind; family?: Family; products?: string[] }
const v = (id: string, tr: string, en: string, kind: VideoKind, family?: Family, products?: string[]): YtVideo => ({ id, title: { tr, en }, kind, family, products });

export const VIDEOS: YtVideo[] = [
  v('FRM6jVklzXE', 'Stor Perde Montaj', 'Roller blind installation', 'montaj', 'stor'),
  v('Xp_WUy5dAxY', 'Zebra Perde Montaj', 'Zebra blind installation', 'montaj', 'zebra'),
  v('vVvoQvj93Ms', 'Dikey Perde Montajı', 'Vertical blind installation', 'montaj', 'dikey'),
  v('yu9sl3WPBA4', '25mm Ahşap Jaluzi / Truwood Montaj', '25 mm wood / Truwood venetian installation', 'montaj', 'jaluzi', ['ahsap-25', 'truwood-25']),
  v('pnxMh-Xhe7Q', '50mm Ahşap Jaluzi Montaj', '50 mm wood venetian installation', 'montaj', 'jaluzi', ['ahsap-50', 'truwood-50']),
  v('u42f9c-WTKg', 'Dekoratif Alınlık Aparat Detay Kurulumu', 'Decorative valance bracket installation', 'aksesuar'),
  v('EqQtjcBl5sw', 'Dekoratif Tekli Ray Montajı', 'Decorative single rail installation', 'aksesuar'),
  v('Ej-kdEAuEYw', 'Dekoratif İkili Ray Montajı', 'Decorative double rail installation', 'aksesuar'),
  v('33QWvOViz8Y', 'Dekoratif Üçlü Ray Montajı', 'Decorative triple rail installation', 'aksesuar'),
  v('QJea8QvYsGA', 'Stor Perde', 'Roller blinds', 'urun', 'stor'),
  v('6eBw0cqHutU', 'Dikey Perde Grubu', 'Vertical blinds', 'urun', 'dikey'),
  v('B_y1EbJkLG0', 'Alüminyum Jaluzi', 'Aluminium venetian', 'urun', 'jaluzi', ['alu-16', 'alu-25', 'alu-35']),
  v('w_AIKHFOh6g', '35mm Metal Blackout Jaluzi', '35 mm metal blackout venetian', 'urun', 'jaluzi', ['alu-35']),
  v('xjUSCnZU0_E', 'Ahşap Jaluzi', 'Wood venetian', 'urun', 'jaluzi', ['ahsap-25', 'ahsap-50']),
  v('zppWkMe6RWU', 'Redüktörlü Ahşap Jaluzi', 'Geared wood venetian', 'urun', 'jaluzi', ['ahsap-25', 'ahsap-50']),
  v('8QrAC9S_r5g', 'Honeycomb Zincirli Sistem', 'Honeycomb, chain system', 'urun', 'plise', ['duet']),
  v('gbw41Y5h7nY', 'Honeycomb Cordless Sistem (25mm)', 'Honeycomb cordless (25 mm)', 'urun', 'plise', ['duet']),
  v('05dWm_U5__Q', 'Tek Dokunuş Yaylı Mekanizma', 'One-touch spring mechanism', 'urun', 'stor'),
  v('vDLuUgIx9-8', 'Multi Kontrol Yaylı Mekanizma', 'Multi-control spring mechanism', 'urun', 'stor'),
  v('PyOzIJQGi7M', 'Yeni Nesil Dekoratif Alınlıklar — ADA 10', 'Decorative valances — ADA 10', 'aksesuar'),
  v('3DOEFfZ1vtg', 'Yeni Nesil Dekoratif Alınlıklar — ADA 15', 'Decorative valances — ADA 15', 'aksesuar'),
  v('uFHSDO88j-Y', 'Yeni Nesil Dekoratif Alınlıklar — ADA 20', 'Decorative valances — ADA 20', 'aksesuar'),
  v('58T98POesXM', 'Dekoratif Alınlık — Deko Tekli Yan Kapak', 'Decorative valance — single side cap', 'aksesuar'),
  v('VvGFy0Dz0UU', 'Dekoratif Alınlık — Deko Çiftli Yan Kapak', 'Decorative valance — double side cap', 'aksesuar'),
  v('vV13axVMZnI', 'Oba Motor Tanıtım', 'Oba motor', 'motor', undefined, ['stor-motor']),
  v('6VfviEQLjg4', 'Çiftli Sistem Kare Kapalı Kasa Motorlu Sistem', 'Double system, square cassette, motorised', 'motor', 'stor', ['stor-motor', 'stor-cift']),
  v('Z2Fl4HSQa7s', 'Katlamalı Motorlu Screen Perde', 'Motorised folding screen', 'motor'),
  v('o6dfw4VGb3Y', '25 mm Honeycomb Motorlu Sistem', '25 mm honeycomb, motorised', 'motor', 'plise', ['duet']),
  v('hT3StS37wxM', 'Eni 300cm Motorlu Jaluzi Perde', '300 cm wide motorised venetian', 'motor', 'jaluzi'),
  v('gYNjHa1SvLc', 'Güneş Panelli Motorlu Jaluzi Perde', 'Solar-powered motorised venetian', 'motor', 'jaluzi'),
  v('DVaH8RFQSS0', 'Winter Garden Motorlu Sistem', 'Winter garden motorised system', 'motor'),
];
export const ytUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
/* the installation video that fits a product best: its own, else its family's */
export function videoFor(productId: string, family: Family): YtVideo | null {
  return VIDEOS.find(x => x.kind === 'montaj' && x.products?.includes(productId))
    ?? VIDEOS.find(x => x.kind === 'montaj' && x.family === family && !x.products) ?? null;
}
/* a click-to-play card: only the thumbnail loads until the person presses play (youtube-nocookie) */
export function videoCard(x: YtVideo, title: string): string {
  return `<figure class="tyt" data-yt="${x.id}"><button type="button" class="tytplay" aria-label="▶ ${title}"><img src="${ytThumb(x.id)}" alt="" loading="lazy" width="480" height="360"><span class="tytbtn" aria-hidden="true">▶</span></button>
    <figcaption>${title}</figcaption></figure>`;
}
export function bindVideos(el: HTMLElement) {
  el.addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('.tytplay'); if (!b) return;
    const id = b.closest<HTMLElement>('[data-yt]')!.dataset.yt!;
    b.outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
  });
}
