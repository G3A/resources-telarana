---
id: "local-1796241533811-ac817e"
tipo: "nota"
titulo: "Cómo instalar y arrancar"
padres: ["local-1796241533028-e6caac"]
metacampos: {"estado":"vigente"}
creado: "2026-12-02T19:58:53.811Z"
modificado: "2026-12-03T19:31:22.064Z"
---

1. Instalar Node 20 o superior.
2. `git clone` del repositorio.
3. `node servidor.mjs` y abrir http://127.0.0.1:4173

Para abrir otro vault (como este ejemplo), antes de arrancar:

```powershell
$env:TELARANA_DATOS = "ejemplos/proyecto-desde-cero"; $env:TELARANA_PUERTO = "4174"; node servidor.mjs
```

Un cambio en `servidor.mjs` exige reiniciar; un cambio en `web/` basta con Ctrl+F5.

Para la búsqueda por significado ([[local-1796318903928-8f0197|ADR 0027]]): instalar Ollama, `ollama pull qwen3-embedding:0.6b` y arrancar con `$env:TELARANA_SEMANTICA = "1"`.

Al abrirla se ve así: el árbol de temas a la izquierda, la lista en el centro y el detalle a la derecha.

![[f0af5d3ede667345.png]]
