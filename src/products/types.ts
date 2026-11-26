/* A product type (roller blind, venetian blind, later pleated, vertical…) draws itself over the room photo.
   The fabric group (sheer, screen, plain, blackout) is a separate concept: it comes from the fabric
   (src/data/categories.json) and any product that uses fabric can take any group. */
import type { Sun, Blend, Light } from '../light/sun';
import type { Fabric } from '../light/fabric';

export interface InsideResult { P: Light; pb: Blend }
export interface OutsideResult { Iin: number; seeIn: number }

export interface ProductRenderer {
  id: string;
  /** inside view: the room photo is already drawn; draw room dimming, sun patch, the product and its hardware */
  drawInside(e: Sun, f: Fabric, pb: Blend, P: Light): InsideResult;
  /** outside view: the facade photo is already drawn; draw what shows behind the glass */
  drawOutside(e: Sun, f: Fabric, day: number): OutsideResult;
  /** share of daylight that enters the room (0..1) with the current settings */
  lightThrough(f: Fabric): number;
  /** inside view: the visible fabric area in scene pixels (for the magnifier's macro relief), or null */
  fabricArea(): { x0: number; x1: number; top: number; bot: number } | null;
  /** pointer drag at scene y (and x) → product setting (blind height; for a vertical blind, how far it is drawn) */
  dragTo(y: number, x?: number): void;
  /** a double blind: on pointer-down, switch to the layer under the pointer; true when it switched */
  pickLayer?(y: number): boolean;
  /** ids of the control groups this product uses (may depend on the current settings) */
  controls: string[] | (() => string[]);
}
