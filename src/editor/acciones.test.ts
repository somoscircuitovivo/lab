// Pruebas de operaciones de edición.
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import marchaParo from '../../ejemplos/marcha-paro.esq.json?raw'
import { leerEsquema } from '../modelo/esquema'
import { conectar, motivoSinCable, nombreFichero } from './acciones'

describe('nombre del fichero al guardar', () => {
  it('quita tildes y símbolos para que el navegador respete el nombre', () => {
    expect(nombreFichero('Marcha-paro de un motor trifásico')).toBe('Marcha-paro de un motor trifasico')
    expect(nombreFichero('Señalización: ¿piloto?')).toBe('Senalizacion piloto')
    expect(nombreFichero('¿¡!?')).toBe('esquema')
  })
})

describe('motivoSinCable', () => {
  const esq = leerEsquema(marchaParo)
  const c = esq.conexiones[0]
  it('explica por qué no se une un borne consigo mismo', () => {
    expect(motivoSinCable(esq, c.desde, c.desde)).toMatch(/mismo borne/)
  })
  it('explica por qué no se repite un cable', () => {
    expect(motivoSinCable(esq, c.hasta, c.desde)).toMatch(/ya están unidos/)
    expect(conectar(esq, c.hoja, c.desde, c.hasta)).toBe(esq)
  })
  it('deja tender un cable nuevo', () => {
    const otro = esq.conexiones.find((x) => x.desde.elemento !== c.desde.elemento && x.hasta.elemento !== c.desde.elemento)!
    expect(motivoSinCable(esq, c.desde, otro.hasta)).toBeNull()
  })
})
