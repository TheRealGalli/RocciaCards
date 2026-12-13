/* Confezione "tuck box" in cartoncino stampato, in 3D (three, niente addon).
   Chiusa: oscilla piano e si ruota trascinando. Aperta: la scatola si mette di tre quarti, il coperchio si alza,
   sette carte escono una dopo l'altra e si aprono a ventaglio; si sfogliano trascinando (1:1, con inerzia e aggancio),
   con la rotellina orizzontale, con le frecce o con la tastiera. */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent, type ReactNode } from 'react'
import * as THREE from 'three'
import { D as DK, LIST, LOGO, DECK, BRAND, THEME, art, img, slug, rgba } from '../data'

/* misure in decimetri: scatola 68 x 94 x 30 mm, cartoncino 0,7 mm; carte 63 x 88 mm */
const W = 0.68, H = 0.94, D = 0.30, T = 0.007
const CW = 0.63, CH = 0.88, CR = 0.032
const TONGUE_H = 0.12, NOTCH_R = 0.09
const LID_OPEN = THREE.MathUtils.degToRad(116)

let GOLD = '#C4CEC8', RED = '#1E8E4E', RED_DARK = '#0C3D22', ARC = '#57D98A', INK = '#050806', RED2 = '#36C56E'
const syncTheme = () => { GOLD = THEME.gold; RED = THEME.red; RED_DARK = THEME.redDeep; ARC = THEME.arc; INK = THEME.bg; RED2 = THEME.red2 }
const DISPLAY = 'Anton, "Arial Narrow", Impact, sans-serif'
const BODY = '"Manrope Variable", system-ui, sans-serif'
const MONO = '"JetBrains Mono", ui-monospace, monospace'
const IDLE_SWING = THREE.MathUtils.degToRad(35), IDLE_DELAY = 2500, MAX_TILT = 0.35

/* tempi dell'apertura (secondi); la chiusura riavvolge la stessa linea del tempo.
   Anticipo (la scatola si schiaccia appena), coperchio con rimbalzo che finisce PRIMA che esca la prima carta;
   poi le carte una alla volta: A sale dal mazzo, B si alza, si sposta di lato e si gira, C entra nel ventaglio da dietro. */
const SETTLE = 1.0, SQUASH_T0 = 0.04, SQUASH_DUR = 0.3, LID_T0 = 0.2, LID_DUR = 0.62
const DEAL0 = 0.86, DEAL_GAP = 0.27, A_DUR = 0.34, B_DUR = 0.42, C_DUR = 0.36, LAND_DUR = 0.22
const CLOSE_SPEED = 1.6, SWEEP_DUR = 0.95
/* pose della scena aperta. La scatola guarda quasi la camera: così una carta che si alza resta sempre davanti
   a quella che esce dopo (i piani paralleli non si incrociano). */
const BOX_OPEN_POS = new THREE.Vector3(0, -0.62, -0.14), BOX_OPEN_ROT = -0.3
/* ventaglio: un sistema di riferimento inclinato verso la camera; tutte le carte posate sono piani PARALLELI
   (ruotano solo nel loro piano) e ognuna ha una profondità propria, quindi non possono compenetrarsi. */
const FAN_ORIGIN = new THREE.Vector3(0, 0.7, 0.75), OPEN_PITCH = 0.17
const STAGE_D = -0.5                                             // corsia di attesa dietro il ventaglio
const N_CARDS = 7

type Ctx = CanvasRenderingContext2D
type Mode = 'closed' | 'opening' | 'open' | 'closing'
type Api = { open(): void; close(): void; step(d: number): void; select(i: number): void; nudge(d: number): void }

/* ---------- easing ---------- */
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const seg = (t: number, t0: number, dur: number) => clamp01((t - t0) / dur)
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3
const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
const easeOutBack = (x: number, s = 1.4) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2
const wrapAngle = (a: number) => THREE.MathUtils.euclideanModulo(a + Math.PI, Math.PI * 2) - Math.PI

/* ---------- carte da mostrare ---------- */
function cardName(s: string) {
  const star = DK.stars.find(x => x.slug === s || x.back === s)
  if (star) return star.name
  for (const g of LIST) for (const c of g.cards) if (slug(c.name) === s) return c.name
  return s.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}
// [prima star fuori dal ventaglio, ...ventaglio della hero, star successive]: la carta eroe resta al centro.
function pickCards() {
  const fan = [...DK.fan]
  const extra = DK.stars.map(s => s.slug).filter(s => !fan.includes(s))
  const list = extra.length ? [extra[0], ...fan, ...extra.slice(1, 1 + N_CARDS - fan.length - 1)] : fan
  return list.slice(0, N_CARDS).map(s => ({ slug: s, name: cardName(s) }))
}

/* ---------- 2D helpers ---------- */
function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return [c, c.getContext('2d')!]
}
function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
function cover(ctx: Ctx, im: HTMLImageElement | null, x: number, y: number, w: number, h: number) {
  if (!im) return
  const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s
  ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, w, h)
}
function fade(ctx: Ctx, x: number, y0: number, y1: number, w: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  stops.forEach(([o, c]) => g.addColorStop(o, c))
  ctx.fillStyle = g; ctx.fillRect(x, y0, w, y1 - y0)
}
// Imposta il font più grande (<= px) in cui `text` sta in maxW; ritorna la misura usata.
function fit(ctx: Ctx, text: string, weight: number, family: string, px: number, maxW: number) {
  ctx.font = `${weight} ${px}px ${family}`
  const w = ctx.measureText(text).width
  if (w > maxW) { px = Math.floor(px * maxW / w); ctx.font = `${weight} ${px}px ${family}` }
  return px
}
function spacing(ctx: Ctx, px: number) {
  if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${px}px`
}
// Grana della carta: rumore grigio piastrellabile (usato sopra la stampa e come mappa di rugosità).
function makeGrain() {
  const [c, ctx] = makeCanvas(256, 256)
  const data = ctx.createImageData(256, 256)
  for (let i = 0; i < data.data.length; i += 4) {
    const v = 200 + (Math.random() + Math.random() - 1) * 40
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v; data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  return c
}
let GRAIN: HTMLCanvasElement | null = null
function paper(ctx: Ctx, w: number, h: number, alpha = 0.1) {
  GRAIN ??= makeGrain()
  ctx.save()
  ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'overlay'
  ctx.fillStyle = ctx.createPattern(GRAIN, 'repeat')!
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}
function frame(ctx: Ctx, w: number, h: number) {
  ctx.strokeStyle = GOLD; ctx.globalAlpha = 0.8; ctx.lineWidth = 3
  roundRect(ctx, 30, 30, w - 60, h - 60, 18); ctx.stroke()
  ctx.globalAlpha = 1
  ctx.strokeStyle = ARC; ctx.lineWidth = 4; const k = 44, m = 48
  ;([[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]] as const).forEach(([x, y, sx, sy]) => {
    ctx.beginPath(); ctx.moveTo(x, y + sy * k); ctx.lineTo(x, y); ctx.lineTo(x + sx * k, y); ctx.stroke()
  })
}
// Logo Roccia: quadrato arrotondato (ritaglia il bordo nero del jpeg).
function logo(ctx: Ctx, im: HTMLImageElement | null, x: number, y: number, s: number) {
  ctx.save()
  roundRect(ctx, x, y, s, s, s * 0.2)
  if (im) {
    ctx.save(); ctx.clip()
    const inset = im.width * 0.034
    ctx.drawImage(im, inset, inset, im.width - inset * 2, im.height - inset * 2, x, y, s, s)
    ctx.restore()
  } else {
    ctx.fillStyle = ARC; ctx.fill()
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = `italic 400 ${s * 0.7}px ${DISPLAY}`; ctx.fillText('R', x + s / 2, y + s / 2)
  }
  roundRect(ctx, x, y, s, s, s * 0.2)
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(2, s * 0.018); ctx.stroke()
  ctx.restore()
}

/* ---------- stampa delle facce ---------- */
type Imgs = { front: HTMLImageElement | null; back: HTMLImageElement | null; logo: HTMLImageElement | null; cardBack: HTMLImageElement | null }
const PX = 1024 / W                                              // pixel di texture per decimetro

function drawFront(im: Imgs) {
  const [c, ctx] = makeCanvas(1024, Math.round(H * PX)), w = c.width, h = c.height, artH = h * 0.64
  ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h)
  cover(ctx, im.front, 0, 0, w, artH)
  fade(ctx, 0, 0, 300, w, [[0, rgba(INK, .75)], [1, rgba(INK, 0)]])
  fade(ctx, 0, h * 0.30, artH + 2, w, [[0, rgba(INK, 0)], [0.82, rgba(INK, .94)], [1, INK]])
  const rg = ctx.createRadialGradient(w * 0.2, h, 20, w * 0.2, h, 700)
  rg.addColorStop(0, rgba(RED, .3)); rg.addColorStop(1, rgba(RED, 0))
  ctx.fillStyle = rg; ctx.fillRect(0, h * 0.5, w, h * 0.5)

  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'
  spacing(ctx, 4)
  const px = fit(ctx, DK.title[0], 400, DISPLAY, 330, w - 170)
  const y1 = Math.min(1000, h - 270 - px * 0.86)          // la seconda riga del titolo resta sopra la riga piccola
  ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 26
  ctx.fillText(DK.title[0], 78, y1)
  ctx.shadowBlur = 0; ctx.strokeStyle = GOLD; ctx.lineWidth = 6
  ctx.strokeText(DK.title[1], 78, y1 + px * 0.86)

  const yl = y1 + px * 0.86 + 70
  // riga piccola e centrata, sempre sopra il nome del sito: non si sovrappone a nulla
  const ylab = Math.max(yl + 40, h - 170)
  ctx.textAlign = 'center'
  ctx.fillStyle = ARC; ctx.fillRect(w / 2 - 45, ylab - 44, 90, 3)
  ctx.fillStyle = GOLD; spacing(ctx, 7)
  fit(ctx, 'MAZZO STANDARD · 75 CARTE', 700, BODY, 26, w - 260)
  ctx.fillText('MAZZO STANDARD · 75 CARTE', w / 2, ylab)
  ctx.textAlign = 'left'

  spacing(ctx, 5)                                               // tag "SIGILLATO" in alto a destra
  ctx.font = `500 28px ${MONO}`
  const tw = ctx.measureText('SIGILLATO').width + 52
  ctx.fillStyle = GOLD; roundRect(ctx, w - 76 - tw, 84, tw, 58, 29); ctx.fill()
  ctx.fillStyle = INK; ctx.textBaseline = 'middle'
  ctx.fillText('SIGILLATO', w - 76 - tw + 27, 114)
  spacing(ctx, 3); ctx.font = `500 20px ${MONO}`; ctx.fillStyle = rgba(GOLD, .7); ctx.textAlign = 'center'
  ctx.fillText(BRAND.site.toUpperCase(), w / 2, h - 92)
  ctx.textAlign = 'left'
  spacing(ctx, 0)
  logo(ctx, im.logo, 76, 72, 128)
  frame(ctx, w, h)
  // tacca per il pollice: il cartone è fustellato, qui ripassiamo la cornice attorno al taglio
  const nr = NOTCH_R * PX
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(w / 2, 0, nr + 22, 0, Math.PI); ctx.fill()
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.globalAlpha = 0.8
  ctx.beginPath(); ctx.arc(w / 2, 0, nr + 16, 0, Math.PI); ctx.stroke(); ctx.globalAlpha = 1
  paper(ctx, w, h)
  return c
}

function drawBack(im: Imgs) {
  const [c, ctx] = makeCanvas(1024, Math.round(H * PX)), w = c.width, h = c.height
  ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha = 0.5; cover(ctx, im.back, 0, 0, w, 520); ctx.globalAlpha = 1
  fade(ctx, 0, 100, 522, w, [[0, rgba(INK, 0)], [1, INK]])

  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = ARC; spacing(ctx, 7); ctx.font = `500 26px ${MONO}`
  ctx.fillText('CONTENUTO DELLA CONFEZIONE', 90, 432)
  ctx.fillStyle = '#fff'; spacing(ctx, 3); fit(ctx, DK.name.toUpperCase(), 400, DISPLAY, 150, w - 180)
  ctx.fillText(DK.name.toUpperCase(), 86, 600)
  spacing(ctx, 0)

  const rows = LIST.map(g => [g.title, g.cards.reduce((s, c) => s + c.n, 0)] as const)
  let y = 680
  rows.forEach(([title, n]) => {
    ctx.fillStyle = '#E9ECF2'; ctx.textAlign = 'left'; fit(ctx, title, 600, BODY, 44, w - 400)
    ctx.fillText(title, 90, y)
    ctx.fillStyle = GOLD; ctx.textAlign = 'right'; ctx.font = `400 58px ${DISPLAY}`
    ctx.fillText(String(n), w - 90, y + 4)
    ctx.fillStyle = rgba(ARC, .25); ctx.fillRect(90, y + 26, w - 180, 2)
    y += 80
  })
  ctx.textAlign = 'left'
  ctx.fillStyle = ARC; spacing(ctx, 6); ctx.font = `500 22px ${MONO}`
  ctx.fillText('CARTE CHIAVE', 90, y + 30)
  spacing(ctx, 0)
  const key = LIST.flatMap(g => g.cards).filter(c => c.key).slice(0, 3)
  key.forEach((c, i) => {
    const ky = y + 80 + i * 44
    ctx.fillStyle = GOLD; ctx.font = `400 36px ${DISPLAY}`; ctx.fillText(`${c.n}×`, 90, ky)
    ctx.fillStyle = '#C9D0DC'; fit(ctx, c.name, 500, BODY, 32, w - 270); ctx.fillText(c.name, 150, ky)
  })

  ctx.fillStyle = rgba(GOLD, .4); ctx.fillRect(90, h - 202, w - 180, 2)
  logo(ctx, im.logo, 90, h - 170, 92)
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; fit(ctx, BRAND.site, 700, BODY, 48, w - 320)
  ctx.fillText(BRAND.site, 206, h - 124)
  ctx.fillStyle = rgba(GOLD, .85); spacing(ctx, 3); fit(ctx, 'CARTE ORIGINALI MAGIC: THE GATHERING · SET MARVEL SUPER HEROES', 500, MONO, 19, w - 300)
  ctx.fillText('CARTE ORIGINALI MAGIC: THE GATHERING · SET MARVEL SUPER HEROES', 206, h - 78)
  spacing(ctx, 0)
  frame(ctx, w, h)
  paper(ctx, w, h)
  return c
}

function drawSide(text: string, im: Imgs, withLogo: boolean) {
  const [c, ctx] = makeCanvas(Math.round((D - 2 * T) * PX), Math.round(H * PX)), w = c.width, h = c.height
  fade(ctx, 0, 0, h, w, [[0, RED], [1, RED_DARK]])
  ctx.fillStyle = GOLD; ctx.fillRect(60, 90, w - 120, 4); ctx.fillRect(60, h - 94, w - 120, 4)
  if (withLogo) logo(ctx, im.logo, w / 2 - 64, h - 260, 128)
  else {                                                        // due riquadri vuoti: dove andranno i marchi dei licenziatari
    ctx.save(); ctx.strokeStyle = rgba('#ffffff', .55); ctx.lineWidth = 3; ctx.setLineDash([12, 9])
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = rgba('#ffffff', .7); spacing(ctx, 2); ctx.font = `500 15px ${MONO}`
    for (const y of [h - 372, h - 236]) {
      roundRect(ctx, 54, y, w - 108, 112, 12); ctx.stroke()
      ctx.fillText('SPAZIO LOGO', w / 2, y + 44); ctx.fillText('LICENZIATARIO', w / 2, y + 70)
    }
    ctx.restore()
  }
  ctx.save()
  ctx.translate(w / 2, withLogo ? h / 2 - 90 : h / 2 - 150); ctx.rotate(-Math.PI / 2)
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  spacing(ctx, 12)
  fit(ctx, text, 400, DISPLAY, 200, withLogo ? h - 520 : h - 620)
  ctx.fillText(text, 0, 8)
  ctx.restore()
  spacing(ctx, 0)
  paper(ctx, w, h)
  return c
}

// Coperchio: il lato alto della tela è il bordo posteriore (cerniera), quello basso è il bordo frontale.
function drawLid(im: Imgs) {
  const [c, ctx] = makeCanvas(1024, Math.round(D * PX)), w = c.width, h = c.height
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, RED); g.addColorStop(1, RED_DARK)
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = GOLD; ctx.fillRect(40, 34, w - 80, 3); ctx.fillRect(40, h - 37, w - 80, 3)
  logo(ctx, im.logo, 60, h / 2 - 62, 124)
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'; spacing(ctx, 6); fit(ctx, DK.name.toUpperCase(), 400, DISPLAY, 120, w - 300)
  ctx.fillText(DK.name.toUpperCase(), 214, h / 2 + 20)
  ctx.fillStyle = GOLD; spacing(ctx, 6); ctx.font = `500 22px ${MONO}`
  ctx.fillText('ROCCIACARDS · 75 CARTE', 218, h / 2 + 70)
  spacing(ctx, 0)
  paper(ctx, w, h)
  return c
}

function drawBottom() {
  const [c, ctx] = makeCanvas(1024, Math.round((D - 2 * T) * PX)), w = c.width, h = c.height
  ctx.fillStyle = RED_DARK; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = GOLD; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  spacing(ctx, 6); ctx.font = `500 24px ${MONO}`
  ctx.fillText(`${BRAND.site.toUpperCase()} · ROCCIA INDUSTRIES`, w / 2, h / 2)
  spacing(ctx, 0)
  paper(ctx, w, h)
  return c
}

function drawTongue() {
  const [c, ctx] = makeCanvas(512, 128)
  fade(ctx, 0, 0, 128, 512, [[0, RED], [1, RED_DARK]])
  paper(ctx, 512, 128)
  return c
}

// Dorso delle carte: disegno originale nei colori del tema (non è il dorso di Magic).
function drawCardBack(im: Imgs) {
  const [c, ctx] = makeCanvas(512, 716), w = c.width, h = c.height
  ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h)
  const ix = 22, iy = 22, iw = w - 44, ih = h - 44
  ctx.save()
  roundRect(ctx, ix, iy, iw, ih, 22); ctx.clip()
  const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, h * 0.62)
  g.addColorStop(0, RED); g.addColorStop(0.55, RED_DARK); g.addColorStop(1, INK)
  ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih)
  ctx.strokeStyle = rgba(GOLD, .08); ctx.lineWidth = 2
  for (let k = -h; k < w + h; k += 22) {
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + h, h); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k - h, h); ctx.stroke()
  }
  ctx.restore()
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; roundRect(ctx, ix + 14, iy + 14, iw - 28, ih - 28, 14); ctx.stroke()
  ctx.strokeStyle = rgba(GOLD, .4); ctx.lineWidth = 1.5; roundRect(ctx, ix + 24, iy + 24, iw - 48, ih - 48, 10); ctx.stroke()
  ctx.save()
  ctx.translate(w / 2, h / 2)
  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 190)
  glow.addColorStop(0, rgba(ARC, .4)); glow.addColorStop(1, rgba(ARC, 0))
  ctx.fillStyle = glow; ctx.fillRect(-200, -200, 400, 400)
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 102, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = 3
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 126, Math.sin(a) * 126); ctx.lineTo(Math.cos(a) * 138, Math.sin(a) * 138); ctx.stroke()
  }
  logo(ctx, im.logo, -60, -60, 120)
  ctx.fillStyle = GOLD; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  spacing(ctx, 8); ctx.font = `500 22px ${MONO}`
  ctx.fillText('ROCCIACARDS', 4, 196)
  ctx.font = `400 26px ${DISPLAY}`; ctx.fillText('· 75 ·', 4, -194)
  spacing(ctx, 0)
  ctx.restore()
  return c
}

// Bordi delle carte dentro la scatola (visti dall'alto): righe sottili.
function drawStripes() {
  const [c, ctx] = makeCanvas(256, 16)
  for (let x = 0; x < 256; x++) {
    const v = Math.random()
    ctx.fillStyle = v > 0.82 ? '#5a5853' : v > 0.4 ? '#24231f' : '#171613'
    ctx.fillRect(x, 0, 1, 16)
  }
  return c
}

// Riflesso che attraversa la carta selezionata: banda diagonale su fondo trasparente (bordi laterali vuoti).
function drawSweep() {
  const [c, ctx] = makeCanvas(256, 256)
  const g = ctx.createLinearGradient(80, 0, 176, 0)
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.translate(128, 128); ctx.transform(1, 0, -0.35, 1, 0, 0); ctx.translate(-128, -128)
  ctx.fillStyle = g; ctx.fillRect(80, -40, 96, 336)
  return c
}

// Ombra morbida di una carta su quelle dietro.
function drawCardShadow() {
  const [c, ctx] = makeCanvas(256, 340), off = 2000
  ctx.fillStyle = '#000'; ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 22; ctx.shadowOffsetX = off
  roundRect(ctx, 28 - off, 30, 200, 280, 14); ctx.fill()
  return c
}

function drawGlow() {
  const [c, ctx] = makeCanvas(512, 512)
  const glow = ctx.createRadialGradient(256, 256, 0, 256, 256, 256)
  glow.addColorStop(0, rgba(ARC, .26)); glow.addColorStop(0.5, rgba(ARC, .08)); glow.addColorStop(1, rgba(ARC, 0))
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 512, 512)
  return c
}
// Ombra di contatto: impronta della scatola sfocata (con l'ombra del canvas, va bene anche su Safari).
const SH_W = 1.3, SH_D = 0.8
function drawContactShadow() {
  const [c, ctx] = makeCanvas(512, 316), w = c.width, h = c.height
  const fw = W / SH_W * w, fh = D / SH_D * h, off = 3000
  ctx.fillStyle = '#000'
  const pass = (blur: number, a: number, grow: number) => {
    ctx.shadowColor = `rgba(0,0,0,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetX = off
    roundRect(ctx, w / 2 - fw / 2 - grow - off, h / 2 - fh / 2 - grow, fw + grow * 2, fh + grow * 2, 8); ctx.fill()
  }
  pass(46, 0.6, 10); pass(16, 0.55, 2); pass(4, 0.5, -2)
  return c
}

/* ---------- helper 3D ---------- */
function rectShape(w: number, h: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath()
  return s
}
function roundRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
  return s
}
// Pannello di cartoncino: estrusione sottile con spigoli smussati. Gruppi: 0 = esterno (+z), 1 = interno (-z), 2 = bordi.
// UV 0..1 sul rettangolo che contiene la sagoma, così la stampa resta allineata anche con la tacca.
function panelGeo(shape: THREE.Shape) {
  const bt = 0.0022
  const src = new THREE.ExtrudeGeometry(shape, {
    depth: T - bt * 2, bevelEnabled: true, bevelThickness: bt, bevelSize: bt * 0.8, bevelSegments: 2, curveSegments: 14,
  })
  src.translate(0, 0, -(T - bt * 2) / 2)
  const pts = shape.getPoints()
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) })
  const pos = src.attributes.position as THREE.BufferAttribute, nor = src.attributes.normal as THREE.BufferAttribute
  const buckets: number[][] = [[], [], []]
  for (let t = 0; t < pos.count; t += 3) {
    const nz = (nor.getZ(t) + nor.getZ(t + 1) + nor.getZ(t + 2)) / 3
    buckets[nz > 0.999 ? 0 : nz < -0.999 ? 1 : 2].push(t)
  }
  const n = pos.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2)
  const geo = new THREE.BufferGeometry()
  let o = 0
  buckets.forEach((list, g) => {
    geo.addGroup(o, list.length * 3, g)
    list.forEach(t => {
      for (let k = 0; k < 3; k++, o++) {
        const v = t + k
        P[o * 3] = pos.getX(v); P[o * 3 + 1] = pos.getY(v); P[o * 3 + 2] = pos.getZ(v)
        N[o * 3] = nor.getX(v); N[o * 3 + 1] = nor.getY(v); N[o * 3 + 2] = nor.getZ(v)
        U[o * 2] = (pos.getX(v) - x0) / (x1 - x0); U[o * 2 + 1] = (pos.getY(v) - y0) / (y1 - y0)
      }
    })
  })
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(U, 2))
  src.dispose()
  return geo
}

// Piccolo studio procedurale: stanza scura + pannelli luminosi per dare forma alla carta opaca.
function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const env = new THREE.Scene()
  env.background = new THREE.Color(0x0b0d12)
  const panel = (hex: number, gain: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(gain), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m)
  }
  panel(0xffffff, 4, 4, 2, 1, 3.2, 3)
  panel(new THREE.Color(ARC).getHex(), 3, 2, 4, -4, 0.6, -2.2)
  panel(new THREE.Color(RED2).getHex(), 2, 1.5, 4, 4, 0, -1)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const tex = pmrem.fromScene(env, 0.05).texture
  pmrem.dispose()
  env.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
  return tex
}

// Immagine già decodificata fuori dal thread principale: disegnarla o caricarla in GPU non la decodifica più a metà frame.
function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>(resolve => {
    const im = new Image()
    im.decoding = 'async'
    im.src = src
    im.decode().then(() => resolve(im), () => resolve(im.complete && im.naturalWidth ? im : null))
  })
}
// Un passo di lavoro per volta: si riprende quando il browser è libero (o al massimo dopo `wait` ms),
// così la costruzione della scena non blocca mai lo scorrimento della pagina.
const ABORT = new Error('pbox: smontato')
const slice = (wait = 60) => new Promise<void>(r => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => r(), { timeout: wait })
  else setTimeout(r, 1)
})
function loadFonts() {
  if (!document.fonts) return Promise.resolve()
  const wanted = ['400 40px Anton', '600 32px "Manrope Variable"', '700 32px "Manrope Variable"', '500 24px "JetBrains Mono"']
    .map(f => document.fonts.load(f).catch(() => []))
  const ready = Promise.all(wanted).then(() => document.fonts.ready).catch(() => undefined)
  return Promise.race([ready, new Promise(r => setTimeout(r, 3000))])
}

/* ---------- componente ---------- */
export default function ProductBox({ fallback, eager }: { fallback?: ReactNode; eager?: boolean }) {
  // eager (Arena): la pagina dietro è sempre animata e non lascia momenti liberi; i passi si susseguono subito
  const pause = (w?: number) => eager ? new Promise<void>(r => setTimeout(r, 0)) : slice(w)
  syncTheme()
  const stageRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<Api | null>(null)
  const cards = useMemo(pickCards, [])
  const hero = Math.max(0, cards.findIndex(c => c.slug === DK.fan[2]))
  const [ready, setReady] = useState(false)
  const [noGL, setNoGL] = useState(false)
  const [mode, setMode] = useState<Mode>('closed')
  const [sel, setSel] = useState(hero)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let disposed = false
    const cleanups: (() => void)[] = []
    const mark = (n: string) => performance.mark?.('pbox:' + n)
    mark('mount')

    /* Costruzione a passi (nessuno sopra ~30 ms), nei momenti liberi del browser: immagini e font arrivano in parallelo,
       ogni tela viene disegnata e caricata in GPU da sola, gli shader si compilano in parallelo (KHR_parallel_shader_compile)
       e solo allora la scatola chiusa compare. Le carte si preparano dopo, sempre a passi, o subito se si apre prima. */
    ;(async () => {
      // il primo passo aspetta: un montaggio annullato subito (StrictMode, cambio pagina) non crea nemmeno il contesto
      await pause()
      if (disposed) return
      // il dorso vero delle carte e le stampe della scatola partono subito, mentre si prepara il resto
      const assets = Promise.all([
        loadImage(art(DK.fan[2])), loadImage(art(DK.lineage.items[0].art)), loadImage(LOGO), loadImage(img('card-back')), loadFonts(),
      ])
      let renderer: THREE.WebGLRenderer
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
      } catch { if (!disposed) setNoGL(true); return }            // niente WebGL: resta il ripiego statico
      const disposables: { dispose(): void }[] = []
      cleanups.push(() => { disposables.forEach(d => d.dispose()); renderer.dispose(); renderer.forceContextLoss() })
      renderer.setClearColor(0x000000, 0)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.15
      mark('renderer')

      const keep = <X extends { dispose(): void }>(x: X) => { disposables.push(x); return x }
      const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      const texture = (cnv: HTMLCanvasElement) => {
        const t = keep(new THREE.CanvasTexture(cnv))
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso
        return t
      }
      // un passo: aspetta un momento libero, poi esegue `f`; se nel frattempo il componente è sparito, si ferma tutto
      const step = async <X,>(f: () => X): Promise<X> => {
        await pause()
        if (disposed) throw ABORT
        if (!import.meta.env.DEV) return f()
        const t0 = performance.now(), x = f()                          // in sviluppo: durata di ogni passo
        ;((window as unknown as { __pboxSteps?: number[] }).__pboxSteps ??= []).push(Math.round(performance.now() - t0))
        return x
      }
      // ogni texture si carica in GPU in un passo suo, prima di essere vista
      const upload = (t: THREE.Texture) => step(() => renderer.initTexture(t))

      await step(() => { GRAIN ??= makeGrain() })
      const grain = keep(new THREE.CanvasTexture(GRAIN))
      grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(3, 3)
      // cartoncino stampato opaco: niente clearcoat, rugosità alta con grana
      const print = (cnv: HTMLCanvasElement) => keep(new THREE.MeshStandardMaterial({
        map: texture(cnv), roughness: 0.95, roughnessMap: grain, metalness: 0,
      }))
      const innerMat = keep(new THREE.MeshStandardMaterial({
        color: new THREE.Color('#34312b').lerp(new THREE.Color(RED_DARK), 0.3), roughness: 1, roughnessMap: grain,
      }))
      const edgeMat = keep(new THREE.MeshStandardMaterial({
        color: new THREE.Color(RED_DARK).lerp(new THREE.Color('#b9b2a2'), 0.3), roughness: 0.9,
      }))

      const scene = new THREE.Scene()
      scene.environment = keep(await step(() => studioEnvironment(renderer)))
      scene.environmentIntensity = 0.6
      mark('env')
      const [front, back, logoImg, cardBackImg] = await assets
      if (disposed) return
      mark('assets')
      const im: Imgs = { front, back, logo: logoImg, cardBack: cardBackImg }
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30)

      /* ----- scatola ----- */
      const boxRoot = new THREE.Group()                            // si sposta (aperta), non ruota
      const boxPivot = new THREE.Group()                           // ruota (trascinamento, oscillazione)
      boxRoot.add(boxPivot); scene.add(boxRoot)
      const panel = (shape: THREE.Shape, outer: THREE.Material) => {
        const m = new THREE.Mesh(keep(panelGeo(shape)), [outer, innerMat, edgeMat])
        boxPivot.add(m)
        return m
      }
      const notched = new THREE.Shape()
      notched.moveTo(-W / 2, -H / 2); notched.lineTo(W / 2, -H / 2); notched.lineTo(W / 2, H / 2); notched.lineTo(NOTCH_R, H / 2)
      notched.absarc(0, H / 2, NOTCH_R, 0, Math.PI, true); notched.lineTo(-W / 2, H / 2); notched.closePath()
      // una tela per passo: disegnata, poi caricata in GPU nel passo dopo
      const printed = async (paint: () => HTMLCanvasElement) => { const m = await step(() => print(paint())); await upload(m.map!); return m }
      panel(notched, await printed(() => drawFront(im))).position.z = D / 2 - T / 2
      const backP = panel(rectShape(W, H), await printed(() => drawBack(im)))
      backP.position.z = -D / 2 + T / 2; backP.rotation.y = Math.PI
      const right = panel(rectShape(D - 2 * T, H), await printed(() => drawSide(DK.name.toUpperCase(), im, true)))
      right.position.x = W / 2 - T / 2; right.rotation.y = Math.PI / 2
      const left = panel(rectShape(D - 2 * T, H), await printed(() => drawSide(BRAND.site.toUpperCase(), im, false)))
      left.position.x = -W / 2 + T / 2; left.rotation.y = -Math.PI / 2
      const bottom = panel(rectShape(W - 2 * T, D - 2 * T), await printed(drawBottom))
      bottom.position.y = -H / 2 + T / 2; bottom.rotation.x = Math.PI / 2

      // coperchio incernierato sul bordo alto posteriore, con la linguetta che entra dietro il fronte
      const lidPivot = new THREE.Group()
      lidPivot.position.set(0, H / 2, -D / 2); boxPivot.add(lidPivot)
      const lid = new THREE.Mesh(keep(panelGeo(rectShape(W, D))), [await printed(() => drawLid(im)), innerMat, edgeMat])
      lid.rotation.x = -Math.PI / 2; lid.position.set(0, T / 2, D / 2)
      lidPivot.add(lid)
      const tongueHinge = new THREE.Group()
      tongueHinge.position.set(0, 0, D - T - 0.0045); lidPivot.add(tongueHinge)
      const tw = W - 2 * T - 0.014, tr = 0.035, ts = new THREE.Shape()
      ts.moveTo(-tw / 2, 0); ts.lineTo(-tw / 2, -TONGUE_H + tr); ts.quadraticCurveTo(-tw / 2, -TONGUE_H, -tw / 2 + tr, -TONGUE_H)
      ts.lineTo(tw / 2 - tr, -TONGUE_H); ts.quadraticCurveTo(tw / 2, -TONGUE_H, tw / 2, -TONGUE_H + tr); ts.lineTo(tw / 2, 0); ts.closePath()
      tongueHinge.add(new THREE.Mesh(keep(panelGeo(ts)), [await printed(drawTongue), innerMat, edgeMat]))

      // dorso delle carte: l'immagine vera (sRGB); se manca, un dorso disegnato nei colori del tema
      const backTex = await step(() => {
        if (!im.cardBack) return texture(drawCardBack(im))
        const t = keep(new THREE.Texture(im.cardBack))
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true
        return t
      })
      await upload(backTex)

      // il resto del mazzo dentro la scatola
      const stripeV = await step(() => texture(drawStripes()))
      const stripeH = keep(stripeV.clone()); stripeH.center.set(0.5, 0.5); stripeH.rotation = Math.PI / 2; stripeH.needsUpdate = true
      const stackTopMat = keep(new THREE.MeshStandardMaterial({ map: stripeH, roughness: 0.8 }))
      const stackSideMat = keep(new THREE.MeshStandardMaterial({ map: stripeV, roughness: 0.8 }))
      const stackBackMat = keep(new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.6 }))
      const stackZ0 = -D / 2 + T + 0.004, stackZ1 = 0.066
      const stack = new THREE.Mesh(keep(new THREE.BoxGeometry(W - 2 * T - 0.024, CH, stackZ1 - stackZ0)),
        [stackSideMat, stackSideMat, stackTopMat, innerMat, stackBackMat, stackBackMat])
      const STACK_Y = -H / 2 + T + CH / 2
      stack.position.set(0, STACK_Y, (stackZ0 + stackZ1) / 2)
      boxPivot.add(stack)

      // bersaglio invisibile per il tocco sulla scatola
      const hit = new THREE.Mesh(keep(new THREE.BoxGeometry(W + 0.04, H + 0.06, D + 0.04)), keep(new THREE.MeshBasicMaterial()))
      hit.visible = false; boxPivot.add(hit)

      // pavimento: alone colorato + ombra di contatto che ruota con la scatola
      const glowMat = keep(new THREE.MeshBasicMaterial({ map: await step(() => texture(drawGlow())), transparent: true, depthWrite: false, toneMapped: false }))
      const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.9, 1.3)), glowMat)
      glow.rotation.x = -Math.PI / 2; glow.position.y = -H / 2 - 0.006; boxRoot.add(glow)
      const shadowMat = keep(new THREE.MeshBasicMaterial({ map: await step(() => texture(drawContactShadow())), transparent: true, depthWrite: false, toneMapped: false }))
      const shadow = new THREE.Mesh(keep(new THREE.PlaneGeometry(SH_W, SH_D)), shadowMat)
      shadow.position.y = -H / 2 - 0.003; shadow.renderOrder = 1; boxRoot.add(shadow)

      mark('box')
      /* ----- carte ----- */
      const N = cards.length
      // Una sola geometria con UV dritte per fronte e dorso. Il dorso è la stessa faccia girata di 180° attorno all'asse
      // verticale (come una carta vera girata sul lato lungo): la sua faccia visibile mostra già la texture dritta e
      // non specchiata. (Prima la U del dorso era specchiata "per compensare": così il dorso usciva al contrario.)
      const cardGeo = keep(new THREE.ShapeGeometry(roundRectShape(CW, CH, CR), 6))
      {
        const p = cardGeo.attributes.position as THREE.BufferAttribute, uv = cardGeo.attributes.uv as THREE.BufferAttribute
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CW + 0.5, p.getY(i) / CH + 0.5)
      }
      const cardBackMat = keep(new THREE.MeshStandardMaterial({
        map: backTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: backTex, emissiveIntensity: 0.2,
      }))
      // ombra morbida che ogni carta posata getta su quelle dietro (piano parallelo, appena dietro la carta)
      const cardShadowTex = await step(() => texture(drawCardShadow()))
      const cardShadowGeo = keep(new THREE.PlaneGeometry(CW * 1.3, CH * 1.22))
      // ordine di uscita: dal centro verso l'esterno, alternando i lati (la carta eroe esce per prima).
      // Ogni nuova carta ha un posto più arretrato di tutte quelle già posate: entra da dietro e non ne attraversa nessuna.
      const order = cards.map((_, i) => i).sort((a, b) => Math.abs(a - hero) - Math.abs(b - hero) || a - b)
      const slot = new Array<number>(N); order.forEach((i, j) => { slot[i] = j })
      const TOTAL = DEAL0 + (N - 1) * DEAL_GAP + A_DUR + B_DUR + C_DUR + LAND_DUR
      const landAt = (i: number) => DEAL0 + slot[i] * DEAL_GAP + A_DUR + B_DUR + C_DUR
      // piccole differenze per carta (deterministiche): nessuna giravolta è uguale all'altra
      const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
      const flipIn = cards.map((_, i) => 0.5 + rnd(i) * 0.1)
      const tiltX = cards.map((_, i) => (rnd(i + 11) - 0.5) * 0.22)
      const tiltZ = cards.map((_, i) => (rnd(i + 23) - 0.5) * 0.4)
      const faceMats: THREE.MeshStandardMaterial[] = []
      const shadowMats: THREE.MeshBasicMaterial[] = []
      const pickables: THREE.Mesh[] = []
      // finché la foto non arriva la faccia mostra il dorso; la mappa emissiva c'è già (spenta), così quando arriva la foto
      // cambia solo la texture e lo shader resta lo stesso: nessuna ricompilazione a metà apertura
      const cardObjs = await step(() => cards.map((_, i) => {
        const g = new THREE.Group()
        const faceMat = keep(new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.42, emissive: 0x000000, emissiveMap: backTex }))
        faceMats.push(faceMat)
        const f = new THREE.Mesh(cardGeo, faceMat); f.position.z = 0.0006
        const b = new THREE.Mesh(cardGeo, cardBackMat); b.rotation.y = Math.PI; b.position.z = -0.0006
        const sm = keep(new THREE.MeshBasicMaterial({ map: cardShadowTex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }))
        shadowMats.push(sm)
        const sh = new THREE.Mesh(cardShadowGeo, sm); sh.position.set(0.018, -0.03, -0.007)
        f.userData.card = b.userData.card = i
        pickables.push(f, b)
        g.add(f, b, sh); g.visible = false
        scene.add(g)
        return g
      }))
      // foto delle carte: scaricate e decodificate in parallelo, poi caricate in GPU una per passo (subito se si apre)
      let cardsRequested = false, hurry = false
      const loadCards = (now = false) => {
        hurry ||= now
        if (cardsRequested || disposed) return
        cardsRequested = true
        cards.forEach((c, i) => {
          loadImage(img(c.slug)).then(async image => {
            if (!image || disposed) return
            // La foto passa da una tela di misura fissa: alla GPU arriva sempre l'immagine intera, alla stessa misura,
            // anche quando il browser consegna la foto decodificata a un'altra scala (capitava: carta con la foto ingrandita e tagliata).
            const [cnv, cx] = makeCanvas(488, 680)
            cx.drawImage(image, 0, 0, 488, 680)
            const t = keep(new THREE.CanvasTexture(cnv))
            t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true
            if (!hurry) await pause()
            if (disposed) return
            renderer.initTexture(t)
            const m = faceMats[i]
            m.map = t; m.emissiveMap = t; m.emissive.set(0xffffff); m.emissiveIntensity = 0.22
            wake()
          })
        })
      }
      // riflesso sulla carta selezionata
      const sweepTex = await step(() => texture(drawSweep()))
      const sweepMat = keep(new THREE.MeshBasicMaterial({
        map: sweepTex, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }))
      const sweep = new THREE.Mesh(cardGeo, sweepMat)
      sweep.position.z = 0.0016; sweep.visible = false

      /* ----- ventaglio: posa di una carta a distanza `o` (con decimali) dal centro, nel riferimento del ventaglio -----
         Regole che impediscono le compenetrazioni:
         - piani paralleli (stessa inclinazione, rotazione solo attorno alla normale);
         - profondità che scende strettamente con |o|: due carte sono alla stessa profondità solo se sono simmetriche
           (o e -o), e da |o| = 0,45 in su la distanza laterale supera la loro mezza larghezza: affiancate, mai sovrapposte. */
      const pose = new Float32Array(5)                             // x y profondità rotZ scala
      const fanPose = (o: number) => {
        const a = Math.abs(o), sg = Math.sign(o)
        const n = Math.min(a, 1), e = n * n * (3 - 2 * n)            // 0 = carta al centro, 1 = dalla vicina in poi
        const far = Math.min(Math.max(a - 1, 0), 3)
        pose[0] = sg * (0.62 * Math.sin(n * Math.PI / 2) + 0.2 * Math.min(far, 2) + 0.08 * Math.max(far - 2, 0))
        pose[1] = -0.07 * e - 0.04 * far ** 1.3
        pose[2] = 0.36 * (1 - e) - 0.03 * a
        pose[3] = -sg * (0.05 * e + 0.035 * far)
        pose[4] = 1.12 - 0.24 * e - 0.025 * far
      }
      const lastCard = N - 1
      const rubber = (p: number) => (p < 0 ? -0.35 * (1 - 1 / (1 - p)) : p > lastCard ? lastCard + 0.35 * (1 - 1 / (1 + p - lastCard)) : p)
      let pos = hero, posV = 0, target = hero, raw = hero, settling = false, wheeling = false, lastWheel = 0
      let pxPerCard = 120, sweepT = 1, sweepFor = -1, closePending = false
      const K = 95, C = 2 * 0.72 * Math.sqrt(K)                    // molla con un filo di rimbalzo
      const stepPos = (dt: number) => {
        if (!settling) return
        if (reduced.matches) { pos = target; posV = 0; settling = false; return }
        let rem = dt
        while (rem > 1e-6) {
          const h = Math.min(rem, 1 / 120); rem -= h
          posV += (K * (target - pos) - C * posV) * h
          pos += posV * h
        }
        if (Math.abs(target - pos) < 5e-4 && Math.abs(posV) < 5e-3) { pos = target; posV = 0; settling = false }
      }
      // urti morbidi: quando cambia la carta al centro le vicine vengono spinte di lato e oscillano un poco
      const wx = new Float32Array(N), wv = new Float32Array(N)
      let wobbling = false
      const kick = (center: number) => {
        if (reduced.matches) return
        for (let i = 0; i < N; i++) {
          const d = Math.abs(i - center)
          if (d >= 1 && d <= 3) { wv[i] += 0.55 / d; wobbling = true }
        }
      }
      const stepWobble = (dt: number) => {
        if (!wobbling) return
        let rem = dt, still = true
        while (rem > 1e-6) {
          const h = Math.min(rem, 1 / 120); rem -= h
          for (let i = 0; i < N; i++) { wv[i] += (-170 * wx[i] - 11 * wv[i]) * h; wx[i] += wv[i] * h }
        }
        for (let i = 0; i < N; i++) if (Math.abs(wx[i]) > 2e-4 || Math.abs(wv[i]) > 2e-3) { still = false; break }
        if (still) { wx.fill(0); wv.fill(0) }
        wobbling = !still
      }

      /* ----- luci ----- */
      scene.add(new THREE.HemisphereLight(0xfff0e0, 0x161922, 0.9))
      const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(1.3, 2.1, 2.8)
      const rimArc = new THREE.DirectionalLight(new THREE.Color(ARC), 3.2); rimArc.position.set(-2.2, 0.9, -1.9)
      const rimRed = new THREE.DirectionalLight(new THREE.Color(RED2), 2.2); rimRed.position.set(2.3, 0.4, -1.6)
      const fill = new THREE.DirectionalLight(0xffd2a8, 0.7); fill.position.set(-1.8, 0.4, 2.2)
      scene.add(key, rimArc, rimRed, fill)

      const el = renderer.domElement
      el.className = 'prod-canvas'
      el.setAttribute('aria-hidden', 'true')

      /* ----- stato ----- */
      const reduced = matchMedia('(prefers-reduced-motion: reduce)')
      let rotY = -0.45, rotX = 0, velY = 0, velX = 0, fromRotY = 0, fromRotX = 0
      let dragging = false, lastX = 0, lastY = 0, lastMove = 0, released = -Infinity
      let downX = 0, downY = 0, downT = 0, moved = false, dragPos = 0
      let idle = reduced.matches ? 0 : 1, clock = 0, prev = 0, running = false, inView = false, raf = 0
      let tl = 0, dir = 0, cursel = hero, modeNow: Mode = 'closed', shown = false
      // la rotellina serve solo a scatola aperta: da chiusa nessun ascoltatore "non passivo" rallenta lo scorrimento della pagina
      let wheelOn = false
      const setWheel = (on: boolean) => {
        if (on === wheelOn) return
        wheelOn = on
        if (on) el.addEventListener('wheel', onWheel, { passive: false }); else el.removeEventListener('wheel', onWheel)
      }
      const emit = (m: Mode) => { if (m !== modeNow && !disposed) { modeNow = m; setMode(m); setWheel(m === 'open') } }
      const isClosed = () => tl === 0 && dir === 0 && !closePending
      const canBrowse = () => tl >= TOTAL && dir === 0 && !closePending

      const camClosed = new THREE.Vector3(), camOpen = new THREE.Vector3()
      const lookClosed = new THREE.Vector3(0, -0.02, 0), lookOpen = new THREE.Vector3(0, 0.2, 0.35), look = new THREE.Vector3()
      let openDist = 5
      const vA = new THREE.Vector3(), vS = new THREE.Vector3(), vL = new THREE.Vector3()
      const qBox = new THREE.Quaternion(), qSlot = new THREE.Quaternion(), qTilt = new THREE.Quaternion(), eTilt = new THREE.Euler()
      const qFlip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
      const qFan = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -OPEN_PITCH)
      const qRoll = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1)
      const bump = (x: number) => Math.sin(Math.PI * x)
      const ring = (x: number, f: number, k: number) => (x > 0 ? Math.sin(x * f) * Math.exp(-x * k) : 0)   // urto smorzato
      const fanToWorld = (x: number, y: number, d: number, out: THREE.Vector3) => out.set(x, y, d).applyQuaternion(qFan).add(FAN_ORIGIN)

      const draw = () => {
        const settle = seg(tl, 0, SETTLE), c = easeInOutCubic(settle), cb = easeOutBack(settle, 0.9)
        const bob = isClosed() && !reduced.matches ? Math.sin(clock * 0.9) * 0.012 * idle : 0
        boxRoot.position.set(0, 0, 0).lerp(BOX_OPEN_POS, cb)
        const ry = tl === 0 ? rotY : THREE.MathUtils.lerp(fromRotY, BOX_OPEN_ROT, cb)
        const rx = tl === 0 ? rotX : THREE.MathUtils.lerp(fromRotX, 0, c)
        boxPivot.rotation.set(rx, ry, 0)
        // anticipo: la scatola si schiaccia di un soffio prima che il coperchio scatti
        const sq = bump(seg(tl, SQUASH_T0, SQUASH_DUR)) * (tl < LID_T0 + 0.1 ? 1 : 0)
        boxPivot.scale.set(1 + sq * 0.012, 1 - sq * 0.028, 1 + sq * 0.012)
        boxPivot.position.y = bob - sq * 0.013
        shadow.rotation.set(-Math.PI / 2, 0, ry)
        shadowMat.opacity = 0.95 - bob * 14
        glow.scale.setScalar(1 + bob * 3)

        const lidX = seg(tl, LID_T0, LID_DUR)
        lidPivot.rotation.x = -LID_OPEN * easeOutBack(lidX, 1.25)
        // la linguetta esce per prima dal fronte, poi si rilassa in linea col coperchio
        tongueHinge.rotation.x = 0.12 * bump(Math.min(lidX * 2.5, 1)) - 1.05 * easeOutCubic(seg(tl, LID_T0 + 0.18, LID_DUR))
        // il mazzo rimasto trema un attimo ogni volta che una carta viene sfilata
        let shake = 0
        for (let j = 0; j < N; j++) shake += ring(tl - (DEAL0 + j * DEAL_GAP), 55, 13)
        stack.position.y = STACK_Y + shake * 0.0035
        stack.rotation.z = shake * 0.006
        scene.updateMatrixWorld()

        boxPivot.getWorldQuaternion(qBox).multiply(qFlip)
        const open = tl >= TOTAL
        const float = open && !reduced.matches ? Math.sin(clock * 1.4) * 0.008 : 0
        const lagV = THREE.MathUtils.clamp(posV * 0.007, -0.085, 0.085)      // le carte lontane seguono in ritardo
        const sway = THREE.MathUtils.clamp(-posV * 0.006, -0.04, 0.04)
        for (let i = 0; i < N; i++) {
          const g = cardObjs[i], j = slot[i], t0 = DEAL0 + j * DEAL_GAP
          g.visible = tl > 0
          if (!g.visible) continue
          const tA = seg(tl, t0, A_DUR), tB = seg(tl, t0 + A_DUR, B_DUR), tC = seg(tl, t0 + A_DUR + B_DUR, C_DUR)

          // posto nel ventaglio (con ritardo durante lo scorrimento, urti delle vicine, atterraggio)
          const pi = pos - lagV * Math.min(Math.abs(i - pos), 3)
          const o = i - pi
          fanPose(o)
          const side = Math.sign(o) || 1
          let lx = pose[0] + side * wx[i], ly = pose[1] + (i === cursel ? float : 0)
          const ld = pose[2], s = pose[4]
          let rz = pose[3] + sway - side * wx[i] * 0.6
          ly -= 0.022 * ring(tl - landAt(i) + 0.04, 18, 7)                 // piccolo rimbalzo quando si posa
          for (const nb of [i - 1, i + 1]) {                                  // la vicina che arriva la sposta di lato
            if (nb < 0 || nb > lastCard || slot[nb] < j) continue
            lx += Math.sign(i - nb) * 0.035 * ring(tl - landAt(nb) + 0.12, 13, 6)
          }
          eTilt.set(0, 0, 0); qRoll.setFromAxisAngle(zAxis, rz)
          qSlot.copy(qFan).multiply(qRoll)

          let scale = 1
          if (tB === 0) {
            // A: sale lungo il mazzo nella sua corsia (le altre carte ancora dentro restano parallele)
            const dragUp = j > 0 ? 0.008 * bump(seg(tl, DEAL0 + (j - 1) * DEAL_GAP, A_DUR)) : 0
            const y0 = STACK_Y + 0.004, y1 = H / 2 + CH / 2 + 0.06
            vA.set(0, THREE.MathUtils.lerp(y0, y1, easeInOutCubic(tA)) + dragUp + shake * 0.003, 0.132 - j * 0.009)
            boxPivot.localToWorld(vA)
            g.position.copy(vA); g.quaternion.copy(qBox)
          } else if (tC === 0) {
            // B: si alza in avanti, poi di lato, e solo quando è lontana dalla scatola si gira
            vA.set(0, H / 2 + CH / 2 + 0.06, 0.132 - j * 0.009); boxPivot.localToWorld(vA)
            if (i === hero) fanToWorld(0, -0.05, ld - 0.5, vS)
            else fanToWorld(side * 0.82, 0, STAGE_D, vS)
            const fz = easeOutCubic(tB), fx = easeOutCubic(seg(tB, 0.1, 0.55))
            g.position.set(vA.x + (vS.x - vA.x) * fx, vA.y + (vS.y - vA.y) * fz, vA.z + (vS.z - vA.z) * fz)
            const fr = easeInOutCubic(seg(tB, flipIn[i], 1 - flipIn[i]))
            g.quaternion.slerpQuaternions(qBox, qSlot, fr)
            const b = bump(fr)
            qTilt.setFromEuler(eTilt.set(tiltX[i] * b, 0, tiltZ[i] * b)); g.quaternion.multiply(qTilt)
            scale = THREE.MathUtils.lerp(1, s, fr)
          } else {
            // C: dalla corsia di attesa scivola in avanti fino al suo posto (sempre dietro le carte già posate)
            const sx = i === hero ? 0 : side * 0.82, sy = i === hero ? -0.05 : 0, sd = i === hero ? ld - 0.5 : STAGE_D
            const k = easeOutCubic(tC)
            fanToWorld(THREE.MathUtils.lerp(sx, lx, k), THREE.MathUtils.lerp(sy, ly, k), THREE.MathUtils.lerp(sd, ld, k), vL)
            g.position.copy(vL); g.quaternion.copy(qSlot)
            scale = s
          }
          g.scale.setScalar(scale)
          shadowMats[i].opacity = 0.5 * easeOutCubic(tC)
        }
        if (sweepT < 1 && sweep.parent?.visible) {
          sweep.visible = true
          sweepTex.offset.x = THREE.MathUtils.lerp(0.85, -0.85, easeInOutCubic(sweepT))
        } else sweep.visible = false

        // camera: arco leggero durante l'apertura, poi segue un poco la carta al centro
        const drift = (pos - lastCard / 2) * 0.05 * c
        camera.position.lerpVectors(camClosed, camOpen, c)
        camera.position.y += bump(c) * 0.28
        camera.position.x += drift + (reduced.matches ? 0 : Math.sin(clock * 0.35) * 0.03 * c)
        look.lerpVectors(lookClosed, lookOpen, c); look.x += drift * 0.6
        camera.lookAt(look)
        renderer.render(scene, camera)
      }

      const active = () => dragging || wheeling || settling || wobbling || closePending || dir !== 0 || sweepT < 1 ||
        Math.abs(velY) + Math.abs(velX) > 0.002
      const tick = (now: number) => {
        const dt = Math.min((now - prev) / 1000, 0.05); prev = now
        if (dir) {
          tl = reduced.matches ? (dir > 0 ? TOTAL : 0) : THREE.MathUtils.clamp(tl + dt * dir * (dir < 0 ? CLOSE_SPEED : 1), 0, TOTAL)
          if (dir > 0 && tl >= TOTAL) { dir = 0; emit('open') }
          else if (dir < 0 && tl <= 0) { dir = 0; finishClose() }
        }
        if (isClosed()) {
          if (!dragging) {
            const damp = Math.exp(-dt * 3)
            rotY += velY * dt; velY *= damp
            rotX = THREE.MathUtils.clamp(rotX + velX * dt, -MAX_TILT, MAX_TILT); velX *= damp
            if (!reduced.matches) {
              if (now - released > IDLE_DELAY) idle = Math.min(1, idle + dt * 0.5)
              clock += dt * idle
              const ease = (1 - Math.exp(-dt * 2.2)) * idle           // torna all'oscillazione di riposo
              rotY += (Math.sin(clock * 0.5) * IDLE_SWING - rotY) * ease
              rotX += (0 - rotX) * ease
            }
          }
        } else clock += dt
        if (wheeling && now - lastWheel > 150) { wheeling = false; snapTo(Math.round(pos)) }
        if (!dragging && !wheeling) stepPos(dt)
        stepWobble(dt)
        syncSel()
        // chiusura: prima il ventaglio torna sulla carta di partenza, poi le carte rientrano una alla volta (l'ultima uscita per prima)
        if (closePending && !settling && !wobbling) { closePending = false; dir = -1 }
        // riflesso: parte quando il ventaglio si ferma su una carta nuova
        if (canBrowse() && !dragging && !wheeling && !settling && sweepFor !== target && !reduced.matches) {
          sweepFor = target; sweepT = 0; cardObjs[target].add(sweep)
        }
        if (sweepT < 1) sweepT = Math.min(1, sweepT + dt / SWEEP_DUR)
        draw()
        running = inView && !document.hidden && (!reduced.matches || active())
        raf = running ? requestAnimationFrame(tick) : 0
      }
      function wake() {
        if (running || !shown || !inView || document.hidden || disposed) return
        running = true; prev = performance.now()
        raf = requestAnimationFrame(tick)
      }

      /* ----- comandi ----- */
      const syncSel = () => {
        const s = THREE.MathUtils.clamp(Math.round(pos), 0, lastCard)
        if (s !== cursel) { cursel = s; kick(s); if (!disposed) setSel(s) }
      }
      function snapTo(i: number) {
        target = THREE.MathUtils.clamp(i, 0, lastCard)
        settling = true
        if (sweepFor !== target) sweepT = 1
      }
      const select = (i: number) => {
        if (!canBrowse()) return
        wheeling = false
        snapTo(i); wake()
      }
      function finishClose() {
        rotY = fromRotY; rotX = fromRotX; velX = velY = 0
        idle = 0; released = performance.now()
        sweepFor = -1; sweepT = 1
        emit('closed')
      }
      const api: Api = {
        open() {
          if (dir > 0 || tl >= TOTAL && !closePending) return
          closePending = false
          if (tl === 0) {
            rotY = wrapAngle(rotY)
            fromRotY = BOX_OPEN_ROT + wrapAngle(rotY - BOX_OPEN_ROT); fromRotX = rotX
            velX = velY = 0
            pos = target = raw = hero; posV = 0; settling = false; wx.fill(0); wv.fill(0)
            cursel = hero; setSel(hero)
          }
          loadCards(true)
          dir = 1; emit('opening')
          stage.classList.add('was-dragged')
          wake()
        },
        close() {
          if (tl === 0 && dir <= 0) return
          dragging = false; wheeling = false; sweepT = 1
          emit('closing')
          if (dir === 0 && tl >= TOTAL && !reduced.matches && (Math.abs(pos - hero) > 1e-3 || settling || wobbling)) {
            closePending = true; snapTo(hero)
          } else { pos = target = hero; posV = 0; settling = false; dir = -1 }
          wake()
        },
        step(d) { select(target + d) },
        select,
        nudge(d) { if (isClosed()) { idle = 0; released = performance.now(); velY += d * 3.2; wake() } },
      }
      apiRef.current = api

      /* ----- puntatore: trascina per ruotare (chiusa); aperta, il ventaglio segue il dito 1:1, con inerzia e aggancio ----- */
      const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2()
      const tap = (e: PointerEvent) => {
        const r = el.getBoundingClientRect()
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
        raycaster.setFromCamera(ndc, camera)
        if (isClosed()) { if (raycaster.intersectObject(hit, false).length) api.open(); return }
        const h = raycaster.intersectObjects(pickables, false).find(x => x.object.parent?.visible)
        if (h) select(h.object.userData.card as number)
      }
      const endDrag = (e: PointerEvent) => {
        if (!dragging) return
        dragging = false; stage.classList.remove('is-grabbing')
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
        const now = performance.now()
        if (isClosed()) {
          released = now
          if (now - lastMove > 90) velY = velX = 0                   // fermo prima di lasciare
          rotY = wrapAngle(rotY)
        }
        if (e.type === 'pointerup' && !moved && now - downT < 600) tap(e)
        else if (canBrowse()) {
          if (now - lastMove > 90) posV = 0
          // lancio: la velocità decide quante carte scorrono, poi aggancio alla più vicina
          snapTo(Math.round(pos + THREE.MathUtils.clamp(posV * 0.22, -3, 3)))
        }
        wake()
      }
      const onDown = (e: PointerEvent) => {
        if (e.button > 0) return
        loadCards()
        dragging = true; moved = false
        downX = lastX = e.clientX; downY = lastY = e.clientY; downT = lastMove = performance.now()
        if (isClosed()) { idle = 0; velY = velX = 0 }
        else if (canBrowse()) { wheeling = false; settling = false; dragPos = raw = pos; posV = 0 }
        try { el.setPointerCapture(e.pointerId) } catch { /* puntatore già rilasciato */ }
        stage.classList.add('is-grabbing')
        wake()
      }
      const onMove = (e: PointerEvent) => {
        if (!dragging) return
        if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > 6) { moved = true; stage.classList.add('was-dragged') }
        const now = performance.now(), dt = Math.max((now - lastMove) / 1000, 0.008)
        const mx = e.clientX - lastX, my = e.clientY - lastY
        lastX = e.clientX; lastY = e.clientY; lastMove = now
        if (isClosed()) {
          const dy = mx * 0.011, dx = my * 0.005
          rotY += dy; rotX = THREE.MathUtils.clamp(rotX + dx, -MAX_TILT, MAX_TILT)
          velY = THREE.MathUtils.clamp(THREE.MathUtils.lerp(velY, dy / dt, 0.5), -14, 14)
          velX = THREE.MathUtils.clamp(THREE.MathUtils.lerp(velX, dx / dt, 0.5), -3, 3)
        } else if (canBrowse()) {
          const before = pos
          raw = dragPos - (e.clientX - downX) / pxPerCard
          pos = rubber(raw)
          posV = THREE.MathUtils.clamp(THREE.MathUtils.lerp(posV, (pos - before) / dt, 0.45), -30, 30)
        }
      }
      // rotellina / trackpad: solo lo scorrimento orizzontale (o Maiusc + rotellina) sfoglia; il verticale resta alla pagina
      const onWheel = (e: WheelEvent) => {
        if (!canBrowse()) return
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
        const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0
        if (!dx) return
        e.preventDefault()
        if (!wheeling) { raw = pos; settling = false; posV = 0 }
        wheeling = true; lastWheel = performance.now()
        raw = THREE.MathUtils.clamp(raw + (dx * unit) / pxPerCard, -0.6, lastCard + 0.6)
        pos = rubber(raw)
        wake()
      }
      const warm = () => loadCards()
      const noDrag = (e: Event) => e.preventDefault()
      el.addEventListener('pointerdown', onDown)
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerup', endDrag)
      el.addEventListener('pointercancel', endDrag)
      el.addEventListener('dragstart', noDrag)
      stage.addEventListener('pointerenter', warm)
      stage.addEventListener('focusin', warm)

      /* ----- dimensioni e visibilità ----- */
      const frameCam = (out: THREE.Vector3, target: THREE.Vector3, halfH: number, halfW: number, pitch: number) => {
        const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
        const dist = Math.max(halfH / t, halfW / (t * camera.aspect))
        out.set(target.x, target.y + dist * Math.sin(pitch), target.z + dist * Math.cos(pitch))
        return dist
      }
      const resize = () => {
        const w = stage.clientWidth, h = stage.clientHeight
        if (!w || !h) return
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
        renderer.setSize(w, h, false)
        mark('size')
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        frameCam(camClosed, lookClosed, 0.6, 0.48, 0.14)          // scatola a qualsiasi rotazione, con ombra
        openDist = frameCam(camOpen, lookOpen, 1.48, 1.34, OPEN_PITCH)   // scatola aperta + ventaglio
        // pixel sullo schermo fra la carta al centro e la vicina: il trascinamento la segue 1:1
        const pxPerUnit = h / (2 * (openDist - (FAN_ORIGIN.z - lookOpen.z) - 0.36) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
        pxPerCard = Math.max(50, 0.62 * pxPerUnit)
        if (shown) draw()
      }

      mark('built')
      // tela già al suo posto ma trasparente: misure e shader pronti prima del primo fotogramma
      stage.appendChild(el)
      cleanups.push(() => { el.remove(); stage.removeEventListener('pointerenter', warm); stage.removeEventListener('focusin', warm) })
      resize()
      // shader compilati in parallelo dal driver, un pezzo di scena per passo (i programmi uguali si riusano)
      for (const o of [boxRoot, ...cardObjs, sweep]) await step(() => renderer.compileAsync(o, camera, scene))
      mark('compiled')
      // le texture rimaste (grana, righe, pavimento, ombre, riflesso) in GPU, una per passo
      for (const d of disposables) if (d instanceof THREE.Texture) await upload(d)
      await step(() => { shown = true; draw() })
      mark('first-frame')
      setReady(true)
      pause(4000).then(() => loadCards())                           // foto delle carte quando il browser è libero
      const ro = new ResizeObserver(resize); ro.observe(stage)
      const io = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; wake() }, { rootMargin: '80px' })
      io.observe(stage)
      const onReduced = () => { idle = 0; released = performance.now(); wake() }
      document.addEventListener('visibilitychange', wake)
      reduced.addEventListener('change', onReduced)

      // solo in sviluppo: espone gli angoli delle carte e delle pareti per controllare che nulla si compenetri
      if (import.meta.env.DEV) {
        const corners = (o: THREE.Object3D, w: number, h: number) =>
          [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(o.matrixWorld).toArray())
        ;(window as unknown as Record<string, unknown>).__pbox = {
          total: TOTAL,
          hold(t: number) { dir = 0; tl = t; draw() },             // ferma la scena a un istante (per gli screenshot)
          // per ogni dorso visibile: dove finiscono sullo schermo il lato destro (u=1) e l'alto (v=1) della texture
          backs(t: number) {
            const keep0 = tl
            tl = t; draw(); scene.updateMatrixWorld()
            const out: { i: number; facing: number; uRight: boolean; vUp: boolean }[] = []
            const proj = (m: THREE.Mesh, pick: (u: number, v: number) => number) => {
              const uv = m.geometry.attributes.uv as THREE.BufferAttribute, ps = m.geometry.attributes.position as THREE.BufferAttribute
              let best = 0, bi = 0
              for (let k = 0; k < uv.count; k++) { const sc = pick(uv.getX(k), uv.getY(k)); if (sc > best || k === 0) { best = sc; bi = k } }
              return new THREE.Vector3(ps.getX(bi), ps.getY(bi), 0).applyMatrix4(m.matrixWorld).project(camera)
            }
            const all: [THREE.Mesh, number][] = []
            cardObjs.forEach((g, i) => { if (g.visible) all.push([g.children[1] as THREE.Mesh, i], [g.children[0] as THREE.Mesh, i]) })
            all.forEach(([m, i]) => {
              if ((m.material as THREE.MeshStandardMaterial).map !== backTex) return
              const n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld)
              const toCam = camera.position.clone().sub(new THREE.Vector3().setFromMatrixPosition(m.matrixWorld)).normalize()
              const facing = n.dot(toCam)
              if (facing <= 0.05) return
              const r = proj(m, (u, v) => u - Math.abs(v - 0.5)), l = proj(m, (u, v) => -u - Math.abs(v - 0.5))
              const top = proj(m, (u, v) => v - Math.abs(u - 0.5)), bot = proj(m, (u, v) => -v - Math.abs(u - 0.5))
              out.push({ i, facing: +facing.toFixed(2), uRight: r.x > l.x, vUp: top.y > bot.y })
            })
            tl = keep0; draw()
            return out
          },
          at(t: number, p?: number, v?: number) {
            const keep0 = [tl, pos, posV]
            tl = t; if (p !== undefined) pos = p; if (v !== undefined) posV = v
            draw(); scene.updateMatrixWorld()
            const cardsQ = cardObjs.filter(g => g.visible).map(g => ({ i: cardObjs.indexOf(g), q: corners(g, CW, CH) }))
            const panels: number[][][] = []
            const meshes: THREE.Mesh[] = []
            boxPivot.traverse(m => { if (m instanceof THREE.Mesh && m.geometry.groups.length === 3) meshes.push(m) })
            meshes.forEach(m => {
              m.geometry.computeBoundingBox()
              const bb = m.geometry.boundingBox!
              panels.push([[bb.min.x, bb.min.y], [bb.max.x, bb.min.y], [bb.max.x, bb.max.y], [bb.min.x, bb.max.y]]
                .map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(m.matrixWorld).toArray()))
            })
            ;[tl, pos, posV] = keep0
            draw()
            return { cards: cardsQ, panels }
          },
        }
      }

      cleanups.unshift(() => {
        cancelAnimationFrame(raf); running = false
        apiRef.current = null
        if (import.meta.env.DEV) delete (window as unknown as Record<string, unknown>).__pbox
        ro.disconnect(); io.disconnect()
        document.removeEventListener('visibilitychange', wake)
        reduced.removeEventListener('change', onReduced)
        el.removeEventListener('pointerdown', onDown)
        el.removeEventListener('pointermove', onMove)
        el.removeEventListener('pointerup', endDrag)
        el.removeEventListener('pointercancel', endDrag)
        el.removeEventListener('dragstart', noDrag)
        setWheel(false)
        stage.removeEventListener('pointerenter', warm)
        stage.removeEventListener('focusin', warm)
        el.remove()
      })
    })().catch(err => { if (err !== ABORT) console.warn('[ProductBox] anteprima 3D disattivata:', err) })

    return () => {
      disposed = true
      cleanups.forEach(f => f())
      cleanups.length = 0
      setReady(false)
    }
  }, [cards, hero])

  const isOpen = mode === 'open' || mode === 'opening'
  const onKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    const api = apiRef.current
    if (!api) return
    const onStage = e.target === stageRef.current
    switch (e.key) {
      case 'ArrowRight': case 'ArrowLeft': {
        const d = e.key === 'ArrowRight' ? 1 : -1
        if (isOpen) api.step(d)
        else if (onStage) api.nudge(d)
        else return
        break
      }
      case 'Home': case 'End':
        if (!isOpen) return
        api.select(e.key === 'Home' ? 0 : cards.length - 1)
        break
      case 'Enter': case ' ':
        if (!onStage) return
        if (isOpen) api.close(); else api.open()
        break
      case 'Escape':
        if (mode === 'closed') return
        api.close()
        break
      default: return
    }
    e.preventDefault()
  }
  const card = cards[sel]

  return (
    <div className="prod-box" data-mode={mode} onKeyDown={onKey}>
      <div
        className={`prod-stage${ready ? ' has3d' : ''}`}
        ref={stageRef}
        tabIndex={ready ? 0 : undefined}
        role={ready ? 'group' : undefined}
        aria-label={ready ? `Confezione 3D di ${DECK.name}: Invio per aprire o chiudere, frecce per sfogliare le carte` : undefined}
      >
        <span className="prod-ring" aria-hidden="true" />
        {/* ripiego statico: visibile finché il 3D non è pronto o se WebGL manca */}
        {fallback}
        <p className="prod-hint" aria-hidden="true">{isOpen ? 'Trascina o scorri per sfogliare' : 'Trascina per ruotare · tocca per aprire'}</p>
      </div>

      {/* finché il 3D non è pronto i comandi tengono il loro spazio: nessun salto quando compaiono */}
      {!ready && !noGL && <div className="prod-ctrl prod-ctrl-ph" aria-hidden="true" />}
      {ready && (
        <div className="prod-ctrl">
          <div className={`prod-nav${isOpen ? '' : ' is-off'}`}>
            <button
              type="button" className="prod-btn prod-arrow prod-arrow-l" aria-label="Carta precedente"
              aria-disabled={!isOpen || sel === 0} tabIndex={isOpen ? 0 : -1}
              onClick={() => apiRef.current?.step(-1)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3.5 6 10l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" /></svg>
            </button>
            <div className="prod-cap">
              <p className="prod-cap-txt" aria-live="polite">
                {isOpen ? (
                  <>
                    <span className="prod-cap-k">Carta {sel + 1} di {cards.length}</span>
                    <span className="prod-cap-n">{card?.name}</span>
                  </>
                ) : (
                  <>
                    <span className="prod-cap-k">Sigillato · 75 carte</span>
                    <span className="prod-cap-n">Aprila e guarda dentro</span>
                  </>
                )}
              </p>
              <span className="prod-pager" aria-hidden="true">
                {cards.map((c, i) => <i key={c.slug} className={i === sel && isOpen ? 'is-on' : undefined} />)}
              </span>
            </div>
            <button
              type="button" className="prod-btn prod-arrow prod-arrow-r" aria-label="Carta successiva"
              aria-disabled={!isOpen || sel === cards.length - 1} tabIndex={isOpen ? 0 : -1}
              onClick={() => apiRef.current?.step(1)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 3.5 14 10l-6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" /></svg>
            </button>
          </div>
          <span className={`prod-glow${isOpen ? ' is-close' : ''}`}>
            <button
              type="button" className={`prod-btn prod-toggle${isOpen ? ' is-close' : ''}`} aria-expanded={isOpen}
              aria-label={isOpen ? 'Chiudi la confezione' : 'Apri la confezione e sfoglia le carte'}
              onClick={() => (isOpen ? apiRef.current?.close() : apiRef.current?.open())}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                {isOpen
                  ? <path d="M5 5l10 10M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
                  : <path d="M3.5 8.5h13v8h-13zM3.5 8.5 6 3.5h8l2.5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="miter" />}
              </svg>
              <span>{isOpen ? 'Chiudi' : 'Apri la confezione'}</span>
            </button>
          </span>
        </div>
      )}
    </div>
  )
}
