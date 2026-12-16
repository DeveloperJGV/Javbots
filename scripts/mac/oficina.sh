#!/bin/bash
# Abre la oficina de Javbots en su propia ventana; la arranca primero si no está corriendo.
# La usa la app del Dock (scripts/mac/crear-app.sh); también sirve a mano:
#   scripts/mac/oficina.sh            abre (y arranca si hace falta)
#   scripts/mac/oficina.sh detener    apaga el servidor
#   scripts/mac/oficina.sh actualizar trae lo último de GitHub, compila, reinicia y, si algo falla, regresa a la de antes
# Equivale a scripts/abrir-oficina.ps1 de Windows. El registro del servidor queda en ~/.pixel-agents/oficina.log.

set -u

PUERTO="${PUERTO:-3100}"
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
CLI="$RAIZ/dist/cli.js"
DATOS="$HOME/.pixel-agents"
SERVER_JSON="$DATOS/server.json"
LOG="$DATOS/oficina.log"
# Una app abierta desde el Dock no trae el PATH de la terminal: crear-app.sh le pasa la ruta de node.
NODE="${NODE:-$(command -v node || echo /opt/homebrew/bin/node)}"

falla() {
  echo "$1" >&2
  exit 1
}

viva() {
  curl -s -m 2 "http://127.0.0.1:$PUERTO/api/health" | grep -q '"status":"ok"'
}

# Un campo de server.json (port, token, pid).
campo() {
  "$NODE" -e 'const d = require(process.argv[1]); const v = d[process.argv[2]] ?? (process.argv[2] === "token" ? d.authToken : undefined); if (v !== undefined) console.log(v);' "$SERVER_JSON" "$1" 2>/dev/null
}

# PID del servidor de la oficina según server.json, solo si de verdad es nuestro cli.js.
pid_oficina() {
  [ -f "$SERVER_JSON" ] || return 1
  local pid
  pid="$(campo pid)"
  [ -n "$pid" ] && ps -p "$pid" -o command= 2>/dev/null | grep -q "dist/cli.js" && echo "$pid"
}

# Su propia ventana, sin pestañas ni barra de direcciones (como en Windows): Chrome, si no Edge, si no una pestaña normal.
abrir_ventana() {
  local app
  for app in "Google Chrome" "Microsoft Edge"; do
    open -Ra "$app" 2>/dev/null && open -na "$app" --args "--app=$1" && return 0
  done
  open "$1"
}

abrir() {
  [ -x "$NODE" ] || falla "No encuentro node en $NODE. Instálalo (brew install node) y vuelve a crear la app."
  if ! viva; then
    # Un server.json de un proceso muerto hace que el CLI "reuse" un servidor que no está.
    if [ -f "$SERVER_JSON" ] && [ -z "$(pid_oficina)" ]; then
      rm -f "$SERVER_JSON"
    fi
    [ -f "$CLI" ] || falla "No encuentro $CLI. Corre 'npm run compile' en el proyecto."
    mkdir -p "$DATOS"
    # Sin CLAUDE_CONFIG_DIR: la oficina encuentra sola los perfiles de Claude Code (claudeProfiles.ts).
    # La redirección va sobre TODO el bloque y `exec` no deja shell intermedio: si algo conserva la salida de este
    # script, la app del Dock (do shell script) se queda esperando para siempre y ya no responde a Salir.
    # El registro solo para ti: trae la dirección de la oficina (con su clave).
    : >"$LOG" && chmod 600 "$LOG"
    (cd "$RAIZ" && exec env -u CLAUDE_CONFIG_DIR nohup "$NODE" "$CLI" --port "$PUERTO") </dev/null >"$LOG" 2>&1 &
    for _ in $(seq 60); do
      viva && break
      sleep 0.5
    done
    viva || falla "La oficina no respondió en el puerto $PUERTO. Revisa $LOG."
  fi

  # La clave cambia en cada arranque; el servidor la escribe aquí.
  for _ in $(seq 30); do
    [ -f "$SERVER_JSON" ] && break
    sleep 0.3
  done
  [ -f "$SERVER_JSON" ] || falla "No apareció $SERVER_JSON."
  abrir_ventana "http://127.0.0.1:$(campo port)/?token=$(campo token)"
}

detener() {
  local pid
  pid="$(pid_oficina)" || return 0
  kill "$pid"
  for _ in $(seq 20); do
    kill -0 "$pid" 2>/dev/null || return 0
    sleep 0.25
  done
  kill -9 "$pid" 2>/dev/null
  return 0
}

# Avisa (sin detener nada) si GitHub tiene una oficina más nueva que esta.
avisar_si_hay_nueva() {
  git -C "$RAIZ" fetch -q origin main 2>/dev/null || return 0
  local faltan
  faltan="$(git -C "$RAIZ" rev-list --count HEAD..origin/main 2>/dev/null || echo 0)"
  [ "$faltan" -gt 0 ] || return 0
  osascript -e "display notification \"Le faltan $faltan cambios de GitHub. Para ponerla al día: scripts/mac/oficina.sh actualizar\" with title \"Javbots\"" >/dev/null 2>&1
}

actualizar() {
  export PATH="$(dirname "$NODE"):$PATH"
  cd "$RAIZ" || falla "No encuentro $RAIZ."
  [ "$(git branch --show-current)" = main ] || falla "La oficina no está en main: no la actualizo."
  [ -z "$(git status --porcelain --untracked-files=no)" ] || falla "Hay cambios sin commit en la oficina: no la actualizo."
  git fetch -q origin main || falla "No pude consultar GitHub."
  local antes
  antes="$(git rev-parse HEAD)"
  if [ "$(git rev-list --count HEAD..origin/main)" = 0 ]; then
    echo "Ya está al día."
    return 0
  fi
  # Solo hacia adelante: si la Mac tiene commits que GitHub no, aquí se detiene sin tocar nada.
  git merge -q --ff-only origin/main || falla "La Mac y GitHub tienen cambios distintos: hay que juntarlos a mano."
  local previa="$DATOS/oficina-anterior"
  rm -rf "$previa" && cp -R dist "$previa"
  if { git diff --quiet "$antes" HEAD -- package-lock.json webview-ui/package-lock.json server/package-lock.json ||
    { npm ci && (cd webview-ui && npm ci) && (cd server && npm ci); }; } && npm run package; then
    detener
    if (abrir); then
      echo "Al día: $(git log -1 --format='%h %s')"
      return 0
    fi
    detener
  fi
  rm -rf dist && cp -R "$previa" dist
  (abrir)
  falla "La nueva no compiló o no arrancó. Sigue la de antes (el código ya está en $(git rev-parse --short HEAD))."
}

case "${1:-abrir}" in
  abrir)
    abrir
    avisar_si_hay_nueva </dev/null >/dev/null 2>&1 &
    ;;
  detener) detener ;;
  actualizar) actualizar ;;
  *) falla "Uso: $0 [abrir|detener|actualizar]" ;;
esac
