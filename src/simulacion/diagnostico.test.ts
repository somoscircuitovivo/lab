import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, simular, type Entradas } from './motor'
import { explicarCortocircuito, explicarSimulacion, revisarEsquema } from './diagnostico'

const esq = leerEsquema(readFileSync(new URL('../../ejemplos/marcha-paro.esq.json', import.meta.url), 'utf8'))
const con = (cambios: Partial<Entradas>): Entradas => ({ ...ENTRADAS_INICIALES, ...cambios })
const explicar = (e: typeof esq, ent: Entradas) => explicarSimulacion(e, ent, simular(e, ent, MEMORIA_INICIAL, 0))

describe('revisión del esquema', () => {
  it('el ejemplo marcha-paro no tiene avisos', () => {
    expect(revisarEsquema(esq)).toEqual([])
  })

  it('avisa de un borne sin cable', () => {
    const e = structuredClone(esq)
    e.conexiones = e.conexiones.filter((c) => !(c.desde.elemento === 'm_KM1a' || c.hasta.elemento === 'm_KM1a') || !(c.desde.borne === '14' || c.hasta.borne === '14'))
    const t = revisarEsquema(e).map((a) => a.texto)
    expect(t).toContain('-KM1 (contacto NA): el borne 14 no está conectado.')
  })

  it('avisa si el térmico no tiene su 95-96 en el mando', () => {
    const e = structuredClone(esq)
    e.elementos = e.elementos.filter((x) => x.id !== 'm_F1')
    e.conexiones = e.conexiones.filter((c) => c.desde.elemento !== 'm_F1' && c.hasta.elemento !== 'm_F1')
    expect(revisarEsquema(e).some((a) => a.texto.startsWith('-F1 protege el motor'))).toBe(true)
  })

  it('avisa de contactos sin bobina', () => {
    const e = structuredClone(esq)
    e.elementos = e.elementos.filter((x) => x.id !== 'm_KM1b')
    e.conexiones = e.conexiones.filter((c) => c.desde.elemento !== 'm_KM1b' && c.hasta.elemento !== 'm_KM1b')
    expect(revisarEsquema(e).some((a) => a.texto.startsWith('-KM1 tiene contactos dibujados pero no tiene bobina'))).toBe(true)
  })
})

describe('por qué no funciona', () => {
  it('en reposo explica que falta pulsar S1', () => {
    const t = explicar(esq, ENTRADAS_INICIALES)
    const km1 = t.find((x) => x.componente === 'KM1')!.texto
    expect(km1).toContain('-KM1 en reposo')
    expect(km1).toContain('-S1 (3-4) está abierto: hay que pulsarlo.')
    const m1 = t.find((x) => x.componente === 'M1')!.texto
    expect(m1).toContain('Los contactos principales de -KM1 están abiertos porque su bobina no está activada.')
  })

  it('con el térmico disparado señala el 95-96', () => {
    const t = explicar(esq, con({ termicosDisparados: new Set(['F1']), pulsados: new Set(['S1']) }))
    expect(t.find((x) => x.componente === 'KM1')!.texto).toContain('-F1 (95-96) se ha abierto porque el relé térmico ha disparado.')
  })

  it('con el térmico disparado y sin pulsar S1, cuenta primero el térmico', () => {
    const km1 = explicar(esq, con({ termicosDisparados: new Set(['F1']) })).find((x) => x.componente === 'KM1')!.texto
    const termico = km1.indexOf('-F1 (95-96)')
    const s1 = km1.indexOf('-S1 (3-4)')
    expect(termico).toBeGreaterThan(-1)
    expect(s1).toBeGreaterThan(termico)
    expect(km1).toContain('Haz clic en -F1 para rearmarlo. Después:')
  })

  it('con el motor en marcha no explica nada', () => {
    expect(explicar(esq, con({ pulsados: new Set(['S1']) }))).toEqual([])
  })

  it('si falta un cable lo dice', () => {
    const e = structuredClone(esq)
    e.conexiones = e.conexiones.filter((c) => !(c.desde.elemento === 'm_KM1b' && c.desde.borne === 'A2') && !(c.hasta.elemento === 'm_KM1b' && c.hasta.borne === 'A2'))
    const t = explicar(e, con({ pulsados: new Set(['S1']) }))
    expect(t.find((x) => x.componente === 'KM1')!.texto).toContain('A2 no llega al neutro por ningún camino: falta un cable.')
  })

  it('explica el cortocircuito entre fases', () => {
    expect(explicarCortocircuito('Cortocircuito entre L1 y L2', 'Esquema de potencia')).toContain('dos fases se tocan')
  })
})
