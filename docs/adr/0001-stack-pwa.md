# ADR 0001: PWA con TypeScript, React y Vite

- Estado: aceptada
- Fecha: 2026-12-15

## Contexto
El público son alumnado de FP y técnicos, con ordenadores de aula variados (Windows, Linux, Chromebook) y a menudo sin permisos de instalación ni conexión fiable.

## Decisión
Aplicación web progresiva (PWA) en TypeScript con React y Vite, instalable y que funciona sin conexión gracias a un service worker (`vite-plugin-pwa`). Se publica en GitHub Pages bajo la organización `somoscircuitovivo`, repositorio `lab`.

## Consecuencias
- Sin instalación ni servidor propio: coste cero de alojamiento.
- Todo el cálculo ocurre en el navegador.
- El dibujo del esquema se hace en SVG, que escala bien y se puede exportar.
