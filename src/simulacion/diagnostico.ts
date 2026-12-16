// Diagnóstico explicado: avisos del esquema y el porqué de lo que no funciona, en lenguaje de aula.
// SPDX-License-Identifier: GPL-3.0-or-later

import { bornesDeElemento, esAlimentacion, type Componente, type Elemento, type Esquema } from '../modelo/esquema'
import { analizar, FASES, nodo, paresConductores, tieneFase, type Entradas, type Resultado } from './motor'

export interface Aviso {
  /** grave: el circuito no puede funcionar así; consejo: funciona, pero no es lo correcto. */
  nivel: 'grave' | 'consejo'
  texto: string
  /** Elementos a los que se refiere, para resaltarlos. */
  elementos: string[]
}

export interface Explicacion {
  /** Componente explicado (contactor, temporizador o motor). */
  componente: string
  texto: string
}

/** Referencia con guion, como en la norma: -KM1. */
export const ref = (c?: Componente, id?: string) => `-${c?.etiqueta ?? id ?? '?'}`

const NOMBRE_PARTE: Record<string, string> = {
  bobina: 'bobina',
  contacto_na: 'contacto NA',
  contacto_nc: 'contacto NC',
  contacto_principal: 'contactos principales',
  polos: 'polos',
  fusible: 'fusible',
  piloto: 'piloto',
  motor: 'motor',
  fase: 'fase',
  neutro: 'neutro',
  red: 'red',
  tierra: 'tierra',
}

const PARTES_DE_PASO = new Set(['fusible', 'polos', 'contacto_principal', 'contacto_na', 'contacto_nc'])

function paresPosibles(esq: Esquema, el: Elemento): [string, string][] {
  if (!PARTES_DE_PASO.has(el.parte)) return []
  const b = bornesDeElemento(esq, el)
  const r: [string, string][] = []
  for (let i = 0; i + 1 < b.length; i += 2) r.push([b[i], b[i + 1]])
  return r
}

// ---------------------------------------------------------------------------
// Revisión del esquema (sin simular)
// ---------------------------------------------------------------------------

/** Revisa el esquema dibujado y devuelve avisos de errores típicos del aula. */
export function revisarEsquema(esq: Esquema): Aviso[] {
  const avisos: Aviso[] = []
  const comps = new Map(esq.componentes.map((c) => [c.id, c]))
  const conectados = new Set<string>()
  for (const cx of esq.conexiones) {
    conectados.add(nodo(cx.desde.elemento, cx.desde.borne))
    conectados.add(nodo(cx.hasta.elemento, cx.hasta.borne))
  }

  // Bornes sin cable
  for (const el of esq.elementos) {
    const sueltos = bornesDeElemento(esq, el).filter((b) => !conectados.has(nodo(el.id, b)))
    if (!sueltos.length) continue
    const c = comps.get(el.componente)
    const que = sueltos.length === 1 ? `el borne ${sueltos[0]} no está conectado` : `los bornes ${sueltos.join(', ')} no están conectados`
    avisos.push({ nivel: 'grave', texto: `${ref(c, el.componente)} (${NOMBRE_PARTE[el.parte]}): ${que}.`, elementos: [el.id] })
  }

  const partesDe = (id: string) => esq.elementos.filter((e) => e.componente === id)
  for (const c of esq.componentes) {
    const partes = partesDe(c.id)
    if (!partes.length) continue
    const r = ref(c)
    if (c.tipo === 'contactor' || c.tipo === 'temporizador_conexion') {
      const bobinas = partes.filter((p) => p.parte === 'bobina')
      const contactos = partes.filter((p) => p.parte !== 'bobina')
      if (!bobinas.length)
        avisos.push({ nivel: 'grave', texto: `${r} tiene contactos dibujados pero no tiene bobina: nunca se activará. Añade su bobina en el esquema de mando.`, elementos: contactos.map((p) => p.id) })
      if (bobinas.length > 1) avisos.push({ nivel: 'grave', texto: `${r} tiene ${bobinas.length} bobinas dibujadas. Cada contactor tiene una sola bobina.`, elementos: bobinas.map((p) => p.id) })
      if (bobinas.length && !contactos.length)
        avisos.push({ nivel: 'consejo', texto: `${r} tiene bobina pero ningún contacto dibujado: de momento no gobierna nada.`, elementos: bobinas.map((p) => p.id) })
    }
    if (c.tipo === 'rele_termico') {
      const polos = partes.some((p) => p.parte === 'polos')
      const nc = partes.some((p) => p.parte === 'contacto_nc')
      if (polos && !nc)
        avisos.push({ nivel: 'grave', texto: `${r} protege el motor, pero su contacto 95-96 no está en el mando: si dispara, el contactor no se suelta y el motor sigue en marcha.`, elementos: partes.map((p) => p.id) })
    }
  }

  const hayTermico = esq.elementos.some((e) => e.parte === 'polos' && comps.get(e.componente)?.tipo === 'rele_termico')
  for (const el of esq.elementos.filter((e) => e.parte === 'motor')) {
    if (!esq.elementos.some((e) => e.componente === el.componente && e.parte === 'tierra'))
      avisos.push({ nivel: 'consejo', texto: `${ref(comps.get(el.componente), el.componente)} no tiene conductor de protección (PE): conecta su borne de tierra, en verde-amarillo.`, elementos: [el.id] })
  }
  for (const el of esq.elementos.filter((e) => e.parte === 'motor')) {
    if (!hayTermico)
      avisos.push({ nivel: 'consejo', texto: `${ref(comps.get(el.componente), el.componente)} no tiene relé térmico: el motor queda sin protección contra sobrecargas.`, elementos: [el.id] })
  }
  return avisos
}

// ---------------------------------------------------------------------------
// Por qué no funciona (durante la simulación)
// ---------------------------------------------------------------------------

/** Motivo por el que un contacto está abierto ahora mismo. */
function motivoAbierto(esq: Esquema, el: Elemento, par: [string, string], res: Resultado): string {
  const c = esq.componentes.find((x) => x.id === el.componente)
  const r = ref(c, el.componente)
  const bornes = el.parte === 'contacto_principal' || el.parte === 'polos' ? '' : ` (${par.join('-')})`
  const quien = `${r}${bornes}`
  switch (c?.tipo) {
    case 'pulsador_na':
      return `${quien} está abierto: hay que pulsarlo.`
    case 'pulsador_nc':
      return `${quien} está abierto porque lo estás pulsando.`
    case 'interruptor':
      return `${quien} está abierto: ciérralo.`
    case 'magnetotermico':
    case 'magnetotermico_2p':
    case 'magnetotermico_4p':
      if (res.memoria.disparadas?.has(el.componente)) return `${r} ha disparado por un cortocircuito. Arregla el cableado y haz clic en ${r} para rearmarlo.`
      return `${r} está desconectado.`
    case 'fusible':
      if (res.memoria.disparadas?.has(el.componente)) return `${r} se ha fundido por un cortocircuito. Arregla el cableado y haz clic en ${r} para cambiarlo.`
      return `${quien} está abierto.`
    case 'rele_termico':
      return el.parte === 'contacto_nc' ? `${quien} se ha abierto porque el relé térmico ha disparado. Haz clic en ${r} para rearmarlo.` : `${quien} solo se cierra cuando el relé térmico dispara.`
    case 'temporizador_conexion':
      if (el.parte === 'contacto_nc') return `${quien} se ha abierto porque ${r} ya ha cumplido su tiempo.`
      if (res.memoria.excitados.has(el.componente)) return `${quien} aún no se ha cerrado: ${r} está contando ${String(c.parametros?.tiempo ?? 0)} s.`
      return `${quien} está abierto porque la bobina de ${r} no está activada.`
    case 'contactor':
      if (el.parte === 'contacto_nc') return `${quien} está abierto porque ${r} está activado. Si es un enclavamiento, es justo lo que debe hacer.`
      if (el.parte === 'contacto_principal') return `Los contactos principales de ${r} están abiertos porque su bobina no está activada.`
      return `${quien} está abierto porque la bobina de ${r} no está activada.`
    default:
      return `${quien} está abierto.`
  }
}

/**
 * Busca qué contactos abiertos separan un borne de lo que le falta (fase o neutro).
 * Devuelve null si no hay ningún camino posible: falta un cable.
 */
function contactosQueFaltan(
  esq: Esquema,
  ent: Entradas,
  res: Resultado,
  inicio: string,
  objetivo: (s: Set<string> | undefined, red: string) => boolean,
): { el: Elemento; par: [string, string] }[] | null {
  const tipos = new Map(esq.componentes.map((c) => [c.id, c.tipo]))
  const a = analizar(esq, ent, res.accionados)
  const red = (el: string, b: string) => a.redes.buscar(nodo(el, b))
  // Aristas entre redes: contactos que ahora están abiertos
  const aristas = new Map<string, { a: string; el: Elemento; par: [string, string] }[]>()
  const anadir = (x: string, y: string, el: Elemento, par: [string, string]) => {
    if (!aristas.has(x)) aristas.set(x, [])
    aristas.get(x)!.push({ a: y, el, par })
  }
  for (const el of esq.elementos) {
    const cerrados = new Set(paresConductores(esq, el, tipos.get(el.componente)!, ent, res.accionados).map((p) => p.join('|')))
    for (const par of paresPosibles(esq, el)) {
      if (cerrados.has(par.join('|'))) continue
      const x = red(el.id, par[0])
      const y = red(el.id, par[1])
      if (x === y) continue
      anadir(x, y, el, par)
      anadir(y, x, el, par)
    }
  }
  const origen = a.redes.buscar(inicio)
  const previo = new Map<string, { desde: string; el: Elemento; par: [string, string] } | null>([[origen, null]])
  const cola = [origen]
  while (cola.length) {
    const actual = cola.shift()!
    if (objetivo(a.fuentes.get(actual), actual)) {
      const camino: { el: Elemento; par: [string, string] }[] = []
      for (let p = previo.get(actual); p; p = previo.get(p.desde)) camino.unshift({ el: p.el, par: p.par })
      return camino
    }
    for (const ar of aristas.get(actual) ?? []) {
      if (previo.has(ar.a)) continue
      previo.set(ar.a, { desde: actual, el: ar.el, par: ar.par })
      cola.push(ar.a)
    }
  }
  return null
}

/** Contacto abierto por una avería o una protección (relé térmico, magnetotérmico, fusible): se cuenta primero. */
function esAveria(esq: Esquema, el: Elemento): boolean {
  const tipo = esq.componentes.find((c) => c.id === el.componente)?.tipo
  return (tipo === 'rele_termico' && el.parte === 'contacto_nc') || el.parte === 'fusible' || (el.parte === 'polos' && tipo !== 'rele_termico')
}

function explicarCamino(esq: Esquema, res: Resultado, camino: { el: Elemento; par: [string, string] }[]): string {
  const motivos = (lista: typeof camino) => [...new Set(lista.map((p) => motivoAbierto(esq, p.el, p.par, res)))].join(' ')
  const averias = camino.filter((p) => esAveria(esq, p.el))
  const resto = camino.filter((p) => !esAveria(esq, p.el))
  // Lo que bloquea de verdad va delante: pulsar S1 no sirve de nada con el térmico disparado.
  if (averias.length && resto.length) return `${motivos(averias)} Después: ${motivos(resto)}`
  return motivos(camino)
}

/** Explica por qué cada contactor, temporizador o motor parado no está funcionando. */
export function explicarSimulacion(esq: Esquema, ent: Entradas, res: Resultado): Explicacion[] {
  const out: Explicacion[] = []
  const comps = new Map(esq.componentes.map((c) => [c.id, c]))

  for (const el of esq.elementos) {
    if (el.parte !== 'bobina') continue
    if (res.memoria.excitados.has(el.componente)) continue
    const c = comps.get(el.componente)
    const [b1, b2] = bornesDeElemento(esq, el)
    const partes: string[] = []
    const lado = (b: string, que: 'fase' | 'neutro') => {
      const camino = contactosQueFaltan(esq, ent, res, nodo(el.id, b), que === 'fase' ? (s) => tieneFase(s) : (s) => !!s?.has('N'))
      if (camino === null) return `${b} no llega ${que === 'fase' ? 'a la fase' : 'al neutro'} por ningún camino: falta un cable.`
      if (camino.length === 0) return ''
      return `No le llega ${que === 'fase' ? 'fase' : 'neutro'} a ${b}: ${explicarCamino(esq, res, camino)}`
    }
    const a = analizar(esq, ent, res.accionados)
    const s1 = a.fuentes.get(a.redes.buscar(nodo(el.id, b1)))
    const s2 = a.fuentes.get(a.redes.buscar(nodo(el.id, b2)))
    if (!tieneFase(s1) && !tieneFase(s2)) partes.push(lado(b1, 'fase'))
    if (!s1?.has('N') && !s2?.has('N')) partes.push(lado(b2, 'neutro'))
    const texto = partes.filter(Boolean).join(' ')
    if (texto) out.push({ componente: el.componente, texto: `${ref(c, el.componente)} en reposo. ${texto}` })
  }

  for (const el of esq.elementos) {
    if (el.parte !== 'motor') continue
    const m = res.motores.get(el.componente)
    if (!m || m.gira) continue
    const c = comps.get(el.componente)
    const motivos = new Set<string>()
    let sinCable: string[] = []
    for (const b of m.sinFase) {
      const camino = contactosQueFaltan(esq, ent, res, nodo(el.id, b), (s) => !!s && FASES.some((f) => s.has(f)))
      if (camino === null) sinCable.push(b)
      else if (camino.length) motivos.add(explicarCamino(esq, res, camino))
    }
    sinCable = [...new Set(sinCable)]
    const partes = [...motivos]
    if (sinCable.length) partes.push(`${sinCable.join(', ')} no ${sinCable.length === 1 ? 'llega' : 'llegan'} a la red por ningún camino: falta un cable.`)
    const bornes = bornesDeElemento(esq, el)
    if (!m.sinFase.length && bornes.length === 6) {
      const [, , , w2, u2, v2] = bornes
      const a = analizar(esq, ent, res.accionados)
      const redV2 = a.redes.buscar(nodo(el.id, v2))
      const estrella = contactosQueFaltan(esq, ent, res, nodo(el.id, u2), (_, red) => red === redV2)
      const triangulo = contactosQueFaltan(esq, ent, res, nodo(el.id, w2), (s) => !!s && FASES.some((f) => s.has(f)))
      partes.push(`U1, V1 y W1 tienen fase, pero ${u2}, ${v2} y ${w2} no cierran los devanados.`)
      if (estrella?.length) partes.push(`Para la estrella tienen que unirse: ${explicarCamino(esq, res, estrella)}`)
      if (triangulo?.length) partes.push(`Para el triángulo tienen que recibir fase: ${explicarCamino(esq, res, triangulo)}`)
      if (estrella === null && triangulo === null) partes.push('No hay ningún camino para unirlos ni para darles fase: faltan cables.')
    } else if (!m.sinFase.length) partes.push('Le llegan fases repetidas: revisa que U, V y W reciban L1, L2 y L3 distintas.')
    out.push({ componente: el.componente, texto: `${ref(c, el.componente)} parado. ${partes.join(' ')}`.trim() })
  }
  return out
}

/** Explica un cortocircuito en lenguaje de aula. */
export function explicarCortocircuito(descripcion: string, nombreHoja: string): string {
  if (descripcion.startsWith('Derivación a tierra'))
    return `Derivación a tierra en ${nombreHoja}: una fase toca el conductor de protección (PE). En una instalación real saltaría el diferencial. Revisa los cables verde-amarillo.`
  const fases = descripcion.replace('Cortocircuito entre ', '').split(' y ')
  if (fases.includes('N'))
    return `Cortocircuito en ${nombreHoja}: la fase llega al neutro sin pasar por ninguna bobina ni piloto.`
  return `Cortocircuito entre ${fases.join(' y ')} en ${nombreHoja}: dos fases se tocan sin pasar por ninguna carga. Pasa, por ejemplo, si se activan a la vez los dos contactores de una inversión de giro sin enclavamiento.`
}

/** Aparatos por los que pasa un cortocircuito, sin contar la alimentación: "-KM1 y -KM2". */
export function aparatosDelCorto(esq: Esquema, elementos: string[]): string {
  const refs: string[] = []
  for (const id of elementos) {
    const el = esq.elementos.find((e) => e.id === id)
    const c = el && esq.componentes.find((x) => x.id === el.componente)
    if (!c || esAlimentacion(c.tipo)) continue
    const r = ref(c, c.id)
    if (!refs.includes(r)) refs.push(r)
  }
  if (refs.length <= 1) return refs.join('')
  return `${refs.slice(0, -1).join(', ')} y ${refs[refs.length - 1]}`
}

/** Qué ha hecho la protección que ha saltado por un cortocircuito, y cómo rearmarla. */
export function textoDisparo(esq: Esquema, componente: string): string {
  const c = esq.componentes.find((x) => x.id === componente)
  const r = ref(c, componente)
  return c?.tipo === 'fusible'
    ? `Se ha fundido ${r}. Cuando arregles el cableado, haz clic en ${r} para cambiarlo.`
    : `Ha disparado ${r}. Cuando arregles el cableado, haz clic en ${r} para rearmarlo.`
}
