---
id: "local-1796241533861-6e8719"
tipo: "nota"
titulo: "Empieza aquí · cómo leer este vault"
padres: ["local-1796241532949-2b83c0"]
metacampos: {}
creado: "2026-12-02T19:58:53.861Z"
modificado: "2026-12-04T21:51:38.945Z"
---

Este vault es un **ejemplo**: muestra cómo se usaría Telaraña para llevar desde cero un proyecto de software serio, usando como caso la misma Telaraña.

**¿Vienes a continuarlo?** Empieza por [[local-1796318904339-4b93d6|Estado y próximos pasos]]: dónde va el proyecto y qué queda abierto.

## Recorrido sugerido
1. **00 · Proyecto:** la visión y el alcance. Abre «Visión del producto»: incrusta una sección del Glosario.
2. **01 · Descubrimiento:** la entrevista tiene bloques con id (`^dolor-decidir`) que otros apuntes incrustan.
3. **02 · Requisitos:** historias con criterios de aceptación y metacampos `prioridad`, `estado`, `puntos` e `iteracion`. Busca «Must» o «pospuesta».
4. **03 · Arquitectura:** C4, modelo de datos y, en «ADR · Decisiones de arquitectura», ocho ADR. Cada ADR es una decisión: sus notas tienen Contexto, Decisión y Consecuencias, y «Ver sus futuros» muestra las opciones que se compararon.
5. **Futuros** (en el árbol): todas las decisiones del proyecto. Los ocho ADR ya están elegidos, con caminos descartados y su motivo; el ADR 0001 abre una subdecisión. «¿Construir ya la vista de grafo?» es de negocio y sigue abierta.
6. **04 · Construcción:** una iteración por tema. El plan incrusta sus historias y, al cerrar, su retrospectiva; cada tarea «Implementa a» su historia y lleva `estado`.
7. **05 · Calidad**, **06 · Entrega** y **07 · Seguimiento**: estrategia, riesgos, operación, bitácora y retrospectivas. Cada prueba «Verifica a» las tareas que comprueba.
8. **08 · Arnés:** el arnés del agente que construye Telaraña, guardado como cualquier otro recurso (ADR 0030). «Arnés base» es lo que carga al empezar; «Biblioteca», las lecciones, pospuestas hasta que una corrida las respalde. Sus plantillas están en «Plantillas».
9. **Bandeja:** dos recursos sin ordenar, como llegan del día a día. **Papelera:** un link descartado.

## Convenciones de este vault
- Los temas de primer nivel llevan número para que el árbol siga el ciclo de vida del proyecto. Cada tema dice en una línea qué va en él.
- Un recurso puede estar en dos temas: los links viven en «Referencias» y también donde se usan.
- Una decisión de arquitectura es un ADR: se toma en Futuros, con la evidencia conectada a cada opción, y sus notas son el registro. Una subdecisión que abre un ADR va sin número propio.
- `estado` es un metacampo de lista: pendiente, en curso, hecha, cerrada, pospuesta, vigente o aprobada. Lo que queda «en curso» o «pendiente» lleva fecha de revisión.
- Un **apunte** es lo que escribes tú; un **mensaje**, lo que llegó del chat (ver el Glosario).

## Lo esencial, sin salir de aquí
![[local-1796241533152-92bb8d#Problema|Visión del producto]]

![[local-1796241533159-df2a18#Must|Alcance]]
