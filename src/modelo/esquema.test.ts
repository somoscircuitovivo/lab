import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { ErrorFichero, leerEsquema, validarEsquema } from './esquema'

const marchaParo = readFileSync(new URL('../../ejemplos/marcha-paro.esq.json', import.meta.url), 'utf8')

describe('formato .esq.json', () => {
  it('acepta el ejemplo de marcha-paro', () => {
    expect(validarEsquema(JSON.parse(marchaParo))).toEqual([])
    expect(leerEsquema(marchaParo).meta.titulo).toContain('Marcha-paro')
  })

  it('todos los ejemplos son válidos', () => {
    for (const f of readdirSync(new URL('../../ejemplos/', import.meta.url))) {
      if (!f.endsWith('.esq.json')) continue
      expect(validarEsquema(JSON.parse(readFileSync(new URL(`../../ejemplos/${f}`, import.meta.url), 'utf8'))), f).toEqual([])
    }
  })

  it('detecta bornes inexistentes y referencias rotas', () => {
    const e = JSON.parse(marchaParo)
    e.conexiones[0].hasta.borne = '7'
    e.elementos[0].componente = 'NOEXISTE'
    const errores = validarEsquema(e)
    expect(errores.some((m) => m.includes('"7"'))).toBe(true)
    expect(errores.some((m) => m.includes('NOEXISTE'))).toBe(true)
  })

  it('rechaza texto que no es JSON', () => {
    expect(() => leerEsquema('hola')).toThrow('JSON')
  })
})

describe('error al abrir un fichero', () => {
  const fallo = (texto: string) => {
    try {
      leerEsquema(texto)
    } catch (e) {
      return e as ErrorFichero
    }
    throw new Error('debería fallar')
  }
  it('da una frase sencilla y guarda el detalle técnico aparte', () => {
    const e = fallo('{"formato":"otro"}')
    expect(e).toBeInstanceOf(ErrorFichero)
    expect(e.resumen).toMatch(/no es un esquema de Circuito Vivo Lab/)
    expect(e.detalles.length).toBeGreaterThan(1)
  })
  it('reconoce un esquema de una versión más nueva', () => {
    const e = fallo(JSON.stringify({ formato: 'circuitovivo-esq', version: 99, meta: { titulo: 'x' }, hojas: [], componentes: [], elementos: [], conexiones: [] }))
    expect(e.resumen).toMatch(/versión más nueva/)
  })
  it('un fichero que no es JSON', () => {
    expect(fallo('hola').resumen).toMatch(/no es un esquema/)
  })
})
