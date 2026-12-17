# Manual · Crear el tema «Bibliotecario» en tu vault (`datos/`)

El bibliotecario es un agente (Claude Code) que responde con lo que hay en tu vault y guarda las respuestas que valen la pena en un tema «Salidas» ([ADR 0034](adr/0034-los-vaults-como-segundo-cerebro.md)). En tu vault no funciona hasta que crees el tema «Bibliotecario». Ese tema decide dos cosas:

- **Si hay bibliotecario.** Sin el tema, `node bibliotecario.mjs` no entrega nada de tu vault.
- **Qué temas puede leer.** Solo los que enlaces en la descripción del tema. Lo que lee el agente se envía a Anthropic: elige solo temas que estés de acuerdo en que salgan de tu computador.

Son unos 10 minutos. Todo se hace en la aplicación; no hay que tocar archivos.

```mermaid
flowchart TD
  A["1 · Levantar la aplicación<br/>scripts\levantar.cmd"] --> B["2 · Abrir «Bandeja» y pulsar «Nuevo tema»<br/>nombre: Bibliotecario"]
  B --> C["3 · «Ver este tema» → «Editar notas»<br/>enlazar con [[ los temas que puede leer"]
  C --> D["4 · (Opcional) reglas propias<br/>apuntes dentro del tema"]
  D --> E["5 · Comprobar en la consola<br/>node bibliotecario.mjs"]
  E -->|"Alcance: los temas que elegiste"| F["Listo"]
  E -->|"otro alcance"| C
```

## 1 · Levantar la aplicación con el código nuevo

Doble clic en `scripts\levantar.cmd`, espera a que termine y abre <http://127.0.0.1:4173>. Si ya tenías la página abierta, recárgala con Ctrl+F5.

Hace falta aunque la aplicación ya estuviera arriba: desde G-60 el servidor anota su puerto al arrancar, y sin eso el bibliotecario no puede guardar sus respuestas.

## 2 · Crear el tema

1. En el árbol de la izquierda, pulsa **«Bandeja»** (o «Todos»).
   - Esto importa: «Nuevo tema» crea el tema **dentro del tema que tengas abierto**. Desde «Bandeja» queda en la raíz, junto a tus demás temas.
2. Pulsa **«Nuevo tema»**, en la barra de arriba.
3. Escribe el nombre **`Bibliotecario`** y acepta.
   - También vale con un número delante, como tus otros temas: `09 · Bibliotecario`. Cualquier otro nombre («Mi bibliotecario», «Biblioteca») no cuenta.
4. El aviso dice «Tema «Bibliotecario» creado» y el tema aparece en el árbol.

## 3 · Elegir qué temas puede leer

1. Abre el tema «Bibliotecario» en el árbol y pulsa **«Ver este tema»**, arriba de la lista. Su detalle se abre a la derecha.
2. En «Notas», pulsa **«Editar notas»**.
3. Escribe una frase y, después, un link por cada tema que el bibliotecario puede leer. Al escribir `[[` aparece un buscador: escribe parte del nombre del tema y elígelo de la lista. Queda así:

   ```
   El bibliotecario de mi vault. Puede leer estos temas:

   - [[local-…-a1b2c3|Arquitectura]]
   - [[local-…-d4e5f6|Pruebas]]
   ```

4. Guarda las notas.

Qué entra:

- **Cada tema enlazado, con todo lo que cuelga de él:** sus subtemas, a cualquier profundidad, y las decisiones de Futuros que tenga dentro.
- **Siempre**, el propio tema «Bibliotecario» (sus reglas) y el tema «Salidas» (lo que guarde).
- **Nunca** entra la Bandeja ni ningún tema que no enlaces. Un link a algo que no es un tema (un link, un apunte) no amplía nada.

Si no enlazas ningún tema, el bibliotecario solo ve sus reglas y sus salidas. Así no sale nada de tu vault mientras decides.

> **No le pongas el metacampo `lee: todo`.** Ese metacampo le abre el vault entero. Lo tiene el vault de ejemplo porque es público; en el tuyo dejaría salir los 678 recursos.

Para cambiar el alcance más adelante, vuelve a «Editar notas» y agrega o quita links. Vale desde el siguiente pedido al bibliotecario.

## 4 · (Opcional) Escribir reglas propias

Cada apunte que pongas dentro del tema «Bibliotecario» es una regla que el agente lee al empezar. Con el tema abierto, pulsa **«Nuevo recurso»**, elige «apunte» y escribe. Por ejemplo:

- **«Qué es este vault»:** de dónde salió (el chat de Teams contigo mismo), qué temas pesan más y cómo los organizas.
- **«Cómo escribes»:** el tono y el largo de las respuestas que te sirven.

Para retirar una regla sin borrarla, sácala del tema: en su detalle, en «Cuelga de», pulsa «Quitar» junto a «Bibliotecario» (queda en la Bandeja). Solo cuentan los apuntes que cuelgan directamente del tema.

## 5 · Comprobar

En una consola, desde la carpeta del proyecto:

```
node bibliotecario.mjs
```

Sin carpeta, lee `datos/`. Mira las primeras líneas:

- **`Alcance: solo los N temas elegidos («…», «…»)`:** está bien. Revisa que estén los que elegiste y ninguno más.
- **`Alcance: ningún tema elegido todavía`:** el tema existe pero su descripción no enlaza ningún tema. Vuelve al paso 3.
- **`Alcance: todo el vault`:** el tema tiene `lee: todo`. Quítalo en «Metacampos», en el detalle del tema, con «Eliminar».
- **`no tiene bibliotecario`:** el tema no se llama «Bibliotecario». Renómbralo en su detalle.
- **`Servidor de este vault: ninguno abierto`:** el bibliotecario puede leer pero no guardar. Vuelve al paso 1.

Para ver lo que puede leer de un tema: `node bibliotecario.mjs tema "Arquitectura"`. Un tema que no elegiste responde «No hay un tema llamado…».

## 6 · Usarlo

Abre Claude Code en la carpeta del proyecto y empieza el pedido así:

> Haz de bibliotecario de mi vault: corre `node bibliotecario.mjs` y sigue lo que dice. [tu pregunta]. Guarda la respuesta.

Las respuestas guardadas quedan en el tema «Salidas», que se crea solo la primera vez, con la fecha y links a sus fuentes. Para quitar una, elimínala en la aplicación: va a la papelera. Otros pedidos útiles (síntesis, patrones, revisión de salud) están en el apunte «Cómo usar el bibliotecario» del vault de ejemplo.

Cuando guardes cambios de tu vault con `scripts\guardar-datos.cmd`, el tema «Bibliotecario» y las salidas viajan a tu repositorio privado como cualquier otro recurso.

## Lo que conviene saber

- **El alcance es una guarda del script, no del agente.** El agente puede abrir cualquier archivo de `datos/recursos/` si se lo pides directamente. No se lo pidas.
- **El bibliotecario no mueve, no renombra ni borra.** Solo crea apuntes en «Salidas», y solo si citan recursos de los temas elegidos.
- **Para apagarlo,** elimina el tema «Bibliotecario» (va a la papelera). Las salidas que ya guardó se quedan en tu vault.
