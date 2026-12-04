# Levanta Telaraña en Docker (G-45, ADR 0029): tu vault en http://127.0.0.1:4173 y el vault de ejemplo en
# http://127.0.0.1:4174, con Ollama para la búsqueda por significado. Reconstruye la imagen siempre, así un cambio en el
# código nunca queda sin tomar.
#
# Pasos:
#   1. Si Docker Desktop no responde, lo abre y espera hasta 3 minutos.
#   2. Revisa que ningún «node servidor.mjs» de una consola ocupe los puertos 4173 o 4174.
#   3. docker compose up -d --build.
#   4. Espera a que los dos servidores digan «healthy».
#   5. Borra las imágenes viejas que quedaron sin nombre (no toca volúmenes ni datos).
#
# Uso: doble clic en levantar.cmd. Para detener todo: levantar.cmd -Detener

param([switch]$Detener)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$dockerDesktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'

function Paso($n, $texto) { Write-Host ''; Write-Host "[$n/5] $texto" -ForegroundColor Cyan }
function Aviso($texto) { Write-Host "      $texto" -ForegroundColor Yellow }
function Bien($texto) { Write-Host "      $texto" -ForegroundColor Green }
function Terminar($codigo) { Write-Host ''; [void](Read-Host 'Pulsa Enter para cerrar'); exit $codigo }
function DockerResponde {
  try { & docker info --format '{{.ServerVersion}}' *> $null; return ($LASTEXITCODE -eq 0) } catch { return $false }
}
function Compose { & docker compose --project-directory $raiz -f (Join-Path $raiz 'docker-compose.yml') @args }

if ($Detener) {
  Compose down
  if ($LASTEXITCODE -eq 0) { Bien 'Telaraña detenida. Los datos y el modelo de Ollama siguen donde estaban.' }
  Terminar $LASTEXITCODE
}

# ---------- 1. Docker ----------
Paso 1 'Docker Desktop'
if (-not (DockerResponde)) {
  if (-not (Test-Path $dockerDesktop)) { Aviso 'No encontré Docker Desktop. Instálalo y vuelve a intentarlo.'; Terminar 1 }
  Aviso 'Docker no responde: lo abro y espero.'
  Start-Process $dockerDesktop
  $limite = (Get-Date).AddMinutes(3)
  while (-not (DockerResponde)) {
    if ((Get-Date) -gt $limite) { Aviso 'Docker Desktop no respondió en 3 minutos.'; Terminar 1 }
    Start-Sleep -Seconds 3
  }
}
Bien 'Docker responde.'

# ---------- 2. Puertos ----------
Paso 2 'Puertos 4173 y 4174'
$ocupados = @(Get-NetTCPConnection -State Listen -LocalPort 4173, 4174 -ErrorAction SilentlyContinue |
  Where-Object { (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName -eq 'node' })
if ($ocupados.Count) {
  foreach ($o in $ocupados) { Aviso "El puerto $($o.LocalPort) lo usa un node.exe (proceso $($o.OwningProcess)), seguramente un servidor abierto en una consola." }
  Aviso 'Detenlo con Ctrl+C en su ventana y vuelve a dar doble clic.'
  Terminar 1
}
Bien 'Libres (o ya en manos de Docker).'

# ---------- 3. Levantar ----------
Paso 3 'docker compose up -d --build'
Compose up -d --build
if ($LASTEXITCODE -ne 0) { Aviso 'docker compose falló: revisa el mensaje de arriba.'; Terminar 1 }

# ---------- 4. Salud ----------
Paso 4 'Esperando a que los servidores respondan'
$limite = (Get-Date).AddMinutes(2)
do {
  Start-Sleep -Seconds 3
  $estados = @(Compose ps --format '{{.Service}} {{.Health}}' | Where-Object { $_ -like 'telarana-*' })
  $sanos = @($estados | Where-Object { $_ -like '* healthy' }).Count
} until ($sanos -ge 2 -or (Get-Date) -gt $limite)
Compose ps --format 'table {{.Service}}\t{{.Status}}\t{{.Ports}}'
if ($sanos -lt 2) {
  Aviso 'Algún servidor no respondió. Sus últimas líneas:'
  Compose logs --tail 15 telarana-mio telarana-ejemplo
  Terminar 1
}

# ---------- 5. Limpieza ----------
Paso 5 'Imágenes viejas sin nombre'
& docker image prune -f | Out-Null
Bien 'Listo.'

Write-Host ''
Bien 'Tu vault:            http://127.0.0.1:4173'
Bien 'Vault de ejemplo:    http://127.0.0.1:4174'
Aviso 'Si tenías la página abierta, recárgala con Ctrl+F5.'
Terminar 0
