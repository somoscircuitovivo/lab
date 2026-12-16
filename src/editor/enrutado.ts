// Trazado automático de los cables sin recorrido propio: busca un camino en ángulo recto
// que no atraviese aparatos ni se monte encima de otros cables.
// SPDX-License-Identifier: GPL-3.0-or-later

import { bornesDeElemento, type Esquema } from '../modelo/esquema'
import { cajaRelativa, posicionBorne, type Caja } from '../simbolos/geometria'
import { recorrido, type Punto } from './recorrido'

type Tramo = [Punto, Punto]

const tramos = (pts: Punto[]): Tramo[] => pts.slice(0, -1).map((p, i) => [p, pts[i + 1]] as Tramo)

/** El tramo pasa por dentro de la caja (tocar su borde, donde están los bornes, no cuenta). */
function atraviesa([p, q]: Tramo, c: Caja): boolean {
  const x0 = c.x
  const x1 = c.x + c.ancho
  const y0 = c.y
  const y1 = c.y + c.alto
  if (p[0] === q[0]) {
    const [a, b] = p[1] < q[1] ? [p[1], q[1]] : [q[1], p[1]]
    return p[0] > x0 && p[0] < x1 && Math.min(b, y1) - Math.max(a, y0) > 0
  }
  if (p[1] === q[1]) {
    const [a, b] = p[0] < q[0] ? [p[0], q[0]] : [q[0], p[0]]
    return p[1] > y0 && p[1] < y1 && Math.min(b, x1) - Math.max(a, x0) > 0
  }
  return false
}

/** Dos tramos en la misma recta que comparten un trozo: uno taparía al otro. */
function solapan([p, q]: Tramo, [r, s]: Tramo): boolean {
  if (p[0] === q[0] && r[0] === s[0] && p[0] === r[0]) {
    return Math.min(Math.max(p[1], q[1]), Math.max(r[1], s[1])) - Math.max(Math.min(p[1], q[1]), Math.min(r[1], s[1])) > 0
  }
  if (p[1] === q[1] && r[1] === s[1] && p[1] === r[1]) {
    return Math.min(Math.max(p[0], q[0]), Math.max(r[0], s[0])) - Math.max(Math.min(p[0], q[0]), Math.min(r[0], s[0])) > 0
  }
  return false
}

const largo = (pts: Punto[]) => tramos(pts).reduce((s, [p, q]) => s + Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]), 0)

/**
 * Recorrido completo (con extremos) de cada cable de la hoja que no tiene esquinas propias.
 * Se prueban recorridos en Z y en U y se elige el que no cruza aparatos ni tapa otros cables,
 * prefiriendo el más parecido al trazado de siempre (codo a media altura).
 */
export function rutasAutomaticas(esq: Esquema, hoja: string): Map<string, Punto[]> {
  const elementos = esq.elementos.filter((e) => e.hoja === hoja)
  const porId = new Map(elementos.map((e) => [e.id, e]))
  const cajas: Caja[] = elementos.map((e) => {
    const c = cajaRelativa(e.parte, bornesDeElemento(esq, e).length)
    return { ...c, x: c.x + e.x, y: c.y + e.y }
  })

  const extremos = new Map<string, [Punto, Punto]>()
  for (const cx of esq.conexiones) {
    if (cx.hoja !== hoja) continue
    const ea = porId.get(cx.desde.elemento)
    const eb = porId.get(cx.hasta.elemento)
    const a = ea && posicionBorne(esq, ea, cx.desde.borne)
    const b = eb && posicionBorne(esq, eb, cx.hasta.borne)
    if (a && b) extremos.set(cx.id, [a, b])
  }
  // Primero, el trazado de siempre de cada cable, para saber por dónde van los demás.
  const base = new Map<string, Punto[]>()
  for (const cx of esq.conexiones) {
    const e = extremos.get(cx.id)
    if (e) base.set(cx.id, recorrido(e[0], e[1], cx.puntos))
  }

  const r = new Map<string, Punto[]>()
  for (const cx of esq.conexiones) {
    const e = extremos.get(cx.id)
    if (!e || cx.puntos?.length) continue
    const [a, b] = e
    // Los cables que salen del mismo borne pueden compartir tramo: es la misma unión.
    const bornes = new Set([`${cx.desde.elemento}:${cx.desde.borne}`, `${cx.hasta.elemento}:${cx.hasta.borne}`])
    const otros: Tramo[] = []
    for (const o of esq.conexiones) {
      const pts = base.get(o.id)
      if (!pts || o.id === cx.id) continue
      if (bornes.has(`${o.desde.elemento}:${o.desde.borne}`) || bornes.has(`${o.hasta.elemento}:${o.hasta.borne}`)) continue
      otros.push(...tramos(pts))
    }
    const coste = (pts: Punto[], sesgo: number) => {
      let c = sesgo + largo(pts) + Math.max(0, pts.length - 2) * 3
      for (const t of tramos(pts)) {
        for (const caja of cajas) if (atraviesa(t, caja)) c += 1000
        for (const o of otros) if (solapan(t, o)) c += 300
      }
      return c
    }
    const candidatos: [Punto[], number][] = []
    const medio = Math.round((a[1] + b[1]) / 2)
    if (a[0] === b[0] || a[1] === b[1]) candidatos.push([[a, b], 0])
    const [ymin, ymax] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])]
    const [xmin, xmax] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])]
    // En Z (o en U si el codo queda fuera): bajar, cruzar y bajar.
    for (let m = ymin - 6; m <= ymax + 6; m++) {
      if (a[0] === b[0]) continue
      candidatos.push([[a, [a[0], m], [b[0], m], b], Math.abs(m - medio) * 0.5])
    }
    // Ir de lado, subir o bajar, y volver. A igualdad, mejor por la derecha: las etiquetas van a la izquierda.
    for (let m = xmin - 12; m <= xmax + 12; m++) {
      if (a[1] === b[1] && m >= xmin && m <= xmax) continue
      candidatos.push([[a, [m, a[1]], [m, b[1]], b], 2 + Math.abs(m - (a[0] + b[0]) / 2) * 0.5 + (m < xmin ? 0.25 : 0)])
    }
    let mejor = base.get(cx.id)!
    let menor = coste(mejor, 0)
    for (const [pts, sesgo] of candidatos) {
      const limpio = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1])
      const c = coste(limpio, sesgo)
      if (c < menor) [menor, mejor] = [c, limpio]
    }
    r.set(cx.id, mejor)
  }
  return r
}
