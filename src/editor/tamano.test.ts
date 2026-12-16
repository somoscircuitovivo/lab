// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest'
import { leerEsquema } from '../modelo/esquema'
import ejemplo from '../../ejemplos/estrella-triangulo.esq.json?raw'
import { tamanoHoja, zoomEncajado } from './tamano'
import { CELDA } from '../simbolos/geometria'

const esq = leerEsquema(ejemplo)

describe('zoomEncajado', () => {
  it('hace que la hoja quepa a lo ancho del panel', () => {
    const [celdas] = tamanoHoja(esq, 'potencia')
    for (const ancho of [500, 640, 900]) {
      const z = zoomEncajado(esq, 'potencia', ancho)
      expect(celdas * CELDA * z).toBeLessThanOrEqual(ancho)
    }
  })
  it('no amplía por encima del 100 % ni baja del mínimo', () => {
    expect(zoomEncajado(esq, 'potencia', 5000)).toBe(1)
    expect(zoomEncajado(esq, 'potencia', 50)).toBe(0.4)
  })
})
