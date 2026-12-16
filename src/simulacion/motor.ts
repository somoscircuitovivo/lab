// Motor de simulación lógica de automatismos cableados.
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Idea: cada borne es un nodo. Los cables y los contactos cerrados unen nodos en "redes".
// Una carga (bobina, piloto) se excita si un borne está en una red con fase y el otro en una red con neutro.
// Los contactores cambian sus contactos cuando su bobina se excita, lo que puede cambiar las redes,
// así que se repite hasta que nada cambia (punto fijo), partiendo del estado anterior (memoria).

import { bornesDeElemento, esAlimentacion, esMagnetotermico, type Elemento, type Esquema } from '../modelo/esquema'
import { caminosCortocircuito, type CaminoCorto } from './cortocircuito'

/** Lo que el usuario ha tocado. */
export interface Entradas {
  /** Pulsadores que se mantienen apretados. */
  pulsados: ReadonlySet<string>
  /** Interruptores cerrados. */
  interruptoresCerrados: ReadonlySet<string>
  /** Magnetotérmicos abiertos (por defecto están cerrados). */
  magnetotermicosAbiertos: ReadonlySet<string>
  /** Relés térmicos disparados. */
  termicosDisparados: ReadonlySet<string>
  /** Fusibles fundidos (por un cortocircuito). */
  fusiblesFundidos?: ReadonlySet<string>
}

export type Cortocircuito = {
  hoja: string
  descripcion: string
  conexiones: string[]
  elementos: string[]
  /** Protección que ha disparado (magnetotérmico) o se ha fundido (fusible) por este cortocircuito. */
  disparo?: string
}

/** Memoria entre pasos de simulación. */
export interface Memoria {
  /** Contactores y temporizadores con la bobina excitada en el paso anterior. */
  excitados: ReadonlySet<string>
  /** Instante (s) en que se excitó cada temporizador. */
  excitadoDesde: ReadonlyMap<string, number>
  /** Protecciones que han saltado por un cortocircuito, con el cortocircuito. Siguen así hasta rearmarlas. */
  disparadas?: ReadonlyMap<string, Cortocircuito>
}

export const MEMORIA_INICIAL: Memoria = { excitados: new Set(), excitadoDesde: new Map() }

export const ENTRADAS_INICIALES: Entradas = {
  pulsados: new Set(),
  interruptoresCerrados: new Set(),
  magnetotermicosAbiertos: new Set(),
  termicosDisparados: new Set(),
}

export interface EstadoMotor {
  gira: boolean
  /** 1 = sentido horario (L1-U, L2-V, L3-W o rotación par), -1 = antihorario. */
  sentido: 0 | 1 | -1
  /** Bornes del motor sin fase (en el de 6 bornes, solo U1, V1 y W1). */
  sinFase: string[]
  /** Motor de 6 bornes: estrella si U2, V2 y W2 están unidos sin fase; triángulo si cada devanado tiene dos fases distintas. */
  conexion?: 'estrella' | 'triangulo'
}

export interface Resultado {
  memoria: Memoria
  /** Componentes cuyos contactos están accionados (contactores excitados, temporizadores cumplidos). */
  accionados: Set<string>
  /** Elementos de carga (bobina, piloto) con tensión. */
  cargasExcitadas: Set<string>
  motores: Map<string, EstadoMotor>
  /** Conexiones con tensión (unidas a una fase). */
  conexionesConTension: Set<string>
  /** Hojas donde hay un cortocircuito, con descripción. */
  cortocircuitos: Cortocircuito[]
  /** Entradas con las protecciones disparadas ya aplicadas: las que ve el circuito. */
  entradas: Entradas
  /** El circuito no se estabiliza (relé que vibra). */
  oscila: boolean
}

export class Redes {
  private padre = new Map<string, string>()
  buscar(a: string): string {
    let p = this.padre.get(a) ?? a
    if (p !== a) {
      p = this.buscar(p)
      this.padre.set(a, p)
    }
    return p
  }
  unir(a: string, b: string) {
    const ra = this.buscar(a)
    const rb = this.buscar(b)
    if (ra !== rb) this.padre.set(ra, rb)
  }
}

export const nodo = (el: string, borne: string) => `${el}:${borne}`
export const FASES = ['L1', 'L2', 'L3'] as const

/** Pares de bornes que conducen dentro de un elemento, según el estado. */
export function paresConductores(esq: Esquema, el: Elemento, tipo: string, ent: Entradas, accionados: ReadonlySet<string>): [string, string][] {
  const b = bornesDeElemento(esq, el)
  const c = el.componente
  const pares = (): [string, string][] => {
    const r: [string, string][] = []
    for (let i = 0; i + 1 < b.length; i += 2) r.push([b[i], b[i + 1]])
    return r
  }
  switch (el.parte) {
    case 'fusible':
      return ent.fusiblesFundidos?.has(c) ? [] : pares()
    case 'polos':
      if (esMagnetotermico(tipo)) return ent.magnetotermicosAbiertos.has(c) ? [] : pares()
      if (tipo === 'fusible') return ent.fusiblesFundidos?.has(c) ? [] : pares()
      return pares() // polos del relé térmico: siempre conducen
    case 'contacto_principal':
      return accionados.has(c) ? pares() : []
    case 'contacto_na': {
      let cerrado = false
      if (tipo === 'pulsador_na') cerrado = ent.pulsados.has(c)
      else if (tipo === 'interruptor') cerrado = ent.interruptoresCerrados.has(c)
      else if (tipo === 'rele_termico') cerrado = ent.termicosDisparados.has(c)
      else cerrado = accionados.has(c)
      return cerrado ? pares() : []
    }
    case 'contacto_nc': {
      let abierto = false
      if (tipo === 'pulsador_nc') abierto = ent.pulsados.has(c)
      else if (tipo === 'rele_termico') abierto = ent.termicosDisparados.has(c)
      else abierto = accionados.has(c)
      return abierto ? [] : pares()
    }
    default:
      return [] // fuentes y cargas no unen sus bornes
  }
}

export interface Analisis {
  redes: Redes
  fuentes: Map<string, Set<string>> // raíz de red -> {'L','N','L1',...}
}

export function analizar(esq: Esquema, ent: Entradas, accionados: ReadonlySet<string>): Analisis {
  const redes = new Redes()
  const tipos = new Map(esq.componentes.map((c) => [c.id, c.tipo]))
  // Todas las fases de una misma alimentación son el mismo punto, aunque se dibujen varias veces.
  for (const el of esq.elementos) {
    const t = tipos.get(el.componente)!
    if (el.parte === 'fase') redes.unir(nodo(el.id, 'L'), `fuente:${el.componente}:L`)
    if (el.parte === 'neutro') redes.unir(nodo(el.id, 'N'), `fuente:${el.componente}:N`)
    if (el.parte === 'red') for (const b of bornesDeElemento(esq, el)) redes.unir(nodo(el.id, b), `fuente:${el.componente}:${b}`)
    if (el.parte === 'tierra' && esAlimentacion(t)) redes.unir(nodo(el.id, 'PE'), `fuente:${el.componente}:PE`)
    for (const [a, b] of paresConductores(esq, el, t, ent, accionados)) redes.unir(nodo(el.id, a), nodo(el.id, b))
  }
  for (const cx of esq.conexiones) redes.unir(nodo(cx.desde.elemento, cx.desde.borne), nodo(cx.hasta.elemento, cx.hasta.borne))

  const fuentes = new Map<string, Set<string>>()
  const marcar = (clave: string, que: string) => {
    const r = redes.buscar(clave)
    if (!fuentes.has(r)) fuentes.set(r, new Set())
    fuentes.get(r)!.add(que)
  }
  for (const c of esq.componentes) {
    if (c.tipo === 'alimentacion_monofasica') {
      marcar(`fuente:${c.id}:L`, 'L')
      marcar(`fuente:${c.id}:N`, 'N')
    }
    if (c.tipo === 'red_trifasica') for (const f of FASES) marcar(`fuente:${c.id}:${f}`, f)
    if (c.tipo === 'red_trifasica_n') for (const f of [...FASES, 'N']) marcar(`fuente:${c.id}:${f}`, f)
    if (esAlimentacion(c.tipo) && esq.elementos.some((e) => e.componente === c.id && e.parte === 'tierra')) marcar(`fuente:${c.id}:PE`, 'PE')
  }
  return { redes, fuentes }
}

export const tieneFase = (s?: Set<string>) => !!s && (s.has('L') || s.has('L1') || s.has('L2') || s.has('L3'))

function cargasConTension(esq: Esquema, a: Analisis): Set<string> {
  const r = new Set<string>()
  for (const el of esq.elementos) {
    if (el.parte !== 'bobina' && el.parte !== 'piloto') continue
    const [b1, b2] = bornesDeElemento(esq, el)
    const s1 = a.fuentes.get(a.redes.buscar(nodo(el.id, b1)))
    const s2 = a.fuentes.get(a.redes.buscar(nodo(el.id, b2)))
    const ok = (x?: Set<string>, y?: Set<string>) => tieneFase(x) && !!y?.has('N')
    if (ok(s1, s2) || ok(s2, s1)) r.add(el.id)
  }
  return r
}

/** Un paso de simulación con unas entradas ya decididas. */
function paso(esq: Esquema, ent: Entradas, memoria: Memoria, t: number): Resultado {
  const componentes = new Map(esq.componentes.map((c) => [c.id, c]))
  const elementos = new Map(esq.elementos.map((e) => [e.id, e]))
  let excitados = new Set(memoria.excitados)
  const excitadoDesde = new Map(memoria.excitadoDesde)

  const accionadosDe = (exc: Set<string>) => {
    const acc = new Set<string>()
    for (const id of exc) {
      const c = componentes.get(id)
      if (!c) continue
      if (c.tipo === 'temporizador_conexion') {
        const tiempo = Number(c.parametros?.tiempo ?? 0)
        const desde = excitadoDesde.get(id)
        if (desde !== undefined && t - desde >= tiempo) acc.add(id)
      } else acc.add(id)
    }
    return acc
  }

  let oscila = false
  let analisis!: Analisis
  let cargas!: Set<string>
  const vistos = new Set<string>()
  for (let i = 0; i < 50; i++) {
    const acc = accionadosDe(excitados)
    analisis = analizar(esq, ent, acc)
    cargas = cargasConTension(esq, analisis)
    const nuevos = new Set<string>()
    for (const id of cargas) {
      const el = elementos.get(id)!
      if (el.parte === 'bobina') nuevos.add(el.componente)
    }
    for (const id of nuevos) if (!excitadoDesde.has(id)) excitadoDesde.set(id, t)
    for (const id of [...excitadoDesde.keys()]) if (!nuevos.has(id)) excitadoDesde.delete(id)
    const firma = [...nuevos].sort().join(',')
    if (firma === [...excitados].sort().join(',')) break
    if (vistos.has(firma)) {
      oscila = true
      break
    }
    vistos.add(firma)
    excitados = nuevos
  }

  const accionados = accionadosDe(excitados)

  // Motores
  const motores = new Map<string, EstadoMotor>()
  for (const el of esq.elementos) {
    if (el.parte !== 'motor') continue
    const bornes = bornesDeElemento(esq, el)
    const redDe = (b: string) => analisis.redes.buscar(nodo(el.id, b))
    const faseDe = (b: string) => {
      const s = analisis.fuentes.get(redDe(b))
      const f = s ? FASES.filter((x) => s.has(x)) : []
      return f.length === 1 ? f[0] : null
    }
    const principio = bornes.slice(0, 3) // U V W o U1 V1 W1
    const fasesEn = principio.map(faseDe)
    const sinFase = principio.filter((_, i) => !fasesEn[i])
    let gira = sinFase.length === 0 && new Set(fasesEn).size === 3
    let conexion: EstadoMotor['conexion']
    if (bornes.length === 6 && gira) {
      // Placa: U1 V1 W1 / W2 U2 V2. Devanados U1-U2, V1-V2, W1-W2.
      const [, , , w2, u2, v2] = bornes
      const finales = [u2, v2, w2]
      const fasesFinales = finales.map(faseDe)
      const redesFinales = new Set(finales.map(redDe))
      if (redesFinales.size === 1 && !analisis.fuentes.get(redDe(u2))?.size) conexion = 'estrella'
      else if (fasesFinales.every((f, i) => f && f !== fasesEn[i]) && new Set(fasesFinales).size === 3) conexion = 'triangulo'
      else gira = false
    }
    let sentido: 0 | 1 | -1 = 0
    if (gira) {
      const idx = fasesEn.map((f) => FASES.indexOf(f!))
      // Rotación par (0,1,2)/(1,2,0)/(2,0,1) = horario
      sentido = (idx[1] - idx[0] + 3) % 3 === 1 ? 1 : -1
    }
    const previo = motores.get(el.componente)
    if (!previo || gira) motores.set(el.componente, { gira, sentido, sinFase, ...(conexion ? { conexion } : {}) })
  }

  // Tensión en cables
  const conexionesConTension = new Set<string>()
  for (const cx of esq.conexiones) {
    const s = analisis.fuentes.get(analisis.redes.buscar(nodo(cx.desde.elemento, cx.desde.borne)))
    if (tieneFase(s)) conexionesConTension.add(cx.id)
  }

  // Cortocircuitos: una red que contiene dos fuentes distintas
  const cortocircuitos: Resultado['cortocircuitos'] = []
  const caminos = analisis.fuentes.size ? caminosCortocircuito(esq, ent, accionados, analisis) : new Map<string, CaminoCorto>()
  for (const [raiz, s] of analisis.fuentes) {
    const sinPE = [...s].filter((x) => x !== 'PE').sort()
    const derivacion = s.has('PE') && tieneFase(s)
    // Neutro unido a tierra no es un cortocircuito (puesta a tierra del neutro).
    if (sinPE.length < 2 && !derivacion) continue
    const hoja = esq.elementos.find((e) => bornesDeElemento(esq, e).some((b) => analisis.redes.buscar(nodo(e.id, b)) === raiz))?.hoja ?? ''
    cortocircuitos.push({
      hoja,
      descripcion: sinPE.length >= 2 ? `Cortocircuito entre ${sinPE.join(' y ')}` : `Derivación a tierra entre ${sinPE.join(' y ')} y PE`,
      conexiones: caminos.get(raiz)?.conexiones ?? [],
      elementos: caminos.get(raiz)?.elementos ?? [],
    })
  }

  return {
    entradas: ent,
    memoria: { excitados, excitadoDesde },
    accionados,
    cargasExcitadas: cargas,
    motores,
    conexionesConTension,
    cortocircuitos,
    oscila,
  }
}

/** La protección (magnetotérmico o fusible) más cercana a la alimentación en el camino de un cortocircuito. */
export function proteccionEnCamino(esq: Esquema, elementos: string[]): string | null {
  for (const id of elementos) {
    const el = esq.elementos.find((e) => e.id === id)
    const tipo = el && esq.componentes.find((c) => c.id === el.componente)?.tipo
    if (!el || !tipo) continue
    if (el.parte === 'fusible' || (el.parte === 'polos' && (tipo === 'fusible' || esMagnetotermico(tipo)))) return el.componente
  }
  return null
}

/** Entradas con las protecciones disparadas: magnetotérmicos abiertos y fusibles fundidos. */
function conDisparos(esq: Esquema, ent: Entradas, disparadas: ReadonlyMap<string, Cortocircuito>): Entradas {
  if (!disparadas.size) return ent
  const magneto = new Set(ent.magnetotermicosAbiertos)
  const fundidos = new Set(ent.fusiblesFundidos ?? [])
  for (const id of disparadas.keys()) {
    if (esMagnetotermico(esq.componentes.find((c) => c.id === id)?.tipo)) magneto.add(id)
    else fundidos.add(id)
  }
  return { ...ent, magnetotermicosAbiertos: magneto, fusiblesFundidos: fundidos }
}

/**
 * Calcula un paso de simulación en el instante `t` (segundos).
 * Con `proteger`, un cortocircuito hace saltar la protección de su camino (magnetotérmico o fusible),
 * que queda disparada en la memoria hasta que se rearme.
 */
export function simular(esq: Esquema, ent: Entradas, memoria: Memoria, t: number, proteger = false): Resultado {
  const disparadas = new Map(memoria.disparadas ?? [])
  let r = paso(esq, conDisparos(esq, ent, disparadas), memoria, t)
  for (let i = 0; proteger && i < 6; i++) {
    const corto = r.cortocircuitos.find((c) => {
      const p = proteccionEnCamino(esq, c.elementos)
      return p && !disparadas.has(p)
    })
    if (!corto) break
    disparadas.set(proteccionEnCamino(esq, corto.elementos)!, { ...corto, disparo: proteccionEnCamino(esq, corto.elementos)! })
    r = paso(esq, conDisparos(esq, ent, disparadas), memoria, t)
  }
  if (!disparadas.size) return r
  return { ...r, cortocircuitos: [...disparadas.values(), ...r.cortocircuitos], memoria: { ...r.memoria, disparadas } }
}

/** Memoria con una protección rearmada (vuelta a cerrar o fusible cambiado). */
export function rearmar(memoria: Memoria, componente: string): Memoria {
  if (!memoria.disparadas?.has(componente)) return memoria
  const disparadas = new Map(memoria.disparadas)
  disparadas.delete(componente)
  return { ...memoria, disparadas }
}
