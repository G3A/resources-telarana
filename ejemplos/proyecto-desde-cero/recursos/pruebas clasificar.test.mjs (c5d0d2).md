---
id: "local-1796246845118-c5d0d2"
tipo: "nota"
titulo: "pruebas/clasificar.test.mjs"
padres: ["local-1796241533024-8bd81c"]
relaciones: [{"tipo":"verifica","a":"local-1796241533758-99a29f"}]
metacampos: {"rol":"prueba","nivel":"unidad","comando":"node --test"}
creado: "2026-12-02T21:27:25.118Z"
---

Las reglas de `clasificar.mjs`, cada una por separado: el título pesa 3, la dirección 2, la nota y la página 1; a igual puntaje gana el tema que va primero en la lista; una clave solo coincide como palabra entera; y lo que no tuvo palabras toma el tema del vecino más cercano a 5 minutos o menos, sin contagiarse en cadena. Al final ejecuta el script completo sobre una carpeta temporal (simulación y `--aplicar`).

Se corre con `node --test`. El 2026-12-02 tenía 13 pruebas.
