$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = $OutputEncoding = New-Object System.Text.UTF8Encoding $false
Set-Location -LiteralPath $PSScriptRoot
# Nunca redirecione com 2>&1. Depois de cada programa externo, confira $LASTEXITCODE.

$parametros = Get-Content -Raw -Encoding UTF8 $env:RPA_PARAMETROS_ARQUIVO | ConvertFrom-Json
$passos = if ($parametros.passos) { [int]$parametros.passos } else { 5 }
Write-Output "Execução $env:RPA_EXECUCAO_ID iniciada com acentuação"
Write-Output '@rpa {"tipo":"fase","nome":"processando"}'
for ($i = 1; $i -le $passos; $i++) {
  Write-Output "Passo $i de $passos"
  Write-Output "@rpa {`"tipo`":`"progresso`",`"valor`":$([int](100 * $i / $passos))}"
  Start-Sleep -Seconds 1
}
Write-Output "@rpa {`"tipo`":`"itens`",`"quantidade`":$passos}"
if ($parametros.falhar) { exit 7 }
exit 0
