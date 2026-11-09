# ============================================================================
# Script de Restauración Segura de Respaldo Cifrado (PostgreSQL 17)
# Desencripta el archivo .dump.enc y ejecuta pg_restore
# ============================================================================

[CmdletBinding()]
param (
    [Parameter(Mandatory=$true)]
    [string]$EncryptedFile,
    [string]$DbHost = "127.0.0.1",
    [int]$DbPort = 5432,
    [string]$DbUser = "postgres",
    [string]$DbName = "ceti_ensayos_local"
)

if (-not (Test-Path $EncryptedFile)) {
    Write-Error "No se encontro el archivo cifrado: $EncryptedFile"
    exit 1
}

$pgRestorePath = "C:\PostgreSQL17\pgsql\bin\pg_restore.exe"
if (-not (Test-Path $pgRestorePath)) {
    $cmd = Get-Command "pg_restore" -ErrorAction SilentlyContinue
    if ($cmd) {
        $pgRestorePath = $cmd.Source
    } else {
        Write-Error "No se encontro pg_restore.exe"
        exit 1
    }
}

$secPassword = Read-Host "Ingrese la contrasena con la que fue cifrado el respaldo" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPassword)
$plainPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

$tempDump = [System.IO.Path]::GetTempFileName() + ".dump"

try {
    Write-Host "Desencriptando $EncryptedFile..." -ForegroundColor Yellow
    $inStream = [System.IO.File]::OpenRead($EncryptedFile)

    # Validar Magic Bytes "CETI_ENC_V1" (11 bytes)
    $magic = New-Object byte[] 11
    $inStream.Read($magic, 0, 11) | Out-Null
    $magicStr = [System.Text.Encoding]::ASCII.GetString($magic)
    if ($magicStr -ne "CETI_ENC_V1") {
        Write-Error "El archivo no tiene el formato de cifrado valido CETI_ENC_V1"
        exit 1
    }

    # Leer Salt (16 bytes) e IV (16 bytes)
    $salt = New-Object byte[] 16
    $inStream.Read($salt, 0, 16) | Out-Null

    $iv = New-Object byte[] 16
    $inStream.Read($iv, 0, 16) | Out-Null

    $derive = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($plainPassword, $salt, 100000, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
    $key = $derive.GetBytes(32)

    $aes = [System.Security.Cryptography.Aes]::Create()
    $aes.Key = $key
    $aes.IV = $iv
    $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
    $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7

    $cryptoStream = New-Object System.Security.Cryptography.CryptoStream($inStream, $aes.CreateDecryptor(), [System.Security.Cryptography.CryptoStreamMode]::Read)
    $outStream = [System.IO.File]::Create($tempDump)
    $cryptoStream.CopyTo($outStream)

    $outStream.Close()
    $cryptoStream.Close()
    $inStream.Close()

    Write-Host "Desencriptado completado. Restaurando en $DbHost:$DbPort/$DbName..." -ForegroundColor Green
    $env:PGPASSWORD = $plainPassword
    & $pgRestorePath -h $DbHost -p $DbPort -U $DbUser -d $DbName --clean --if-exists -v $tempDump

    if ($LASTEXITCODE -eq 0) {
        Write-Host "Restauracion completada exitosamente!" -ForegroundColor Green
    } else {
        Write-Warning "pg_restore finalizo con advertencias/codigo: $LASTEXITCODE"
    }
}
finally {
    if (Test-Path $tempDump) {
        Remove-Item $tempDump -Force
    }
    $env:PGPASSWORD = $null
    $plainPassword = $null
}
