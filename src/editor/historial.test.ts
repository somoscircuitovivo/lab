// Pruebas de deshacer y rehacer.
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { cambiar, deshacer, LIMITE_HISTORIAL, rehacer, type Historial } from './historial'

const vacio = (v: number): Historial<number> => ({ pasado: [], presente: v, futuro: [] })

describe('historial', () => {
  it('deshace y rehace en orden', () => {
    let h = cambiar(cambiar(vacio(0), 1), 2)
    h = deshacer(h)
    expect(h.presente).toBe(1)
    h = deshacer(h)
    expect(h.presente).toBe(0)
    expect(deshacer(h)).toBe(h)
    h = rehacer(rehacer(h))
    expect(h.presente).toBe(2)
  })

  it('un cambio nuevo borra lo que se podía rehacer', () => {
    const h = cambiar(deshacer(cambiar(vacio(0), 1)), 5)
    expect(h.futuro).toEqual([])
    expect(h.pasado).toEqual([0])
  })

  it('escribir un texto letra a letra se deshace de una vez', () => {
    let h = cambiar(vacio(0), 1, 'titulo')
    h = cambiar(h, 2, 'titulo')
    h = cambiar(h, 3, 'titulo')
    expect(deshacer(h).presente).toBe(0)
  })

  it('no guarda más de LIMITE_HISTORIAL pasos', () => {
    let h = vacio(0)
    for (let i = 1; i <= LIMITE_HISTORIAL + 20; i++) h = cambiar(h, i)
    expect(h.pasado.length).toBe(LIMITE_HISTORIAL)
  })
})
