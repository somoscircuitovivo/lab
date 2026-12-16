// Pruebas del camino del cortocircuito (lo que se marca en rojo).
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, rearmar, simular } from './motor'

const leer = (n: string) => leerEsquema(readFileSync(new URL(`../../ejemplos/${n}.esq.json`, import.meta.url), 'utf8'))

describe('camino del cortocircuito', () => {
  it('un cable directo de fase a neutro: se marca ese cable y la alimentación', () => {
    const e = leer('marcha-paro')
    const fase = e.elementos.find((x) => x.parte === 'fase')!
    const neutro = e.elementos.find((x) => x.parte === 'neutro')!
    e.conexiones.push({ id: 'malo', hoja: 'mando', desde: { elemento: fase.id, borne: 'L' }, hasta: { elemento: neutro.id, borne: 'N' } })
    const r = simular(e, ENTRADAS_INICIALES, MEMORIA_INICIAL, 0)
    expect(r.cortocircuitos).toHaveLength(1)
    expect(r.cortocircuitos[0].conexiones).toEqual(['malo'])
    expect(r.cortocircuitos[0].elementos.sort()).toEqual([fase.id, neutro.id].sort())
  })

  it('sin enclavamiento en la inversión: se marcan los dos contactores de potencia', () => {
    const e = leer('inversion-giro')
    for (const id of ['m_KM2nc_KM1', 'm_KM1nc_KM2']) e.conexiones.push({ id: `x${id}`, hoja: 'mando', desde: { elemento: id, borne: '21' }, hasta: { elemento: id, borne: '22' } })
    const r = simular(e, { ...ENTRADAS_INICIALES, pulsados: new Set(['S1', 'S2']) }, MEMORIA_INICIAL, 0)
    const corto = r.cortocircuitos.find((c) => c.hoja === 'potencia')!
    const comps = new Set(corto.elementos.map((id) => e.elementos.find((x) => x.id === id)!.componente))
    expect(comps.has('KM1')).toBe(true)
    expect(comps.has('KM2')).toBe(true)
    expect(comps.has('M1')).toBe(false)
    expect(corto.conexiones.length).toBeGreaterThan(0)
  })

  it('sin cortocircuito no se marca nada', () => {
    const r = simular(leer('estrella-triangulo'), ENTRADAS_INICIALES, MEMORIA_INICIAL, 0)
    expect(r.cortocircuitos).toEqual([])
  })
})

describe('las protecciones saltan con un cortocircuito al simular', () => {
  const conCorto = () => {
    const e = leer('marcha-paro')
    const km = e.elementos.find((x) => x.hoja === 'potencia' && x.parte === 'contacto_principal')!
    e.conexiones.push({ id: 'malo', hoja: 'potencia', desde: { elemento: km.id, borne: '2' }, hasta: { elemento: km.id, borne: '4' } })
    return e
  }
  const s1 = { ...ENTRADAS_INICIALES, pulsados: new Set(['S1']) }

  it('al pulsar S1 dispara Q1, el motor se para y el aviso sigue marcando el camino', () => {
    const r = simular(conCorto(), s1, MEMORIA_INICIAL, 0, true)
    expect(r.memoria.disparadas?.has('Q1')).toBe(true)
    expect(r.motores.get('M1')?.gira).toBe(false)
    expect(r.conexionesConTension.has('malo')).toBe(false)
    const c = r.cortocircuitos.find((x) => x.disparo === 'Q1')!
    expect(c.conexiones).toContain('malo')
  })

  it('Q1 sigue disparado en los pasos siguientes y al rearmarlo vuelve a saltar si el corto sigue', () => {
    const e = conCorto()
    let r = simular(e, s1, MEMORIA_INICIAL, 0, true)
    r = simular(e, ENTRADAS_INICIALES, r.memoria, 1, true)
    expect(r.memoria.disparadas?.has('Q1')).toBe(true)
    r = simular(e, s1, rearmar(r.memoria, 'Q1'), 2, true)
    expect(r.memoria.disparadas?.has('Q1')).toBe(true)
  })

  it('al editar no dispara nada: solo se avisa', () => {
    const r = simular(conCorto(), s1, MEMORIA_INICIAL, 0)
    expect(r.memoria.disparadas).toBeUndefined()
    expect(r.cortocircuitos).toHaveLength(1)
  })
})
