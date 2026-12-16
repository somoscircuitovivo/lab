// Camino de un cortocircuito: qué cables y aparatos unen dos fuentes que no deben tocarse.
// SPDX-License-Identifier: GPL-3.0-or-later

import { bornesDeElemento, esAlimentacion, type Esquema } from '../modelo/esquema'
import { nodo, paresConductores, type Analisis, type Entradas } from './motor'

export interface CaminoCorto {
  /** Cables del camino del cortocircuito. */
  conexiones: string[]
  /** Aparatos (elementos) por los que pasa el camino, incluida la alimentación. */
  elementos: string[]
}

interface Arista {
  hacia: string
  conexion?: string
  elemento?: string
}

/** Dos fuentes chocan si son distintas, salvo neutro con tierra (puesta a tierra del neutro). */
function chocan(a: string, b: string): boolean {
  if (a === b) return false
  return !((a === 'N' && b === 'PE') || (a === 'PE' && b === 'N'))
}

/**
 * Para cada red con cortocircuito (por su raíz en `analisis.redes`), el camino más corto entre dos fuentes que chocan.
 * Se busca a la vez desde todas las fuentes; donde se encuentran dos búsquedas que chocan está el cortocircuito.
 */
export function caminosCortocircuito(esq: Esquema, ent: Entradas, accionados: ReadonlySet<string>, analisis: Analisis): Map<string, CaminoCorto> {
  const vecinos = new Map<string, Arista[]>()
  const unir = (a: string, b: string, datos: Omit<Arista, 'hacia'>) => {
    if (!vecinos.has(a)) vecinos.set(a, [])
    if (!vecinos.has(b)) vecinos.set(b, [])
    vecinos.get(a)!.push({ hacia: b, ...datos })
    vecinos.get(b)!.push({ hacia: a, ...datos })
  }
  const tipos = new Map(esq.componentes.map((c) => [c.id, c.tipo]))
  // Fuentes: nodo de la fuente -> qué es (L, N, L1, PE...).
  const etiqueta = new Map<string, string>()
  for (const el of esq.elementos) {
    const t = tipos.get(el.componente)
    if (!t) continue
    const bornes = bornesDeElemento(esq, el)
    const fuente = (b: string) => {
      const f = `fuente:${el.componente}:${b}`
      etiqueta.set(f, b)
      unir(nodo(el.id, b), f, { elemento: el.id })
    }
    if (el.parte === 'fase') fuente('L')
    if (el.parte === 'neutro') fuente('N')
    if (el.parte === 'red') bornes.forEach(fuente)
    if (el.parte === 'tierra' && esAlimentacion(t)) fuente('PE')
    for (const [a, b] of paresConductores(esq, el, t, ent, accionados)) unir(nodo(el.id, a), nodo(el.id, b), { elemento: el.id })
  }
  for (const cx of esq.conexiones) unir(nodo(cx.desde.elemento, cx.desde.borne), nodo(cx.hasta.elemento, cx.hasta.borne), { conexion: cx.id })

  const origen = new Map<string, string>()
  const previo = new Map<string, { desde: string; arista: Arista } | null>()
  const cola: string[] = []
  for (const f of [...etiqueta.keys()].sort()) {
    origen.set(f, etiqueta.get(f)!)
    previo.set(f, null)
    cola.push(f)
  }
  const atras = (n: string, camino: CaminoCorto) => {
    for (let p = previo.get(n); p; p = previo.get(p.desde)) apuntar(p.arista, camino)
  }
  const apuntar = (a: Arista, camino: CaminoCorto) => {
    if (a.conexion && !camino.conexiones.includes(a.conexion)) camino.conexiones.push(a.conexion)
    if (a.elemento && !camino.elementos.includes(a.elemento)) camino.elementos.push(a.elemento)
  }

  const r = new Map<string, CaminoCorto>()
  for (let i = 0; i < cola.length; i++) {
    const u = cola[i]
    for (const a of vecinos.get(u) ?? []) {
      const v = a.hacia
      if (!origen.has(v)) {
        origen.set(v, origen.get(u)!)
        previo.set(v, { desde: u, arista: a })
        cola.push(v)
      } else if (chocan(origen.get(u)!, origen.get(v)!)) {
        const raiz = analisis.redes.buscar(u)
        if (r.has(raiz)) continue
        // Ordenado desde una fuente hasta la otra.
        const ida: CaminoCorto = { conexiones: [], elementos: [] }
        atras(u, ida)
        const camino: CaminoCorto = { conexiones: ida.conexiones.reverse(), elementos: ida.elementos.reverse() }
        apuntar(a, camino)
        atras(v, camino)
        r.set(raiz, camino)
      }
    }
  }
  return r
}
