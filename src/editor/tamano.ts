// SPDX-License-Identifier: GPL-3.0-or-later
import type { Esquema } from '../modelo/esquema'
import { CELDA } from '../simbolos/geometria'

/** Tamaño de la hoja en celdas: lo que ocupan sus elementos más un margen, con un mínimo. */
export function tamanoHoja(esquema: Esquema, hoja: string): [number, number] {
  const elementos = esquema.elementos.filter((e) => e.hoja === hoja)
  return [Math.max(40, ...elementos.map((e) => e.x + 10)), Math.max(32, ...elementos.map((e) => e.y + 10))]
}

/**
 * Zoom con el que la hoja entera cabe a lo ancho en un panel de `ancho` píxeles.
 * Se redondea hacia abajo a pasos de 5 % y nunca amplía por encima del 100 %.
 */
export function zoomEncajado(esquema: Esquema, hoja: string, ancho: number, min = 0.4): number {
  const [celdas] = tamanoHoja(esquema, hoja)
  const z = Math.floor((ancho / (celdas * CELDA)) * 20) / 20
  return Math.min(1, Math.max(min, z))
}
