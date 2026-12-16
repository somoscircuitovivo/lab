// Identificación de conductores: a qué fase, neutro o tierra pertenece cada cable, para colorearlo.
// SPDX-License-Identifier: GPL-3.0-or-later

import { bornesDeElemento, type Esquema } from '../modelo/esquema'
import { analizar, nodo, paresConductores, type Entradas } from './motor'

export type Conductor = 'L' | 'L1' | 'L2' | 'L3' | 'N' | 'PE'

/** Colores de los conductores según UNE-EN 60445: fases marrón, negro y gris; neutro azul; protección verde-amarillo. */
export const COLOR_CONDUCTOR: Record<Conductor, string> = {
  L: '#7b4a2a',
  L1: '#7b4a2a',
  L2: '#111111',
  L3: '#8a9099',
  N: '#1f6fd1',
  PE: '#2e9e44',
}

export const NOMBRE_CONDUCTOR: Record<Conductor, string> = {
  L: 'Fase (marrón)',
  L1: 'L1 (marrón)',
  L2: 'L2 (negro)',
  L3: 'L3 (gris)',
  N: 'Neutro (azul)',
  PE: 'Protección (verde-amarillo)',
}

const PASO = new Set(['fusible', 'polos', 'contacto_principal', 'contacto_na', 'contacto_nc'])

/**
 * Para cada cable, el conductor al que pertenece, o null si puede ser más de uno
 * (por ejemplo, la salida de una inversión de giro, que es L1 o L3 según el contactor).
 *
 * Se mira primero el estado actual: si el cable está unido ahora a una sola fuente, es esa.
 * Si no está unido a ninguna, se mira qué fuentes podrían llegarle cerrando contactos,
 * sin pasar por redes que ya tienen otra fuente.
 */
export function identificarConductores(esq: Esquema, ent: Entradas, accionados: ReadonlySet<string>): Map<string, Conductor | null> {
  const a = analizar(esq, ent, accionados)
  const tipos = new Map(esq.componentes.map((c) => [c.id, c.tipo]))
  const red = (el: string, b: string) => a.redes.buscar(nodo(el, b))

  // Aristas entre redes por contactos que ahora están abiertos
  const vecinos = new Map<string, Set<string>>()
  const unir = (x: string, y: string) => {
    if (x === y) return
    if (!vecinos.has(x)) vecinos.set(x, new Set())
    if (!vecinos.has(y)) vecinos.set(y, new Set())
    vecinos.get(x)!.add(y)
    vecinos.get(y)!.add(x)
  }
  for (const el of esq.elementos) {
    if (!PASO.has(el.parte)) continue
    const b = bornesDeElemento(esq, el)
    const cerrados = new Set(paresConductores(esq, el, tipos.get(el.componente)!, ent, accionados).map((p) => p.join('|')))
    for (let i = 0; i + 1 < b.length; i += 2) if (!cerrados.has(`${b[i]}|${b[i + 1]}`)) unir(red(el.id, b[i]), red(el.id, b[i + 1]))
  }

  const posibles = new Map<string, Set<Conductor>>()
  for (const [raiz, fuentes] of a.fuentes) {
    if (fuentes.size !== 1) continue
    const f = [...fuentes][0] as Conductor
    const vistos = new Set([raiz])
    const cola = [raiz]
    while (cola.length) {
      const r = cola.shift()!
      if (!posibles.has(r)) posibles.set(r, new Set())
      posibles.get(r)!.add(f)
      for (const v of vecinos.get(r) ?? []) {
        if (vistos.has(v) || a.fuentes.has(v)) continue
        vistos.add(v)
        cola.push(v)
      }
    }
  }

  const out = new Map<string, Conductor | null>()
  for (const cx of esq.conexiones) {
    const r = red(cx.desde.elemento, cx.desde.borne)
    const actuales = a.fuentes.get(r)
    if (actuales) {
      out.set(cx.id, actuales.size === 1 ? ([...actuales][0] as Conductor) : null)
      continue
    }
    const p = posibles.get(r)
    out.set(cx.id, p?.size === 1 ? [...p][0] : null)
  }
  return out
}
