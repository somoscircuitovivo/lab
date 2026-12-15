# CLAUDE.md — Circuito Vivo Lab

Guía para cualquier persona o asistente que trabaje en este repositorio.

## Qué es

Circuito Vivo Lab es un software libre y gratuito de diseño y simulación eléctrica para la FP española y técnicos. Es una PWA (funciona offline) del ecosistema Circuito Vivo (@somoscircuitovivo).

MVP: **automatismos cableados**. Esquema de mando y de potencia, simulación interactiva y diagnóstico explicado en lenguaje de aula.

## Reglas que no se negocian

1. **Nunca copiar** código, gráficos, símbolos, textos ni ejemplos de TallerPLC, CADe_SIMU, FluidSIM ni de ningún otro programa. Se usan solo como referencia de *qué* funcionalidades existen. Todo se diseña desde cero. Ver `docs/adr/0003-referencias-sin-copia.md`.
2. Los símbolos se dibujan a mano a partir de la norma IEC 60617 (la norma describe la forma, no un fichero concreto) y se publican con licencia CC-BY-SA 4.0.
3. El código es GPL-3.0-or-later. Todo fichero de código nuevo es compatible con esa licencia; no se añaden dependencias con licencias incompatibles (comprobar antes de `npm install`).
4. Idioma: interfaz, documentación, mensajes de commit y comentarios en **español**. Identificadores de código en español cuando sean conceptos del dominio (`contactor`, `bobina`, `borne`), en inglés cuando sean técnicos genéricos (`state`, `props`).
5. Offline primero: nada de llamadas a servidores en tiempo de ejecución. Los esquemas se guardan en el dispositivo o como fichero `.esq.json`.

## Stack

- TypeScript + React + Vite, `vite-plugin-pwa` para el service worker.
- Tests con Vitest (`npm test`).
- Publicación en GitHub Pages (`somoscircuitovivo/lab`), con `base: '/lab/'`. Dominio futuro: circuitovivo.es.

## Estructura

```
docs/            Documentación: ADR, formato de fichero, plan del MVP
schema/          JSON Schema del formato .esq.json
ejemplos/        Esquemas de ejemplo propios (.esq.json)
simbolos/        Licencia de los símbolos (CC-BY-SA 4.0)
src/modelo/      Tipos del esquema, validación y carga
src/simulacion/  Motor de simulación del mando
src/simbolos/    Símbolos IEC dibujados en SVG (CC-BY-SA 4.0)
src/editor/      Lienzo, rejilla, colocación y cableado
```

## Comandos

```
npm install
npm run dev      # servidor de desarrollo
npm test         # tests
npm run build    # compila a dist/
```

## Forma de trabajar

- Tareas pequeñas, un commit por cambio con sentido.
- Toda decisión de arquitectura se registra como ADR en `docs/adr/`.
- Si cambia el formato `.esq.json`, se sube `version` y se actualizan schema, documentación y ejemplos a la vez.
