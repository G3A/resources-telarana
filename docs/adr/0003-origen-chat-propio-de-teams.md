# ADR 0003 · Origen de datos: el chat propio de Teams por Microsoft Graph

- **Estado:** Aceptada; sincronización desactivada desde el 2026-12-01
- **Fecha:** 2026-12-01

## Contexto

Los recursos estaban en el chat de Teams del usuario consigo mismo. Ese chat no aparece en la lista de chats de Graph y su identificador (`48:notes`) no está en la documentación oficial.

## Decisión

Leer `/me/chats/48:notes/messages` con el permiso delegado `Chat.Read`, inicio de sesión por código de dispositivo y una aplicación de cliente público registrada en Entra ID («Integración Teams»). El token no se guarda en disco y solo se envía a `graph.microsoft.com`. Los mensajes originales se conservan en `datos/_crudo/`.

## Consecuencias

- La prueba de acceso funcionó y se importaron los 656 mensajes del historial.
- Cada corrida pide iniciar sesión de nuevo.
- Los adjuntos de archivo no se descargan (exigiría `Files.Read`); quedan como link.
- El registro de la aplicación se eliminó de Entra ID tras la importación. Para volver a sincronizar hay que registrar una nueva y actualizar su identificador en `extraer.mjs`.
- Depende de un identificador no documentado: Microsoft puede cambiarlo sin aviso.
