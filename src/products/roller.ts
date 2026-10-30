/* Roller blind (stor perde): fabric unrolls from a cassette or an open roll down to a bottom rail. */
import type { ProductRenderer } from './types';
import { R, glowC, glowX, blurC } from '../render/context';
import { W, H, FAB, CAS, PANES, XPANES, SCENE } from '../data/scene';
import { state } from '../state';
import { clamp, css, mix, scale } from '../util';
import { fabricLayer, clothGeo } from '../render/fabric';
import { sunPatch, paneGlow, paneGlowStops, lightLeak, wallBounce, shadowBand } from '../render/room';
import { drawMechanism, drawRail, mechColor, fabricTop } from '../render/mechanism';
import { drawChain } from '../render/cord';
import { layered } from '../render/layer';

export const roller: ProductRenderer = {
  id: 'stor',
  controls: ['mech', 'mcol', 'cord', 'ccol', 'blind'],

  drawInside(e, f, pb, P) {
    const ctx = R.ctx, c = state.blind;
    const tint = P.roomRGB, k = 1;
    const topY = fabricTop(c);
    const yb = topY + c * (FAB.bot - topY);

    // room dims a little as the blind comes down in daylight
    const dim = f.blackout ? c * P.day * 0.62 : c * (1 - Math.min(1, f.Tv * 2.4)) * P.day * 0.38;
    if (dim > 0.004) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H);
      for (const r of PANES) { const y0 = Math.max(r[1], yb); if (r[3] > y0) ctx.rect(r[0], y0, r[2] - r[0], r[3] - y0); }
      ctx.clip('evenodd'); ctx.fillStyle = `rgba(12,10,8,${dim})`; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    // sun on the floor
    const hc = 2.37 - c * (2.37 - 0.54);
    sunPatch(e, 0.56, hc, e.sunCol, 0.85 * e.direct * P.day);
    sunPatch(e, Math.max(0.56, hc), 2.33, mix(e.sunCol, f.c.rgb, 0.4), 0.85 * e.direct * P.day * clamp(f.Tv * 2.2));

    // fabric: seen = see·(scene behind) + (1-see)·(front-lit yarn) + diffuse light transmitted through the yarn
    const see = f.blackout ? 0 : clamp(f.o * (5.6 - 4 * f.L)) * (0.35 + 0.65 * P.day);
    const hemTop = yb - 14 - 30;
    // front light from the room: colour and level of the photo (lower when the blind darkens the room)
    // light colour and light level are applied once each. The eye adapts to dim and warm light, so the
    // level is compressed (power 0.6) and only part of the colour cast is kept (45 %).
    const tl = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2], ch = tint.map(v => 1 + (v / tl - 1) * 0.45);
    const lvl = clamp(Math.pow(P.room / 0.655, 0.6) * (1 - dim * 0.5), 0.3, 1.05) * 0.88;
    const front = [255 * ch[0] * lvl, 255 * ch[1] * lvl, 255 * ch[2] * lvl].map(v => Math.round(clamp(v, 0, 255))); // the integers css() gives
    // light transmitted through the yarn in front of the glass takes the fabric's colour; on the WebGL stage it is
    // added in the same pass (linear light), otherwise screened on below
    const skyN = clamp(P.sky / 0.68), glowA = f.blackout ? 0 : clamp(clamp(0.62 * skyN + e.direct * 0.3 * P.day) * f.gk);
    const glow = glowA > 0 ? { a: glowA, panes: PANES, stops: paneGlowStops(PANES, f.c.rgb) } : undefined;
    const geo = clothGeo(f.s, FAB.x0, FAB.x1, topY, yb, P.lamp);
    const layer = fabricLayer([[FAB.x0, 0, FAB.x1, H]], topY, yb, 1 - see, front, glow, geo);
    if (layer) {
      if (layer !== 'gl') { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = css(front); ctx.fillRect(0, 0, W, H); }
      // gentle tension shading: a touch lighter under the roll, faint vertical ripples (on the WebGL stage the
      // cloth's real shape does this, see clothGeo)
      if (layer !== 'gl') {
      ctx.globalCompositeOperation = 'soft-light';
      const vg = ctx.createLinearGradient(0, topY, 0, yb); vg.addColorStop(0, 'rgba(255,255,255,.10)'); vg.addColorStop(0.25, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(0,0,0,.06)');
      ctx.fillStyle = vg; ctx.fillRect(FAB.x0, topY, FAB.x1 - FAB.x0, yb - topY);
      const rg = ctx.createLinearGradient(FAB.x0, 0, FAB.x1, 0);
      for (let i = 0; i <= 12; i++) { rg.addColorStop(i / 12, `rgba(${i % 2 ? 0 : 255},${i % 2 ? 0 : 255},${i % 2 ? 0 : 255},${0.035 + 0.02 * Math.sin(i * 1.7)})`); }
      ctx.fillStyle = rg; ctx.fillRect(FAB.x0, topY, FAB.x1 - FAB.x0, yb - topY);
      }
      ctx.restore();
      // light transmitted through the yarn takes the fabric's colour (glass areas only)
      ctx.save(); ctx.beginPath(); for (const r of PANES) { const y1 = Math.min(r[3], yb); if (y1 > r[1]) ctx.rect(r[0], Math.max(r[1], topY), r[2] - r[0], y1 - Math.max(r[1], topY)); } ctx.clip();
      if (!f.blackout && layer !== 'gl') {
        ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = clamp(0.62 * skyN + e.direct * 0.3 * P.day);
        ctx.globalAlpha = clamp(ctx.globalAlpha * f.gk);
        paneGlow(PANES, f.c.rgb);
        ctx.globalAlpha = 1;
      }
      // hem pocket: two layers of fabric, so less light comes through
      if (!f.blackout && yb - topY > 60) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(${Math.round(255 * (1 - 0.18 * skyN))},${Math.round(255 * (1 - 0.18 * skyN))},${Math.round(255 * (1 - 0.18 * skyN))},1)`; ctx.fillRect(FAB.x0, hemTop, FAB.x1 - FAB.x0, 30); }
      ctx.restore();
      if (yb - topY > 60) { ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.fillRect(FAB.x0, hemTop, FAB.x1 - FAB.x0, 2); }
      // fabric edges catch a little less light (on the WebGL stage the edge curl of the cloth shape does this)
      if (layer !== 'gl') {
        const eg = ctx.createLinearGradient(FAB.x0, 0, FAB.x1, 0); eg.addColorStop(0, 'rgba(0,0,0,.12)'); eg.addColorStop(0.008, 'rgba(0,0,0,0)'); eg.addColorStop(0.992, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,.12)');
        ctx.fillStyle = eg; ctx.fillRect(FAB.x0, topY, FAB.x1 - FAB.x0, yb - topY);
      }
      if (f.blackout) lightLeak(clamp(P.sky / 0.68) * P.day, Math.max(topY, PANES[0][1]), Math.min(yb, PANES[0][3]));
    }
    // A6: coloured light bounced off the wall round the window; the rail's soft shadow on the sill when it rests
    // below the glass (a sun from the side moves it along)
    if (layer && !f.blackout) wallBounce(f.c.rgb, e.direct * P.day * clamp(f.Tv * 2.2) * c);
    if (layer && yb > PANES[0][3] - 4) shadowBand(FAB.x0, FAB.x1, yb + 6, 30, 0.16 * (1 - dim * 0.5), -Math.sin(clamp(e.rel, -80, 80) * Math.PI / 180) * 16 * e.direct);
    // hardware as one layer, matched to the photo's softness and grain (camera, REALISM.md A3)
    layered(CAS.x0 - 30, CAS.y0 - 20, FAB.x1 + 40, Math.max(yb + 30, SCENE.chainBottom + 30), () => {
      if (layer) drawRail(yb, tint, k * (1 - dim * 0.8));
      drawMechanism(tint, k * (1 - dim * 0.8), c);
      drawChain(topY, tint, k * (1 - dim * 0.8));
    });
    return { P, pb };
  },

  drawOutside(e, f, day) {
    const ctx = R.ctx, c = state.blind;
    const topIn = fabricTop(c);
    const ybIn = topIn + c * (FAB.bot - topIn);
    const frac = clamp((ybIn - PANES[0][1]) / (PANES[0][3] - PANES[0][1]));
    const Iin = (1 - day) * 0.88 + 0.15 * day;
    const seeIn = f.blackout ? 0 : clamp(f.o * 13 * Iin / (Iin + 0.8 * day * (0.3 + f.L) + 0.02));
    const y0 = XPANES[0][1], yb = y0 + frac * (XPANES[0][3] - y0);
    const out = mix([60, 56, 62], [205, 205, 212], day), outL = out.map(v => Math.round(clamp(v * 1.2, 0, 255)));
    const layer = frac > 0.002 ? fabricLayer(XPANES, y0, yb, 1 - seeIn, outL, undefined, clothGeo(f.s, XPANES[0][0], XPANES[1][2], y0, yb, 0)) : false;
    if (layer) {
      if (layer !== 'gl') { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = css(outL); ctx.fillRect(0, 0, W, H); }
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(0,0,0,${0.22 * day})`; ctx.fillRect(0, 0, W, H); // glass makes it a touch darker
      glowX.globalCompositeOperation = 'source-over'; glowX.globalAlpha = 1; glowX.drawImage(blurC, 0, 0, glowC.width, glowC.height);
      glowX.globalCompositeOperation = 'multiply'; glowX.fillStyle = css(f.c.rgb); glowX.fillRect(0, 0, glowC.width, glowC.height);
      if (!f.blackout) {
        ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = clamp((1 - day) * 0.9 * Math.min(1.15, f.gk)); ctx.imageSmoothingEnabled = true;
        // a light-filtering fabric glows evenly; an open weave lets the blurred room show through
        if (f.model === 'diffuse') paneGlow(XPANES, f.c.rgb, true); else ctx.drawImage(glowC, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      else if (day < 0.6) { // thin slits of warm light where the fabric meets the frame
        ctx.globalCompositeOperation = 'screen'; const a = (1 - day / 0.6) * 0.6;
        for (const r of XPANES) { for (const [xe, dir] of [[r[0], 1], [r[2], -1]]) { const g = ctx.createLinearGradient(xe, 0, xe + dir * 18, 0); g.addColorStop(0, `rgba(255,205,150,${a})`); g.addColorStop(1, 'rgba(255,205,150,0)'); ctx.fillStyle = g; ctx.fillRect(Math.min(xe, xe + dir * 18), y0, 18, yb - y0); } }
      }
      // glass reflections back on top
      if (day > 0.02) { ctx.globalAlpha = 0.55 * day; ctx.drawImage(R.photos[SCENE.outside.day], 0, 0, W, H); ctx.globalAlpha = 1; }
      ctx.restore();
      // blackout closed at night: the warm light spilling onto the facade and garden goes out too
      if (f.blackout && day < 0.9) {
        const a = 0.95 * frac * (1 - day), G = SCENE.facadeGlow;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(XPANES[0][0], XPANES[0][1], XPANES[1][2] - XPANES[0][0], XPANES[0][3] - XPANES[0][1]); ctx.clip('evenodd');
        ctx.globalCompositeOperation = 'multiply';
        const rg = ctx.createRadialGradient(G.x, G.y0, G.r0, G.x, G.y1, G.r1);
        rg.addColorStop(0, css([255 - 150 * a, 255 - 140 * a, 255 - 110 * a])); rg.addColorStop(1, 'rgb(255,255,255)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); ctx.restore();
      }
      // bottom rail seen through glass
      if (frac < 0.995) { const mc = scale(mechColor(), 0.35 + 0.55 * day); ctx.fillStyle = css(mc); for (const r of XPANES) ctx.fillRect(r[0], yb - 9, r[2] - r[0], 11); }
    }
    return { Iin, seeIn };
  },

  lightThrough(f) { return (1 - state.blind) + state.blind * f.Tv; },

  fabricArea() {
    const c = state.blind, top = fabricTop(c);
    return { x0: FAB.x0, x1: FAB.x1, top, bot: top + c * (FAB.bot - top) };
  },

  dragTo(y) {
    const top = state.mech === 'kaset' ? CAS.y1 : CAS.y0 + 30;
    const bot = state.view === 'in' ? FAB.bot : XPANES[0][3], t0 = state.view === 'in' ? top : XPANES[0][1];
    state.blind = clamp((y - t0) / (bot - t0));
  },
};
