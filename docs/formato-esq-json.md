# Formato `.esq.json` (versión 1)

Un esquema de Circuito Vivo Lab se guarda como un fichero JSON con extensión `.esq.json`. El esquema formal está en [`schema/esq.schema.json`](../schema/esq.schema.json) y hay ejemplos completos en [`ejemplos/`](../ejemplos/): marcha-paro, inversión de giro y estrella-triángulo.

## Idea principal: componente, elemento y conexión

| Concepto | Qué es | Ejemplo |
|---|---|---|
| **Componente** | El aparato real, que existe una vez | El contactor KM1 |
| **Elemento** | Cada dibujo de una parte del aparato en una hoja | La bobina de KM1 en el mando, sus contactos principales en la potencia, su contacto 13-14 en el mando |
| **Conexión** | Un cable entre dos bornes de dos elementos de la misma hoja | De `S1:4` a `KM1:A1` |

Separar componente y elemento permite que, cuando se excita la bobina de KM1, **todos** sus contactos cambien a la vez, estén en la hoja que estén.

## Estructura

```json
{
  "formato": "circuitovivo-esq",
  "version": 3,
  "meta": { "titulo": "…", "autor": "…", "licencia": "CC-BY-SA-4.0" },
  "hojas": [ { "id": "mando", "nombre": "Esquema de mando", "tipo": "mando" } ],
  "componentes": [ { "id": "KM1", "tipo": "contactor", "etiqueta": "KM1" } ],
  "elementos": [ { "id": "m_KM1b", "componente": "KM1", "parte": "bobina", "hoja": "mando", "x": 4, "y": 22 } ],
  "conexiones": [ { "id": "c7", "hoja": "mando", "desde": { "elemento": "m_S1", "borne": "4" }, "hasta": { "elemento": "m_KM1b", "borne": "A1" } } ]
}
```

- Coordenadas `x`, `y` en **celdas de rejilla** (enteros). `rotacion` en 0, 90, 180 o 270 grados.
- Los `id` son únicos dentro de su lista y solo usan letras, números, `_`, `.` y `-`.
- Varias conexiones pueden llegar al mismo borne (puentes en paralelo).

## Tipos de componente y sus partes

| `tipo` | Partes posibles | Bornes por defecto |
|---|---|---|
| `alimentacion_monofasica` | `fase`, `neutro`, `tierra` | `L` / `N` / `PE` |
| `red_trifasica` | `red`, `tierra` | `L1 L2 L3` / `PE` |
| `red_trifasica_n` | `red`, `tierra` | `L1 L2 L3 N` / `PE` |
| `fusible` | `fusible` (un polo), `polos` (tripolar) | `1 2` / `1 2 3 4 5 6` |
| `magnetotermico` | `polos` | `1 2 3 4 5 6` |
| `magnetotermico_2p` | `polos` | `1 2 3 4` (el segundo polo es el neutro) |
| `magnetotermico_4p` | `polos` | `1 2 3 4 5 6 7 8` (el cuarto polo es el neutro) |
| `pulsador_na` | `contacto_na` | `3 4` |
| `pulsador_nc` | `contacto_nc` | `1 2` |
| `interruptor` | `contacto_na` | `3 4` (queda enclavado) |
| `contactor` | `bobina`, `contacto_principal`, `contacto_na`, `contacto_nc` | `A1 A2` / `1 2 3 4 5 6` / `13 14` / `21 22` |
| `rele_termico` | `polos`, `contacto_nc`, `contacto_na` | `1 2 3 4 5 6` / `95 96` / `97 98` |
| `temporizador_conexion` | `bobina`, `contacto_na`, `contacto_nc` | `A1 A2` / `17 18` / `15 16` |
| `piloto` | `piloto` | `X1 X2` |
| `motor_trifasico` | `motor`, `tierra` | `U V W` / `PE` |
| `motor_trifasico_6` | `motor`, `tierra` | `U1 V1 W1` arriba y `W2 U2 V2` abajo (placa de bornes, para estrella-triángulo) |

Los contactos auxiliares de un contactor se numeran con `numeracion` (por ejemplo `["23","24"]` para el segundo contacto NA). Los polos y contactos principales conducen por parejas: 1-2, 3-4, 5-6.

### Parámetros habituales

- `alimentacion_monofasica`, `red_trifasica`: `tension` (V).
- `piloto`: `color` (`verde`, `rojo`, `amarillo`, `blanco`, `azul`).
- `temporizador_conexion`: `tiempo` (s).

## Colores de los conductores

El color de los cables no se guarda: la aplicación lo deduce de la alimentación a la que llega cada cable, según la UNE-EN 60445 (L1 o L marrón, L2 negro, L3 gris, N azul y PE verde-amarillo).

## Qué no se guarda

El estado de la simulación (qué pulsador está apretado, si el térmico ha disparado) no forma parte del fichero. Al abrir un esquema todo empieza en reposo.

## Cambios de versión

Cualquier cambio del formato sube `version` y añade su paso en `migrar()` (`src/modelo/esquema.ts`).

### Historial de versiones

- **3** (16-dic-2026): conductor de protección (parte `tierra`, borne `PE`) en alimentaciones y motores; tipos `red_trifasica_n`, `magnetotermico_2p` y `magnetotermico_4p`; fusible tripolar (parte `polos`).
- **2** (16-dic-2026): añade el tipo `motor_trifasico_6`. Los ficheros de la versión 1 se abren sin cambios y se guardan como versión 2.
- **1** (15-dic-2026): versión inicial.
