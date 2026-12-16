import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, simular, type Entradas } from './motor'
import { explicarSimulacion, revisarEsquema } from './diagnostico'

const esq = leerEsquema(readFileSync(new URL('../../ejemplos/inversion-giro.esq.json', import.meta.url), 'utf8'))
const con = (cambios: Partial<Entradas>): Entradas => ({ ...ENTRADAS_INICIALES, ...cambios })

describe('inversión de giro', () => {
  it('el esquema no tiene avisos', () => {
    expect(revisarEsquema(esq)).toEqual([])
  })

  it('S1 gira a derechas y S2 a izquierdas, siempre parando antes', () => {
    let r = simular(esq, con({ pulsados: new Set(['S1']) }), MEMORIA_INICIAL, 0)
    expect(r.motores.get('M1')).toMatchObject({ gira: true, sentido: 1 })
    r = simular(esq, ENTRADAS_INICIALES, r.memoria, 1)
    expect(r.accionados.has('KM1')).toBe(true)
    expect(r.cargasExcitadas.has('m_H1')).toBe(true)

    // S2 con KM1 activado: el enclavamiento lo impide
    r = simular(esq, con({ pulsados: new Set(['S2']) }), r.memoria, 2)
    expect(r.accionados.has('KM2')).toBe(false)
    expect(r.cortocircuitos).toEqual([])
    expect(explicarSimulacion(esq, con({ pulsados: new Set(['S2']) }), r).find((x) => x.componente === 'KM2')?.texto).toContain(
      '-KM1 (21-22) está abierto porque -KM1 está activado',
    )

    r = simular(esq, con({ pulsados: new Set(['S0']) }), r.memoria, 3)
    r = simular(esq, con({ pulsados: new Set(['S2']) }), r.memoria, 4)
    expect(r.motores.get('M1')).toMatchObject({ gira: true, sentido: -1 })
    expect(r.cargasExcitadas.has('m_H2')).toBe(true)
  })

  it('pulsar S1 y S2 a la vez no provoca cortocircuito', () => {
    const r = simular(esq, con({ pulsados: new Set(['S1', 'S2']) }), MEMORIA_INICIAL, 0)
    expect(r.cortocircuitos).toEqual([])
  })

  it('sin enclavamiento, activar los dos es un cortocircuito entre fases', () => {
    const e = structuredClone(esq)
    // puentear los dos NC del enclavamiento
    for (const id of ['m_KM2nc_KM1', 'm_KM1nc_KM2']) e.conexiones.push({ id: `x${id}`, hoja: 'mando', desde: { elemento: id, borne: '21' }, hasta: { elemento: id, borne: '22' } })
    const r = simular(e, con({ pulsados: new Set(['S1', 'S2']) }), MEMORIA_INICIAL, 0)
    expect(r.cortocircuitos.some((c) => c.hoja === 'potencia')).toBe(true)
  })
})
