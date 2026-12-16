// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useMemo, useRef, useState } from 'react'
import estrellaTriangulo from '../ejemplos/estrella-triangulo.esq.json?raw'
import inversionGiro from '../ejemplos/inversion-giro.esq.json?raw'
import marchaParo from '../ejemplos/marcha-paro.esq.json?raw'
import {
  CATEGORIAS,
  NOMBRE_TIPO,
  PLANTILLAS,
  anadirParte,
  borrarConexion,
  borrarElemento,
  cambiarParametro,
  cambiarRecorrido,
  colocarPlantilla,
  conectar,
  esquemaVacio,
  motivoSinCable,
  moverElemento,
  nombreFichero,
  partesAdicionales,
  renombrarComponente,
  type Plantilla,
} from './editor/acciones'
import { IconoPieza } from './simbolos/IconoPieza'
import { COLOR_CONDUCTOR, NOMBRE_CONDUCTOR, type Conductor } from './simulacion/conductores'
import { useHistorial } from './editor/historial'
import { Lienzo, type Modo, type Seleccion } from './editor/Lienzo'
import { zoomEncajado } from './editor/tamano'
import { ErrorFichero, esAlimentacion, esMagnetotermico, leerEsquema, type Esquema, type Parte } from './modelo/esquema'
import { ENTRADAS_INICIALES, MEMORIA_INICIAL, rearmar, simular, type Entradas } from './simulacion/motor'
import { aparatosDelCorto, explicarCortocircuito, textoDisparo, explicarSimulacion, revisarEsquema } from './simulacion/diagnostico'
import { puentesNeutroTierra, textoPuenteNeutroTierra } from './simulacion/avisos'

const EJEMPLOS: Record<string, string> = { 'Marcha-paro': marchaParo, 'Inversión de giro': inversionGiro, 'Estrella-triángulo': estrellaTriangulo }
const CLAVE_GUARDADO = 'circuitovivo-lab:esquema'
const CLAVE_ANCHO = 'circuitovivo-lab:ancho-panel'
const CLAVE_PLEGADO = 'circuitovivo-lab:panel-plegado'
const ANCHO_INICIAL = 272
const ANCHO_MIN = 170
const ANCHO_MAX = 480

function leerPreferencia(clave: string): string | null {
  try {
    return localStorage.getItem(clave)
  } catch {
    return null
  }
}

function guardarPreferencia(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor)
  } catch {
    /* sin almacenamiento (modo privado): la preferencia dura hasta cerrar la página */
  }
}
const ZOOM_MIN = 0.4
const ZOOM_MAX = 2

type Pendiente = { tipo: 'plantilla'; plantilla: Plantilla } | { tipo: 'parte'; componente: string; parte: Parte; nombre: string }

function cargarInicial(): Esquema {
  try {
    const t = localStorage.getItem(CLAVE_GUARDADO)
    if (t) return leerEsquema(t)
  } catch {
    /* si el guardado está dañado, se abre el ejemplo */
  }
  return leerEsquema(marchaParo)
}

function alternar(s: ReadonlySet<string>, id: string, valor?: boolean): Set<string> {
  const n = new Set(s)
  if (valor ?? !n.has(id)) n.add(id)
  else n.delete(id)
  return n
}

/** Muestra las referencias (-KM1, -S1 (3-4)) en fuente técnica y sin cortarlas al final de línea. */
function conRefs(texto: string) {
  return texto.split(/(-[A-Z][A-Za-z0-9]*(?: \([0-9A-Z]+-[0-9A-Z]+\))?)/).map((t, i) => (i % 2 ? <span key={i} className="ref">{t}</span> : t))
}

function Leyenda() {
  const tramo = (color: string, extra?: React.ReactNode, discontinuo = false) => (
    <svg width={28} height={12} viewBox="0 0 28 12" aria-hidden="true">
      <line x1={3} y1={6} x2={25} y2={6} stroke={color} strokeWidth={3} strokeDasharray={discontinuo ? '5 3' : undefined} />
      {extra}
    </svg>
  )
  const filas: [Conductor, React.ReactNode][] = [
    ['L1', tramo(COLOR_CONDUCTOR.L1)],
    ['L2', tramo(COLOR_CONDUCTOR.L2)],
    ['L3', tramo(COLOR_CONDUCTOR.L3)],
    ['N', tramo(COLOR_CONDUCTOR.N)],
    ['PE', tramo(COLOR_CONDUCTOR.PE, <line x1={3} y1={6} x2={25} y2={6} stroke="#f2d300" strokeWidth={3} strokeDasharray="4 4" />)],
  ]
  return (
    <ul className="leyenda">
      {filas.map(([c, dibujo]) => (
        <li key={c}>
          {dibujo}
          {NOMBRE_CONDUCTOR[c]}
        </li>
      ))}
      <li>
        {tramo('#3d444d', undefined, true)}
        Cambia según el estado
      </li>
      <li>
        <svg width={28} height={12} viewBox="0 0 28 12" aria-hidden="true">
          <line x1={3} y1={6} x2={25} y2={6} stroke="#B6FF3B" strokeWidth={9} strokeLinecap="round" />
          <line x1={3} y1={6} x2={25} y2={6} stroke={COLOR_CONDUCTOR.L1} strokeWidth={3} />
        </svg>
        Con tensión (simulación)
      </li>
    </ul>
  )
}

export default function App() {
  const historial = useHistorial<Esquema>(cargarInicial)
  const { valor: esquema, set: setEsquema, deshacer, rehacer } = historial
  const [hoja, setHoja] = useState('mando')
  const [vista, setVista] = useState<'multifilar' | 'unifilar'>('multifilar')
  const [dividido, setDividido] = useState(true)
  // Panel lateral de elementos: ancho ajustable y plegable; se recuerda en el dispositivo.
  const panel = useRef<HTMLElement>(null)
  const [anchoPanel, setAnchoPanel] = useState(() => Number(leerPreferencia(CLAVE_ANCHO)) || ANCHO_INICIAL)
  const [plegado, setPlegado] = useState(() => leerPreferencia(CLAVE_PLEGADO) === 'si')
  const [redimensionando, setRedimensionando] = useState(false)
  const cambiarPlegado = (si: boolean) => {
    setPlegado(si)
    guardarPreferencia(CLAVE_PLEGADO, si ? 'si' : 'no')
  }
  // Zoom de cada hoja. Al abrir un esquema o cambiar de vista, cada hoja se encaja a lo ancho de su panel.
  const [zoom, setZoom] = useState<Record<string, number>>({})
  const [anchos, setAnchos] = useState<Record<string, number>>({})
  const paneles = useRef<HTMLDivElement>(null)
  const [modo, setModo] = useState<Modo>('editar')
  const [entradas, setEntradas] = useState<Entradas>(ENTRADAS_INICIALES)
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null)
  const [pendiente, setPendiente] = useState<Pendiente | null>(null)
  const [error, setError] = useState<{ resumen: string; detalles: string[] } | null>(null)
  // Aviso breve que se borra solo (por ejemplo, un cable que no se puede tender).
  const [aviso, setAviso] = useState<string | null>(null)
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 4000)
    return () => clearTimeout(t)
  }, [aviso])
  const [t, setT] = useState(0)
  const memoria = useRef(MEMORIA_INICIAL)
  const inicio = useRef(performance.now())

  useEffect(() => {
    localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(esquema))
  }, [esquema])

  // Reloj de simulación (para temporizadores)
  useEffect(() => {
    if (modo !== 'simular') return
    inicio.current = performance.now()
    memoria.current = MEMORIA_INICIAL
    setT(0)
    const h = setInterval(() => setT((performance.now() - inicio.current) / 1000), 100)
    return () => clearInterval(h)
  }, [modo])

  const resultado = useMemo(() => {
    // Al simular, un cortocircuito hace saltar la protección de su camino; al editar solo se avisa.
    const r = simular(esquema, modo === 'simular' ? entradas : ENTRADAS_INICIALES, modo === 'simular' ? memoria.current : MEMORIA_INICIAL, t, modo === 'simular')
    if (modo === 'simular') memoria.current = r.memoria
    return r
  }, [esquema, entradas, modo, t])

  // Teclado: Supr borra la selección
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (modo !== 'editar') return
      const t = (e.target as HTMLElement).tagName
      if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return
      // Ctrl+Z deshace; Ctrl+Y o Ctrl+Mayús+Z rehace (Cmd en Mac).
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'y' || e.key === 'Y')) {
        e.preventDefault()
        if (e.key.toLowerCase() === 'y' || e.shiftKey) rehacer()
        else deshacer()
        return
      }
      if (!seleccion) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        setEsquema((s) => (seleccion.tipo === 'elemento' ? borrarElemento(s, seleccion.id) : borrarConexion(s, seleccion.id)))
        setSeleccion(null)
      }
      if (e.key === 'Escape') setPendiente(null)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [modo, seleccion, deshacer, rehacer, setEsquema])

  const tipoHoja = esquema.hojas.find((h) => h.id === hoja)?.tipo ?? 'mando'
  // Mando y potencia a la vez (dividido) o una sola hoja. La hoja activa es la del último panel tocado.
  const hojasVisibles = dividido ? esquema.hojas : esquema.hojas.filter((h) => h.id === hoja)

  // Ancho útil de cada panel, para poder encajar la hoja entera.
  useEffect(() => {
    const cont = paneles.current
    if (!cont) return
    const obs = new ResizeObserver((medidas) =>
      setAnchos((a) => {
        const n = { ...a }
        for (const m of medidas) n[(m.target as HTMLElement).dataset.hoja!] = Math.floor(m.contentRect.width)
        return n
      }),
    )
    cont.querySelectorAll<HTMLElement>('.panel-lienzo[data-hoja]').forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [dividido, hoja])
  // Al abrir otro esquema, cada hoja vuelve a encajarse (se compara en el render, como recomienda React).
  const [hojasPrevias, setHojasPrevias] = useState(esquema.hojas)
  if (hojasPrevias !== esquema.hojas) {
    setHojasPrevias(esquema.hojas)
    setZoom({})
  }
  // Una hoja sin zoom se encaja una sola vez; después no cambia al editar, para no mover el lienzo bajo el ratón.
  const sinZoom = hojasVisibles.filter((h) => zoom[h.id] === undefined && anchos[h.id])
  if (sinZoom.length) setZoom((zz) => ({ ...zz, ...Object.fromEntries(sinZoom.map((h) => [h.id, zoomEncajado(esquema, h.id, anchos[h.id], ZOOM_MIN)])) }))
  const cableSel = seleccion?.tipo === 'conexion' ? esquema.conexiones.find((c) => c.id === seleccion.id) : undefined
  const elementoSel = seleccion?.tipo === 'elemento' ? esquema.elementos.find((e) => e.id === seleccion.id) : undefined
  const compSel = elementoSel && esquema.componentes.find((c) => c.id === elementoSel.componente)

  async function abrir(ev: React.ChangeEvent<HTMLInputElement>) {
    const fichero = ev.target.files?.[0]
    ev.target.value = ''
    if (!fichero) return
    try {
      setEsquema(leerEsquema(await fichero.text()))
      setError(null)
      setSeleccion(null)
    } catch (e) {
      setError(e instanceof ErrorFichero ? { resumen: e.resumen, detalles: e.detalles } : { resumen: (e as Error).message, detalles: [] })
    }
  }

  function guardar() {
    const datos = { ...esquema, meta: { ...esquema.meta, modificado: new Date().toISOString() } }
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${nombreFichero(esquema.meta.titulo)}.esq.json`
    // El enlace tiene que estar en el documento y la URL viva hasta que empiece la descarga;
    // si no, algunos navegadores pierden el nombre y guardan el fichero como "download".
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    setTimeout(() => {
      a.remove()
      URL.revokeObjectURL(url)
    }, 1000)
  }

  function cambiarModo(m: Modo) {
    setModo(m)
    setEntradas(ENTRADAS_INICIALES)
    setPendiente(null)
    setSeleccion(null)
  }

  const avisos = useMemo(() => revisarEsquema(esquema), [esquema])
  const explicaciones = modo === 'simular' ? explicarSimulacion(esquema, resultado.entradas, resultado) : []
  const excitados = esquema.componentes.filter((c) => resultado.accionados.has(c.id) || resultado.memoria.excitados.has(c.id))

  return (
    <div className="app">
      <header>
        <div className="marca">
          <img src={`${import.meta.env.BASE_URL}marca/circuito-vivo-simbolo.svg`} alt="" />
          <h1>
            Circuito Vivo <span className="cv-resaltado">Lab</span>
          </h1>
        </div>
        <input className="titulo" value={esquema.meta.titulo} onChange={(e) => setEsquema({ ...esquema, meta: { ...esquema.meta, titulo: e.target.value } }, 'titulo')} aria-label="Título del esquema" />
        <div className="acciones">
          <button onClick={deshacer} disabled={!historial.puedeDeshacer || modo !== 'editar'} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">
            ↶
          </button>
          <button onClick={rehacer} disabled={!historial.puedeRehacer || modo !== 'editar'} title="Rehacer (Ctrl+Y)" aria-label="Rehacer">
            ↷
          </button>
          <button onClick={() => confirm('¿Empezar un esquema nuevo? Se perderá el actual si no lo has guardado.') && setEsquema(esquemaVacio())}>Nuevo</button>
          <label className="boton">
            Abrir
            <input type="file" accept=".json,.esq.json" onChange={abrir} hidden />
          </label>
          <button onClick={guardar}>Guardar</button>
          <select value="" onChange={(e) => e.target.value && setEsquema(leerEsquema(EJEMPLOS[e.target.value]))} aria-label="Ejemplos">
            <option value="">Ejemplos…</option>
            {Object.keys(EJEMPLOS).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <div className="modo">
          <button className={modo === 'editar' ? 'activo' : ''} onClick={() => cambiarModo('editar')}>
            ✎ Editar
          </button>
          <button className={modo === 'simular' ? 'activo' : ''} onClick={() => cambiarModo('simular')}>
            ▶ Simular
          </button>
        </div>
      </header>
      <div className="franja" />

      <nav className="hojas">
        <button className={dividido ? 'activo' : ''} onClick={() => {
            setDividido(true)
            setZoom({})
            setAnchos({})
          }}
          title="Mando y potencia a la vez, una al lado de la otra">
          Las dos hojas
        </button>
        {esquema.hojas.map((h) => (
          <button
            key={h.id}
            className={!dividido && h.id === hoja ? 'activo' : ''}
            onClick={() => {
              setDividido(false)
              setHoja(h.id)
              setZoom({})
              setAnchos({})
            }}
          >
            {h.nombre}
          </button>
        ))}
        {(dividido || tipoHoja === 'potencia') && (
          <div className="vista" role="group" aria-label="Forma de dibujar la potencia">
            {vista === 'unifilar' && <span className="nota-vista">Potencia en unifilar, solo lectura: vuelve a multifilar para editarla.</span>}
            <button className={vista === 'multifilar' ? 'activo' : ''} onClick={() => setVista('multifilar')} title="Un cable por conductor: L1, L2, L3, N y PE">
              Multifilar
            </button>
            <button className={vista === 'unifilar' ? 'activo' : ''} onClick={() => setVista('unifilar')} title="Una sola línea por grupo de conductores, con un trazo por conductor">
              Unifilar
            </button>
          </div>
        )}
      </nav>

      {error && (
        <div className="error error-fichero" role="alert">
          <p>
            {error.resumen}{' '}
            <button className="cerrar" onClick={() => setError(null)} aria-label="Cerrar el aviso">
              ×
            </button>
          </p>
          {error.detalles.length > 0 && (
            <details>
              <summary>Ver detalles ({error.detalles.length})</summary>
              <ul>
                {error.detalles.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <div className="cuerpo">
        {plegado ? (
          <aside className="plegado">
            <button className="plegar" onClick={() => cambiarPlegado(false)} title="Mostrar el panel de elementos" aria-label="Mostrar el panel de elementos">
              »
            </button>
          </aside>
        ) : (
        <aside ref={panel} style={{ width: anchoPanel }}>
          <button className="plegar" onClick={() => cambiarPlegado(true)} title="Ocultar el panel para tener más sitio para el esquema" aria-label="Ocultar el panel de elementos">
            «
          </button>
          {modo === 'editar' ? (
            <>
              <h3>Elementos</h3>
              <div className="arbol">
                {CATEGORIAS.map((cat) => {
                  const piezas = PLANTILLAS.filter((p) => p.hoja === tipoHoja && p.categoria === cat)
                  if (!piezas.length) return null
                  return (
                    <details key={cat} open>
                      <summary>{cat}</summary>
                      <div className="paleta">
                        {piezas.map((p) => (
                          <button
                            key={p.nombre}
                            title={p.nombre}
                            className={pendiente?.tipo === 'plantilla' && pendiente.plantilla.nombre === p.nombre ? 'activo' : ''}
                            onClick={() => setPendiente({ tipo: 'plantilla', plantilla: { ...p, hoja: hoja as 'mando' } })}
                          >
                            <IconoPieza tipo={p.tipo} parte={p.parte} />
                            <span>{p.nombre}</span>
                          </button>
                        ))}
                      </div>
                    </details>
                  )
                })}
              </div>
              {esquema.componentes.some((c) => partesAdicionales(c).length) && (
                <>
                  <h3>Partes de aparatos existentes</h3>
                  <div className="arbol">
                    {esquema.componentes
                      .filter((c) => partesAdicionales(c).length)
                      .map((c) => (
                        <details key={c.id}>
                          <summary>
                            {esAlimentacion(c.tipo) ? (
                              `${NOMBRE_TIPO[c.tipo][0].toUpperCase()}${NOMBRE_TIPO[c.tipo].slice(1)} ${c.tipo === 'alimentacion_monofasica' ? '' : (c.etiqueta ?? '')}`
                            ) : (
                              <>
                                <span className="ref">-{c.etiqueta ?? c.id}</span> {NOMBRE_TIPO[c.tipo]}
                              </>
                            )}
                          </summary>
                          <div className="paleta">
                            {partesAdicionales(c).map((pa) => (
                              <button
                                key={pa.parte}
                                title={`${c.etiqueta ?? c.id}: ${pa.nombre}`}
                                className={pendiente?.tipo === 'parte' && pendiente.componente === c.id && pendiente.parte === pa.parte ? 'activo' : ''}
                                onClick={() => setPendiente({ tipo: 'parte', componente: c.id, parte: pa.parte, nombre: pa.nombre })}
                              >
                                <IconoPieza tipo={c.tipo} parte={pa.parte} />
                                <span>{pa.nombre}</span>
                              </button>
                            ))}
                          </div>
                        </details>
                      ))}
                  </div>
                </>
              )}
              {pendiente && <p className="ayuda">Haz clic en la rejilla para colocar la pieza. Esc para cancelar.</p>}
              {!pendiente && <p className="ayuda">Arrastra para mover. Clic en un borne y luego en otro para cablear. Supr para borrar lo seleccionado.</p>}

              {cableSel && (
                <div className="propiedades">
                  <h3>Cable</h3>
                  <p className="ayuda">Arrastra los cuadraditos para mover cada tramo. Doble clic sobre el cable para hacer un codo nuevo en ese punto.</p>
                  <div className="botones">
                    <button disabled={!cableSel.puntos?.length} onClick={() => setEsquema(cambiarRecorrido(esquema, cableSel.id))}>
                      Recorrido automático
                    </button>
                    <button
                      onClick={() => {
                        setEsquema(borrarConexion(esquema, cableSel.id))
                        setSeleccion(null)
                      }}
                    >
                      Borrar
                    </button>
                  </div>
                </div>
              )}

              {compSel && elementoSel && (
                <div className="propiedades">
                  <h3>Propiedades</h3>
                  <label>
                    Referencia
                    <input value={compSel.etiqueta ?? ''} onChange={(e) => setEsquema(renombrarComponente(esquema, compSel.id, e.target.value), `ref:${compSel.id}`)} />
                  </label>
                  <label>
                    Descripción
                    <input value={compSel.descripcion ?? ''} onChange={(e) => setEsquema({ ...esquema, componentes: esquema.componentes.map((c) => (c.id === compSel.id ? { ...c, descripcion: e.target.value } : c)) }, `desc:${compSel.id}`)} />
                  </label>
                  {compSel.tipo === 'temporizador_conexion' && (
                    <label>
                      Tiempo (s)
                      <input type="number" min={0} step={0.5} value={Number(compSel.parametros?.tiempo ?? 0)} onChange={(e) => setEsquema(cambiarParametro(esquema, compSel.id, 'tiempo', Number(e.target.value)))} />
                    </label>
                  )}
                  {compSel.tipo === 'piloto' && (
                    <label>
                      Color
                      <select value={String(compSel.parametros?.color ?? 'verde')} onChange={(e) => setEsquema(cambiarParametro(esquema, compSel.id, 'color', e.target.value))}>
                        {['verde', 'rojo', 'amarillo', 'blanco', 'azul'].map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    onClick={() => {
                      setEsquema(borrarElemento(esquema, elementoSel.id))
                      setSeleccion(null)
                    }}
                  >
                    Borrar
                  </button>
                </div>
              )}
              <h3>Revisión del esquema</h3>
              {avisos.length === 0 ? (
                <p className="ayuda">Sin avisos.</p>
              ) : (
                <ul className="avisos">
                  {avisos.map((a, i) => (
                    <li key={i} className={`cv-aviso ${a.nivel === 'grave' ? 'cv-aviso--peligro' : ''}`}>
                      {a.nivel === 'grave' && <strong>⚠ </strong>}
                      {conRefs(a.texto)}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <h3>Simulación</h3>
              <p className="ayuda">Mantén pulsados los pulsadores con el ratón o el dedo. Clic en interruptores, magnetotérmicos y relés térmicos para cambiarlos.</p>
              <button onClick={() => cambiarModo('simular')}>↺ Reiniciar</button>
              {resultado.oscila && <p className="error">El circuito no se estabiliza: un contactor se activa y se desactiva sin parar.</p>}
              <h3>Estado</h3>
              <ul className="estado">
                {excitados.length === 0 && <li>Ninguna bobina excitada</li>}
                {excitados.map((c) => (
                  <li key={c.id}>
                    {c.etiqueta ?? c.id}: {resultado.accionados.has(c.id) ? 'contactos accionados' : 'bobina excitada, esperando tiempo'}
                  </li>
                ))}
                {[...resultado.motores].map(([id, m]) => (
                  <li key={id}>
                    {esquema.componentes.find((c) => c.id === id)?.etiqueta ?? id}: {m.gira ? `gira ${m.sentido === 1 ? 'a derechas' : 'a izquierdas'}${m.conexion ? ` en ${m.conexion === 'estrella' ? 'estrella' : 'triángulo'}` : ''}` : m.sinFase.length < 3 ? `parado, sin fase en ${m.sinFase.join(', ')}` : 'parado'}
                  </li>
                ))}
                {[...entradas.termicosDisparados].map((id) => (
                  <li key={id}>{id}: relé térmico disparado</li>
                ))}
                {[...entradas.magnetotermicosAbiertos].map((id) => (
                  <li key={id}>{id}: magnetotérmico abierto</li>
                ))}
                {[...(resultado.memoria.disparadas?.keys() ?? [])].map((id) => (
                  <li key={`d-${id}`}>
                    {esquema.componentes.find((c) => c.id === id)?.etiqueta ?? id}: {esMagnetotermico(esquema.componentes.find((c) => c.id === id)?.tipo) ? 'ha disparado por cortocircuito' : 'fundido por cortocircuito'}
                  </li>
                ))}
              </ul>
              {explicaciones.length > 0 && (
                <>
                  <h3>¿Por qué está en reposo?</h3>
                  <ul className="avisos">
                    {explicaciones.map((x) => (
                      <li key={x.componente} className="cv-aviso">
                        {conRefs(x.texto)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          <h3>Colores de los cables</h3>
          <Leyenda />
        </aside>
        )}
        {!plegado && (
          <div
            className="separador"
            role="separator"
            aria-orientation="vertical"
            title="Arrastra para cambiar el ancho del panel"
            onPointerDown={(ev) => {
              ;(ev.target as Element).setPointerCapture(ev.pointerId)
              setRedimensionando(true)
            }}
            onPointerMove={(ev) => {
              if (!redimensionando || !panel.current) return
              const izquierda = panel.current.getBoundingClientRect().left
              setAnchoPanel(Math.round(Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, ev.clientX - izquierda))))
            }}
            onPointerUp={() => {
              setRedimensionando(false)
              guardarPreferencia(CLAVE_ANCHO, String(anchoPanel))
            }}
          />
        )}

        <main className="zona-lienzo">
          {puentesNeutroTierra(esquema, entradas, resultado.accionados).map((h) => (
            <p key={`npe-${h}`} className="aviso-info" role="status">
              ℹ {textoPuenteNeutroTierra(esquema.hojas.find((x) => x.id === h)?.nombre ?? h)}
            </p>
          ))}
          {resultado.cortocircuitos.map((c, i) => {
            const aparatos = aparatosDelCorto(esquema, c.elementos)
            return (
              <p key={i} className="error aviso-corto" role="alert">
                ⚠ {conRefs(explicarCortocircuito(c.descripcion, esquema.hojas.find((h) => h.id === c.hoja)?.nombre ?? c.hoja))}{' '}
                {aparatos ? <>El camino del cortocircuito está en rojo: pasa por {conRefs(aparatos)}. Busca ahí el cable mal puesto.</> : 'El cable del cortocircuito está marcado en rojo.'}
                {c.disparo && <> {conRefs(textoDisparo(esquema, c.disparo))}</>}
                {!dividido && c.hoja !== hoja && <button onClick={() => setHoja(c.hoja)}>Ver {esquema.hojas.find((h) => h.id === c.hoja)?.nombre ?? c.hoja}</button>}
              </p>
            )
          })}
          <div ref={paneles} className={`paneles${dividido ? ' dividido' : ''}`}>
            {hojasVisibles.map((h) => {
              const z = zoom[h.id] ?? (dividido ? 0.8 : 1)
              const cambiarZoom = (n: number) => setZoom((zz) => ({ ...zz, [h.id]: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(n * 10) / 10)) }))
              return (
                <section key={h.id} className={`panel${h.id === hoja ? ' activo' : ''}`} onPointerDownCapture={() => !pendiente && h.id !== hoja && setHoja(h.id)}>
                  <div className="panel-barra">
                    {dividido && <span className="panel-nombre">{h.nombre}</span>}
                    <div className="zoom" role="group" aria-label={`Zoom de ${h.nombre}`}>
                      <button onClick={() => cambiarZoom(z - 0.1)} disabled={z <= ZOOM_MIN} title="Reducir" aria-label="Reducir">
                        −
                      </button>
                      <button className="zoom-valor" onClick={() => cambiarZoom(1)} title="Volver al 100 %">
                        {Math.round(z * 100)} %
                      </button>
                      <button onClick={() => cambiarZoom(z + 0.1)} disabled={z >= ZOOM_MAX} title="Ampliar" aria-label="Ampliar">
                        +
                      </button>
                      <button
                        onClick={() => anchos[h.id] && setZoom((zz) => ({ ...zz, [h.id]: zoomEncajado(esquema, h.id, anchos[h.id], ZOOM_MIN) }))}
                        title="Ver la hoja entera a lo ancho del panel"
                      >
                        Encajar
                      </button>
                    </div>
                  </div>
                  <div className="panel-lienzo" data-hoja={h.id}>
                    <Lienzo
                      esquema={esquema}
                      hoja={h.id}
                      modo={modo}
                      entradas={entradas}
                      resultado={resultado}
                      seleccion={seleccion}
                      colocando={!!pendiente && h.id === hoja}
                      // La vista unifilar es solo para ver la potencia; al colocar una pieza se vuelve a multifilar.
                      unifilar={h.tipo === 'potencia' && vista === 'unifilar' && !pendiente}
                      zoom={z}
                      onColocar={(x, y) => {
                        if (!pendiente) return
                        const r =
                          pendiente.tipo === 'plantilla'
                            ? colocarPlantilla(esquema, { ...pendiente.plantilla, hoja: h.id as 'mando' }, x, y)
                            : anadirParte(esquema, pendiente.componente, pendiente.parte, h.id, x, y)
                        setEsquema(r.esquema)
                        setSeleccion({ tipo: 'elemento', id: r.elemento })
                        setPendiente(null)
                      }}
                      onMover={(id, x, y) => setEsquema((s) => moverElemento(s, id, x, y))}
                      onRecorrido={(id, puntos) => setEsquema((s) => cambiarRecorrido(s, id, puntos))}
                      onConectar={(a, b) => {
                        const motivo = motivoSinCable(esquema, a, b)
                        if (motivo) setAviso(motivo)
                        else setEsquema((s) => conectar(s, h.id, a, b))
                      }}
                      onSeleccionar={setSeleccion}
                      onPulsar={(id, ap) => setEntradas((e) => ({ ...e, pulsados: alternar(e.pulsados, id, ap) }))}
                      onConmutar={(id) => {
                        // Una protección disparada se rearma con un clic (el magnetotérmico se cierra, el fusible se cambia).
                        if (memoria.current.disparadas?.has(id)) {
                          memoria.current = rearmar(memoria.current, id)
                          setEntradas((e) => ({ ...e }))
                          return
                        }
                        const tipo = esquema.componentes.find((c) => c.id === id)?.tipo
                        setEntradas((e) =>
                          tipo === 'interruptor'
                            ? { ...e, interruptoresCerrados: alternar(e.interruptoresCerrados, id) }
                            : esMagnetotermico(tipo)
                              ? { ...e, magnetotermicosAbiertos: alternar(e.magnetotermicosAbiertos, id) }
                              : { ...e, termicosDisparados: alternar(e.termicosDisparados, id) },
                        )
                      }}
                    />
                  </div>
                </section>
              )
            })}
          </div>
        </main>
      </div>
      {aviso && (
        <p className="aviso-breve" role="status" onClick={() => setAviso(null)}>
          {aviso}
        </p>
      )}
      <footer>
        Software libre GPL-3.0 · Símbolos CC-BY-SA 4.0 · <a href="https://github.com/somoscircuitovivo/lab">Código fuente</a> · Logotipo y marca © Circuito Vivo
      </footer>
    </div>
  )
}
