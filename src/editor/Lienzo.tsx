// Lienzo SVG de una hoja: dibuja, coloca, mueve, cablea y deja pulsar en simulación.
// SPDX-License-Identifier: GPL-3.0-or-later

import { useEffect, useMemo, useRef, useState } from 'react'
import { bornesDeElemento, esMagnetotermico, type Esquema } from '../modelo/esquema'
import { CELDA, cajaRelativa, posicionBorne, posicionesBornes, posicionUnifilar } from '../simbolos/geometria'
import { Simbolo } from '../simbolos/Simbolo'
import { moverElemento } from './acciones'
import { rutasAutomaticas } from './enrutado'
import { esquinas, esVertical, moverTramo, partirTramo, prepararTramo, recorrido, type Punto } from './recorrido'
import { COLOR_CONDUCTOR, identificarConductores } from '../simulacion/conductores'
import { paresConductores, type Entradas, type Resultado } from '../simulacion/motor'

export type Modo = 'editar' | 'simular'

export interface Seleccion {
  tipo: 'elemento' | 'conexion'
  id: string
}

interface Props {
  esquema: Esquema
  hoja: string
  modo: Modo
  entradas: Entradas
  resultado: Resultado
  seleccion: Seleccion | null
  /** Hay una pieza esperando a colocarse con un clic. */
  colocando: boolean
  onColocar: (x: number, y: number) => void
  onMover: (id: string, x: number, y: number) => void
  onConectar: (a: { elemento: string; borne: string }, b: { elemento: string; borne: string }) => void
  onSeleccionar: (s: Seleccion | null) => void
  onPulsar: (componente: string, apretado: boolean) => void
  onConmutar: (componente: string) => void
  /** Nuevo recorrido de un cable (sin puntos: trazado automático). */
  onRecorrido: (id: string, puntos?: Punto[]) => void
  /** Escala del dibujo (1 = 100 %). */
  zoom?: number
  /** Vista unifilar de la potencia: cada grupo de cables entre dos aparatos se dibuja como una sola línea. Solo lectura. */
  unifilar?: boolean
}

const COLORES_PILOTO: Record<string, string> = { verde: '#2a9d8f', rojo: '#e63946', amarillo: '#f4c430', blanco: '#f1f1f1', azul: '#3a86ff' }

const camino = (pts: Punto[]) => 'M' + pts.map(([x, y]) => `${x * CELDA} ${y * CELDA}`).join(' L')

function trazado(a: Punto, b: Punto, puntos?: Punto[]): string {
  return camino(recorrido(a, b, puntos))
}

/** Trazos oblicuos que indican cuántos conductores lleva una línea unifilar (uno por conductor). */
function marcasConductores(pts: [number, number][], n: number): string {
  let mejor = 0
  let largo = -1
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1])
    if (l > largo) {
      largo = l
      mejor = i
    }
  }
  const [x1, y1] = pts[mejor]
  const [x2, y2] = pts[mejor + 1]
  const cx = ((x1 + x2) / 2) * CELDA
  const cy = ((y1 + y2) / 2) * CELDA
  const vertical = x1 === x2
  const paso = 5
  let d = ''
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * paso
    // Cada trazo cruza la línea en diagonal.
    if (vertical) d += `M${cx - 6} ${cy + o + 4} L${cx + 6} ${cy + o - 4} `
    else d += `M${cx + o - 4} ${cy + 6} L${cx + o + 4} ${cy - 6} `
  }
  return d
}

export function Lienzo(p: Props) {
  const conductores = useMemo(() => identificarConductores(p.esquema, p.resultado.entradas, p.resultado.accionados), [p.esquema, p.resultado.entradas, p.resultado.accionados])
  const svg = useRef<SVGSVGElement>(null)
  const [arrastre, setArrastre] = useState<{ id: string; dx: number; dy: number; x: number; y: number } | null>(null)
  const [cableDesde, setCableDesde] = useState<{ elemento: string; borne: string } | null>(null)
  const [raton, setRaton] = useState<[number, number] | null>(null)
  // Tramo de cable que se está arrastrando: se mueve en perpendicular a su dirección.
  const [tramo, setTramo] = useState<{ cx: string; pts: Punto[]; i: number; vertical: boolean; desde: number; d: number } | null>(null)

  const elementos = p.esquema.elementos.filter((e) => e.hoja === p.hoja)
  const conexiones = p.esquema.conexiones.filter((c) => c.hoja === p.hoja)
  const comps = new Map(p.esquema.componentes.map((c) => [c.id, c]))
  // Mientras se arrastra una pieza, sus cables se ven como quedarán al soltarla.
  const vistaArrastre = arrastre ? moverElemento(p.esquema, arrastre.id, arrastre.x, arrastre.y) : null
  // Cables sin recorrido propio: trazado que esquiva aparatos y otros cables.
  const rutas = useMemo(
    () => rutasAutomaticas(arrastre ? moverElemento(p.esquema, arrastre.id, arrastre.x, arrastre.y) : p.esquema, p.hoja),
    [p.esquema, p.hoja, arrastre],
  )
  const editable = p.modo === 'editar' && !p.unifilar
  // Lo que forma parte de un cortocircuito se pinta en rojo.
  const cortoCx = new Set(p.resultado.cortocircuitos.flatMap((c) => c.conexiones))
  const cortoEl = new Set(p.resultado.cortocircuitos.flatMap((c) => c.elementos))

  // En unifilar, los cables entre los mismos dos puntos de dos aparatos forman un solo haz.
  const haces = (() => {
    if (!p.unifilar) return []
    const grupos = new Map<string, { a: [number, number]; b: [number, number]; ids: string[]; puntos?: [number, number][] }>()
    for (const cx of conexiones) {
      const ea = elementos.find((e) => e.id === cx.desde.elemento)
      const eb = elementos.find((e) => e.id === cx.hasta.elemento)
      if (!ea || !eb) continue
      const a = posicionUnifilar(p.esquema, ea, cx.desde.borne)
      const b = posicionUnifilar(p.esquema, eb, cx.hasta.borne)
      // Un puente entre bornes de la misma fila (p. ej. el punto de estrella) no se dibuja en unifilar.
      if (!a || !b || (ea.id === eb.id && a.join() === b.join())) continue
      const ka = `${ea.id}@${a.join(',')}`
      const kb = `${eb.id}@${b.join(',')}`
      const clave = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`
      // El recorrido dibujado a mano se conserva si el cable sale y llega justo a la columna del haz.
      const pa = posicionBorne(p.esquema, ea, cx.desde.borne)
      const pb = posicionBorne(p.esquema, eb, cx.hasta.borne)
      const propio = cx.puntos?.length && pa?.join() === a.join() && pb?.join() === b.join() ? cx.puntos : undefined
      const puntos = propio && !(ka < kb) ? [...propio].reverse() : propio
      const g = grupos.get(clave)
      if (g) {
        g.ids.push(cx.id)
        g.puntos ??= puntos
      } else grupos.set(clave, ka < kb ? { a, b, ids: [cx.id], puntos } : { a: b, b: a, ids: [cx.id], puntos })
    }
    return [...grupos.entries()].map(([clave, g]) => ({ clave, ...g }))
  })()

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setCableDesde(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])
  useEffect(() => setCableDesde(null), [p.modo, p.hoja])

  const celdaDe = (ev: { clientX: number; clientY: number }): [number, number] => {
    const r = svg.current!.getBoundingClientRect()
    const z = p.zoom ?? 1
    return [(ev.clientX - r.left) / (CELDA * z), (ev.clientY - r.top) / (CELDA * z)]
  }

  const maxX = Math.max(40, ...elementos.map((e) => e.x + 10))
  const maxY = Math.max(32, ...elementos.map((e) => e.y + 10))

  return (
    <svg
      ref={svg}
      className={`lienzo modo-${p.modo}${p.colocando ? ' colocando' : ''}`}
      width={maxX * CELDA * (p.zoom ?? 1)}
      height={maxY * CELDA * (p.zoom ?? 1)}
      viewBox={`0 0 ${maxX * CELDA} ${maxY * CELDA}`}
      onPointerMove={(ev) => {
        const [x, y] = celdaDe(ev)
        setRaton([x, y])
        if (arrastre) setArrastre({ ...arrastre, x: Math.round(x - arrastre.dx), y: Math.round(y - arrastre.dy) })
        if (tramo) setTramo({ ...tramo, d: Math.round((tramo.vertical ? x : y) - tramo.desde) })
      }}
      onPointerUp={() => {
        if (arrastre) {
          p.onMover(arrastre.id, arrastre.x, arrastre.y)
          setArrastre(null)
        }
        if (tramo) {
          if (tramo.d) p.onRecorrido(tramo.cx, esquinas(moverTramo(tramo.pts, tramo.i, tramo.vertical, tramo.d)))
          setTramo(null)
        }
      }}
      onPointerDown={(ev) => {
        if (p.unifilar) return
        if (ev.target !== svg.current && !(ev.target as Element).classList.contains('rejilla')) return
        const [x, y] = celdaDe(ev)
        if (p.colocando) p.onColocar(Math.round(x), Math.round(y))
        else {
          p.onSeleccionar(null)
          setCableDesde(null)
        }
      }}
    >
      <defs>
        <pattern id="rejilla" width={CELDA} height={CELDA} patternUnits="userSpaceOnUse">
          <circle cx={0} cy={0} r={1} fill="#c8cdd6" />
        </pattern>
        <marker id="flecha" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
        </marker>
      </defs>
      {editable && <rect className="rejilla" width="100%" height="100%" fill="url(#rejilla)" />}

      {haces.map((h) => {
        const pts = recorrido(h.a, h.b, h.puntos)
        const d = trazado(h.a, h.b, h.puntos)
        const tension = p.modo === 'simular' && h.ids.some((id) => p.resultado.conexionesConTension.has(id))
        const tipos = new Set(h.ids.map((id) => conductores.get(id) ?? null))
        const unico = tipos.size === 1 ? [...tipos][0] : null
        const corto = h.ids.some((id) => cortoCx.has(id))
        return (
          <g key={h.clave}>
            {corto ? <path d={d} className="cable-corto-halo" /> : tension && <path d={d} className="cable-halo" />}
            <path d={d} stroke={unico ? COLOR_CONDUCTOR[unico] : undefined} className={`cable haz${corto ? ' corto' : ''}`} />
            {unico === 'PE' && <path d={d} className="cable-pe-franja" />}
            {h.ids.length > 1 && <path d={marcasConductores(pts, h.ids.length)} className="marcas-haz" />}
          </g>
        )
      })}

      {!p.unifilar && conexiones.map((cx) => {
        const ea = elementos.find((e) => e.id === cx.desde.elemento)
        const eb = elementos.find((e) => e.id === cx.hasta.elemento)
        if (!ea || !eb) return null
        const mover = (e: typeof ea) => (arrastre?.id === e.id ? { ...e, x: arrastre.x, y: arrastre.y } : e)
        const a = posicionBorne(p.esquema, mover(ea), cx.desde.borne)
        const b = posicionBorne(p.esquema, mover(eb), cx.hasta.borne)
        if (!a || !b) return null
        const puntos = arrastre && (arrastre.id === ea.id || arrastre.id === eb.id) ? vistaArrastre?.conexiones.find((c) => c.id === cx.id)?.puntos : cx.puntos
        const pts = tramo?.cx === cx.id ? moverTramo(tramo.pts, tramo.i, tramo.vertical, tramo.d) : puntos?.length ? recorrido(a, b, puntos) : (rutas.get(cx.id) ?? recorrido(a, b))
        const d = camino(pts)
        const tension = p.modo === 'simular' && p.resultado.conexionesConTension.has(cx.id)
        const sel = p.seleccion?.tipo === 'conexion' && p.seleccion.id === cx.id
        const conductor = conductores.get(cx.id) ?? null
        const corto = cortoCx.has(cx.id)
        return (
          <g key={cx.id}>
            {corto ? <path d={d} className="cable-corto-halo" /> : tension && <path d={d} className="cable-halo" />}
            <path
              d={d}
              stroke={conductor ? COLOR_CONDUCTOR[conductor] : undefined}
              className={`cable${conductor ? '' : ' sin-identificar'}${tension ? ' tension' : ''}${sel ? ' seleccionado' : ''}${corto ? ' corto' : ''}`}
            />
            {conductor === 'PE' && <path d={d} className="cable-pe-franja" />}
            {editable && (
              <path
                d={d}
                className="cable-zona"
                onPointerDown={(ev) => {
                  ev.stopPropagation()
                  p.onSeleccionar({ tipo: 'conexion', id: cx.id })
                }}
                onDoubleClick={(ev) => {
                  // Doble clic: parte el tramo en ese punto para poder sacar un codo.
                  const [x, y] = celdaDe(ev)
                  let mejor = -1
                  let dist = Infinity
                  let m: Punto = [0, 0]
                  for (let k = 0; k < pts.length - 1; k++) {
                    const [p1, p2] = [pts[k], pts[k + 1]]
                    const px = Math.round(Math.min(Math.max(x, Math.min(p1[0], p2[0])), Math.max(p1[0], p2[0])))
                    const py = Math.round(Math.min(Math.max(y, Math.min(p1[1], p2[1])), Math.max(p1[1], p2[1])))
                    const dd = Math.hypot(px - x, py - y)
                    if (dd < dist) [dist, mejor, m] = [dd, k, [px, py]]
                  }
                  if (mejor >= 0) p.onRecorrido(cx.id, partirTramo(pts, mejor, m).slice(1, -1))
                }}
              />
            )}
            {editable &&
              sel &&
              !arrastre &&
              pts.slice(0, -1).map((q, k) => {
                const r = pts[k + 1]
                if (q[0] === r[0] && q[1] === r[1]) return null
                const vertical = esVertical(q, r)
                return (
                  <rect
                    key={k}
                    className={`tramo-asa ${vertical ? 'mueve-x' : 'mueve-y'}`}
                    x={((q[0] + r[0]) / 2) * CELDA - 5}
                    y={((q[1] + r[1]) / 2) * CELDA - 5}
                    width={10}
                    height={10}
                    onPointerDown={(ev) => {
                      ev.stopPropagation()
                      const prep = prepararTramo(pts, k)
                      const [x, y] = celdaDe(ev)
                      setTramo({ cx: cx.id, pts: prep.pts, i: prep.i, vertical, desde: vertical ? x : y, d: 0 })
                    }}
                  >
                    <title>Arrastra para mover este tramo del cable</title>
                  </rect>
                )
              })}
          </g>
        )
      })}

      {elementos.map((el0) => {
        const el = arrastre?.id === el0.id ? { ...el0, x: arrastre.x, y: arrastre.y } : el0
        const comp = comps.get(el.componente)
        if (!comp) return null
        const bornes = bornesDeElemento(p.esquema, el)
        const conduce = paresConductores(p.esquema, el, comp.tipo, p.resultado.entradas, p.resultado.accionados).length > 0
        const caja = cajaRelativa(el.parte, bornes.length)
        const sel = p.seleccion?.tipo === 'elemento' && p.seleccion.id === el.id
        const disparada = !!p.resultado.memoria.disparadas?.has(comp.id)
        const accionable = ((['pulsador_na', 'pulsador_nc', 'interruptor', 'rele_termico'].includes(comp.tipo) || esMagnetotermico(comp.tipo)) && el.parte !== 'contacto_principal') || disparada
        const motor = p.resultado.motores.get(comp.id)
        return (
          <g key={el.id} transform={`translate(${el.x * CELDA} ${el.y * CELDA})`} className={`elemento${sel ? ' seleccionado' : ''}${cortoEl.has(el.id) ? ' corto' : ''}${p.modo === 'simular' && accionable ? ' accionable' : ''}`}>
            <rect
              className="caja"
              x={caja.x * CELDA}
              y={caja.y * CELDA}
              width={caja.ancho * CELDA}
              height={caja.alto * CELDA}
              onPointerDown={(ev) => {
                ev.stopPropagation()
                if (p.modo === 'editar') {
                  if (p.unifilar) return
                  const [x, y] = celdaDe(ev)
                  p.onSeleccionar({ tipo: 'elemento', id: el.id })
                  setArrastre({ id: el.id, dx: x - el.x, dy: y - el.y, x: el.x, y: el.y })
                } else if (comp.tipo === 'pulsador_na' || comp.tipo === 'pulsador_nc') {
                  ;(ev.target as Element).setPointerCapture(ev.pointerId)
                  p.onPulsar(comp.id, true)
                } else if (accionable) p.onConmutar(comp.id)
              }}
              onPointerUp={() => {
                if (p.modo === 'simular' && (comp.tipo === 'pulsador_na' || comp.tipo === 'pulsador_nc')) p.onPulsar(comp.id, false)
              }}
            >
              <title>{comp.descripcion ? `${comp.etiqueta ?? comp.id}: ${comp.descripcion}` : (comp.etiqueta ?? comp.id)}</title>
            </rect>
            <g className="trazo" pointerEvents="none">
              <Simbolo
                tipo={comp.tipo}
                parte={el.parte}
                etiqueta={comp.etiqueta ?? comp.id}
                bornes={bornes}
                cerrado={conduce}
                excitado={p.resultado.cargasExcitadas.has(el.id)}
                gira={motor?.gira ? motor.sentido : 0}
                conexion={motor?.conexion}
                color={COLORES_PILOTO[String(comp.parametros?.color ?? 'verde')]}
                unifilar={p.unifilar}
              />
            </g>
            {editable &&
              posicionesBornes(el.parte, bornes.length).map(([bx, by], i) => {
                const activo = cableDesde?.elemento === el.id && cableDesde.borne === bornes[i]
                return (
                  <circle
                    key={bornes[i]}
                    cx={bx * CELDA}
                    cy={by * CELDA}
                    r={5}
                    className={`borne-punto${activo ? ' activo' : ''}`}
                    onPointerDown={(ev) => {
                      ev.stopPropagation()
                      const b = { elemento: el.id, borne: bornes[i] }
                      if (!cableDesde) setCableDesde(b)
                      else {
                        p.onConectar(cableDesde, b)
                        setCableDesde(null)
                      }
                    }}
                  >
                    <title>Borne {bornes[i]}: haz clic para cablear</title>
                  </circle>
                )
              })}
          </g>
        )
      })}

      {cableDesde && raton && (() => {
        const el = elementos.find((e) => e.id === cableDesde.elemento)
        const a = el && posicionBorne(p.esquema, el, cableDesde.borne)
        return a ? <path d={trazado(a, [Math.round(raton[0]), Math.round(raton[1])])} className="cable provisional" /> : null
      })()}
    </svg>
  )
}
