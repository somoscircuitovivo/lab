// Geometría de los símbolos: dónde está cada borne, en celdas de rejilla, respecto al origen del elemento.
// SPDX-License-Identifier: GPL-3.0-or-later

import { bornesDeElemento, type Elemento, type Esquema, type Parte } from '../modelo/esquema'

/** Tamaño de una celda de rejilla en píxeles. */
export const CELDA = 20

/** Altura (en celdas) de los símbolos de dos bornes. */
export const ALTO = 4

/** Fila (en celdas) de los bornes inferiores del motor de 6 bornes. */
export const ALTO_MOTOR_6 = 7

export interface Caja {
  x: number
  y: number
  ancho: number
  alto: number
}

/** Posición relativa (celdas) de cada borne, en el orden de bornesDeElemento. */
export function posicionesBornes(parte: Parte, n: number): [number, number][] {
  switch (parte) {
    case 'fase':
    case 'neutro':
    case 'tierra':
      return [[0, 0]]
    case 'red':
      return Array.from({ length: n }, (_, i) => [i * 2, 0] as [number, number])
    case 'motor':
      // Motor de 6 bornes: U1 V1 W1 arriba y W2 U2 V2 abajo, como en la placa de bornes.
      return Array.from({ length: n }, (_, i) => [(i % 3) * 2, i < 3 ? 0 : ALTO_MOTOR_6] as [number, number])
    case 'polos':
    case 'contacto_principal': {
      const r: [number, number][] = []
      for (let i = 0; i < n / 2; i++) r.push([i * 2, 0], [i * 2, ALTO])
      return r
    }
    default:
      return [
        [0, 0],
        [0, ALTO],
      ]
  }
}

/** Caja que ocupa el dibujo del elemento, en celdas relativas, para seleccionar y arrastrar. */
export function cajaRelativa(parte: Parte, nBornes = 0): Caja {
  switch (parte) {
    case 'fase':
      return { x: -1, y: -2, ancho: 2, alto: 2 }
    case 'neutro':
      return { x: -1, y: 0, ancho: 2, alto: 2 }
    case 'red':
      return { x: -1, y: -2, ancho: nBornes ? (nBornes - 1) * 2 + 2 : 6, alto: 2 }
    case 'tierra':
      return { x: -1, y: -2, ancho: 2, alto: 4 }
    case 'motor':
      return { x: -1, y: 0, ancho: 6, alto: nBornes === 6 ? ALTO_MOTOR_6 : 5 }
    case 'polos':
    case 'contacto_principal':
      return { x: -1.5, y: 0, ancho: nBornes ? (nBornes / 2 - 1) * 2 + 3 : 7, alto: ALTO }
    default:
      return { x: -1.5, y: 0, ancho: 3, alto: ALTO }
  }
}

/** Posición absoluta (celdas) de un borne de un elemento. */
export function posicionBorne(esq: Esquema, el: Elemento, borne: string): [number, number] | null {
  const bornes = bornesDeElemento(esq, el)
  const i = bornes.indexOf(borne)
  if (i < 0) return null
  const [dx, dy] = posicionesBornes(el.parte, bornes.length)[i]
  return [el.x + dx, el.y + dy]
}

/** Partes que en unifilar se dibujan con una sola línea por fila de bornes. */
export function esMultipolar(parte: Parte): boolean {
  return parte === 'red' || parte === 'polos' || parte === 'contacto_principal' || parte === 'motor'
}

/**
 * Punto (celdas absolutas) al que llega un cable en la vista unifilar: en los aparatos multipolares,
 * todos los bornes de una misma fila se juntan en la columna del primer polo.
 */
export function posicionUnifilar(esq: Esquema, el: Elemento, borne: string): [number, number] | null {
  const p = posicionBorne(esq, el, borne)
  if (!p || !esMultipolar(el.parte)) return p
  return [el.x, p[1]]
}
