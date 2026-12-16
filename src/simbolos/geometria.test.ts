// Pruebas de la geometría de la vista unifilar.
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { posicionBorne, posicionUnifilar } from './geometria'

const esq = leerEsquema(readFileSync(new URL('../../ejemplos/estrella-triangulo.esq.json', import.meta.url), 'utf8'))

describe('vista unifilar', () => {
  it('junta los bornes de una fila de un aparato multipolar en la columna del primer polo', () => {
    for (const el of esq.elementos.filter((e) => e.parte === 'polos' || e.parte === 'contacto_principal' || e.parte === 'motor')) {
      const comp = esq.componentes.find((c) => c.id === el.componente)!
      const filas = new Set<string>()
      for (const b of esq.conexiones.flatMap((c) => [c.desde, c.hasta]).filter((x) => x.elemento === el.id)) {
        const p = posicionUnifilar(esq, el, b.borne)!
        expect(p[0], `${comp.id} ${b.borne}`).toBe(el.x)
        expect(p[1]).toBe(posicionBorne(esq, el, b.borne)![1])
        filas.add(p.join(','))
      }
      // Como mucho dos filas: entrada y salida.
      expect(filas.size).toBeLessThanOrEqual(2)
    }
  })

  it('deja igual los aparatos de un solo polo', () => {
    const el = esq.elementos.find((e) => e.parte === 'bobina')!
    expect(posicionUnifilar(esq, el, 'A1')).toEqual(posicionBorne(esq, el, 'A1'))
  })
})
