# Auxiliar de aprendizado - instalador pela internet (não precisa baixar arquivo).
# Uso no PC novo: abrir o PowerShell e colar:
#   irm https://raw.githubusercontent.com/cleytonarthur-debug/auxiliar-aprendizado-extensao/main/instalador/instalar-web.ps1 | iex
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Windows.Forms
$raw  = 'https://raw.githubusercontent.com/cleytonarthur-debug/auxiliar-aprendizado-extensao/main'
$base = Join-Path $env:USERPROFILE 'AuxiliarAprendizado'
New-Item -ItemType Directory -Force $base | Out-Null

Write-Host 'Baixando o Auxiliar de aprendizado...'
Set-Content -Path (Join-Path $base 'link.txt') -Encoding ASCII `
  -Value 'https://github.com/cleytonarthur-debug/auxiliar-aprendizado-extensao/archive/refs/heads/main.zip'
$at = (Invoke-WebRequest -Uri "$raw/instalador/atualizar.ps1" -UseBasicParsing).Content
[IO.File]::WriteAllText((Join-Path $base 'atualizar.ps1'), $at, (New-Object System.Text.UTF8Encoding($true)))

& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $base 'atualizar.ps1')
$pasta = Join-Path $base 'extensao'
if (-not (Test-Path (Join-Path $pasta 'manifest.json'))) {
  Write-Host "Não consegui baixar. Veja $base\atualizador.log"; exit 1
}

$verOk = (Get-Content (Join-Path $pasta 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
Write-Host "Versao baixada: $verOk"
if (Test-Path "$base\atualizador.log") { Write-Host '--- ultimas linhas do atualizador ---'; Get-Content "$base\atualizador.log" -Tail 6 }

$cmd = "powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$base\atualizar.ps1`""
schtasks /Create /TN 'AuxiliarAprendizado-Atualizar' /SC MINUTE /MO 10 /TR $cmd /F | Out-Null

Set-Clipboard -Value $pasta
try { Start-Process 'chrome.exe' 'chrome://extensions' } catch { }
[System.Windows.Forms.MessageBox]::Show(@"
Quase pronto! (versão $verOk) No Chrome que abriu (página de extensões):

0. Se já existir um "Auxiliar de aprendizado" lá, clique em REMOVER nele.
1. Ligue "Modo do desenvolvedor" (canto superior direito).
2. Clique em "Carregar sem compactação".
3. Na janela, cole o caminho (Ctrl+V) e clique em "Selecionar pasta":
   $pasta

Pronto. As atualizações chegam sozinhas.
Para usar: abra a aula e clique no ícone dos óculos vermelhos.
"@, 'Auxiliar de aprendizado') | Out-Null
