# Auxiliar de aprendizado - atualizador automático (roda escondido a cada 10 minutos).
# Baixa a versão mais nova publicada no GitHub; se mudou, troca os arquivos da extensão.
# A extensão percebe a mudança e se recarrega sozinha (não precisa reinstalar).
$ErrorActionPreference = 'Stop'
$base = if ($env:AUX_BASE) { $env:AUX_BASE } else { Join-Path $env:USERPROFILE 'AuxiliarAprendizado' }
$log  = Join-Path $base 'atualizador.log'
function Log($m) { Add-Content -Path $log -Value "$(Get-Date -Format s) $m" -Encoding UTF8 }

try {
  New-Item -ItemType Directory -Force $base | Out-Null
  $url = (Get-Content (Join-Path $base 'link.txt') -Raw).Trim()
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $tmp = Join-Path $env:TEMP 'auxiliar-extensao.zip'
  Invoke-WebRequest -Uri $url -OutFile $tmp -UseBasicParsing -TimeoutSec 90

  # Compara pelo conteúdo do manifest + content.js (o zip do GitHub muda a cada download).
  $tmpDir = Join-Path $env:TEMP ('auxext-' + [guid]::NewGuid())
  Expand-Archive -Path $tmp -DestinationPath $tmpDir -Force
  $raiz = Get-ChildItem $tmpDir -Recurse -Filter manifest.json | Select-Object -First 1
  if (-not $raiz) { Log 'Pacote sem manifest.json.'; exit 1 }
  $novo = $raiz.Directory.FullName
  $sig = (Get-FileHash (Join-Path $novo 'content.js')).Hash + (Get-FileHash (Join-Path $novo 'manifest.json')).Hash +
         (Get-FileHash (Join-Path $novo 'background.js')).Hash
  $hashFile = Join-Path $base 'ultimo.sha'
  if ((Test-Path $hashFile) -and ((Get-Content $hashFile -Raw).Trim() -eq $sig)) {
    Remove-Item $tmpDir -Recurse -Force; exit 0
  }

  $dest = Join-Path $base 'extensao'
  New-Item -ItemType Directory -Force $dest | Out-Null
  Copy-Item (Join-Path $novo '*') $dest -Recurse -Force
  Remove-Item $tmpDir -Recurse -Force
  Set-Content -Path $hashFile -Value $sig -Encoding ASCII
  $ver = (Get-Content (Join-Path $dest 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
  Log "Atualizado para a versão $ver"
} catch {
  Log ("Erro: " + $_.Exception.Message)
  exit 1
}
