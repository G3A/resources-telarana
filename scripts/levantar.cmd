@echo off
rem Doble clic: levanta Telaraña en Docker (tu vault en el 4173, el de ejemplo en el 4174). Ver levantar.ps1.
rem Para detenerla: levantar.cmd -Detener
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0levantar.ps1" %*
