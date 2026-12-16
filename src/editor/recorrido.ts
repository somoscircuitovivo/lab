// Recorrido de un cable: esquinas por las que pasa y cómo se edita arrastrando sus tramos.
// SPDX-License-Identifier: GPL-3.0-or-later

export type Punto = [number, number]

const igual = (p: Punto, q: Punto) => p[0] === q[0] && p[1] === q[1]

/** Puntos del cable de `a` a `b`: sus esquinas, o un codo automático en el medio si no tiene. */
export function recorrido(a: Punto, b: Punto, puntos?: Punto[]): Punto[] {
  const pts: Punto[] = [a]
  if (puntos?.length) pts.push(...puntos)
  else if (a[0] !== b[0] && a[1] !== b[1]) {
    const medio = Math.round((a[1] + b[1]) / 2)
    pts.push([a[0], medio], [b[0], medio])
  }
  pts.push(b)
  return pts
}

/** Quita puntos repetidos y los que están en medio de un tramo recto. */
export function limpiar(pts: Punto[]): Punto[] {
  const r: Punto[] = []
  for (const p of pts) if (!r.length || !igual(r[r.length - 1], p)) r.push(p)
  for (let i = 1; i < r.length - 1; ) {
    const [p, q, s] = [r[i - 1], r[i], r[i + 1]]
    if ((p[0] === q[0] && q[0] === s[0]) || (p[1] === q[1] && q[1] === s[1])) r.splice(i, 1)
    else i++
  }
  return r
}

/** Un tramo es vertical si sus dos puntos tienen la misma x (uno de longitud cero se toma como vertical). */
export const esVertical = (p: Punto, q: Punto) => p[0] === q[0]

/**
 * Prepara el tramo `i` para arrastrarlo: si toca un borne, se añade una esquina en el borne
 * para que el borne no se mueva. Devuelve los puntos y el índice del tramo que se mueve.
 */
export function prepararTramo(pts: Punto[], i: number): { pts: Punto[]; i: number } {
  let r = [...pts]
  let j = i
  if (j === 0) {
    r = [r[0], r[0], ...r.slice(1)]
    j = 1
  }
  if (j === r.length - 2) r = [...r.slice(0, -1), r[r.length - 1], r[r.length - 1]]
  return { pts: r, i: j }
}

/** Desplaza el tramo `i` en perpendicular: un tramo vertical se mueve en x y uno horizontal en y. */
export function moverTramo(pts: Punto[], i: number, vertical: boolean, d: number): Punto[] {
  return pts.map((p, k) => (k === i || k === i + 1 ? (vertical ? [p[0] + d, p[1]] : [p[0], p[1] + d]) : p))
}

/** Parte el tramo `i` en el punto `m` (sobre el tramo) para poder sacar un codo de él. */
export function partirTramo(pts: Punto[], i: number, m: Punto): Punto[] {
  return [...pts.slice(0, i + 1), m, m, ...pts.slice(i + 1)]
}

/** Esquinas que se guardan en el fichero: sin los extremos. Sin esquinas propias, undefined (trazado automático). */
export function esquinas(pts: Punto[]): Punto[] | undefined {
  const r = limpiar(pts).slice(1, -1)
  return r.length ? r : undefined
}

/**
 * Al mover una pieza, la esquina pegada al borne que se mueve se corre con él para que el tramo siga recto.
 * `puntos` va del extremo que se mueve hacia el otro.
 */
export function seguirExtremo(puntos: Punto[], viejo: Punto, nuevo: Punto): Punto[] {
  if (!puntos.length) return puntos
  const [p, ...resto] = puntos
  if (p[0] === viejo[0]) return [[nuevo[0], p[1]], ...resto]
  if (p[1] === viejo[1]) return [[p[0], nuevo[1]], ...resto]
  return puntos
}
