// Pruebas del trazado automático de cables.
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { posicionBorne } from '../simbolos/geometria'
import { moverElemento } from './acciones'
import { rutasAutomaticas } from './enrutado'
import { recorrido } from './recorrido'

const leer = (n: string) => leerEsquema(readFileSync(new URL(`../../ejemplos/${n}.esq.json`, import.meta.url), 'utf8'))

describe('trazado automático', () => {
  it('en los ejemplos los cables siguen como estaban', () => {
    for (const n of ['marcha-paro', 'inversion-giro', 'estrella-triangulo']) {
      const e = leer(n)
      for (const h of e.hojas) {
        for (const [id, pts] of rutasAutomaticas(e, h.id)) {
          const cx = e.conexiones.find((c) => c.id === id)!
          const a = posicionBorne(e, e.elementos.find((x) => x.id === cx.desde.elemento)!, cx.desde.borne)!
          const b = posicionBorne(e, e.elementos.find((x) => x.id === cx.hasta.elemento)!, cx.hasta.borne)!
          expect(pts, `${n} ${id}`).toEqual(recorrido(a, b))
        }
      }
    }
  })

  it('un cable directo de L a N no se monta sobre la columna del circuito', () => {
    const e = leer('marcha-paro')
    const fase = e.elementos.find((x) => x.parte === 'fase')!
    const neutro = e.elementos.find((x) => x.parte === 'neutro')!
    e.conexiones.push({ id: 'malo', hoja: 'mando', desde: { elemento: fase.id, borne: 'L' }, hasta: { elemento: neutro.id, borne: 'N' } })
    const pts = rutasAutomaticas(e, 'mando').get('malo')!
    expect(pts.length).toBeGreaterThan(2)
    // El tramo largo va por una columna distinta de la del circuito.
    expect(pts.some((p) => p[0] !== fase.x)).toBe(true)
  })

  it('al mover H1, el cable de A1 a X1 no atraviesa la bobina de KM1', () => {
    const e0 = leer('marcha-paro')
    const h1 = e0.elementos.find((x) => x.componente === 'H1')!
    const e = moverElemento(e0, h1.id, h1.x + 2, h1.y + 2)
    const cx = e.conexiones.find((c) => [c.desde.elemento, c.hasta.elemento].includes(h1.id) && [c.desde.borne, c.hasta.borne].includes('X1'))!
    const pts = rutasAutomaticas(e, 'mando').get(cx.id)!
    const bobina = e.elementos.find((x) => x.parte === 'bobina' && x.componente === 'KM1')!
    // Ningún tramo vertical pasa por la columna de la bobina dentro de su altura.
    const dentro = pts.slice(0, -1).some((p, i) => {
      const q = pts[i + 1]
      return p[0] === q[0] && Math.abs(p[0] - bobina.x) < 1.5 && Math.min(Math.max(p[1], q[1]), bobina.y + 4) - Math.max(Math.min(p[1], q[1]), bobina.y) > 0
    })
    expect(dentro).toBe(false)
  })
})
