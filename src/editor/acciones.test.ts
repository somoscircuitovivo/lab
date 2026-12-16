// Pruebas de operaciones de edición.
// SPDX-License-Identifier: GPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { nombreFichero } from './acciones'

describe('nombre del fichero al guardar', () => {
  it('quita tildes y símbolos para que el navegador respete el nombre', () => {
    expect(nombreFichero('Marcha-paro de un motor trifásico')).toBe('Marcha-paro de un motor trifasico')
    expect(nombreFichero('Señalización: ¿piloto?')).toBe('Senalizacion piloto')
    expect(nombreFichero('¿¡!?')).toBe('esquema')
  })
})
