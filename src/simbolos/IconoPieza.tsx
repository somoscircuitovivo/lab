// Miniatura de una pieza para el catálogo: el mismo símbolo IEC que se dibuja en el lienzo.
// Código: GPL-3.0-or-later. Diseño gráfico de los símbolos: CC-BY-SA 4.0, Circuito Vivo.

import { bornesPorDefecto, type Parte, type TipoComponente } from '../modelo/esquema'
import { CELDA, cajaRelativa } from './geometria'
import { Simbolo } from './Simbolo'

export function IconoPieza({ tipo, parte }: { tipo: TipoComponente; parte: Parte }) {
  const bornes = bornesPorDefecto(tipo, parte)
  const caja = cajaRelativa(parte, bornes.length)
  // Margen para el accionamiento de los pulsadores, que queda a la izquierda de la caja.
  const margen = CELDA * 0.6
  const x = caja.x * CELDA - margen
  const y = caja.y * CELDA - margen
  const ancho = caja.ancho * CELDA + 2 * margen
  const alto = caja.alto * CELDA + 2 * margen
  const lado = Math.max(ancho, alto)
  return (
    <svg
      className="icono-pieza"
      viewBox={`${x - (lado - ancho) / 2} ${y - (lado - alto) / 2} ${lado} ${lado}`}
      aria-hidden="true"
      focusable="false"
    >
      <g className="trazo">
        <Simbolo tipo={tipo} parte={parte} etiqueta="" bornes={bornes} />
      </g>
    </svg>
  )
}
