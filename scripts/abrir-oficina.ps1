# Abre la oficina de Javbots en su propia ventana del navegador (modo app); la arranca primero si no está corriendo.
# Uso: el acceso directo "Javbots" (scripts/crear-acceso-directo.ps1), o
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/abrir-oficina.ps1 [-Port 3100]
# La oficina corre en una consola minimizada: ciérrala para apagarla.

# -NoWindow: only start the office (for an autostart at sign-in); the browser window is not opened.
param([int]$Port = 3100, [switch]$NoWindow)

$ErrorActionPreference = 'Stop'

# The shortcut runs this script with a hidden window, so an error would vanish and "nothing happens".
# Any failure ends in a visible message instead.
trap {
  $msg = "No pude abrir la oficina.`n`n$($_.Exception.Message)"
  try {
    (New-Object -ComObject WScript.Shell).Popup($msg, 0, 'Javbots', 48) | Out-Null
  } catch {
    Write-Error $msg
  }
  exit 1
}
$serverJson = Join-Path $HOME '.pixel-agents\server.json'
$cli = Join-Path $PSScriptRoot '..\dist\cli.js'

function Test-Office {
  try {
    $r = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/health" -TimeoutSec 2
    return $r.status -eq 'ok'
  } catch {
    return $false
  }
}

if (-not (Test-Office)) {
  # A server.json left by a dead process makes the CLI "reuse" a server that isn't there.
  if (Test-Path $serverJson) {
    $info = Get-Content $serverJson -Raw | ConvertFrom-Json
    if (-not (Get-Process -Id $info.pid -ErrorAction SilentlyContinue)) {
      Remove-Item $serverJson
    }
  }
  if (-not (Test-Path $cli)) {
    throw "No encuentro $cli. Corre 'npm run compile' en el proyecto."
  }
  # Through a shortcut to the classic console (conhost): the window shows its own terminal icon and the name
  # 'Javbots servidor' in the taskbar, so it isn't mistaken for the office window. A plain
  # 'node' window (or Windows Terminal, the default on Windows 11) shows its own icon instead.
  $node = (Get-Command node).Source
  $cliFull = (Resolve-Path $cli).Path
  $lnkDir = Join-Path $env:LOCALAPPDATA 'Javbots'
  New-Item -ItemType Directory -Force $lnkDir | Out-Null
  $lnk = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $lnkDir 'Javbots servidor.lnk'))
  $lnk.TargetPath = Join-Path $env:SystemRoot 'System32\conhost.exe'
  $lnk.Arguments = "`"$node`" `"$cliFull`" --port $Port"
  $lnk.WorkingDirectory = Split-Path $cliFull
  $lnk.IconLocation = (Resolve-Path (Join-Path $PSScriptRoot 'javbots-servidor.ico')).Path
  $lnk.WindowStyle = 7  # minimized
  $lnk.Save()
  Start-Process $lnk.FullName
  # A cold or busy machine can take more than half a minute to load the office; give it two.
  $deadline = (Get-Date).AddSeconds(120)
  while (-not (Test-Office)) {
    if ((Get-Date) -gt $deadline) {
      throw "La oficina no respondió en el puerto $Port después de 2 minutos. Revisa la ventana minimizada 'Javbots servidor' y vuelve a intentar."
    }
    Start-Sleep -Milliseconds 500
  }
}

# The server writes its port and token here (the token stays the same across restarts: ~/.pixel-agents/office-token.json).
$deadline = (Get-Date).AddSeconds(10)
while (-not (Test-Path $serverJson)) {
  if ((Get-Date) -gt $deadline) { throw "No apareció $serverJson." }
  Start-Sleep -Milliseconds 300
}
if ($NoWindow) { exit 0 }
$info = Get-Content $serverJson -Raw | ConvertFrom-Json
# The page takes the token off the address bar as soon as it loads and remembers it in the browser.
$url = "http://127.0.0.1:$($info.port)/?token=$($info.token)"

# Its own app window (no address bar, own taskbar entry): Chrome, else Edge, else a normal tab.
$browsers = @(
  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
  (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
)
$browser = $browsers | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if ($browser) {
  Start-Process $browser -ArgumentList "--app=$url"
} else {
  Start-Process $url
}
