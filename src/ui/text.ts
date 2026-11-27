/* Caption under the scene, HUD, static texts. */
import { state, dualOn, withSide } from '../state';
import { $, fmtH, pressGroup } from '../util';
import { i18n, t, pct, sname } from '../i18n';
import { CAT, SERIES, typeOf } from '../data/catalog';
import { product } from '../products';
import { fabric, type Fabric } from '../light/fabric';
import type { Sun } from '../light/sun';
import { lens } from '../render/lens';

export const word = (v: number) => { const w = t('words'); return v > 0.8 ? w[4] : v > 0.6 ? w[3] : v > 0.4 ? w[2] : v > 0.2 ? w[1] : w[0]; };
export function lightPct(f: Fabric) { return f.blackout ? pct(0) : '≈ ' + pct(Math.round(f.Tv * 100)); }

/* venetian blind: what the slat angle does at this hour */
function slatCaption(e: Sun, f: Fabric, r: any, nm: string, p: string, EN: boolean, time: string, dir: string) {
  const a = Math.round(state.tilt), A = Math.abs(a), open0 = f.open0 ?? 0;
  const pos = EN ? (A < 15 ? 'almost level, so light and view stay open' : open0 > 0.05 ? 'half closed; light hits the slats and comes in softened' : 'closed; the room turns dim')
                 : (A < 15 ? 'neredeyse yatay; ışık ve görüş açık' : open0 > 0.05 ? 'yarı kapalı; ışık lamellere çarpıp yumuşayarak giriyor' : 'kapalı; oda loşlaşıyor');
  if (state.view === 'in') {
    if (r.P.day < 0.12) return EN ? `<b>Night.</b> The lamp is on and lights the slats of ${nm} from the front. ${open0 > 0.05 ? 'Between open slats the window shows dark.' : 'Closed, the slats form an even surface.'} Switch to the “Outside” view to check privacy at night.`
                                  : `<b>Gece.</b> Lamba yanıyor; ${nm} lamelleri odanın ışığıyla önden aydınlanıyor. ${open0 > 0.05 ? 'Açık lamellerin arasından pencere karanlık görünüyor.' : 'Kapalı lameller düzgün bir yüzey oluşturuyor.'} Gece mahremiyetini görmek için “Dışarıdan” bakışa geçin.`;
    const v = EN ? (f.view > 0.7 ? 'clearly' : f.view > 0.3 ? 'in strips between the slats' : f.view > 0.05 ? 'only in thin strips' : 'not at all')
                 : (f.view > 0.7 ? 'net' : f.view > 0.3 ? 'lamellerin arasından şeritler halinde' : f.view > 0.05 ? 'yalnızca ince şeritler halinde' : 'hiç');
    let s = EN ? `<b>${time}.</b> About <b>${p}</b> of the daylight enters the room. The slats are at ${a}°: ${pos}. You see outside ${v}.`
               : `<b>${time}.</b> Gün ışığının yaklaşık <b>${p}</b>'i odaya giriyor. Lameller ${a}° açıda: ${pos}. Dışarıyı ${v} görüyorsunuz.`;
    if (e.direct > 0.15) s += EN ? ' The sun is on the window; the striped light on the floor is sunlight passing between the slats. Turn the slats to let it in or keep it out.'
                                 : ' Güneş pencereye vuruyor; zemindeki çizgili ışık lamellerin arasından geçen güneş. Lamelleri çevirerek içeri alabilir ya da kesebilirsiniz.';
    else if (state.weather === 'acik' && e.alt > 0 && Math.abs(e.rel) >= 88) s += EN ? ` At this hour the sun does not reach a ${dir.toLowerCase()}-facing window.` : ` Bu saatte güneş ${dir.toLowerCase()} cepheye gelmiyor.`;
    return s;
  }
  // the privacy meter judges from the street below (light/slats.ts): turned room-edge down, slats that are open straight ahead still
  // hide the room from below
  if (r.Iin > 0.45 && open0 > 0.05 && f.privNight >= 0.6) return EN
    ? `<b>Evening, lights on.</b> The slats of ${nm} are turned room-edge down: from the street below the room cannot be seen; only someone level with the window sees light between them. Close them fully for complete privacy.`
    : `<b>Akşam, ışıklar açık.</b> ${nm} lamelleri oda tarafı aşağı bakacak şekilde çevrili: aşağıdan, sokaktan bakan içerisini göremez; yalnızca pencereyle aynı hizadan bakan biri aralardan ışık seçer. Tam mahremiyet için lamelleri kapatın.`;
  if (r.Iin > 0.45) return open0 > 0.05
    ? (EN ? `<b>Evening, lights on.</b> Between the open slats of ${nm} the room can be seen from outside. Close the slats for privacy at night.`
          : `<b>Akşam, ışıklar açık.</b> ${nm} lamelleri açıkken aralarından içerisi dışarıdan seçilebiliyor. Gece mahremiyet için lamelleri kapatın.`)
    : (EN ? `<b>Evening, lights on.</b> The slats of ${nm} are closed: the room cannot be seen${f.s.blackout ? '.' : '; only thin lines of light show where the slats meet.'}`
          : `<b>Akşam, ışıklar açık.</b> ${nm} lamelleri kapalı: içerisi görünmüyor${f.s.blackout ? '.' : ', yalnızca lamellerin birleştiği yerlerde ince ışık çizgileri seçiliyor.'}`);
  return EN ? `<b>Daytime.</b> Outside is brighter than inside, so the room is hard to make out between the slats of ${nm}.`
           : `<b>Gündüz.</b> Dışarısı içeriden aydınlık olduğu için ${nm} lamellerinin arasından içerisi zor seçiliyor.`;
}

/* vertical blind: louver angle, how far it is drawn, sun on the window */
function louverCaption(e: Sun, f: Fabric, r: any, nm: string, p: string, EN: boolean, time: string, dir: string) {
  const a = Math.round(state.tilt), A = Math.abs(a), open0 = f.open0 ?? 0, drawn = pct(Math.round(state.blind * 100));
  const pos = EN ? (A < 15 ? 'almost straight on, so light and view stay open' : open0 > 0.05 ? 'half closed; light comes in between the louvers, softened' : 'closed; the room turns dim')
                 : (A < 15 ? 'neredeyse dik; ışık ve görüş açık' : open0 > 0.05 ? 'yarı kapalı; ışık kanatların arasından yumuşayarak giriyor' : 'kapalı; oda loşlaşıyor');
  if (state.view === 'in') {
    if (r.P.day < 0.12) return EN ? `<b>Night.</b> The lamp is on and lights the louvers of ${nm} from the front. ${open0 > 0.05 ? 'Between open louvers the window shows dark.' : 'Closed, the louvers form an even surface.'} Switch to the “Outside” view to check privacy at night.`
                                  : `<b>Gece.</b> Lamba yanıyor; ${nm} kanatları odanın ışığıyla önden aydınlanıyor. ${open0 > 0.05 ? 'Açık kanatların arasından pencere karanlık görünüyor.' : 'Kapalı kanatlar düzgün bir yüzey oluşturuyor.'} Gece mahremiyetini görmek için “Dışarıdan” bakışa geçin.`;
    const v = EN ? (f.view > 0.7 ? 'clearly' : f.view > 0.3 ? 'in strips between the louvers' : f.view > 0.05 ? 'only in thin strips' : 'not at all')
                 : (f.view > 0.7 ? 'net' : f.view > 0.3 ? 'kanatların arasından şeritler halinde' : f.view > 0.05 ? 'yalnızca ince şeritler halinde' : 'hiç');
    let s = EN ? `<b>${time}.</b> About <b>${p}</b> of the daylight enters the room. The blind is drawn ${drawn} across and the louvers are at ${a}°: ${pos}. Where they hang you see outside ${v}.`
               : `<b>${time}.</b> Gün ışığının yaklaşık <b>${p}</b>'i odaya giriyor. Perde ${drawn} kapalı, kanatlar ${a}° açıda: ${pos}. Kanatların önünde dışarıyı ${v} görüyorsunuz.`;
    if (e.direct > 0.15) s += EN ? ' The sun is on the window; the upright stripes of light on the floor pass between the louvers. Turn the louvers towards the sun to keep it out.'
                                 : ' Güneş pencereye vuruyor; zemindeki dik ışık şeritleri kanatların arasından geçen güneş. Kanatları güneşe doğru çevirerek kesebilirsiniz.';
    else if (state.weather === 'acik' && e.alt > 0 && Math.abs(e.rel) >= 88) s += EN ? ` At this hour the sun does not reach a ${dir.toLowerCase()}-facing window.` : ` Bu saatte güneş ${dir.toLowerCase()} cepheye gelmiyor.`;
    return s;
  }
  if (r.Iin > 0.45) return open0 > 0.05 || state.blind < 0.95
    ? (EN ? `<b>Evening, lights on.</b> Between the open louvers of ${nm}${state.blind < 0.95 ? ', and where the blind is drawn back,' : ''} the room can be seen from outside. Close the louvers and draw the blind fully for privacy at night.`
          : `<b>Akşam, ışıklar açık.</b> ${nm} kanatlarının arasından${state.blind < 0.95 ? ' ve perdenin açık kalan kısmından' : ''} içerisi dışarıdan seçilebiliyor. Gece mahremiyet için perdeyi tamamen kapatıp kanatları çevirin.`)
    : (EN ? `<b>Evening, lights on.</b> The louvers of ${nm} are closed: the room cannot be seen; only thin lines of light show where they meet.`
          : `<b>Akşam, ışıklar açık.</b> ${nm} kanatları kapalı: içerisi görünmüyor, yalnızca kanatların birleştiği yerlerde ince ışık çizgileri seçiliyor.`);
  return EN ? `<b>Daytime.</b> Outside is brighter than inside, so the room is hard to make out between the louvers of ${nm}.`
           : `<b>Gündüz.</b> Dışarısı içeriden aydınlık olduğu için ${nm} kanatlarının arasından içerisi zor seçiliyor.`;
}

/* double roller blind: what the two layers do together */
function dualCaption(r: any, nm: string, p: string, EN: boolean, time: string) {
  const b = withSide('K', fabric), nb = `${sname(b.s)} ${b.c.code}`, cB = state.bblind, bn = CAT[b.s.cat].noun;
  const backDown = cB > 0.9, bo = b.blackout;
  if (state.view === 'in') {
    if (r.P.day < 0.12) return backDown
      ? (EN ? `<b>Night.</b> The ${bn.en} ${nb} behind is down: ${bo ? 'no street light gets in and the room is fully private' : 'the room cannot be seen from outside'}. In front, the sheer ${nm} is lit by the lamp as a soft layer.`
            : `<b>Gece.</b> Arkadaki ${bn.tr} ${nb} inik: ${bo ? 'sokak ışığı girmez, mahremiyet tam' : 'içerisi dışarıdan görünmez'}. Önde ${nm} lambanın ışığıyla yumuşak bir katman gibi duruyor.`)
      : (EN ? `<b>Night.</b> Only the sheer ${nm} is down. Lower the ${bn.en} ${nb} behind it for privacy at night, then check the “Outside” view.`
            : `<b>Gece.</b> Yalnızca önde ${nm} inik. Gece mahremiyeti için arkadaki ${bn.tr} ${nb} perdeyi indirin, sonra “Dışarıdan” bakışa geçin.`);
    let s = EN ? `<b>${time}.</b> Double roller blind: ${nm} in front, ${nb} behind. About <b>${p}</b> of the daylight enters the room. `
               : `<b>${time}.</b> Çift mekanizma: önde ${nm}, arkada ${nb}. Gün ışığının yaklaşık <b>${p}</b>'i odaya giriyor. `;
    if (backDown) s += bo ? (EN ? 'The blackout behind is down: the room goes dark and the sheer stays in front as a decorative layer.' : 'Arkadaki blackout inik: oda kararıyor, tül önde dekoratif bir katman olarak kalıyor.')
                          : (EN ? 'The plain blind behind is down: the view is closed and the light comes in soft.' : 'Arkadaki düz perde inik: görüş kapalı, ışık yumuşayarak giriyor.');
    else if (cB < 0.1) s += EN ? 'By day the sheer alone keeps the light soft and the view open; lower the back blind for sleep, a film or strong sun.'
                                : 'Gündüz yalnızca tül: ışık yumuşar, manzara açık kalır. Uyku, film ya da sert güneş için arkadaki perdeyi indirin.';
    else s += EN ? 'Each blind moves on its own: grab either one by its hem in the scene.' : 'İki perde ayrı ayrı iner: sahnede hangisini alt kenarından tutarsanız o hareket eder.';
    return s;
  }
  if (r.Iin > 0.45) return backDown
    ? (EN ? `<b>Evening, lights on.</b> The ${bn.en} ${nb} is down behind the sheer: the room cannot be seen from outside${bo ? '; only a thin line of light shows at the edges.' : ', it only glows warmly.'}`
          : `<b>Akşam, ışıklar açık.</b> Tülün arkasındaki ${bn.tr} ${nb} inik: içerisi dışarıdan görünmüyor${bo ? ', yalnızca kenarlarda ince bir ışık çizgisi seçiliyor.' : ', perde yalnızca sıcak bir ışıkla parlıyor.'}`)
    : (EN ? `<b>Evening, lights on.</b> With only the sheer ${nm} down, the person inside can be made out. Lower the ${bn.en} behind it for privacy at night.`
          : `<b>Akşam, ışıklar açık.</b> Yalnızca ${nm} inikken içerideki kişi seçilebiliyor. Gece mahremiyeti için arkadaki ${bn.tr} perdeyi indirin.`);
  return EN ? `<b>Daytime.</b> Outside is brighter than inside, so the room cannot be made out behind the blinds.`
           : `<b>Gündüz.</b> Dışarısı içeriden aydınlık olduğu için perdelerin ardında içerisi seçilmiyor.`;
}

function caption(e: Sun, f: Fabric, r: any) {
  const nm = `${sname(f.s)} ${f.c.code}`, EN = i18n.lang === 'en', time = fmtH(state.hour), dir = t('d' + state.facade);
  const p = pct(Math.round(product().lightThrough(f) * 100));
  if (dualOn()) return dualCaption(r, nm, p, EN, time);
  if (f.model === 'slat') return slatCaption(e, f, r, nm, p, EN, time, dir);
  if (f.model === 'louver') return louverCaption(e, f, r, nm, p, EN, time, dir);
  if (f.blackout) {
    if (state.view === 'in') return r.P.day < 0.12
      ? (EN ? `<b>Night.</b> The lamp is on; ${nm} is lit from the front by the room and reads as a dense, opaque surface. Street lights and headlights stay outside.`
           : `<b>Gece.</b> Lamba yanıyor; ${nm} odanın ışığıyla önden aydınlanan tok, opak bir yüzey. Sokak lambası ya da far ışığı içeri girmez.`)
      : (EN ? `<b>${time}.</b> ${nm} blocks light; daylight only enters through the part left open, about <b>${p}</b>. Fully lowered, the room goes dark and light only leaks as a thin line at the fabric edges. A cassette and side channels reduce this further.`
           : `<b>${time}.</b> ${nm} ışığı geçirmez; odaya giren gün ışığı yalnızca perdenin açık kalan kısmından, yaklaşık <b>${p}</b>. Tamamen indirildiğinde oda kararır, ışık sadece kumaş kenarlarından ince bir çizgi halinde sızar. Kasalı sistem ve yan profillerle bu sızıntı daha da azalır.`);
    return r.Iin > 0.45
      ? (EN ? `<b>Evening, lights on.</b> ${nm} blocks light, so people and furniture inside cannot be seen from outside; only a thin line of light shows at the edges. Full privacy at night.`
           : `<b>Akşam, ışıklar açık.</b> ${nm} ışığı geçirmediği için içerideki kişi ve eşyalar dışarıdan görünmez; yalnızca kumaş kenarlarında ince bir ışık çizgisi seçilir. Tam gece mahremiyeti.`)
      : (EN ? `<b>Daytime.</b> From outside ${nm} reads as an opaque surface; the room cannot be seen at any hour.`
           : `<b>Gündüz.</b> ${nm} dışarıdan bakana opak bir yüzey olarak görünür; içerisi hiçbir saatte seçilmez.`);
  }
  let s = '';
  if (state.view === 'in') {
    if (r.P.day < 0.12) return EN ? `<b>Night.</b> The lamp is on; ${nm} is lit from the front by the room and looks like a ${f.L > 0.55 ? 'light, soft' : 'dark, dense'} surface. Switch to the “Outside” view to check privacy at night.`
                              : `<b>Gece.</b> Lamba yanıyor; ${nm} odanın ışığıyla önden aydınlanıyor ve ${f.L > 0.55 ? 'açık, yumuşak' : 'koyu, tok'} bir yüzey gibi duruyor. Gece mahremiyetini görmek için “Dışarıdan” bakışa geçin.`;
    if (f.model === 'diffuse') s = EN ? `<b>${time}.</b> About <b>${p}</b> of the daylight enters the room. ${nm} closes off the view but lets light through: in front of the glass it ${f.L > 0.6 ? 'glows softly like a light panel' : 'holds back more light because of its dark tone'}. The room stays bright and privacy is complete.`
                            : `<b>${time}.</b> Gün ışığının yaklaşık <b>${p}</b>'i odaya giriyor. ${nm} görüşü tamamen kapatır ama ışığı geçirir: camın önünde ${f.L > 0.6 ? 'arkadan aydınlanıp yumuşak bir ışık panosu gibi parlıyor' : 'koyu tonu nedeniyle ışığı daha çok kısıyor'}. Oda karanlık kalmaz, mahremiyet tamdır.`;
    else { const v = EN ? (f.view > 0.7 ? 'clearly' : f.view > 0.4 ? 'through a soft veil' : 'only faintly') : (f.view > 0.7 ? 'net' : f.view > 0.4 ? 'yumuşak bir tülün ardından' : 'belli belirsiz');
      s = EN ? `<b>${time}.</b> About <b>${p}</b> of the daylight enters the room. In front of the glass ${nm} ${f.L > 0.6 ? 'diffuses the light and glows' : 'filters the light and stays dark'}, while the part in front of the wall takes the room's light. You see outside ${v}.`
          : `<b>${time}.</b> Gün ışığının yaklaşık <b>${p}</b>'i odaya giriyor. Camın önünde ${nm} ${f.L > 0.6 ? 'ışığı dağıtıp parlıyor' : 'ışığı süzüp koyu kalıyor'}, duvar önündeki kısmı ise odanın ışığıyla görünüyor. Dışarıyı ${v} görüyorsunuz.`; }
    if (e.direct > 0.15) s += EN ? ' The sun is on the window; notice how the patch on the floor softens where the blind is down.' : ' Güneş pencereye vuruyor; zemindeki ışığın perdenin indiği kısımda nasıl yumuşadığına bakın.';
    else if (state.weather === 'acik' && e.alt > 0 && Math.abs(e.rel) >= 88) s += EN ? ` At this hour the sun does not reach a ${dir.toLowerCase()}-facing window.` : ` Bu saatte güneş ${dir.toLowerCase()} cepheye gelmiyor.`;
    return s;
  }
  if (r.Iin > 0.45 && f.model === 'diffuse') return EN ? `<b>Evening, lights on.</b> ${nm} glows warmly from inside, but its dense weave keeps people and furniture out of sight. Choose blackout if you need to cut the light completely.`
                                           : `<b>Akşam, ışıklar açık.</b> ${nm} içeriden aydınlanıp sıcak bir ışıkla parlıyor, ama dokusu sık olduğu için içerideki kişi ve eşyalar görünmüyor. Işığı tamamen kesmek gerekiyorsa blackout seçin.`;
  const noun = CAT[f.s.cat].noun;
  if (r.Iin > 0.45) return EN ? `<b>Evening, lights on.</b> The room is brighter than outside, so the person behind the ${noun.en} fabric can be made out. ${f.L > 0.6 ? 'A light fabric diffuses the light and softens the silhouette a little.' : 'With a dark fabric the room shows more clearly.'} For full privacy at night, pair it with a blackout layer.`
                          : `<b>Akşam, ışıklar açık.</b> İçerisi dışarıdan daha aydınlık olduğu için ${noun.tr} kumaşın ardındaki kişi seçilebiliyor. ${f.L > 0.6 ? 'Açık ton kumaş ışığı dağıtıp silueti bir miktar yumuşatıyor.' : 'Koyu ton kumaşta içerisi daha net görünüyor.'} Gece tam mahremiyet için kumaşın arkasına karartma (blackout) katman önerilir.`;
  return EN ? `<b>Daytime.</b> Outside is brighter than inside, so ${nm} does not reveal the room; the person inside disappears behind the fabric.`
           : `<b>Gündüz.</b> Dışarısı içeriden aydınlık olduğu için ${nm} dışarıdan bakana içeriyi göstermiyor; içerideki kişi kumaşın ardında kayboluyor.`;
}

export function updateText(e: Sun, fA: Fabric, rA: any, fB?: Fabric | null) {
  $('hudTime').textContent = fmtH(state.hour);
  $('hour').classList.toggle('night', e.alt < -3); // the ribbon's glass knob shows the moon after dusk
  $('hourVal').textContent = fmtH(state.hour);
  $('hudInfo').textContent = t('hud', { dir: t('d' + state.facade), season: t(state.season), weather: t(state.weather).toLowerCase() });
  $('blindVal').textContent = pct(Math.round(state.blind * 100));
  $('tiltVal').textContent = Math.round(state.tilt) + '°';
  $('ptopVal').textContent = pct(Math.round(state.ptop * 100));
  // filled part of the slider tracks (CSS --fill), from the state so a drag on the scene or the remote moves it too
  $('blind').style.setProperty('--fill', state.blind * 100 + '%');
  $('bblindVal').textContent = pct(Math.round(state.bblind * 100)); $('bblind').style.setProperty('--fill', state.bblind * 100 + '%');
  $('ptop').style.setProperty('--fill', state.ptop / 0.95 * 100 + '%');
  $('tilt').style.setProperty('--fill', (state.tilt + 80) / 160 * 100 + '%');
  let s = caption(e, fA, rA);
  if (fB) { const nA = `${sname(fA.s)} ${fA.c.code}`, nB = `${sname(fB.s)} ${fB.c.code}`;
    s += i18n.lang === 'en'
      ? `<span class="cmpline"><b>Comparison.</b> <i class="dot a"></i>Left, ${nA}: light ${lightPct(fA)}, view out ${word(fA.view)}. <i class="dot b"></i>Right, ${nB}: light ${lightPct(fB)}, view out ${word(fB.view)}.</span>`
      : `<span class="cmpline"><b>Karşılaştırma.</b> <i class="dot a"></i>Sol, ${nA}: ışık ${lightPct(fA)}, dışarıyı görme ${word(fA.view)}. <i class="dot b"></i>Sağ, ${nB}: ışık ${lightPct(fB)}, dışarıyı görme ${word(fB.view)}.</span>`;
    $('labA').textContent = `A · ${nA}`; $('labB').textContent = `B · ${nB}`;
  }
  $('caption').innerHTML = s;
}

export function setHint() { const h = $('dragHint'); h.textContent = lens.on ? t('lensHint') : state.cmp ? t('cmpHint') : dualOn() ? t('hint_dual') : t({ dikey: 'hint_dikey', plise: 'hint_plise' }[typeOf(SERIES[state.series])] || 'dragHint'); }
export function applyStatic() {
  document.documentElement.lang = i18n.lang;
  document.querySelectorAll<HTMLElement>('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  document.querySelectorAll<HTMLElement>('[data-ia]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.ia)); });
  document.querySelectorAll<HTMLElement>('[data-it]').forEach(el => { el.title = t(el.dataset.it); }); // tooltips
  document.querySelectorAll<HTMLElement>('.langseg').forEach(el => pressGroup(el, i18n.lang));
  document.dispatchEvent(new Event('oba:lang')); // texts built in code (intro) follow
  setHint();
}
