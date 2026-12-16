// SPDX-License-Identifier: GPL-3.0-or-later
// Avisos informativos: cosas que no son un cortocircuito, pero conviene saber.
import { bornesDeElemento, type Esquema } from '../modelo/esquema'
import { analizar, nodo, tieneFase, type Entradas } from './motor'

/**
 * Hojas donde el neutro queda unido a la tierra (PE) por el cableado del esquema, sin fase de por medio.
 * En la red es la puesta a tierra del neutro y no es un cortocircuito, pero en un cuadro con diferencial
 * ese puente lo hace saltar en cuanto circula corriente.
 */
export function puentesNeutroTierra(esq: Esquema, ent: Entradas, accionados: ReadonlySet<string>): string[] {
  const a = analizar(esq, ent, accionados)
  const hojas = new Set<string>()
  for (const [raiz, s] of a.fuentes) {
    if (!s.has('N') || !s.has('PE') || tieneFase(s)) continue
    const el = esq.elementos.find((e) => bornesDeElemento(esq, e).some((b) => a.redes.buscar(nodo(e.id, b)) === raiz))
    hojas.add(el?.hoja ?? '')
  }
  return [...hojas]
}

export function textoPuenteNeutroTierra(nombreHoja: string): string {
  return `Aviso: en ${nombreHoja} el neutro (N) está unido a la tierra (PE). No es un cortocircuito, pero en un cuadro con diferencial ese puente lo haría saltar. El neutro y la tierra solo se unen en el origen de la instalación.`
}
