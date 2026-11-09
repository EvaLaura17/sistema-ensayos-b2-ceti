# ============================================================================
# Script de Respaldo Seguro de Base de Datos PostgreSQL 17 (Supabase / Local)
# Ubicación: C:\ceti_respaldos
# ============================================================================
# REGLAS DE SEGURIDAD:
# 1. No guarda contraseñas en texto plano ni en variables permanentes.
# 2. Respalda exclusivamente el esquema 'public' (-n public).
# 3. Genera un archivo con timestamp único en formato Custom (-Fc).
# ============================================================================

[CmdletBinding()]
param (
    [string]$DbHost = "aws-0-us-east-1.pooler.supabase.com",
    [int]$DbPort = 5432,
    [string]$DbUser = "postgres.twtvpaglqhhokxbgynhq",
    [string]$DbName = "postgres",
    [string]$DestFolder = "C:\ceti_respaldos"
)

# 1. Localizar binario pg_dump (PostgreSQL 17)
$pgDumpPath = "C:\PostgreSQL17\pgsql\bin\pg_dump.exe"
if (-not (Test-Path $pgDumpPath)) {
    $cmd = Get-Command "pg_dump" -ErrorAction SilentlyContinue
    if ($cmd) {
        $pgDumpPath = $cmd.Source
    } else {
        Write-Error "No se encontró pg_dump.exe en $pgDumpPath ni en el PATH del sistema."
        exit 1
    }
}

# 2. Crear carpeta de destino si no existe
if (-not (Test-Path $DestFolder)) {
    New-Item -ItemType Directory -Path $DestFolder -Force | Out-Null
    Write-Host "Carpeta creada: $DestFolder" -ForegroundColor Cyan
}

# 3. Generar nombre de archivo con fecha y hora
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$dumpFile = Join-Path $DestFolder "ceti_ensayos_public_${timestamp}.dump"

Write-Host "==========================================================" -ForegroundColor Green
Write-Host "INICIANDO RESPALDO DE SEGURIDAD (PostgreSQL 17)" -ForegroundColor Green
Write-Host "Servidor: $DbHost" -ForegroundColor Yellow
Write-Host "Usuario:  $DbUser" -ForegroundColor Yellow
Write-Host "Esquema:  public" -ForegroundColor Yellow
Write-Host "Destino:  $dumpFile" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Green

# 4. Solicitar contraseña en memoria de forma interactiva (sin guardarla)
$secPassword = Read-Host "Ingrese la contraseña de la base de datos" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPassword)
$plainPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

$env:PGPASSWORD = $plainPassword

try {
    # 5. Ejecutar pg_dump en formato custom (-Fc) para restauración flexible
    & $pgDumpPath -h $DbHost -p $DbPort -U $DbUser -d $DbName -n public -F c -b -v -f $dumpFile

    if ($LASTEXITCODE -eq 0 -and (Test-Path $dumpFile)) {
        $rawSize = (Get-Item $dumpFile).Length / 1KB
        Write-Host ("`nVolcado pg_dump completado ({0:N2} KB)." -f $rawSize) -ForegroundColor Green

        # 6. Cifrado criptográfico AES-256-CBC con PBKDF2 (Actividad 21)
        Write-Host "Cifrando respaldo con AES-256..." -ForegroundColor Yellow
        $encFile = "${dumpFile}.enc"

        # Generar sal criptográfica aleatoria de 16 bytes e IV de 16 bytes
        $salt = New-Object byte[] 16
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        $rng.GetBytes($salt)

        $iv = New-Object byte[] 16
        $rng.GetBytes($iv)

        # Derivar clave de 256 bits a partir de la contraseña con 100,000 iteraciones
        $derive = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($plainPassword, $salt, 100000, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
        $key = $derive.GetBytes(32)

        $aes = [System.Security.Cryptography.Aes]::Create()
        $aes.Key = $key
        $aes.IV = $iv
        $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
        $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7

        $outStream = [System.IO.File]::Create($encFile)
        # Escribir cabecera: "CETI_ENC_V1" (11 bytes) + Salt (16 bytes) + IV (16 bytes)
        $magic = [System.Text.Encoding]::ASCII.GetBytes("CETI_ENC_V1")
        $outStream.Write($magic, 0, $magic.Length)
        $outStream.Write($salt, 0, $salt.Length)
        $outStream.Write($iv, 0, $iv.Length)

        $cryptoStream = New-Object System.Security.Cryptography.CryptoStream($outStream, $aes.CreateEncryptor(), [System.Security.Cryptography.CryptoStreamMode]::Write)
        $inStream = [System.IO.File]::OpenRead($dumpFile)
        $inStream.CopyTo($cryptoStream)

        $inStream.Close()
        $cryptoStream.Close()
        $outStream.Close()

        # Eliminar archivo en texto plano para evitar fuga de información
        Remove-Item $dumpFile -Force

        $encSize = (Get-Item $encFile).Length / 1KB
        Write-Host "Respaldo cifrado exitosamente!" -ForegroundColor Green
        Write-Host "Archivo Cifrado: $encFile" -ForegroundColor Cyan
        Write-Host ("Tamano Cifrado:  {0:N2} KB" -f $encSize) -ForegroundColor Green
        Write-Host "Algoritmo:       AES-256-CBC (PBKDF2 SHA-256 100k iteraciones)" -ForegroundColor Cyan
    } else {
        Write-Error "`nError al generar el respaldo con pg_dump (Código de salida: $LASTEXITCODE)."
    }
}
finally {
    # 7. Limpieza inmediata de la variable de entorno y credenciales en memoria
    $env:PGPASSWORD = $null
    $plainPassword = $null
}
