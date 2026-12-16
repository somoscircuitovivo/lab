import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, simular, type Entradas } from './motor'

const esq = leerEsquema(readFileSync(new URL('../../ejemplos/marcha-paro.esq.json', import.meta.url), 'utf8'))
const con = (cambios: Partial<Entradas>): Entradas => ({ ...ENTRADAS_INICIALES, ...cambios })

describe('marcha-paro', () => {
  it('en reposo no hay nada excitado', () => {
    const r = simular(esq, ENTRADAS_INICIALES, MEMORIA_INICIAL, 0)
    expect(r.accionados.size).toBe(0)
    expect(r.motores.get('M1')?.gira).toBe(false)
    expect(r.cortocircuitos).toEqual([])
  })

  it('S1 arranca, la realimentación mantiene, S0 para', () => {
    let r = simular(esq, con({ pulsados: new Set(['S1']) }), MEMORIA_INICIAL, 0)
    expect(r.accionados.has('KM1')).toBe(true)
    expect(r.cargasExcitadas.has('m_H1')).toBe(true)
    expect(r.motores.get('M1')).toMatchObject({ gira: true, sentido: 1 })

    r = simular(esq, ENTRADAS_INICIALES, r.memoria, 1)
    expect(r.accionados.has('KM1')).toBe(true)

    r = simular(esq, con({ pulsados: new Set(['S0']) }), r.memoria, 2)
    expect(r.accionados.has('KM1')).toBe(false)
    r = simular(esq, ENTRADAS_INICIALES, r.memoria, 3)
    expect(r.accionados.has('KM1')).toBe(false)
  })

  it('el disparo del térmico para el motor', () => {
    let r = simular(esq, con({ pulsados: new Set(['S1']) }), MEMORIA_INICIAL, 0)
    r = simular(esq, con({ termicosDisparados: new Set(['F1']) }), r.memoria, 1)
    expect(r.accionados.has('KM1')).toBe(false)
    expect(r.motores.get('M1')?.gira).toBe(false)
  })

  it('sin magnetotérmico el motor no recibe fases', () => {
    let r = simular(esq, con({ pulsados: new Set(['S1']), magnetotermicosAbiertos: new Set(['Q1']) }), MEMORIA_INICIAL, 0)
    expect(r.accionados.has('KM1')).toBe(true)
    expect(r.motores.get('M1')).toMatchObject({ gira: false, sinFase: ['U', 'V', 'W'] })
  })

  it('detecta un cortocircuito si se puentea la bobina', () => {
    const corto = structuredClone(esq)
    corto.conexiones.push({ id: 'x', hoja: 'mando', desde: { elemento: 'm_KM1b', borne: 'A1' }, hasta: { elemento: 'm_KM1b', borne: 'A2' } })
    const r = simular(corto, con({ pulsados: new Set(['S1']) }), MEMORIA_INICIAL, 0)
    expect(r.cortocircuitos.length).toBe(1)
  })
})
