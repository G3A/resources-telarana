# G-45 · La imagen de Telaraña (ADR 0029). Solo el código: los datos se montan en /datos desde el equipo.
# Sin dependencias que instalar (ADR 0002): basta Node.
FROM node:24-alpine

WORKDIR /app
COPY package.json *.mjs ./
COPY web/ web/

# Dentro del contenedor escucha en todas sus interfaces; el compose publica el puerto solo en 127.0.0.1 del equipo.
# Lo que se guarda desde Windows en la carpeta montada no le avisa a fs.watch: se revisa la carpeta cuando la página
# vuelve (foco, visibilidad o recarga) y, además, una vez por minuto.
ENV TELARANA_ESCUCHAR=0.0.0.0 \
    TELARANA_DATOS=/datos \
    TELARANA_SONDEO=60000 \
    TELARANA_EXIGIR_DATOS=1

USER node

# Pide la página con el Host que espera el control de anfitrión (ADR 0008).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "const p=process.env.TELARANA_PUERTO||4173;fetch('http://127.0.0.1:'+p+'/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

CMD ["node", "servidor.mjs"]
