/* Start-up. A shared link wins over this viewer's last visit. */
import './styles.css';
import { $ } from './util';
import { i18n, t } from './i18n';
import { state } from './state';
import { SERIES } from './data/catalog';
import { PHOTO_KEYS, W } from './data/scene';
import { R, sizeCanvas, loadImage } from './render/context';
import { render } from './render/scene';
import { patCache } from './render/fabric';
import { glState } from './render/gl';
import { cameraReport } from './render/camera';
import { loupeCanvas, drawLoupe } from './render/backlit';
import { applyStatic } from './ui/text';
import { buildCats, buildPanel } from './ui/panel';
import { bindEvents, syncControls } from './ui/events';
import { bindPresets } from './ui/presets';
import { bindSummary } from './ui/summary';
import { bindGuide, startGuide } from './ui/guide';
import { bindStepbar } from './ui/stepbar';
import { bindZoom } from './ui/zoom';
import { bindAccordion } from './ui/accordion';
import { applyToken, hash } from './share';
import { initTheme, initLenses } from './ui/glass';
import { initIntro } from './ui/intro';

buildCats();
bindEvents(); bindPresets(); bindSummary(); bindGuide(); bindStepbar(); bindZoom(); bindAccordion();

try { const l = localStorage.getItem('oba-lang'); if (l === 'tr' || l === 'en') i18n.lang = l; else i18n.lang = (navigator.language || 'tr').toLowerCase().startsWith('tr') ? 'tr' : 'en'; } catch (e) { }
let shared = false;
if (location.hash.length > 1 && applyToken(location.hash)) { hash.last = location.hash.slice(1); shared = true; }
// the intro shows on the first visit only, and never over a shared studio link
let seen = false; try { seen = localStorage.getItem('oba-intro') === '1'; } catch (e) { }
applyStatic(); syncControls();
new ResizeObserver(() => { sizeCanvas(); render(); }).observe($('box'));
new ResizeObserver(() => drawLoupe()).observe(loupeCanvas);
sizeCanvas(); buildPanel();
initTheme(); initLenses(); initIntro(!shared && !seen);
/* scene photos (REALISM.md A8): the size the screen needs (1280 or 2528 px wide), AVIF, else WebP, else the old JPEG */
const needPx = R.cv.width / (R.view.w / W);
const size = needPx <= 1280 ? 1280 : 2528;
const photo = (k: string) => loadImage(`photo/${k}-${size}.avif`).catch(() => loadImage(`photo/${k}-${size}.webp`)).catch(() => loadImage(`photo/${k}.jpg`));
Promise.all(PHOTO_KEYS.map(k => photo(k).then(im => { R.photos[k] = im; }))).then(() => { R.ready = true; $('loading').hidden = true; render(); startGuide(); })
  .catch(() => { $('loading').textContent = t('loadFail'); });

/* for tools/contact_sheet.py and the console */
(window as any).__oba = { state, render, SERIES, patCache, R, get ready() { return R.ready; }, gl: () => ({ ok: glState.ok, used: glState.uses > 0 }), camera: cameraReport };
