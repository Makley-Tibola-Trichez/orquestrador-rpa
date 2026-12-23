$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = $OutputEncoding = New-Object System.Text.UTF8Encoding $false
Set-Location -LiteralPath $PSScriptRoot
# Nunca redirecione com 2>&1. Depois de cada programa externo, confira $LASTEXITCODE.

# O uv cria e mantém o .venv desta pasta; o orquestrador não interfere
& uv sync
if ($LASTEXITCODE -ne 0) { exit 78 }
& uv run --no-sync python main.py
exit $LASTEXITCODE
