---
id: "local-1796241533861-6e8719"
tipo: "nota"
titulo: "Empieza aquí · cómo leer este vault"
padres: ["local-1796241532949-2b83c0"]
metacampos: {}
creado: "2026-12-02T19:58:53.861Z"
---

Este vault es un **ejemplo**: muestra cómo se usaría Telaraña para llevar desde cero un proyecto de software serio, usando como caso la misma Telaraña.

## Recorrido sugerido
1. **00 · Proyecto:** la visión y el alcance. Abre «Visión del producto»: incrusta una sección del Glosario.
2. **01 · Descubrimiento:** la entrevista tiene bloques con id (`^dolor-decidir`) que otras notas incrustan.
3. **02 · Requisitos:** historias con criterios de aceptación y metacampos `prioridad`, `estado`, `puntos`. Busca «Must» o «pospuesta».
4. **03 · Arquitectura:** C4, modelo de datos y, en «ADR · Decisiones de arquitectura», los cinco ADR. Cada ADR es una decisión: sus notas tienen Contexto, Decisión y Consecuencias, y «Ver sus futuros» muestra las opciones que se compararon.
5. **Futuros** (en el árbol): todas las decisiones del proyecto. Los cinco ADR ya están elegidos, con caminos descartados y su motivo; el ADR 0001 abre una subdecisión. «¿Construir ya la vista de grafo?» es de negocio y sigue abierta.
6. **04 · Construcción:** una iteración por tema; el plan incrusta sus historias y las tareas llevan `estado` y `horas`.
7. **05 · Calidad**, **06 · Entrega** y **07 · Seguimiento**: estrategia, riesgos, operación, bitácora y retrospectivas.
8. **Bandeja:** dos recursos sin ordenar, como llegan del día a día. **Papelera:** un link descartado.

## Convenciones de este vault
- Los temas de primer nivel llevan número para que el árbol siga el ciclo de vida del proyecto.
- Un recurso puede estar en dos temas: los links viven en «Referencias» y también donde se usan.
- Una decisión de arquitectura es un ADR: se toma en Futuros, con la evidencia conectada a cada opción, y sus notas son el registro.

## Lo esencial, sin salir de aquí
![[local-1796241533152-92bb8d#Problema|Visión del producto]]

![[local-1796241533159-df2a18#Must|Alcance]]
