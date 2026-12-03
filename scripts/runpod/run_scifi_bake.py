"""Run the orbital module bake on a Runpod worker and verify the returned files."""

import argparse
import hashlib
import json
import shlex
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError

from orchestrate import API, IMAGE, request_json

ROOT = Path(__file__).resolve().parents[2]
WORKER = "/workspace/vince-scifi-v3"
PACKAGE = (
    "scripts/runpod/run_scifi_bake.py", "scripts/runpod/orchestrate.py",
    "scripts/runpod/bootstrap_pod.sh", "scripts/runpod/lib/render_config.py",
    "scripts/runpod/scenes/06_scifi_station.py", "lib/orbital-design-tokens.json",
)
MAX_WEB_BYTES = 9_500_000


def run(*command, **options):
    subprocess.run([str(arg) for arg in command], check=True, **options)


def digest(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def manifest(directory):
    return {
        path.relative_to(directory).as_posix(): {"bytes": path.stat().st_size, "sha256": digest(path)}
        for path in sorted(directory.rglob("*"))
        if path.is_file() and path.name != "manifest.json"
    }


def worker(out):
    raw = out / "masters"
    web = out / "web"
    raw.mkdir(parents=True, exist_ok=True)
    web.mkdir(parents=True, exist_ok=True)
    run("blender", "-b", "--factory-startup", "--python-exit-code", "1",
        "--python", ROOT / PACKAGE[4], "--", "--out", raw, "--tokens", ROOT / PACKAGE[5])
    for baked in sorted(raw.glob("*.glb")):
        (web / baked.name).write_bytes(baked.read_bytes())
        for suffix in ("light", "ao", "rough"):
            base = f"{baked.stem}-{suffix}"
            options = ("--encode", "uastc", "--uastc_quality", "2")
            if suffix == "light":
                options += ("--zcmp", "14")
            run("toktx", "--t2", *options, "--genmipmap", "--assign_oetf",
                "srgb" if suffix == "light" else "linear", web / f"{base}.ktx2", raw / f"{base}.png")
            run("ktx", "validate", web / f"{base}.ktx2")
        run("cwebp", "-quiet", "-q", "86", raw / f"{baked.stem}-poster.png", "-o", web / f"{baked.stem}.webp")
    files = manifest(web)
    model_bytes = sum(file["bytes"] for name, file in files.items() if name.endswith((".glb", ".ktx2")))
    if model_bytes > MAX_WEB_BYTES:
        raise RuntimeError(f"Architecture is {model_bytes:,} bytes, above its {MAX_WEB_BYTES:,}-byte budget.")
    (out / "manifest.json").write_text(json.dumps(manifest(out), indent=2) + "\n", encoding="utf-8")
    print(f"STATION_READY {model_bytes:,} model and texture bytes", flush=True)


def connection(args):
    known_hosts = (args.identity.parent / "known_hosts").as_posix()
    opts = [
        "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", "-o", "StrictHostKeyChecking=accept-new",
        "-o", f'UserKnownHostsFile="{known_hosts}"', "-i", args.identity,
    ]
    return ["ssh", *opts, "-p", str(args.port)], ["scp", "-q", *opts, "-P", str(args.port)]


def sync(args):
    ssh, scp = connection(args)
    if not args.host:
        raise ValueError("Pass the direct Runpod SSH host.")
    run(*ssh, args.host, "mkdir -p " + WORKER)
    with tempfile.TemporaryDirectory() as path:
        archive = Path(path) / "station.tar.gz"
        with tarfile.open(archive, "w:gz") as tar:
            for name in PACKAGE:
                tar.add(ROOT / name, name)
        run(*scp, archive, f"{args.host}:{WORKER}/station.tar.gz")
    if args.bootstrap:
        run(*ssh, args.host, f"cd {WORKER} && tar -xzf station.tar.gz && bash scripts/runpod/bootstrap_pod.sh "
            "&& apt-get install -y -qq --no-install-recommends webp")
    else:
        run(*ssh, args.host, f"cd {WORKER} && tar -xzf station.tar.gz")
    run(*ssh, args.host, f"cd {WORKER} && python scripts/runpod/run_scifi_bake.py --worker --out {shlex.quote(WORKER + '/output')}")
    args.out.mkdir(parents=True, exist_ok=True)
    run(*scp, "-r", f"{args.host}:{WORKER}/output/.", args.out)
    expected = json.loads((args.out / "manifest.json").read_text(encoding="utf-8"))
    if expected != manifest(args.out):
        raise RuntimeError("Runpod transfer SHA-256 verification failed.")
    print(f"TRANSFER_VERIFIED {len(expected)} files", flush=True)


def provision(args):
    """Optional direct API mode for environments that already have a Runpod API key."""
    if not args.identity:
        raise ValueError("An ephemeral SSH identity is required.")
    key = args.identity.with_suffix(".pub").read_text(encoding="ascii").strip()
    pod = request_json(f"{API}/pods", "POST", {
        "name": "vince-scifi-v3-cycles", "image": IMAGE, "cloud": "SECURE",
        "gpu": {"id": "NVIDIA GeForce RTX 4090", "count": 1, "minCudaVersion": "12.8"},
        "ports": ["22/tcp"], "startSsh": True, "disk": 30,
        "env": {"PUBLIC_KEY": key, "NVIDIA_DRIVER_CAPABILITIES": "compute,utility,graphics"},
    })
    pod_id = pod["id"]
    try:
        for _ in range(60):
            status = request_json(f"{API}/pods/{pod_id}")
            direct = (status.get("ssh") or {}).get("direct") or {}
            mapped = next((port for port in (status.get("runtime") or {}).get("ports", [])
                           if port.get("private") == 22 and port.get("type") == "tcp"), {})
            ip = direct.get("host") or status.get("publicIp") or mapped.get("ip")
            port = direct.get("port") or (status.get("portMappings") or {}).get("22") or mapped.get("public")
            if ip and port:
                args.host, args.port = f"root@{ip}", port
                args.bootstrap = True
                try:
                    ssh, _ = connection(args)
                    run(*ssh, args.host, "true", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                except subprocess.CalledProcessError:
                    time.sleep(6)
                    continue
                sync(args)
                return
            time.sleep(6)
        raise RuntimeError("Runpod did not expose direct SSH within six minutes.")
    finally:
        request_json(f"{API}/pods/{pod_id}", "DELETE")
        try:
            request_json(f"{API}/pods/{pod_id}")
        except HTTPError as error:
            if error.code == 404:
                print("POD_TERMINATED", pod_id, "HTTP 404", flush=True)
            else:
                raise
        else:
            raise RuntimeError(f"Termination was not confirmed for {pod_id}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worker", action="store_true")
    parser.add_argument("--ephemeral", action="store_true")
    parser.add_argument("--bootstrap", action="store_true")
    parser.add_argument("--host")
    parser.add_argument("--port", type=int)
    parser.add_argument("--identity", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out = args.out.resolve()
    if args.worker:
        worker(args.out)
    elif args.ephemeral:
        provision(args)
    else:
        if not args.host or not args.port or not args.identity:
            parser.error("SSH mode requires --host, --port and --identity.")
        sync(args)


if __name__ == "__main__":
    main()
