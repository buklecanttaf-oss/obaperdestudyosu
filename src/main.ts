/* Start-up. A shared link wins over this viewer's last visit. */
import './styles.css';
import { $ } from './util';
import { i18n, t } from './i18n';
import { state } from './state';
import { SERIES } from './data/catalog';
import { R, sizeCanvas } from './render/context';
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
import { bindRoom, showRoom } from './ui/room';
import { applyToken, hash } from './share';
import { initTheme, initLenses } from './ui/glass';
import { initIntro } from './ui/intro';
import { bindTechNav } from './tech/nav';
import { bindCatalogNav } from './catalog/nav';

buildCats();
bindEvents(); bindPresets(); bindSummary(); bindGuide(); bindStepbar(); bindZoom(); bindRoom();

try { const l = localStorage.getItem('oba-lang'); if (l === 'tr' || l === 'en') i18n.lang = l; else i18n.lang = (navigator.language || 'tr').toLowerCase().startsWith('tr') ? 'tr' : 'en'; } catch (e) { }
let shared = false;
if (location.hash.length > 1 && applyToken(location.hash)) { hash.last = location.hash.slice(1); shared = true; }
// the intro shows on the first visit only, and never over a shared studio link
let seen = false; try { seen = localStorage.getItem('oba-intro') === '1'; } catch (e) { }
applyStatic(); syncControls();
new ResizeObserver(() => { sizeCanvas(); render(); }).observe($('box'));
/* the scene column sticks while the panel scrolls; when it is taller than the window (room tabs, the window form) it sticks with
   its bottom in view instead of hiding it (user: scrolling got stuck) */
const stage = document.querySelector<HTMLElement>('.stage')!, fitStage = () => { stage.style.top = Math.min(12, innerHeight - stage.offsetHeight - 12) + 'px'; };
new ResizeObserver(fitStage).observe(stage); addEventListener('resize', fitStage);
new ResizeObserver(() => drawLoupe()).observe(loupeCanvas);
sizeCanvas(); buildPanel();
initTheme(); initLenses(); initIntro(!shared && !seen); bindTechNav(); bindCatalogNav();
showRoom(state.room).then(() => { R.ready = true; $('loading').hidden = true; render(); startGuide(); })
  .catch(() => { $('loading').textContent = t('loadFail'); });

/* for tools/contact_sheet.py and the console */
(window as any).__oba = { state, render, SERIES, patCache, R, get ready() { return R.ready; }, gl: () => ({ ok: glState.ok, used: glState.uses > 0 }), camera: cameraReport };
