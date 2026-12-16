import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema, validarEsquema, type Esquema } from '../modelo/esquema'
import { colocarPlantilla, conectar, esquemaVacio, PLANTILLAS } from '../editor/acciones'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, simular } from './motor'
import { identificarConductores } from './conductores'
import { revisarEsquema } from './diagnostico'

const marchaParo = leerEsquema(readFileSync(new URL('../../ejemplos/marcha-paro.esq.json', import.meta.url), 'utf8'))
const plantilla = (nombre: string) => PLANTILLAS.find((p) => p.nombre === nombre)!

describe('conductor de protección (PE)', () => {
  it('el cable de tierra del motor se identifica como PE', () => {
    const c = identificarConductores(marchaParo, ENTRADAS_INICIALES, new Set())
    const pe = marchaParo.conexiones.find((x) => x.hasta.elemento === 'p_M1_PE')!
    expect(c.get(pe.id)).toBe('PE')
  })

  it('una fase tocando PE es una derivación a tierra', () => {
    const e = structuredClone(marchaParo)
    e.conexiones.push({ id: 'x', hoja: 'potencia', desde: { elemento: 'p_M1', borne: 'U' }, hasta: { elemento: 'p_M1_PE', borne: 'PE' } })
    const r = simular(e, { ...ENTRADAS_INICIALES, pulsados: new Set(['S1']) }, MEMORIA_INICIAL, 0)
    expect(r.cortocircuitos.map((c) => c.descripcion)).toContain('Derivación a tierra entre L1 y PE')
  })

  it('aconseja conectar la tierra de un motor que no la tiene', () => {
    const e = structuredClone(marchaParo)
    e.elementos = e.elementos.filter((x) => x.id !== 'p_M1_PE')
    e.conexiones = e.conexiones.filter((x) => x.hasta.elemento !== 'p_M1_PE')
    expect(revisarEsquema(e).some((a) => a.texto.startsWith('-M1 no tiene conductor de protección'))).toBe(true)
  })
})

describe('elementos multipolares', () => {
  /** Red con neutro → magnetotérmico 4P → fusibles tripolares, todo cableado polo a polo. */
  function montaje(): { esq: Esquema; red: string; q: string; f: string } {
    let esq = esquemaVacio()
    const r1 = colocarPlantilla(esq, plantilla('Red trifásica con neutro'), 4, 2)
    const r2 = colocarPlantilla(r1.esquema, plantilla('Magnetotérmico 4P (3P+N)'), 4, 5)
    const r3 = colocarPlantilla(r2.esquema, plantilla('Fusibles tripolares'), 4, 11)
    esq = r3.esquema
    for (const [a, b] of [['L1', '1'], ['L2', '3'], ['L3', '5'], ['N', '7']] as const) esq = conectar(esq, 'potencia', { elemento: r1.elemento, borne: a }, { elemento: r2.elemento, borne: b })
    for (const [a, b] of [['2', '1'], ['4', '3'], ['6', '5']] as const) esq = conectar(esq, 'potencia', { elemento: r2.elemento, borne: a }, { elemento: r3.elemento, borne: b })
    return { esq, red: r1.elemento, q: r2.elemento, f: r3.elemento }
  }

  it('el montaje es válido y lleva cada conductor por su polo', () => {
    const { esq, q } = montaje()
    expect(validarEsquema(esq)).toEqual([])
    const c = identificarConductores(esq, ENTRADAS_INICIALES, new Set())
    const hacia = (borne: string) => c.get(esq.conexiones.find((x) => x.hasta.elemento === q && x.hasta.borne === borne)!.id)
    expect(hacia('7')).toBe('N')
    const salida = esq.conexiones.filter((x) => x.desde.elemento === q).map((x) => c.get(x.id))
    expect(salida).toEqual(['L1', 'L2', 'L3'])
  })

  it('al abrir el magnetotérmico 4P se cortan las tres fases', () => {
    const { esq, f } = montaje()
    const r = simular(esq, { ...ENTRADAS_INICIALES, magnetotermicosAbiertos: new Set([esq.elementos.find((e) => e.parte === 'polos' && e.componente.startsWith('Q'))!.componente]) }, MEMORIA_INICIAL, 0)
    const aFusibles = esq.conexiones.filter((x) => x.hasta.elemento === f)
    expect(aFusibles.every((x) => !r.conexionesConTension.has(x.id))).toBe(true)
  })
})
