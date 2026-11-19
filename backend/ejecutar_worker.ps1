# ============================================================================
# SUPERVISOR AUTOMATICO DEL WORKER ASINCRONO (ACTIVIDAD 19)
# Ubicacion: backend/ejecutar_worker.ps1
# ============================================================================

[CmdletBinding()]
param (
    [int]$IntervaloSegundos = 3,
    [switch]$ModoLocal
)

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
if (-not $scriptDir) {
    $scriptDir = (Get-Location).Path
}
Set-Location $scriptDir

$pythonExe = Join-Path $scriptDir "venv\Scripts\python.exe"
if (-not (Test-Path $pythonExe)) {
    $pythonExe = "python.exe"
}

Write-Host "===========================================================================" -ForegroundColor Green
Write-Host " SUPERVISOR DEL WORKER ASINCRONO DE EVALUACION (ACTIVIDAD 19)" -ForegroundColor Green
Write-Host "===========================================================================" -ForegroundColor Green
Write-Host "Interprete Python: $pythonExe" -ForegroundColor Cyan
Write-Host "Intervalo Cola:    ${IntervaloSegundos}s" -ForegroundColor Cyan

# 1. Comprobar salud de Ollama
try {
    $ollamaCheck = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -TimeoutSec 3 -ErrorAction Stop
    $llamaFound = $ollamaCheck.models | Where-Object { $_.name -like "*llama3*" }
    if ($llamaFound) {
        Write-Host "  [OK] Ollama en linea (Modelo: $($llamaFound[0].name))" -ForegroundColor Green
    } else {
        Write-Warning "  [!] Ollama responde pero no se detecto modelo 'llama3:8b'."
    }
} catch {
    Write-Warning "  [!] No se pudo conectar a Ollama en http://localhost:11434."
}

# 2. Asegurar entorno del Worker Local (evitar bloqueo si falta DEBUG en .env)
if (-not $env:DEBUG) {
    $env:DEBUG = "True"
}

# 3. Configurar entorno si se especifica -ModoLocal
if ($ModoLocal) {
    Write-Host "  [+] Activando entorno local (.env.test)" -ForegroundColor Cyan
    $env:DB_HOST = "127.0.0.1"
    $env:DB_PORT = "5432"
    $env:DB_NAME = "ceti_ensayos_local"
    $env:DB_USER = "postgres"
    $env:DB_PASSWORD = ""
    $env:DB_SSLMODE = "prefer"
}

$intentosReinicio = 0
$maxReiniciosRapidos = 5

while ($true) {
    $fechaInicio = Get-Date
    $horaTexto = $fechaInicio.ToString("yyyy-MM-dd HH:mm:ss")
    Write-Host "`n[$horaTexto] Iniciando Worker: manage.py procesar_cola..." -ForegroundColor Yellow

    try {
        & $pythonExe "manage.py" "procesar_cola" "--intervalo" $IntervaloSegundos
        $exitCode = $LASTEXITCODE
    } catch {
        Write-Error "Error de ejecucion: $_"
        $exitCode = 1
    }

    $duracion = ((Get-Date) - $fechaInicio).TotalSeconds

    if ($exitCode -eq 0) {
        Write-Host "`nWorker finalizo de forma ordenada (codigo 0). Saliendo." -ForegroundColor Green
        break
    }

    $intentosReinicio++
    $duracionRedonda = [Math]::Round($duracion, 1)
    Write-Warning "`n[REINICIO AUTOMATICO] Worker finalizo con codigo $exitCode (Duracion: ${duracionRedonda}s)."

    if ($duracion -lt 10) {
        if ($intentosReinicio -ge $maxReiniciosRapidos) {
            Write-Error "Demasiados fallos rapidos consecutivos ($intentosReinicio). Supervisor detenido."
            break
        }
        Write-Host "Esperando 10 segundos antes de reiniciar..." -ForegroundColor Yellow
        Start-Sleep -Seconds 10
    } else {
        $intentosReinicio = 0
        Write-Host "Esperando 3 segundos antes de reiniciar..." -ForegroundColor Yellow
        Start-Sleep -Seconds 3
    }
}
