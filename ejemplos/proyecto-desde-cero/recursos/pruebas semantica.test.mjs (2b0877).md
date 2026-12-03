---
id: "local-1796318903418-2b0877"
tipo: "nota"
titulo: "pruebas/semantica.test.mjs"
padres: ["local-1796241533024-8bd81c"]
relaciones: [{"tipo":"verifica","a":"local-1796318903200-607b2a"}]
metacampos: {"rol":"prueba","nivel":"servidor","comando":"node --test"}
creado: "2026-12-03T17:28:23.418Z"
modificado: "2026-12-03T17:28:23.451Z"
---

Con un Ollama de prueba: solo direcciones locales; apagada no llama ni escribe; encendida encuentra «el carro» buscando «automóvil», reutiliza la caché al reiniciar y solo recalcula lo que cambió; si Ollama no responde, lo dice.

Se corre con `node --test`. El 2026-12-03 tenía 6 pruebas.
