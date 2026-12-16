# ADR 0004: Formato de fichero .esq.json

- Estado: aceptada
- Fecha: 2026-12-15

## Decisión
Los esquemas se guardan como JSON legible con extensión `.esq.json`, validado por `schema/esq.schema.json`. Un fichero contiene componentes (con su posición y estado), conexiones entre bornes y metadatos. Mando y potencia viven en el mismo fichero, cada uno en su hoja.

Un mismo aparato (por ejemplo, el contactor KM1) aparece una sola vez como componente, aunque sus partes (bobina, contactos principales, contactos auxiliares) se dibujen en hojas distintas. Así la simulación sabe que todas esas partes cambian a la vez.

Detalle completo en `docs/formato-esq-json.md`.

## Consecuencias
- Ficheros fáciles de revisar en Git y de corregir a mano.
- Campo `version` obligatorio para poder migrar formatos antiguos. Versión actual: 3 (ver ADR 0005 y 0006).
