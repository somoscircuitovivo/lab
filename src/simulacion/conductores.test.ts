import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { leerEsquema } from '../modelo/esquema'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, simular } from './motor'
import { identificarConductores } from './conductores'

const cargar = (f: string) => leerEsquema(readFileSync(new URL(`../../ejemplos/${f}`, import.meta.url), 'utf8'))
const enReposo = (esq: ReturnType<typeof cargar>) => identificarConductores(esq, ENTRADAS_INICIALES, simular(esq, ENTRADAS_INICIALES, MEMORIA_INICIAL, 0).accionados)

describe('identificación de conductores', () => {
  it('marcha-paro: el mando es fase hasta la bobina y neutro después; la potencia sigue L1 L2 L3 hasta el motor', () => {
    const esq = cargar('marcha-paro.esq.json')
    const c = enReposo(esq)
    const de = (el: string, b: string) => c.get(esq.conexiones.find((x) => (x.desde.elemento === el && x.desde.borne === b) || (x.hasta.elemento === el && x.hasta.borne === b))!.id)
    expect(de('m_S1', '4')).toBe('L') // tras un contacto abierto sigue siendo la fase
    expect(de('m_KM1b', 'A2')).toBe('N')
    expect(de('p_M1', 'U')).toBe('L1')
    expect(de('p_M1', 'V')).toBe('L2')
    expect(de('p_M1', 'W')).toBe('L3')
  })

  it('inversión de giro: U y W del motor pueden ser L1 o L3, V es siempre L2', () => {
    const esq = cargar('inversion-giro.esq.json')
    const c = enReposo(esq)
    const de = (b: string) => c.get(esq.conexiones.find((x) => x.hasta.elemento === 'p_M1' && x.hasta.borne === b)!.id)
    expect(de('U')).toBe(null)
    expect(de('V')).toBe('L2')
    expect(de('W')).toBe(null)
  })
})
