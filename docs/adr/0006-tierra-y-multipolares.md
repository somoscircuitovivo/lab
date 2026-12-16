# ADR 0006: Versión 3 del formato: tierra y elementos multipolares

- Estado: aceptada
- Fecha: 2026-12-16

## Contexto
Para el esquema multifilar hacen falta el conductor de protección (PE), la red con neutro y aparatos de 2 y 4 polos. Hasta ahora todos los magnetotérmicos eran tripolares y el fusible tenía un solo polo.

## Decisión
- Nueva parte `tierra` (borne `PE`) para alimentaciones y motores. En una alimentación es una fuente; en un motor es su borne de masa.
- Nuevos tipos `red_trifasica_n` (L1 L2 L3 N), `magnetotermico_2p` (L+N) y `magnetotermico_4p` (3P+N). Son tipos y no un parámetro porque el número de bornes de cada parte depende solo del tipo, y así la validación sigue siendo simple.
- El fusible admite la parte `polos` (fusible tripolar).
- El formato pasa a `version: 3`. Se siguen leyendo las versiones 1 y 2, porque solo se han añadido tipos y partes.
- El color de cada cable no se guarda: se deduce del conductor que le llega (UNE-EN 60445).
- Simulación: una fase unida a PE es una "derivación a tierra". El neutro unido a PE no cuenta como cortocircuito.

## Consecuencias
- Los ejemplos llevan PE en la red y en el motor, y el diagnóstico aconseja conectarlo cuando un motor no lo tiene.
