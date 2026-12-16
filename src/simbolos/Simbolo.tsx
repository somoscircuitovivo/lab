// Símbolos IEC 60617 dibujados desde cero para Circuito Vivo Lab.
// Código: GPL-3.0-or-later. Diseño gráfico de los símbolos: CC-BY-SA 4.0, Circuito Vivo.

import type { Parte, TipoComponente } from '../modelo/esquema'
import { ALTO, ALTO_MOTOR_6, CELDA } from './geometria'

const C = CELDA
const H = ALTO * C

export interface PropsSimbolo {
  tipo: TipoComponente
  parte: Parte
  etiqueta: string
  bornes: string[]
  /** El contacto conduce (se dibuja cerrado). */
  cerrado?: boolean
  /** La carga tiene tensión. */
  excitado?: boolean
  /** Para el motor: 1, -1 o 0. */
  gira?: 0 | 1 | -1
  /** Para el motor de 6 bornes: cómo están conectados los devanados ahora. */
  conexion?: 'estrella' | 'triangulo'
  color?: string
  /** Vista unifilar: los aparatos multipolares se dibujan con un solo polo. */
  unifilar?: boolean
}

/** Contacto de dos bornes vertical, de 0 a H. NA: cuchilla desplazada; NC: cuchilla apoyada con tope. */
function Contacto({ nc, cerrado }: { nc: boolean; cerrado: boolean }) {
  const arriba = H * 0.3
  const abajo = H * 0.7
  return (
    <>
      <line x1={0} y1={0} x2={0} y2={arriba} />
      <line x1={0} y1={abajo} x2={0} y2={H} />
      {cerrado ? (
        <line x1={0} y1={abajo} x2={nc ? 3 : -3} y2={arriba} />
      ) : nc ? (
        <line x1={0} y1={abajo} x2={9} y2={arriba - 2} />
      ) : (
        <line x1={0} y1={abajo} x2={-11} y2={arriba + 2} />
      )}
      {nc && <line x1={0} y1={arriba} x2={8} y2={arriba} />}
    </>
  )
}

/** Accionamiento a la izquierda del contacto, unido por línea discontinua. */
function Accionamiento({ tipo, parte }: { tipo: TipoComponente; parte: Parte }) {
  const y = H / 2
  const enlace = <line x1={-22} y1={y} x2={-5} y2={y} strokeDasharray="3 2" />
  switch (tipo) {
    case 'pulsador_na':
    case 'pulsador_nc':
      return (
        <>
          {enlace}
          <path d={`M-22 ${y - 6} h-4 v12 h4`} fill="none" />
        </>
      )
    case 'interruptor':
      return (
        <>
          {enlace}
          <path d={`M-22 ${y - 6} v-4 h-6 v20 h6 v-4`} fill="none" />
        </>
      )
    case 'rele_termico':
      if (parte === 'polos') return null
      return (
        <>
          {enlace}
          <path d={`M-22 ${y - 6} v4 h-4 v4 h4 v4`} fill="none" />
        </>
      )
    case 'temporizador_conexion':
      return (
        <>
          {enlace}
          <path d={`M-28 ${y - 6} a6 6 0 0 0 0 12`} fill="none" />
        </>
      )
    default:
      return null
  }
}

/** Fusible fundido: el filamento roto, con un hueco en medio. */
function Fundido() {
  return (
    <>
      <line x1={0} y1={H * 0.25} x2={0} y2={H * 0.42} />
      <line x1={0} y1={H * 0.58} x2={0} y2={H * 0.75} />
      <path d={`M-4 ${H * 0.45} l3 3 l-3 3 M4 ${H * 0.45} l-3 3 l3 3`} fill="none" />
    </>
  )
}

function Etiqueta({ texto, x = -28, y = H / 2 }: { texto: string; x?: number; y?: number }) {
  return (
    <text x={x} y={y + 4} textAnchor="end" className="etiqueta">
      {texto}
    </text>
  )
}

function Bornes({ bornes, posiciones }: { bornes: string[]; posiciones: [number, number][] }) {
  return (
    <>
      {bornes.map((b, i) => (
        <text key={b + i} x={posiciones[i][0] + 4} y={posiciones[i][1] + (posiciones[i][1] === 0 ? 11 : -4)} className="borne">
          {b}
        </text>
      ))}
    </>
  )
}

export function Simbolo(p: PropsSimbolo) {
  const cerrado = !!p.cerrado
  switch (p.parte) {
    case 'fase':
      return (
        <>
          <line x1={0} y1={-C} x2={0} y2={0} />
          <line x1={-C * 0.8} y1={-C} x2={C * 0.8} y2={-C} strokeWidth={3} />
          <text x={0} y={-C - 6} textAnchor="middle" className="etiqueta">L</text>
        </>
      )
    case 'neutro':
      return (
        <>
          <line x1={0} y1={0} x2={0} y2={C} />
          <line x1={-C * 0.8} y1={C} x2={C * 0.8} y2={C} strokeWidth={3} />
          <text x={0} y={C + 16} textAnchor="middle" className="etiqueta">N</text>
        </>
      )
    case 'tierra':
      // En una alimentación, el PE es una barra como la de fase; en un aparato, su borne de tierra de protección.
      if (p.tipo === 'alimentacion_monofasica' || p.tipo === 'red_trifasica' || p.tipo === 'red_trifasica_n')
        return (
          <>
            <line x1={0} y1={-C} x2={0} y2={0} />
            <line x1={-C * 0.8} y1={-C} x2={C * 0.8} y2={-C} strokeWidth={3} />
            <text x={0} y={-C - 6} textAnchor="middle" className="etiqueta">
              PE
            </text>
          </>
        )
      // Tierra de protección: símbolo de tierra rodeado por un círculo (IEC 60417-5019), dibujado desde cero.
      return (
        <>
          <line x1={0} y1={0} x2={0} y2={C * 0.9} />
          <circle cx={0} cy={C * 1.25} r={C * 0.62} fill="var(--fondo)" />
          <line x1={-C * 0.38} y1={C * 1.05} x2={C * 0.38} y2={C * 1.05} />
          <line x1={-C * 0.25} y1={C * 1.25} x2={C * 0.25} y2={C * 1.25} />
          <line x1={-C * 0.12} y1={C * 1.45} x2={C * 0.12} y2={C * 1.45} />
          <line x1={0} y1={C * 0.63} x2={0} y2={C * 1.05} />
          <text x={C * 0.8} y={C * 1.4} className="etiqueta">
            PE
          </text>
        </>
      )
    case 'red':
      if (p.unifilar)
        return (
          <>
            <line x1={0} y1={-C} x2={0} y2={0} />
            <line x1={-C * 0.6} y1={-C} x2={C * 0.6} y2={-C} strokeWidth={3} />
            <text x={0} y={-C - 6} textAnchor="middle" className="etiqueta">
              {p.bornes.includes('N') ? '3/N~' : '3~'}
            </text>
            <Etiqueta texto={p.etiqueta} x={-C} y={-C} />
          </>
        )
      return (
        <>
          {p.bornes.map((b, i) => (
            <g key={b}>
              <line x1={i * 2 * C} y1={-C} x2={i * 2 * C} y2={0} />
              <text x={i * 2 * C} y={-C - 6} textAnchor="middle" className="etiqueta">{b}</text>
            </g>
          ))}
          <line x1={-C * 0.6} y1={-C} x2={(p.bornes.length - 1) * 2 * C + C * 0.6} y2={-C} strokeWidth={3} />
          <Etiqueta texto={p.etiqueta} x={-C} y={-C} />
        </>
      )
    case 'fusible':
      return (
        <>
          <line x1={0} y1={0} x2={0} y2={H} />
          <rect x={-6} y={H * 0.25} width={12} height={H * 0.5} fill="var(--fondo)" />
          {p.cerrado === false ? <Fundido /> : <line x1={0} y1={H * 0.25} x2={0} y2={H * 0.75} />}
          <Etiqueta texto={p.etiqueta} x={-12} />
          <Bornes bornes={p.bornes} posiciones={[[0, 0], [0, H]]} />
        </>
      )
    case 'contacto_na':
    case 'contacto_nc':
      return (
        <>
          <Contacto nc={p.parte === 'contacto_nc'} cerrado={cerrado} />
          <Accionamiento tipo={p.tipo} parte={p.parte} />
          <Etiqueta texto={p.etiqueta} x={p.tipo === 'contactor' ? -14 : -34} />
          <Bornes bornes={p.bornes} posiciones={[[0, 0], [0, H]]} />
        </>
      )
    case 'bobina':
      return (
        <>
          <line x1={0} y1={0} x2={0} y2={H * 0.3} />
          <line x1={0} y1={H * 0.7} x2={0} y2={H} />
          <rect x={-14} y={H * 0.3} width={28} height={H * 0.4} className={p.excitado ? 'excitado' : ''} />
          {p.tipo === 'temporizador_conexion' && <path d={`M-14 ${H * 0.3} l28 ${H * 0.4} M-14 ${H * 0.7} l28 ${-H * 0.4}`} fill="none" />}
          <Etiqueta texto={p.etiqueta} x={-20} />
          <Bornes bornes={p.bornes} posiciones={[[0, 0], [0, H]]} />
        </>
      )
    case 'piloto':
      return (
        <>
          <line x1={0} y1={0} x2={0} y2={H * 0.3} />
          <line x1={0} y1={H * 0.7} x2={0} y2={H} />
          <circle cx={0} cy={H / 2} r={H * 0.2} fill={p.excitado ? (p.color ?? '#2a9d8f') : 'var(--fondo)'} className={p.excitado ? 'luz' : ''} />
          <path d={`M${-H * 0.14} ${H / 2 - H * 0.14} l${H * 0.28} ${H * 0.28} M${-H * 0.14} ${H / 2 + H * 0.14} l${H * 0.28} ${-H * 0.28}`} />
          <Etiqueta texto={p.etiqueta} x={-H * 0.25} />
          <Bornes bornes={p.bornes} posiciones={[[0, 0], [0, H]]} />
        </>
      )
    case 'polos':
    case 'contacto_principal': {
      const polos = p.unifilar ? 1 : Math.max(1, p.bornes.length / 2)
      const pos: [number, number][] = []
      for (let i = 0; i < polos; i++) pos.push([i * 2 * C, 0], [i * 2 * C, H])
      const ancho = (polos - 1) * 2 * C
      const magneto = p.tipo === 'magnetotermico' || p.tipo === 'magnetotermico_2p' || p.tipo === 'magnetotermico_4p'
      // El último polo de los magnetotérmicos 2P y 4P es el neutro.
      const neutro = !p.unifilar && (p.tipo === 'magnetotermico_2p' || p.tipo === 'magnetotermico_4p') ? polos - 1 : -1
      return (
        <>
          {Array.from({ length: polos }, (_, i) => i).map((i) => (
            <g key={i} transform={`translate(${i * 2 * C} 0)`}>
              {p.tipo === 'fusible' ? (
                <>
                  <line x1={0} y1={0} x2={0} y2={H} />
                  <rect x={-6} y={H * 0.25} width={12} height={H * 0.5} fill="var(--fondo)" />
                  {p.cerrado === false ? <Fundido /> : <line x1={0} y1={H * 0.25} x2={0} y2={H * 0.75} />}
                </>
              ) : p.tipo === 'rele_termico' ? (
                <>
                  <line x1={0} y1={0} x2={0} y2={H * 0.3} />
                  <line x1={0} y1={H * 0.7} x2={0} y2={H} />
                  <path d={`M0 ${H * 0.3} v4 h-6 v${H * 0.4 - 8} h6 v4`} fill="none" />
                </>
              ) : (
                <>
                  <Contacto nc={false} cerrado={cerrado} />
                  {p.parte === 'contacto_principal' && <path d={`M0 ${H * 0.3} a4 4 0 0 1 -6 4`} fill="none" />}
                  {magneto && i !== neutro && <path d={`M-4 ${H * 0.3 - 4} l8 8 M-4 ${H * 0.3 + 4} l8 -8`} />}
                  {i === neutro && (
                    <text x={7} y={H * 0.3 - 2} className="borne">
                      N
                    </text>
                  )}
                </>
              )}
            </g>
          ))}
          {p.tipo === 'rele_termico' && <rect x={-12} y={H * 0.25} width={ancho + 18} height={H * 0.5} fill="none" strokeDasharray="4 2" />}
          {p.tipo !== 'rele_termico' && p.tipo !== 'fusible' && polos > 1 && <line x1={-6} y1={H / 2} x2={ancho - 6} y2={H / 2} strokeDasharray="3 2" />}
          <Etiqueta texto={p.etiqueta} x={-16} />
          {!p.unifilar && <Bornes bornes={p.bornes} posiciones={pos} />}
        </>
      )
    }
    case 'motor': {
      const r = C * 1.6
      const cy = C * 3
      const seis = p.bornes.length === 6
      const abajo = ALTO_MOTOR_6 * C
      if (p.unifilar)
        return (
          <>
            <line x1={0} y1={0} x2={0} y2={cy - r} />
            <circle cx={0} cy={cy} r={r} fill="var(--fondo)" className={p.gira ? 'excitado' : ''} />
            <text x={0} y={cy - 2} textAnchor="middle" className="motor-m">M</text>
            <text x={0} y={cy + 14} textAnchor="middle" className="borne">{p.conexion === 'estrella' ? '3~ Y' : p.conexion === 'triangulo' ? '3~ Δ' : '3~'}</text>
            {seis && <line x1={0} y1={cy + r} x2={0} y2={abajo} />}
            {p.gira !== 0 && p.gira !== undefined && (
              <g className={p.gira === 1 ? 'giro' : 'giro inverso'} style={{ transformOrigin: `0px ${cy}px` }}>
                <path d={`M${r + 6} ${cy} a${r + 6} ${r + 6} 0 0 1 ${-(r + 6)} ${r + 6}`} fill="none" markerEnd="url(#flecha)" />
              </g>
            )}
            <Etiqueta texto={p.etiqueta} x={-r - 6} y={cy} />
          </>
        )
      return (
        <>
          <line x1={0} y1={0} x2={C * 2 - r * 0.7} y2={cy - r * 0.7} />
          <line x1={C * 2} y1={0} x2={C * 2} y2={cy - r} />
          <line x1={C * 4} y1={0} x2={C * 2 + r * 0.7} y2={cy - r * 0.7} />
          <circle cx={C * 2} cy={cy} r={r} fill="var(--fondo)" className={p.gira ? 'excitado' : ''} />
          <text x={C * 2} y={cy - 2} textAnchor="middle" className="motor-m">M</text>
          <text x={C * 2} y={cy + 14} textAnchor="middle" className="borne">{p.conexion === 'estrella' ? '3~ Y' : p.conexion === 'triangulo' ? '3~ Δ' : '3~'}</text>
          {seis && (
            <>
              <line x1={C * 2 - r * 0.7} y1={cy + r * 0.7} x2={0} y2={abajo} />
              <line x1={C * 2} y1={cy + r} x2={C * 2} y2={abajo} />
              <line x1={C * 2 + r * 0.7} y1={cy + r * 0.7} x2={C * 4} y2={abajo} />
            </>
          )}
          {p.gira !== 0 && p.gira !== undefined && (
            <g className={p.gira === 1 ? 'giro' : 'giro inverso'} style={{ transformOrigin: `${C * 2}px ${cy}px` }}>
              <path d={`M${C * 2 + r + 6} ${cy} a${r + 6} ${r + 6} 0 0 1 ${-(r + 6)} ${r + 6}`} fill="none" markerEnd="url(#flecha)" />
            </g>
          )}
          <Etiqueta texto={p.etiqueta} x={-8} y={cy} />
          <Bornes bornes={p.bornes} posiciones={seis ? [[0, 0], [2 * C, 0], [4 * C, 0], [0, abajo], [2 * C, abajo], [4 * C, abajo]] : [[0, 0], [2 * C, 0], [4 * C, 0]]} />
        </>
      )
    }
  }
}
