# ADR 0005: Versión 2 del formato .esq.json (motor de 6 bornes)

- Estado: aceptada
- Fecha: 2026-12-16

## Contexto
El arranque estrella-triángulo necesita un motor con los seis bornes de la placa (U1 V1 W1 / W2 U2 V2). El tipo `motor_trifasico` solo tiene U V W.

## Decisión
Se añade el tipo `motor_trifasico_6` con la parte `motor` y los bornes `U1 V1 W1 W2 U2 V2`, y el formato pasa a `version: 2`. La aplicación abre ficheros de la versión 1 y 2, y siempre guarda en la 2 (`migrar()` en `src/modelo/esquema.ts`).

La simulación decide la conexión del motor de 6 bornes por lo que ve en la placa: estrella si U2, V2 y W2 están unidos y sin fase; triángulo si cada devanado recibe dos fases distintas.

## Consecuencias
- Los ficheros antiguos siguen funcionando sin tocarlos.
- Una versión anterior de la app no abrirá ficheros de la versión 2 y lo dirá con un mensaje claro.
