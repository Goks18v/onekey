#!/bin/bash
# Starts OneKey with voice and opens it in Edge. First run on a new PC: voice/setup.sh
cd "$(dirname "$(readlink -f "$0")")" || exit 1
URL=http://localhost:8770/
up() { curl -s --noproxy '*' -m 1 "${URL}ear" | grep -q onekey; }
# a server that is older than the program files is replaced, so new features work at once
if up; then
  born=$(curl -s --noproxy '*' -m 2 "${URL}ear" | grep -o '"started": *[0-9]*' | grep -o '[0-9]*$'); new=$(stat -c %Y voice/*.py | sort -n | tail -1)
  if [ "${born:-0}" -lt "$new" ]; then
    for p in $(ss -ltnpH 'sport = :8770' | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u); do tr '\0' ' ' < "/proc/$p/cmdline" | grep -q 'voice/server.py' && kill "$p"; done
    for _ in $(seq 20); do up || break; sleep .3; done
  fi
fi
if ! up; then
  [ -x voice/.venv/bin/python ] || { echo 'Run voice/setup.sh first.'; exit 1; }
  setsid nohup voice/.venv/bin/python voice/server.py > voice/server.log 2>&1 < /dev/null &
  for _ in $(seq 60); do up && break; sleep .5; done
fi
up || { echo 'OneKey did not start. See voice/server.log'; exit 1; }
[ "$1" = --no-browser ] || (cd /mnt/c && cmd.exe /c start msedge "$URL" 2>/dev/null)
echo "OneKey: $URL"
[ "$1" = --hold ] && while up; do sleep 20; done   # started from Windows: keeps WSL awake while OneKey is in use
exit 0
