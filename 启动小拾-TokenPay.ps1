$ErrorActionPreference = 'Stop'
node (Join-Path $PSScriptRoot 'tokenpay-local.cjs')
exit $LASTEXITCODE
