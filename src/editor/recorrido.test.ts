// Pruebas de la edición del recorrido de los cables.
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { posicionBorne } from '../simbolos/geometria'
import { cambiarRecorrido, moverElemento } from './acciones'
import { esquinas, limpiar, moverTramo, partirTramo, prepararTramo, recorrido, type Punto } from './recorrido'

const recto = (pts: Punto[]) => pts.slice(0, -1).every((p, i) => p[0] === pts[i + 1][0] || p[1] === pts[i + 1][1])

describe('recorrido de un cable', () => {
  it('sin esquinas, hace un codo automático', () => {
    expect(recorrido([0, 0], [4, 6])).toEqual([[0, 0], [0, 3], [4, 3], [4, 6]])
  })

  it('mover el tramo del medio lo desplaza sin mover los bornes', () => {
    const pts = recorrido([0, 0], [4, 6])
    const { pts: p, i } = prepararTramo(pts, 1)
    const r = limpiar(moverTramo(p, i, false, 2))
    expect(r).toEqual([[0, 0], [0, 5], [4, 5], [4, 6]])
  })

  it('mover un tramo pegado a un borne añade un codo y el borne no se mueve', () => {
    const pts = recorrido([0, 0], [0, 8])
    const { pts: p, i } = prepararTramo(pts, 0)
    const r = limpiar(moverTramo(p, i, true, 3))
    expect(r[0]).toEqual([0, 0])
    expect(r[r.length - 1]).toEqual([0, 8])
    expect(r).toEqual([[0, 0], [3, 0], [3, 8], [0, 8]])
    expect(recto(r)).toBe(true)
  })

  it('partir un tramo y sacar un codo', () => {
    const pts = partirTramo(recorrido([0, 0], [0, 8]), 0, [0, 4])
    const { pts: p, i } = prepararTramo(pts, 2)
    const r = limpiar(moverTramo(p, i, true, -2))
    expect(r).toEqual([[0, 0], [0, 4], [-2, 4], [-2, 8], [0, 8]])
  })

  it('un recorrido recto sin codos vuelve al trazado automático', () => {
    expect(esquinas([[0, 0], [0, 4], [0, 8]])).toBeUndefined()
  })
})

describe('mover una pieza conserva el recorrido de sus cables', () => {
  const esq = leerEsquema(readFileSync(new URL('../../ejemplos/marcha-paro.esq.json', import.meta.url), 'utf8'))

  it('la esquina pegada al borne se corre con la pieza y los tramos siguen rectos', () => {
    const cx = esq.conexiones.find((c) => c.hoja === 'mando')!
    const ea = esq.elementos.find((e) => e.id === cx.desde.elemento)!
    const a = posicionBorne(esq, ea, cx.desde.borne)!
    const eb = esq.elementos.find((e) => e.id === cx.hasta.elemento)!
    const b = posicionBorne(esq, eb, cx.hasta.borne)!
    // Recorrido propio: sale a la derecha 3 celdas y baja.
    const conRuta = cambiarRecorrido(esq, cx.id, [[a[0] + 3, a[1]], [a[0] + 3, b[1]]])
    const movido = moverElemento(conRuta, ea.id, ea.x, ea.y + 2)
    const c2 = movido.conexiones.find((c) => c.id === cx.id)!
    const a2 = posicionBorne(movido, movido.elementos.find((e) => e.id === ea.id)!, cx.desde.borne)!
    expect(c2.puntos).toBeDefined()
    expect(recto(recorrido(a2, b, c2.puntos))).toBe(true)
  })
})
