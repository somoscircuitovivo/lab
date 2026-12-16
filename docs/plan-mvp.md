# Plan del MVP

Objetivo: una versión funcional para probar en clase a final de la semana del 15 de diciembre de 2026, con margen hasta el martes 22.

| Paso | Cuándo | Entrega |
|---|---|---|
| 1. Bases y arranque | mar 15 | Repositorio, documentación, formato `.esq.json`, esqueleto PWA en GitHub Pages |
| 2. Editor y simulación del mando | mié 16 – jue 17 | Símbolos IEC propios, colocar y cablear en rejilla, simulación con pulsadores, contactores y relés |
| 3. Diagnóstico y entrega de prueba | vie 18 | Avisos explicados, guardar/abrir, offline, 3 ejemplos (marcha-paro, inversión de giro, estrella-triángulo) |
| 4. Pruebas y ajustes | lun 21 – mar 22 | Correcciones tras las pruebas de Jaime, documentación final |

## Estado (16-dic-2026)

- Pasos 1, 2 y 3 hechos: editor, simulación, identidad de Circuito Vivo, diagnóstico explicado y los tres ejemplos.
- Comprobado sin conexión: tras la primera visita, la app, las fuentes, el logo y los ejemplos funcionan sin red.
- Añadido tras revisar con Jaime: cables con el color de su conductor (UNE-EN 60445), tierra PE, aparatos multipolares (2P, 3P, 4P, fusibles tripolares) y botón para ver la potencia en multifilar o unifilar.
- La vista unifilar es solo de lectura: junta los cables entre dos aparatos en una línea con un trazo oblicuo por conductor. Se edita siempre en multifilar.
- Queda el paso 4: pruebas de Jaime y ajustes.

## Alcance

Dentro:
- Fusible, magnetotérmico, pulsadores NA/NC, interruptor, contactor, relé térmico, temporizador a la conexión, piloto, motor trifásico.
- Simulación lógica del mando (qué conduce y qué se excita) y animación de la potencia según el mando.
- Diagnóstico de errores frecuentes del aula.

Fuera del MVP (más adelante):
- Cálculo eléctrico real (intensidades, caídas de tensión).
- Neumática, electrónica, PLC.
- Librería documentada de condiciones de funcionamiento a partir de bibliografía.
