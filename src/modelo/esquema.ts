// Tipos y validación del formato .esq.json (versión 3; se leen también los de las versiones 1 y 2).
// SPDX-License-Identifier: GPL-3.0-or-later

/** Versión del formato que se escribe. */
export const VERSION_FORMATO = 3
/** Magnetotérmicos de 2, 3 o 4 polos. */
export const esMagnetotermico = (tipo?: string) => tipo === 'magnetotermico' || tipo === 'magnetotermico_2p' || tipo === 'magnetotermico_4p'
/** Alimentaciones (fuentes de tensión). */
export const esAlimentacion = (tipo?: string) => tipo === 'alimentacion_monofasica' || tipo === 'red_trifasica' || tipo === 'red_trifasica_n'
/** Versiones que se pueden abrir. */
export const VERSIONES_LEIDAS: readonly number[] = [1, 2, 3]

export type TipoComponente =
  | 'alimentacion_monofasica'
  | 'red_trifasica'
  | 'red_trifasica_n'
  | 'fusible'
  | 'magnetotermico'
  | 'magnetotermico_2p'
  | 'magnetotermico_4p'
  | 'pulsador_na'
  | 'pulsador_nc'
  | 'interruptor'
  | 'contactor'
  | 'rele_termico'
  | 'temporizador_conexion'
  | 'piloto'
  | 'motor_trifasico'
  | 'motor_trifasico_6'

export type Parte =
  | 'fase'
  | 'neutro'
  | 'red'
  | 'tierra'
  | 'fusible'
  | 'polos'
  | 'contacto_na'
  | 'contacto_nc'
  | 'bobina'
  | 'contacto_principal'
  | 'piloto'
  | 'motor'

export interface Hoja {
  id: string
  nombre: string
  tipo: 'mando' | 'potencia'
}

export interface Componente {
  id: string
  tipo: TipoComponente
  etiqueta?: string
  descripcion?: string
  parametros?: Record<string, unknown>
}

export interface Elemento {
  id: string
  componente: string
  parte: Parte
  hoja: string
  x: number
  y: number
  rotacion?: 0 | 90 | 180 | 270
  numeracion?: string[]
}

export interface Extremo {
  elemento: string
  borne: string
}

export interface Conexion {
  id: string
  hoja: string
  desde: Extremo
  hasta: Extremo
  puntos?: [number, number][]
}

export interface Esquema {
  formato: 'circuitovivo-esq'
  version: typeof VERSION_FORMATO
  meta: {
    titulo: string
    descripcion?: string
    autor?: string
    licencia?: string
    creado?: string
    modificado?: string
  }
  hojas: Hoja[]
  componentes: Componente[]
  elementos: Elemento[]
  conexiones: Conexion[]
}

/** Partes que admite cada tipo de componente. */
export const PARTES_POR_TIPO: Record<TipoComponente, Parte[]> = {
  alimentacion_monofasica: ['fase', 'neutro', 'tierra'],
  red_trifasica: ['red', 'tierra'],
  red_trifasica_n: ['red', 'tierra'],
  fusible: ['fusible', 'polos'],
  magnetotermico: ['polos'],
  magnetotermico_2p: ['polos'],
  magnetotermico_4p: ['polos'],
  pulsador_na: ['contacto_na'],
  pulsador_nc: ['contacto_nc'],
  interruptor: ['contacto_na'],
  contactor: ['bobina', 'contacto_principal', 'contacto_na', 'contacto_nc'],
  rele_termico: ['polos', 'contacto_nc', 'contacto_na'],
  temporizador_conexion: ['bobina', 'contacto_na', 'contacto_nc'],
  piloto: ['piloto'],
  motor_trifasico: ['motor', 'tierra'],
  motor_trifasico_6: ['motor', 'tierra'],
}

/** Bornes por defecto de cada parte, según el tipo de componente. */
export function bornesPorDefecto(tipo: TipoComponente, parte: Parte): string[] {
  switch (parte) {
    case 'fase':
      return ['L']
    case 'neutro':
      return ['N']
    case 'red':
      return tipo === 'red_trifasica_n' ? ['L1', 'L2', 'L3', 'N'] : ['L1', 'L2', 'L3']
    case 'tierra':
      return ['PE']
    case 'fusible':
      return ['1', '2']
    case 'polos':
      if (tipo === 'magnetotermico_2p') return ['1', '2', '3', '4']
      if (tipo === 'magnetotermico_4p') return ['1', '2', '3', '4', '5', '6', '7', '8']
      return ['1', '2', '3', '4', '5', '6']
    case 'contacto_principal':
      return ['1', '2', '3', '4', '5', '6']
    case 'bobina':
      return ['A1', 'A2']
    case 'piloto':
      return ['X1', 'X2']
    case 'motor':
      return tipo === 'motor_trifasico_6' ? ['U1', 'V1', 'W1', 'W2', 'U2', 'V2'] : ['U', 'V', 'W']
    case 'contacto_na':
      if (tipo === 'contactor') return ['13', '14']
      if (tipo === 'rele_termico') return ['97', '98']
      if (tipo === 'temporizador_conexion') return ['17', '18']
      return ['3', '4']
    case 'contacto_nc':
      if (tipo === 'contactor') return ['21', '22']
      if (tipo === 'rele_termico') return ['95', '96']
      if (tipo === 'temporizador_conexion') return ['15', '16']
      return ['1', '2']
  }
}

export function bornesDeElemento(esq: Esquema, el: Elemento): string[] {
  if (el.numeracion) return el.numeracion
  const comp = esq.componentes.find((c) => c.id === el.componente)
  return comp ? bornesPorDefecto(comp.tipo, el.parte) : []
}

const ID = /^[A-Za-z0-9_.-]+$/

/** Valida un objeto cualquiera como Esquema. Devuelve la lista de errores en español (vacía si es válido). */
export function validarEsquema(datos: unknown): string[] {
  const errores: string[] = []
  const e = datos as Partial<Esquema> | null
  if (!e || typeof e !== 'object') return ['El fichero no contiene un objeto JSON.']
  if (e.formato !== 'circuitovivo-esq') errores.push('No es un esquema de Circuito Vivo Lab (falta "formato": "circuitovivo-esq").')
  if (!VERSIONES_LEIDAS.includes(e.version as number)) errores.push(`Versión de formato no soportada: ${String(e.version)}. Actualiza Circuito Vivo Lab.`)
  if (!e.meta?.titulo) errores.push('Falta el título del esquema.')
  for (const lista of ['hojas', 'componentes', 'elementos', 'conexiones'] as const) {
    if (!Array.isArray(e[lista])) errores.push(`Falta la lista "${lista}".`)
  }
  if (errores.length) return errores
  const esq = e as Esquema

  const unicos = (lista: { id: string }[], nombre: string) => {
    const vistos = new Set<string>()
    for (const x of lista) {
      if (!ID.test(x.id)) errores.push(`Identificador no válido en ${nombre}: "${x.id}".`)
      if (vistos.has(x.id)) errores.push(`Identificador repetido en ${nombre}: "${x.id}".`)
      vistos.add(x.id)
    }
  }
  unicos(esq.hojas, 'hojas')
  unicos(esq.componentes, 'componentes')
  unicos(esq.elementos, 'elementos')
  unicos(esq.conexiones, 'conexiones')

  const hojas = new Set(esq.hojas.map((h) => h.id))
  const comps = new Map(esq.componentes.map((c) => [c.id, c]))
  const elems = new Map(esq.elementos.map((x) => [x.id, x]))

  for (const c of esq.componentes) {
    if (!(c.tipo in PARTES_POR_TIPO)) errores.push(`Tipo de componente desconocido en ${c.id}: "${c.tipo}".`)
  }
  for (const el of esq.elementos) {
    const c = comps.get(el.componente)
    if (!c) {
      errores.push(`El elemento ${el.id} apunta a un componente que no existe: ${el.componente}.`)
      continue
    }
    if (!hojas.has(el.hoja)) errores.push(`El elemento ${el.id} está en una hoja que no existe: ${el.hoja}.`)
    if (PARTES_POR_TIPO[c.tipo] && !PARTES_POR_TIPO[c.tipo].includes(el.parte))
      errores.push(`Un ${c.tipo} no tiene la parte "${el.parte}" (elemento ${el.id}).`)
    if (!Number.isInteger(el.x) || !Number.isInteger(el.y)) errores.push(`Posición no válida en ${el.id}.`)
    if (el.numeracion && PARTES_POR_TIPO[c.tipo]) {
      const n = bornesPorDefecto(c.tipo, el.parte).length
      if (el.numeracion.length !== n) errores.push(`El elemento ${el.id} necesita ${n} bornes en "numeracion".`)
    }
  }
  for (const cx of esq.conexiones) {
    if (!hojas.has(cx.hoja)) errores.push(`La conexión ${cx.id} está en una hoja que no existe: ${cx.hoja}.`)
    for (const ext of [cx.desde, cx.hasta]) {
      const el = elems.get(ext?.elemento)
      if (!el) {
        errores.push(`La conexión ${cx.id} apunta a un elemento que no existe: ${ext?.elemento}.`)
        continue
      }
      if (el.hoja !== cx.hoja) errores.push(`La conexión ${cx.id} une elementos de hojas distintas.`)
      if (comps.has(el.componente) && !bornesDeElemento(esq, el).includes(ext.borne))
        errores.push(`El borne "${ext.borne}" no existe en ${el.id}.`)
    }
  }
  return errores
}

/** Error al leer un fichero: una frase sencilla para el aula y la lista técnica de lo que falla. */
export class ErrorFichero extends Error {
  readonly resumen: string
  readonly detalles: string[]
  constructor(resumen: string, detalles: string[]) {
    super(detalles.join('\n'))
    this.name = 'ErrorFichero'
    this.resumen = resumen
    this.detalles = detalles
  }
}

/** Resume en una frase por qué no se puede abrir un fichero. */
export function resumenError(datos: unknown, errores: string[]): string {
  const e = datos as Partial<Esquema> | null
  if (!e || typeof e !== 'object' || e.formato !== 'circuitovivo-esq')
    return 'Este fichero no es un esquema de Circuito Vivo Lab. Abre un fichero .esq.json guardado con la aplicación.'
  if (typeof e.version === 'number' && e.version > VERSION_FORMATO && errores.length === 1)
    return 'Este esquema se guardó con una versión más nueva de Circuito Vivo Lab. Recarga la página para actualizarla y vuelve a abrirlo.'
  return 'El esquema está dañado o incompleto y no se puede abrir.'
}

/** Lee el texto de un fichero .esq.json. Lanza un ErrorFichero, en español, si no es válido. */
export function leerEsquema(texto: string): Esquema {
  let datos: unknown
  try {
    datos = JSON.parse(texto)
  } catch {
    throw new ErrorFichero(resumenError(null, []), ['El fichero no es JSON válido.'])
  }
  const errores = validarEsquema(datos)
  if (errores.length) throw new ErrorFichero(resumenError(datos, errores), errores)
  return migrar(datos as Esquema)
}

/** Pasa un esquema de una versión anterior a la actual. Las versiones 2 y 3 solo añaden tipos y partes, así que las anteriores se leen tal cual. */
export function migrar(esq: Esquema): Esquema {
  return esq.version === VERSION_FORMATO ? esq : { ...esq, version: VERSION_FORMATO }
}
