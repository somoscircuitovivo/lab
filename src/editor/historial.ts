// Deshacer y rehacer: guarda los estados anteriores del esquema.
// SPDX-License-Identifier: GPL-3.0-or-later

import { useCallback, useState } from 'react'

export const LIMITE_HISTORIAL = 100

export interface Historial<T> {
  pasado: T[]
  presente: T
  futuro: T[]
  /** Grupo del último cambio: los cambios seguidos del mismo grupo (escribir un texto) cuentan como uno. */
  grupo?: string
}

export function cambiar<T>(h: Historial<T>, nuevo: T, grupo?: string): Historial<T> {
  if (nuevo === h.presente) return h
  if (grupo && grupo === h.grupo) return { ...h, presente: nuevo, futuro: [] }
  return { pasado: [...h.pasado, h.presente].slice(-LIMITE_HISTORIAL), presente: nuevo, futuro: [], grupo }
}

export function deshacer<T>(h: Historial<T>): Historial<T> {
  if (!h.pasado.length) return h
  return { pasado: h.pasado.slice(0, -1), presente: h.pasado[h.pasado.length - 1], futuro: [h.presente, ...h.futuro] }
}

export function rehacer<T>(h: Historial<T>): Historial<T> {
  if (!h.futuro.length) return h
  return { pasado: [...h.pasado, h.presente], presente: h.futuro[0], futuro: h.futuro.slice(1) }
}

/** Como useState, pero con deshacer y rehacer. */
export function useHistorial<T>(inicial: () => T) {
  const [h, setH] = useState<Historial<T>>(() => ({ pasado: [], presente: inicial(), futuro: [] }))
  const set = useCallback((valor: T | ((anterior: T) => T), grupo?: string) => {
    setH((h) => cambiar(h, typeof valor === 'function' ? (valor as (a: T) => T)(h.presente) : valor, grupo))
  }, [])
  return {
    valor: h.presente,
    set,
    deshacer: useCallback(() => setH(deshacer), []),
    rehacer: useCallback(() => setH(rehacer), []),
    puedeDeshacer: h.pasado.length > 0,
    puedeRehacer: h.futuro.length > 0,
  }
}
