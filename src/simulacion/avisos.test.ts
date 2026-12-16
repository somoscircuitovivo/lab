// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { conectar } from '../editor/acciones'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, simular } from './motor'
import { puentesNeutroTierra } from './avisos'

const leer = (n: string) => leerEsquema(readFileSync(new URL(`../../ejemplos/${n}.esq.json`, import.meta.url), 'utf8'))

describe('puente entre neutro y tierra', () => {
  it('no avisa en los ejemplos', () => {
    for (const n of ['marcha-paro', 'inversion-giro', 'estrella-triangulo']) {
      expect(puentesNeutroTierra(leer(n), ENTRADAS_INICIALES, new Set())).toEqual([])
    }
  })
  it('avisa, sin contarlo como cortocircuito, si se une N con PE', () => {
    // Una tierra de la alimentación en la hoja de mando, unida al neutro.
    const base = leer('marcha-paro')
    const conPE = { ...base, elementos: [...base.elementos, { id: 'm_PE', componente: 'ALM', parte: 'tierra' as const, hoja: 'mando', x: 8, y: 27 }] }
    const esq = conectar(conPE, 'mando', { elemento: 'm_N', borne: 'N' }, { elemento: 'm_PE', borne: 'PE' })
    expect(puentesNeutroTierra(esq, ENTRADAS_INICIALES, new Set()).length).toBe(1)
    expect(simular(esq, ENTRADAS_INICIALES, MEMORIA_INICIAL, 0).cortocircuitos).toEqual([])
  })
})
