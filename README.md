# Circuito Vivo Lab

Software libre y gratuito de diseño y simulación de **automatismos eléctricos cableados** para la FP y técnicos. Funciona en el navegador, se puede instalar y trabaja sin conexión.

Parte del ecosistema [Circuito Vivo](https://github.com/somoscircuitovivo).

> Estado: en desarrollo (MVP). Primera versión de prueba prevista para diciembre de 2026.

## Qué hará el MVP

- Dibujar esquemas de **mando** y **potencia** con símbolos IEC 60617 propios.
- **Simular**: pulsar, ver qué bobinas se excitan, qué contactos cambian y si el motor gira.
- **Diagnóstico explicado**: avisos en lenguaje de aula cuando algo no funciona (bobina sin alimentar, cortocircuito, falta de realimentación…).
- Guardar y abrir esquemas en formato [`.esq.json`](docs/formato-esq-json.md).

## Desarrollo

```
npm install
npm run dev
npm test
npm run build
```

## Documentación

- [Guía del repositorio (CLAUDE.md)](CLAUDE.md)
- [Plan del MVP](docs/plan-mvp.md)
- [Formato .esq.json](docs/formato-esq-json.md)
- [Decisiones de arquitectura (ADR)](docs/adr/)

## Licencias

- Código: [GPL-3.0-or-later](LICENSE).
- Símbolos, ejemplos y documentación: [CC-BY-SA 4.0](simbolos/LICENSE-CC-BY-SA-4.0.txt).
- Fuentes Inter y JetBrains Mono: [SIL Open Font License 1.1](https://openfontlicense.org), incluidas en la app para que funcione sin conexión.
- Logotipo, nombre y colores de Circuito Vivo (`public/marca/`, `src/estilos/tokens-circuito-vivo.css`): identidad de marca de Circuito Vivo. No forman parte de la licencia CC-BY-SA de los símbolos; si haces una versión derivada, usa tu propia marca.

Este proyecto no contiene código, gráficos, símbolos, textos ni ejemplos de otros programas de simulación.
