import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema, VERSION_FORMATO } from '../modelo/esquema'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, simular, type Entradas } from './motor'
import { explicarSimulacion, revisarEsquema } from './diagnostico'

const esq = leerEsquema(readFileSync(new URL('../../ejemplos/estrella-triangulo.esq.json', import.meta.url), 'utf8'))
const con = (cambios: Partial<Entradas>): Entradas => ({ ...ENTRADAS_INICIALES, ...cambios })

describe('arranque estrella-triángulo', () => {
  it('el esquema no tiene avisos', () => {
    expect(revisarEsquema(esq)).toEqual([])
  })

  it('arranca en estrella y a los 5 s pasa a triángulo', () => {
    let r = simular(esq, con({ pulsados: new Set(['S1']) }), MEMORIA_INICIAL, 0)
    expect([...r.accionados].sort()).toEqual(['KM1', 'KM2'])
    expect(r.motores.get('M1')).toMatchObject({ gira: true, sentido: 1, conexion: 'estrella' })

    r = simular(esq, ENTRADAS_INICIALES, r.memoria, 3)
    expect(r.motores.get('M1')?.conexion).toBe('estrella')

    r = simular(esq, ENTRADAS_INICIALES, r.memoria, 5)
    expect(r.accionados.has('KM2')).toBe(false)
    expect(r.accionados.has('KM3')).toBe(true)
    expect(r.motores.get('M1')).toMatchObject({ gira: true, sentido: 1, conexion: 'triangulo' })
    expect(r.cortocircuitos).toEqual([])
    expect(r.oscila).toBe(false)

    r = simular(esq, con({ pulsados: new Set(['S0']) }), r.memoria, 6)
    expect(r.accionados.size).toBe(0)
    expect(r.motores.get('M1')?.gira).toBe(false)
  })

  it('si la estrella y el triángulo coinciden hay cortocircuito', () => {
    const e = structuredClone(esq)
    // sin el enclavamiento y sin el NC del temporizador, KM2 y KM3 se activan a la vez al cumplir el tiempo
    for (const id of ['m_KM2nc', 'm_KM3nc', 'm_KT1nc']) {
      const [a, b] = id === 'm_KT1nc' ? ['15', '16'] : ['21', '22']
      e.conexiones.push({ id: `x${id}`, hoja: 'mando', desde: { elemento: id, borne: a }, hasta: { elemento: id, borne: b } })
    }
    let r = simular(e, con({ pulsados: new Set(['S1']) }), MEMORIA_INICIAL, 0)
    r = simular(e, ENTRADAS_INICIALES, r.memoria, 5)
    expect(r.cortocircuitos.some((c) => c.hoja === 'potencia')).toBe(true)
  })

  it('sin estrella ni triángulo explica qué falta', () => {
    const e = structuredClone(esq)
    e.elementos = e.elementos.filter((x) => x.id !== 'm_KM2b')
    e.conexiones = e.conexiones.filter((c) => c.desde.elemento !== 'm_KM2b' && c.hasta.elemento !== 'm_KM2b')
    const ent = con({ pulsados: new Set(['S1']) })
    const r = simular(e, ent, MEMORIA_INICIAL, 0)
    const t = explicarSimulacion(e, ent, r).find((x) => x.componente === 'M1')!.texto
    expect(t).toContain('no cierran los devanados')
    expect(t).toContain('Para la estrella tienen que unirse: Los contactos principales de -KM2 están abiertos')
  })

  it('un esquema de la versión 1 se abre y pasa a la actual', () => {
    const v1 = JSON.parse(readFileSync(new URL('../../ejemplos/marcha-paro.esq.json', import.meta.url), 'utf8'))
    v1.version = 1
    expect(leerEsquema(JSON.stringify(v1)).version).toBe(VERSION_FORMATO)
  })
})
