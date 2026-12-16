// Operaciones puras de edición sobre un Esquema (devuelven un esquema nuevo).
// SPDX-License-Identifier: GPL-3.0-or-later

import { VERSION_FORMATO, type Componente, type Elemento, type Esquema, type Parte, type TipoComponente } from '../modelo/esquema'
import { posicionBorne } from '../simbolos/geometria'
import { seguirExtremo, type Punto } from './recorrido'

export function esquemaVacio(titulo = 'Esquema nuevo'): Esquema {
  return {
    formato: 'circuitovivo-esq',
    version: VERSION_FORMATO,
    meta: { titulo, licencia: 'CC-BY-SA-4.0', creado: new Date().toISOString() },
    hojas: [
      { id: 'mando', nombre: 'Esquema de mando', tipo: 'mando' },
      { id: 'potencia', nombre: 'Esquema de potencia', tipo: 'potencia' },
    ],
    componentes: [],
    elementos: [],
    conexiones: [],
  }
}

/** Letra de referencia habitual por tipo (IEC 81346 simplificada). */
const PREFIJO: Record<TipoComponente, string> = {
  alimentacion_monofasica: 'ALM',
  red_trifasica: 'RED',
  red_trifasica_n: 'RED',
  fusible: 'F',
  magnetotermico: 'Q',
  magnetotermico_2p: 'Q',
  magnetotermico_4p: 'Q',
  pulsador_na: 'S',
  pulsador_nc: 'S',
  interruptor: 'S',
  contactor: 'KM',
  rele_termico: 'F',
  temporizador_conexion: 'KT',
  piloto: 'H',
  motor_trifasico: 'M',
  motor_trifasico_6: 'M',
}

function idLibre(usados: Iterable<string>, base: string, desde = 1): string {
  const set = new Set(usados)
  for (let i = desde; ; i++) if (!set.has(`${base}${i}`)) return `${base}${i}`
}

/** Siguiente numeración libre de contacto auxiliar: NA 13-14, 23-24…; NC 21-22, 31-32… */
export function numeracionAuxiliar(esq: Esquema, componente: string, parte: 'contacto_na' | 'contacto_nc'): string[] {
  const usados = new Set(
    esq.elementos.filter((e) => e.componente === componente && (e.parte === 'contacto_na' || e.parte === 'contacto_nc')).map((e) => (e.numeracion ?? [''])[0][0]),
  )
  // Primer dígito = posición del contacto; segundo dígito = función (1-2 NC, 3-4 NA).
  for (let d = 1; d <= 9; d++) {
    if (usados.has(String(d))) continue
    return parte === 'contacto_na' ? [`${d}3`, `${d}4`] : [`${d}1`, `${d}2`]
  }
  return parte === 'contacto_na' ? ['93', '94'] : ['91', '92']
}

/** Grupos del catálogo de piezas, en el orden en que se muestran. */
export const CATEGORIAS = ['Alimentación', 'Protecciones', 'Mando', 'Contactores y temporizadores', 'Señalización', 'Motores'] as const
export type Categoria = (typeof CATEGORIAS)[number]

export interface Plantilla {
  nombre: string
  categoria: Categoria
  tipo: TipoComponente
  parte: Parte
  hoja: 'mando' | 'potencia'
}

/** Piezas nuevas que se pueden colocar (crean un componente nuevo). */
export const PLANTILLAS: Plantilla[] = [
  { nombre: 'Fase (L)', categoria: 'Alimentación', tipo: 'alimentacion_monofasica', parte: 'fase', hoja: 'mando' },
  { nombre: 'Neutro (N)', categoria: 'Alimentación', tipo: 'alimentacion_monofasica', parte: 'neutro', hoja: 'mando' },
  { nombre: 'Tierra (PE)', categoria: 'Alimentación', tipo: 'alimentacion_monofasica', parte: 'tierra', hoja: 'mando' },
  { nombre: 'Fusible', categoria: 'Protecciones', tipo: 'fusible', parte: 'fusible', hoja: 'mando' },
  { nombre: 'Magnetotérmico 2P (L+N)', categoria: 'Protecciones', tipo: 'magnetotermico_2p', parte: 'polos', hoja: 'mando' },
  { nombre: 'Pulsador NA', categoria: 'Mando', tipo: 'pulsador_na', parte: 'contacto_na', hoja: 'mando' },
  { nombre: 'Pulsador NC', categoria: 'Mando', tipo: 'pulsador_nc', parte: 'contacto_nc', hoja: 'mando' },
  { nombre: 'Interruptor', categoria: 'Mando', tipo: 'interruptor', parte: 'contacto_na', hoja: 'mando' },
  { nombre: 'Contactor (bobina)', categoria: 'Contactores y temporizadores', tipo: 'contactor', parte: 'bobina', hoja: 'mando' },
  { nombre: 'Temporizador (bobina)', categoria: 'Contactores y temporizadores', tipo: 'temporizador_conexion', parte: 'bobina', hoja: 'mando' },
  { nombre: 'Piloto', categoria: 'Señalización', tipo: 'piloto', parte: 'piloto', hoja: 'mando' },
  { nombre: 'Red trifásica', categoria: 'Alimentación', tipo: 'red_trifasica', parte: 'red', hoja: 'potencia' },
  { nombre: 'Red trifásica con neutro', categoria: 'Alimentación', tipo: 'red_trifasica_n', parte: 'red', hoja: 'potencia' },
  { nombre: 'Tierra (PE)', categoria: 'Alimentación', tipo: 'red_trifasica', parte: 'tierra', hoja: 'potencia' },
  { nombre: 'Magnetotérmico 3P', categoria: 'Protecciones', tipo: 'magnetotermico', parte: 'polos', hoja: 'potencia' },
  { nombre: 'Magnetotérmico 4P (3P+N)', categoria: 'Protecciones', tipo: 'magnetotermico_4p', parte: 'polos', hoja: 'potencia' },
  { nombre: 'Fusibles tripolares', categoria: 'Protecciones', tipo: 'fusible', parte: 'polos', hoja: 'potencia' },
  { nombre: 'Relé térmico', categoria: 'Protecciones', tipo: 'rele_termico', parte: 'polos', hoja: 'potencia' },
  { nombre: 'Motor trifásico', categoria: 'Motores', tipo: 'motor_trifasico', parte: 'motor', hoja: 'potencia' },
  { nombre: 'Motor de 6 bornes (Y-Δ)', categoria: 'Motores', tipo: 'motor_trifasico_6', parte: 'motor', hoja: 'potencia' },
]

/** Partes adicionales que puede tener un componente que ya existe. */
export function partesAdicionales(c: Componente): { nombre: string; parte: Parte }[] {
  switch (c.tipo) {
    case 'contactor':
      return [
        { nombre: 'Contacto NA', parte: 'contacto_na' },
        { nombre: 'Contacto NC', parte: 'contacto_nc' },
        { nombre: 'Contactos principales', parte: 'contacto_principal' },
        { nombre: 'Bobina', parte: 'bobina' },
      ]
    case 'temporizador_conexion':
      return [
        { nombre: 'Contacto NA temporizado', parte: 'contacto_na' },
        { nombre: 'Contacto NC temporizado', parte: 'contacto_nc' },
      ]
    case 'rele_termico':
      return [
        { nombre: 'Contacto NC (95-96)', parte: 'contacto_nc' },
        { nombre: 'Contacto NA (97-98)', parte: 'contacto_na' },
        { nombre: 'Polos', parte: 'polos' },
      ]
    case 'alimentacion_monofasica':
      return [
        { nombre: 'Fase (L)', parte: 'fase' },
        { nombre: 'Neutro (N)', parte: 'neutro' },
        { nombre: 'Tierra (PE)', parte: 'tierra' },
      ]
    case 'red_trifasica':
    case 'red_trifasica_n':
      return [{ nombre: 'Tierra (PE)', parte: 'tierra' }]
    case 'motor_trifasico':
    case 'motor_trifasico_6':
      return [{ nombre: 'Borne de tierra (PE)', parte: 'tierra' }]
    default:
      return []
  }
}

function idElemento(esq: Esquema, hoja: string, comp: string) {
  return idLibre(
    esq.elementos.map((e) => e.id),
    `${hoja[0]}_${comp}_`,
  )
}

/** Coloca una pieza nueva: crea el componente y su primer elemento. */
export function colocarPlantilla(esq: Esquema, p: Plantilla, x: number, y: number): { esquema: Esquema; elemento: string } {
  // Fase y neutro reutilizan la alimentación existente si la hay
  let comp: Componente | undefined
  if (p.tipo === 'alimentacion_monofasica') comp = esq.componentes.find((c) => c.tipo === 'alimentacion_monofasica')
  if (p.tipo === 'red_trifasica' || p.tipo === 'red_trifasica_n') comp = esq.componentes.find((c) => c.tipo === p.tipo)
  const componentes = [...esq.componentes]
  if (!comp) {
    const id = idLibre(
      esq.componentes.map((c) => c.id),
      PREFIJO[p.tipo],
    )
    comp = { id, tipo: p.tipo, etiqueta: p.tipo === 'alimentacion_monofasica' ? '230 V' : p.tipo === 'red_trifasica' ? '3~ 400 V' : p.tipo === 'red_trifasica_n' ? '3~+N 400/230 V' : id }
    if (p.tipo === 'temporizador_conexion') comp.parametros = { tiempo: 3 }
    if (p.tipo === 'piloto') comp.parametros = { color: 'verde' }
    componentes.push(comp)
  }
  const el: Elemento = { id: idElemento(esq, p.hoja, comp.id), componente: comp.id, parte: p.parte, hoja: p.hoja, x, y }
  return { esquema: { ...esq, componentes, elementos: [...esq.elementos, el] }, elemento: el.id }
}

/** Añade otra parte (p. ej. un contacto auxiliar) de un componente existente. */
export function anadirParte(esq: Esquema, componente: string, parte: Parte, hoja: string, x: number, y: number): { esquema: Esquema; elemento: string } {
  const c = esq.componentes.find((k) => k.id === componente)
  if (!c) throw new Error(`No existe ${componente}`)
  const el: Elemento = { id: idElemento(esq, hoja, componente), componente, parte, hoja, x, y }
  if (c.tipo === 'contactor' && (parte === 'contacto_na' || parte === 'contacto_nc')) el.numeracion = numeracionAuxiliar(esq, componente, parte)
  return { esquema: { ...esq, elementos: [...esq.elementos, el] }, elemento: el.id }
}

export function moverElemento(esq: Esquema, id: string, x: number, y: number): Esquema {
  const el = esq.elementos.find((e) => e.id === id)
  if (!el) return esq
  const movido = { ...el, x, y }
  // Los cables con recorrido propio lo conservan: la esquina pegada al borne se corre con la pieza.
  const conexiones = esq.conexiones.map((c) => {
    if (!c.puntos?.length || (c.desde.elemento !== id && c.hasta.elemento !== id)) return c
    let puntos: Punto[] = c.puntos
    if (c.desde.elemento === id) {
      const viejo = posicionBorne(esq, el, c.desde.borne)
      const nuevo = posicionBorne(esq, movido, c.desde.borne)
      if (viejo && nuevo) puntos = seguirExtremo(puntos, viejo, nuevo)
    }
    if (c.hasta.elemento === id) {
      const viejo = posicionBorne(esq, el, c.hasta.borne)
      const nuevo = posicionBorne(esq, movido, c.hasta.borne)
      if (viejo && nuevo) puntos = seguirExtremo([...puntos].reverse(), viejo, nuevo).reverse()
    }
    return { ...c, puntos }
  })
  return { ...esq, elementos: esq.elementos.map((e) => (e.id === id ? movido : e)), conexiones }
}

/** Cambia el recorrido de un cable. Sin puntos, vuelve al trazado automático. */
export function cambiarRecorrido(esq: Esquema, id: string, puntos?: Punto[]): Esquema {
  return {
    ...esq,
    conexiones: esq.conexiones.map((c) => {
      if (c.id !== id) return c
      const { puntos: _, ...resto } = c
      return puntos?.length ? { ...resto, puntos } : resto
    }),
  }
}

/** Por qué no se puede tender un cable entre dos bornes, en lenguaje de aula; null si se puede. */
export function motivoSinCable(esq: Esquema, a: { elemento: string; borne: string }, b: { elemento: string; borne: string }): string | null {
  if (a.elemento === b.elemento && a.borne === b.borne) return 'Un cable tiene que ir de un borne a otro distinto: has terminado en el mismo borne en el que empezaste.'
  const ya = esq.conexiones.some(
    (c) =>
      (c.desde.elemento === a.elemento && c.desde.borne === a.borne && c.hasta.elemento === b.elemento && c.hasta.borne === b.borne) ||
      (c.desde.elemento === b.elemento && c.desde.borne === b.borne && c.hasta.elemento === a.elemento && c.hasta.borne === a.borne),
  )
  if (ya) return 'Esos dos bornes ya están unidos por un cable; no hace falta otro.'
  return null
}

export function conectar(esq: Esquema, hoja: string, a: { elemento: string; borne: string }, b: { elemento: string; borne: string }): Esquema {
  if (motivoSinCable(esq, a, b)) return esq
  const id = idLibre(
    esq.conexiones.map((c) => c.id),
    'c',
  )
  return { ...esq, conexiones: [...esq.conexiones, { id, hoja, desde: a, hasta: b }] }
}

export function borrarElemento(esq: Esquema, id: string): Esquema {
  const el = esq.elementos.find((e) => e.id === id)
  const elementos = esq.elementos.filter((e) => e.id !== id)
  const conexiones = esq.conexiones.filter((c) => c.desde.elemento !== id && c.hasta.elemento !== id)
  // si el componente se queda sin partes, se borra también
  const componentes = el && !elementos.some((e) => e.componente === el.componente) ? esq.componentes.filter((c) => c.id !== el.componente) : esq.componentes
  return { ...esq, elementos, conexiones, componentes }
}

export function borrarConexion(esq: Esquema, id: string): Esquema {
  return { ...esq, conexiones: esq.conexiones.filter((c) => c.id !== id) }
}

export function renombrarComponente(esq: Esquema, id: string, etiqueta: string): Esquema {
  return { ...esq, componentes: esq.componentes.map((c) => (c.id === id ? { ...c, etiqueta } : c)) }
}

export function cambiarParametro(esq: Esquema, id: string, clave: string, valor: unknown): Esquema {
  return { ...esq, componentes: esq.componentes.map((c) => (c.id === id ? { ...c, parametros: { ...c.parametros, [clave]: valor } } : c)) }
}

/** Nombre del tipo de aparato, para el catálogo. */
export const NOMBRE_TIPO: Record<TipoComponente, string> = {
  alimentacion_monofasica: 'alimentación 230 V (L, N, PE)',
  red_trifasica: 'red trifásica',
  red_trifasica_n: 'red trifásica con neutro',
  fusible: 'fusible',
  magnetotermico: 'magnetotérmico',
  magnetotermico_2p: 'magnetotérmico 2P',
  magnetotermico_4p: 'magnetotérmico 4P',
  pulsador_na: 'pulsador NA',
  pulsador_nc: 'pulsador NC',
  interruptor: 'interruptor',
  contactor: 'contactor',
  rele_termico: 'relé térmico',
  temporizador_conexion: 'temporizador',
  piloto: 'piloto',
  motor_trifasico: 'motor trifásico',
  motor_trifasico_6: 'motor de 6 bornes',
}

/**
 * Nombre de fichero a partir del título, sin tildes ni símbolos: con letras fuera de ASCII,
 * Chromium descarta el nombre y guarda el fichero como "download". El título dentro del fichero no cambia.
 */
export function nombreFichero(titulo: string): string {
  const limpio = titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return limpio || 'esquema'
}
