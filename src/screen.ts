// The flat screen over the 3D view: its size, and everything drawn on it by hand.
import type { PerkId, UpgradeId } from './game/types';
import { params } from './hook';
import { MINT, ORANGE, PALE, PINK } from './game/colours';

export const W = 1280, H = 720;        // logical size; a pixel look lowers it and sets PIXEL
const PIXEL = false;            // pixel looks: whole-number scale, no smoothing
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif'; // round and chunky, like the roofs
export const CHEAP = params.get('render') === 'cheap'; // a headless shot or check: 3D draws cheap; players never see it

// ---- Screen ---------------------------------------------------------------------------
export const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
export const ctx = canvas.getContext('2d')!;
export function fit(): void { // fills the window at any size and pixel ratio
  const k = Math.min(innerWidth / W, innerHeight / H);
  const s = PIXEL ? Math.max(1, Math.floor(k)) : k;
  const r = PIXEL ? 1 : s * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
  canvas.style.width = Math.round(W * s) + 'px'; canvas.style.height = Math.round(H * s) + 'px';
  canvas.style.marginTop = Math.max(0, Math.floor((innerHeight - H * s) / 2)) + 'px';
  canvas.style.imageRendering = PIXEL ? 'pixelated' : 'auto';
  ctx.setTransform(r, 0, 0, r, 0, 0); ctx.imageSmoothingEnabled = !PIXEL;
  onFit.run(Math.round(W * s), Math.round(H * s), canvas.style.marginTop);
}
/** The 3D view takes the same size: view.ts sets this. */
export const onFit = { run: (_w: number, _h: number, _top: string): void => {} };
addEventListener('resize', fit);
function clear(c: string): void { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); }
export function text(s: string, x: number, y: number, size: number, c: string, align: CanvasTextAlign = 'center'): void {
  ctx.fillStyle = c; ctx.font = `${size}px ${FONT}`; ctx.textAlign = align;
  ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

// ---- The overlay ----------------------------------------------------------------------------
export function plate(x: number, y: number, w: number, h: number, fill: string, edge?: string): void { ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); } }
export function bar(x: number, y: number, w: number, h: number, k: number, c: string): void { plate(x, y, w, h, 'rgba(8,12,40,0.78)'); if (k > 0.01) { ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip(); ctx.fillStyle = c; ctx.fillRect(x, y, w * Math.min(1, k), h); ctx.restore(); } }
export function wipe(a = 0): void { ctx.clearRect(0, 0, W, H); if (a) { ctx.fillStyle = `rgba(7,10,34,${a})`; ctx.fillRect(0, 0, W, H); } }
export function outlined(s: string, x: number, y: number, size: number, c: string, align: CanvasTextAlign = 'center'): void { ctx.font = `bold ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size / 5; ctx.strokeStyle = '#0a1030'; ctx.strokeText(s, x, y); ctx.fillStyle = c; ctx.fillText(s, x, y); }
export function strokes(list: number[][][], c: string, w: number): void { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; for (const l of list) { ctx.beginPath(); l.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); } }
function shape(pts: number[][], c: string): void { ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }
/** One drawn icon per upgrade and permanent upgrade, and the fish, 64 units across, centred. */
const ICONS: Record<UpgradeId | PerkId | 'fish', () => void> = {
  hairball() { shape([[-16, 4], [-10, -12], [4, -16], [17, -7], [16, 9], [3, 17], [-11, 14]], '#c8b29a'); strokes([[[-12, 0], [2, -8], [13, 0]], [[-8, 9], [3, 2], [12, 8]], [[-26, -6], [-18, -4]], [[-28, 5], [-19, 5]]], '#6d5a48', 3); },
  yarn() { ctx.fillStyle = '#ff6fb4'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.fill(); strokes([[[-16, -6], [0, -12], [15, -8]], [[-18, 2], [0, -4], [17, 0]], [[-14, 11], [2, 4], [16, 8]], [[12, 13], [22, 20], [28, 14]]], '#ffd3e8', 3); },
  wrecker() { ctx.save(); ctx.translate(5, 6); ctx.scale(1.2, 1.2); ICONS.yarn(); ctx.restore(); strokes([[[-28, -28], [-9, -9]]], '#ffcf4d', 5); shape([[14, -30], [18, -20], [28, -18], [20, -12], [22, -2], [14, -8], [6, -4], [9, -13], [2, -20], [11, -21]], '#ffcf4d'); },
  meow() { shape([[-22, 14], [-20, -14], [-10, -6], [0, -6], [9, -14], [11, 14], [-5, 20]], PALE); shape([[-10, 4], [0, 4], [-5, 13]], PINK); for (const k of [0, 1]) { ctx.strokeStyle = PINK; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(8, 3, 14 + k * 9, -0.7, 0.7); ctx.stroke(); } },
  shoulder() { shape([[-24, 16], [-4, -20], [6, -6], [26, -12], [12, 4], [22, 18], [2, 12]], ORANGE); shape([[-14, 12], [-3, -6], [4, 4], [0, 10]], '#ffe27a'); },
  legs() { strokes([[[-14, -20], [-4, 0], [-14, 18], [-4, 20]], [[10, -20], [18, 0], [8, 18], [18, 20]]], '#9fb0ff', 7); strokes([[[-28, -8], [-20, -8]], [[-30, 4], [-20, 4]]], PALE, 3); },
  paws() { ctx.fillStyle = '#ffd88a'; ctx.beginPath(); ctx.ellipse(0, 9, 13, 10, 0, 0, 7); ctx.fill(); for (const [x, y] of [[-16, -3], [-6, -13], [6, -13], [16, -3]]) { ctx.beginPath(); ctx.ellipse(x, y, 5, 7, x * 0.02, 0, 7); ctx.fill(); } },
  catnip() { shape([[0, 22], [-20, 6], [-15, -8], [-4, 0], [0, -24], [4, 0], [15, -8], [20, 6]], '#7fe08a'); strokes([[[0, 26], [0, -14]], [[0, 10], [-12, 0]], [[0, 10], [12, 0]]], '#2f7a4a', 3); },
  whiskers() { strokes([[[-6, -4], [-28, -12]], [[-6, 2], [-29, 2]], [[-6, 8], [-27, 16]], [[6, -4], [28, -12]], [[6, 2], [29, 2]], [[6, 8], [27, 16]]], MINT, 3.5); shape([[-7, -4], [7, -4], [0, 6]], PINK); },
  fur() { shape([[0, 22], [-24, -2], [-20, -17], [-8, -19], [0, -9], [8, -19], [20, -17], [24, -2]], '#ff6f91'); strokes([[[-10, -6], [-6, 2], [-2, -5], [2, 3], [6, -5], [10, 2]]], '#ffd3e0', 3); },
  fish() { shape([[10, 0], [28, -14], [24, 0], [28, 14]], '#ff8fc0'); ctx.fillStyle = '#ffb0d8'; ctx.beginPath(); ctx.ellipse(-5, 0, 22, 14, 0, 0, 7); ctx.fill(); strokes([[[-10, -9], [-6, 0], [-10, 9]]], '#ff6fb4', 3); ctx.fillStyle = '#0a1030'; ctx.beginPath(); ctx.arc(-17, -3, 3, 0, 7); ctx.fill(); },
  tummy() { shape([[0, 22], [-24, -2], [-20, -17], [-8, -19], [0, -9], [8, -19], [20, -17], [24, -2]], '#ff6f91'); strokes([[[0, -5], [0, 11]], [[-8, 3], [8, 3]]], '#ffffff', 5); },
  thighs() { shape([[6, -26], [-16, 4], [-2, 4], [-8, 26], [18, -6], [3, -6], [12, -26]], '#ffcf4d'); strokes([[[-30, -8], [-18, -8]], [[-32, 6], [-22, 6]]], PALE, 3); },
  skull() { shape([[-18, 16], [-22, -2], [-10, -17], [8, -19], [21, -6], [20, 12], [6, 20]], '#9aa0bf'); shape([[-10, -17], [8, -19], [2, -6], [-12, -4]], '#c9cde4'); strokes([[[4, -4], [-1, 5], [6, 11]]], '#5b608a', 3); strokes([[[24, -20], [30, -26]], [[27, -11], [34, -12]], [[15, -25], [17, -32]]], ORANGE, 4); },
  collar() { ctx.strokeStyle = '#ff5b6e'; ctx.lineWidth = 11; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-15, -20); ctx.lineTo(-15, 2); ctx.arc(0, 2, 15, Math.PI, 0, true); ctx.lineTo(15, -20); ctx.stroke(); strokes([], PALE, 1); ctx.fillStyle = PALE; ctx.fillRect(-20.5, -24, 11, 9); ctx.fillRect(9.5, -24, 11, 9); },
  nose() { shape([[-15, -14], [15, -14], [19, -5], [4, 9], [-4, 9], [-19, -5]], PINK); strokes([[[0, 9], [0, 16]], [[0, 16], [-11, 21]], [[0, 16], [11, 21]]], PALE, 4); strokes([[[-9, -8], [-3, -9]]], '#ffd3e8', 4); },
  spare() { shape([[-20, 22], [-20, -8], [-22, -26], [-9, -17], [9, -17], [22, -26], [20, -8], [20, 22], [10, 14], [0, 22], [-10, 14]], MINT); ctx.fillStyle = '#0a1030'; for (const x of [-8, 8]) { ctx.beginPath(); ctx.ellipse(x, -3, 3.5, 5, 0, 0, 7); ctx.fill(); } },
};
export function icon(id: UpgradeId | PerkId | 'fish', x: number, y: number, s: number): void { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ICONS[id](); ctx.restore(); }
export function lines(s: string, x: number, y: number, size: number, c: string, w: number): void { // wraps to the card
  ctx.font = `${size}px ${FONT}`; let row = '', at = y; for (const word of s.split(' ')) { if (ctx.measureText(row + word).width > w) { text(row.trim(), x, at, size, c); at += size * 1.25; row = ''; } row += word + ' '; } text(row.trim(), x, at, size, c);
}
