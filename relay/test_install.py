"""Exercise the shell installer with fake systemd/Docker and temporary files only."""
import pathlib
import subprocess
import tempfile
import unittest

INSTALL = pathlib.Path(__file__).with_name("install.sh").resolve()


class InstallTests(unittest.TestCase):
    def exercise(self, failure="", mount=True):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            command = r'''
source "$1"
root=$2
FAILURE=$3
MOUNT=$4
N=$root/n8n; O=$root/opt-relay; S=$root/bin; D=$root/data
B=$root/backup; UNIT=$root/unit; NAME=fixture-relay
mkdir -p "$N" "$O/bin" "$S" "$D/hls" "$B"
printf 'preserve Caddy\n' > "$N/Caddyfile"
printf 'preserve Compose\n' > "$N/docker-compose.yml"
for f in ffmpeg yt-dlp; do
  printf '#!/bin/sh\nexit 0\n' > "$S/$f"; chmod +x "$S/$f"
  printf 'old executable\n' > "$O/bin/$f"
done
printf 'old relay\n' > "$O/relay_manager.py"
printf 'old source\n' > "$O/tiktok_live_relay.py"
printf 'old unit\n' > "$UNIT"
touch "$root/active" "$root/enabled"
id() { return 0; }
install() {
  local args=()
  while (($#)); do
    case "$1" in -o|-g) shift 2;; *) args+=("$1"); shift;; esac
  done
  command install "${args[@]}"
}
runuser() { shift 3; "$@"; }
docker() {
  printf '%s\n' "$*" >> "$root/docker.log"
  case "$*" in
    "compose config -q") return 0;;
    "compose ps -q caddy") echo container-id;;
    inspect*) python3 -c 'import json,sys;print(json.dumps([{"Source":sys.argv[1],"Destination":"/srv/shouman-live","RW":False}]) if sys.argv[2]=="yes" else "[]")' "$D/hls" "$MOUNT";;
    "compose exec -T caddy caddy validate"*) return 0;;
    "compose exec -T caddy caddy adapt"*) echo '{"routes":[{"match":[{"path":["/shouman-live/*"]}]}]}';;
    *) return 97;;
  esac
}
systemctl() {
  printf '%s\n' "$*" >> "$root/systemctl.log"
  case "$1" in
    is-active) [[ -f $root/active ]];;
    is-enabled) [[ -f $root/enabled ]];;
    stop) rm -f "$root/active";;
    daemon-reload) return 0;;
    enable) touch "$root/enabled";;
    restart) if [[ $FAILURE == restart ]]; then return 23; fi; touch "$root/active";;
    disable) rm -f "$root/active" "$root/enabled";;
    start) touch "$root/active";;
    *) return 98;;
  esac
}
health_ok() {
  local count=0
  if [[ -f $root/health-count ]]; then read -r count < "$root/health-count"; fi
  printf '%s\n' "$((count+1))" > "$root/health-count"
  [[ $FAILURE != health || $count != 1 ]]
}
local_ok() { systemctl is-active --quiet "$NAME"; }
install_relay
'''
            process = subprocess.run(
                ["bash", "-c", command, "mock", str(INSTALL), temp, failure, "yes" if mount else "no"],
                text=True, capture_output=True, timeout=15,
            )
            docker_log = (root / "docker.log").read_text()
            self.assertNotIn("compose up", docker_log)
            self.assertNotIn("recreate", docker_log)
            self.assertEqual((root / "n8n/Caddyfile").read_text(), "preserve Caddy\n")
            self.assertEqual((root / "n8n/docker-compose.yml").read_text(), "preserve Compose\n")
            if mount and not failure:
                self.assertEqual(process.returncode, 0, process.stderr)
                self.assertIn("INSTALLED_OK", process.stdout)
                self.assertIn("restart fixture-relay", (root / "systemctl.log").read_text())
                self.assertIn("--cleanup-only", (root / "unit").read_text())
                self.assertIn("def main()", (root / "opt-relay/relay_manager.py").read_text())
                self.assertTrue((root / "backup/last").exists())
            else:
                self.assertNotEqual(process.returncode, 0, process.stdout)
                self.assertNotIn("INSTALLED_OK", process.stdout)
                self.assertEqual((root / "unit").read_text(), "old unit\n")
                self.assertEqual((root / "opt-relay/relay_manager.py").read_text(), "old relay\n")
                self.assertTrue((root / "active").exists())
                self.assertTrue((root / "enabled").exists())
                if mount:
                    self.assertIn("ROLLED_BACK_OK", process.stderr)
                else:
                    self.assertFalse((root / "systemctl.log").exists())

    def test_upgrade_restarts_and_does_not_modify_gateway(self):
        self.exercise()

    def test_failed_restart_rolls_back_and_returns_nonzero(self):
        self.exercise(failure="restart")

    def test_failed_health_check_rolls_back_and_returns_nonzero(self):
        self.exercise(failure="health")

    def test_missing_gateway_mount_aborts_without_mutating_service(self):
        self.exercise(mount=False)


if __name__ == "__main__":
    unittest.main()
