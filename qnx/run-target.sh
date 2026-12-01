#!/bin/sh
# On a QNX 8 x86_64 QSTI, invoke from the directory containing the three probes.
# The existing target image supplies the standalone waitfor utility for this rehearsal.
set -u
[ "$#" -eq 2 ] || { echo "Usage: sh run-target.sh warm|cold|offline original|repaired"; exit 2; }
case "$(uname -s):$(uname -r)" in QNX:8.*) ;; *) echo "Requires QNX 8.x" >&2; exit 2;; esac
case "$1" in warm) delay=120;; cold) delay=850;; offline) delay=absent;; *) echo "Use warm|cold|offline, then original|repaired"; exit 2;; esac
case "$2" in original|repaired) ;; *) echo "Use original|repaired"; exit 2;; esac
if [ -e /dev/bs-vehiclebus ]; then echo "Fixture pathname already in use" >&2; exit 2; fi
pid=
cleanup() {
    if [ -n "$pid" ]; then kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null; fi
}
trap cleanup 0
trap 'exit 130' 1 2 15
for executable in bs-vehiclebus bs-cabin-prep bs-frame-reader; do
    [ -x "./$executable" ] || { echo "Missing $executable" >&2; exit 2; }
done
uname -a
echo "Condition=$1 sequence=$2"
if [ "$delay" != absent ]; then ./bs-vehiclebus "$delay" & pid=$!; fi
./bs-cabin-prep 300 || exit 2
if [ "$2" = repaired ]; then
    waitfor /dev/bs-vehiclebus 0.6 || echo "Wait expired for /dev/bs-vehiclebus"
fi
./bs-frame-reader
exit $?
