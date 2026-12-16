@echo off
rem Doble clic: guarda tu vault (datos\) en su repositorio git privado y lo sube (G-58, ADR 0032). Ver guardar-datos.mjs.
rem Con un mensaje: guardar-datos.cmd --mensaje "Ordene los temas de Java"
node "%~dp0..\guardar-datos.mjs" %*
set codigo=%errorlevel%
echo.
pause
exit /b %codigo%
