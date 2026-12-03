# Compacta el disco virtual de Docker Desktop (docker_data.vhdx) para devolverle a la unidad el espacio que quedó libre
# dentro de él (por ejemplo, después de borrar modelos de Ollama o imágenes).
#
# NO borra imágenes, contenedores ni volúmenes. Pasos:
#   1. Pide permisos de administrador (compactar los necesita).
#   2. Busca el disco de Docker Desktop (la carpeta que configuraste en Docker Desktop o la de siempre).
#   3. Con Docker abierto, marca como libre el espacio borrado («trim»): sin esto, compactar casi no recupera nada.
#   4. Anota qué contenedores están corriendo.
#   5. Cierra Docker Desktop y WSL.
#   6. Compacta el disco (Optimize-VHD si está, si no diskpart).
#   7. Vuelve a abrir Docker Desktop y arranca los contenedores que estaban corriendo.
#
# Uso: doble clic en compactar-docker.cmd. Para ver qué haría sin detener nada:
#   powershell -ExecutionPolicy Bypass -File scripts\compactar-docker.ps1 -Simular

param(
  [string]$Disco,
  [switch]$Simular
)

$ErrorActionPreference = 'Stop'
$docker = 'docker'
$dockerDesktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'

function Paso($n, $texto) { Write-Host ''; Write-Host "[$n/7] $texto" -ForegroundColor Cyan }
function Aviso($texto) { Write-Host "      $texto" -ForegroundColor Yellow }
function Bien($texto) { Write-Host "      $texto" -ForegroundColor Green }
function Terminar($codigo) {
  Write-Host ''
  if (-not $Simular) { [void](Read-Host 'Pulsa Enter para cerrar') }
  exit $codigo
}
function TamanoGB($ruta) { [math]::Round((Get-Item $ruta).Length / 1GB, 2) }
function DockerResponde {
  try { & $docker info --format '{{.ServerVersion}}' *> $null; return ($LASTEXITCODE -eq 0) } catch { return $false }
}

# El disco se busca antes de pedir permisos: la ventana de administrador podría ser de otro usuario, con otras carpetas.
function BuscarDisco {
  $candidatos = @()
  $config = Join-Path $env:APPDATA 'Docker\settings-store.json'
  if (Test-Path $config) {
    try {
      $carpeta = (Get-Content -Raw -Encoding UTF8 $config | ConvertFrom-Json).CustomWslDistroDir
      if ($carpeta) { $candidatos += (Join-Path $carpeta 'disk\docker_data.vhdx') }
    } catch { }
  }
  $candidatos += (Join-Path $env:LOCALAPPDATA 'Docker\wsl\disk\docker_data.vhdx')
  $candidatos += (Join-Path $env:LOCALAPPDATA 'Docker\wsl\data\ext4.vhdx')
  foreach ($c in $candidatos) { if (Test-Path $c) { return $c } }
  return $null
}

# ---------- 1. Administrador ----------
Paso 1 'Permisos de administrador'
if (-not $Disco) { $Disco = BuscarDisco }
$esAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $esAdmin -and -not $Simular) {
  if (-not $Disco) { Aviso 'No encontré el disco de Docker Desktop.'; Terminar 1 }
  Write-Host '      Se abre otra ventana como administrador. Acepta el aviso de Windows.'
  Start-Process powershell.exe -Verb RunAs -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Disco', "`"$Disco`"")
  exit 0
}
if ($esAdmin) { Bien 'Corriendo como administrador.' } else { Aviso 'Simulación: no hace falta ser administrador.' }

# ---------- 2. El disco ----------
Paso 2 'Disco virtual de Docker Desktop'
if (-not $Disco -or -not (Test-Path $Disco)) { Aviso 'No encontré docker_data.vhdx. ¿Está instalado Docker Desktop con WSL 2?'; Terminar 1 }
$antes = TamanoGB $Disco
Bien "$Disco"
Bien "Tamaño actual: $antes GB"

$compactarCon = if (Get-Command Optimize-VHD -ErrorAction SilentlyContinue) { 'Optimize-VHD' } else { 'diskpart' }
if ($Simular) {
  Paso 3 'Trim: se marcaría como libre el espacio borrado, con Docker abierto'
  Aviso ("Docker responde ahora: " + $(if (DockerResponde) { 'sí' } else { 'no (el trim se saltaría)' }))
  Paso 4 'Contenedores que se volverían a arrancar'
  if (DockerResponde) { $n = @(& $docker ps --format '{{.Names}}'); Aviso ($(if ($n.Count) { $n -join ', ' } else { '(ninguno corriendo)' })) }
  Paso 5 'Se cerrarían Docker Desktop y WSL'
  Paso 6 "Se compactaría con $compactarCon"
  Paso 7 "Se abriría de nuevo Docker Desktop ($dockerDesktop)"
  Write-Host ''
  Write-Host 'Simulación: no se cambió nada.' -ForegroundColor Green
  exit 0
}

try {
  # ---------- 3. Trim ----------
  Paso 3 'Marcar como libre el espacio borrado (trim)'
  if (DockerResponde) {
    # Entra al sistema de la máquina virtual de Docker y le pide a cada disco que avise qué bloques ya no usa.
    & $docker run --rm --privileged --pid=host alpine:3 nsenter -t 1 -m -u -i -n fstrim -av
    if ($LASTEXITCODE -eq 0) { Bien 'Listo.' } else { Aviso "El trim terminó con código ${LASTEXITCODE}: se compacta igual, pero puede recuperar menos." }
  } else {
    Aviso 'Docker no está abierto: se salta el trim y se compacta igual (puede recuperar menos).'
  }

  # ---------- 4. Contenedores corriendo ----------
  Paso 4 'Contenedores que están corriendo'
  $corriendo = @()
  if (DockerResponde) { $corriendo = @(& $docker ps --format '{{.Names}}') }
  if ($corriendo.Count) { Bien ($corriendo -join ', ') } else { Bien '(ninguno)' }

  # ---------- 5. Cerrar Docker Desktop y WSL ----------
  Paso 5 'Cerrando Docker Desktop y WSL'
  try { & $docker desktop stop *> $null } catch { }
  Get-Process -Name 'Docker Desktop', 'com.docker.backend', 'com.docker.build', 'com.docker.dev-envs', 'vpnkit' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  & wsl.exe --shutdown
  # Espera a que nadie tenga abierto el disco.
  $libre = $false
  for ($i = 0; $i -lt 60 -and -not $libre; $i++) {
    try { $f = [IO.File]::Open($Disco, 'Open', 'ReadWrite', 'None'); $f.Close(); $libre = $true } catch { Start-Sleep -Seconds 2 }
  }
  if (-not $libre) { throw 'El disco sigue en uso después de 2 minutos. Cierra Docker Desktop a mano y vuelve a intentarlo.' }
  Bien 'Cerrados.'

  # ---------- 6. Compactar ----------
  Paso 6 "Compactando con $compactarCon (puede tardar varios minutos)"
  if ($compactarCon -eq 'Optimize-VHD') {
    Optimize-VHD -Path $Disco -Mode Full
  } else {
    $guion = Join-Path $env:TEMP 'compactar-docker-diskpart.txt'
    @("select vdisk file=`"$Disco`"", 'attach vdisk readonly', 'compact vdisk', 'detach vdisk', 'exit') | Set-Content -Path $guion -Encoding ASCII
    & diskpart.exe /s $guion
    $codigo = $LASTEXITCODE
    Remove-Item $guion -ErrorAction SilentlyContinue
    if ($codigo -ne 0) { throw "diskpart terminó con código $codigo." }
  }
  $despues = TamanoGB $Disco
  Bien "Antes: $antes GB · Después: $despues GB · Recuperado: $([math]::Round($antes - $despues, 2)) GB"
} catch {
  Aviso "Falló: $($_.Exception.Message)"
  $fallo = $true
}

# ---------- 7. Abrir Docker Desktop otra vez (también si algo falló) ----------
Paso 7 'Abriendo Docker Desktop'
if (Test-Path $dockerDesktop) {
  Start-Process $dockerDesktop
  $listo = $false
  for ($i = 0; $i -lt 90 -and -not $listo; $i++) { Start-Sleep -Seconds 2; $listo = DockerResponde }
  if ($listo) {
    Bien 'Docker responde.'
    foreach ($c in $corriendo) {
      & $docker start $c *> $null
      if ($LASTEXITCODE -eq 0) { Bien "Arrancado: $c" } else { Aviso "No se pudo arrancar $c" }
    }
  } else {
    Aviso 'Docker Desktop no respondió en 3 minutos. Ábrelo a mano y arranca tus contenedores (docker start <nombre>).'
  }
} else {
  Aviso "No encontré $dockerDesktop. Ábrelo a mano."
}

if ($fallo) { Terminar 1 } else { Write-Host ''; Write-Host 'Listo.' -ForegroundColor Green; Terminar 0 }
