"""Run the Vince Alvarez portfolio asset stages locally on a worker or over SSH."""

import argparse
import json
import os
import shlex
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = Path(__file__).resolve().parent
API = "https://api.runpod.io/v2"
FLUX = "https://api.runpod.ai/v2/black-forest-labs-flux-1-dev"
IMAGE = "runpod/pytorch:1.0.2-cu1281-torch280-ubuntu2404"


def call(command, **kwargs):
    subprocess.run([str(value) for value in command], check=True, **kwargs)


def request_json(url, method="GET", payload=None):
    key = os.environ.get("RUNPOD_API_KEY")
    if not key:
        raise RuntimeError("Set RUNPOD_API_KEY for this Runpod API operation.")
    encoded = json.dumps(payload).encode("utf-8") if payload is not None else None
    request = Request(url, data=encoded, method=method, headers={
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    })
    with urlopen(request, timeout=55) as response:
        content = response.read()
        return json.loads(content) if content else None


def generate_guides(plan, out):
    from PIL import Image

    out.mkdir(parents=True, exist_ok=True)
    for item in json.loads(plan.read_text(encoding="utf-8")):
        name = item["file"]
        if Path(name).name != name or not name.endswith(".png"):
            raise ValueError(f"Invalid guide filename: {name}")
        result = request_json(f"{FLUX}/runsync", "POST", {"input": item["input"]})
        deadline = time.monotonic() + 80
        while result["status"] in {"IN_QUEUE", "IN_PROGRESS"} and time.monotonic() < deadline:
            time.sleep(2)
            result = request_json(f"{FLUX}/status/{result['id']}")
        if result["status"] != "COMPLETED":
            raise RuntimeError(f"Runpod did not complete {name} ({result.get('id')}): {result['status']}")
        output = result["output"]
        url = output.get("image_url") or output.get("result")
        parsed = urlsplit(url or "")
        if parsed.scheme != "https" or parsed.hostname != "image.runpod.ai":
            raise RuntimeError(f"Runpod returned no trusted image URL for {name}.")
        with urlopen(url, timeout=30) as response:
            with Image.open(response) as generated:
                generated.save(out / name)
        print(f"{name}: {result['id']} cost ${output.get('cost')}", flush=True)


def blender(scene, *options):
    call(["blender", "-b", "--python-exit-code", "1", "-P", SCRIPTS / "scenes" / scene, "--", *options])


def render_on_worker(stage, inputs, out):
    if stage in {"all", "earth"}:
        call([sys.executable, SCRIPTS / "prepare_maps.py", "earth", "--atlas", inputs / "earth", "--out", out])
    if stage in {"all", "portrait"}:
        call([sys.executable, SCRIPTS / "prepare_maps.py", "portrait", "--portrait", inputs / "vince-portrait.webp", "--out", out])
    if stage in {"all", "scenes"}:
        blender("00_space_hdri.py", "--atlas", inputs / "earth", "--out", out / "hero", "--hdri")
        for filename in ("01_interfaces_with_intent.py", "02_care_at_scale.py", "03_ideas_moving.py"):
            blender(filename, "--out", out / "capabilities")
        blender("04_delivery_sculptures.py", "--out", out / "delivery")


def compress(out, public):
    from PIL import Image

    earth = out / "earth"
    if earth.is_dir():
        shutil.copytree(earth, public / "3d" / "earth", dirs_exist_ok=True)

    destination = public / "generated" / "optimized"
    for path in sorted((out / "hero").glob("*.png")):
        destination.mkdir(parents=True, exist_ok=True)
        with Image.open(path) as source:
            image = source.convert("RGB")
        for extension, quality in (("webp", 86), ("avif", 75)):
            image.save(destination / f"{path.stem}.{extension}", quality=quality)


def remote_files(host, port, identity, stage, inputs, out, bootstrap):
    ssh = ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=12", "-o", "StrictHostKeyChecking=accept-new",
           "-p", port, "-i", identity, host]
    scp = ["scp", "-q", "-o", "BatchMode=yes", "-o", "ConnectTimeout=12", "-o", "StrictHostKeyChecking=accept-new",
           "-P", port, "-i", identity]
    workspace = subprocess.check_output(
        [str(value) for value in [*ssh, "mkdir -p /workspace && mktemp -d /workspace/vince-render.XXXXXX"]],
        text=True,
    ).strip()
    if not workspace.startswith("/workspace/vince-render.") or not workspace.rsplit(".", 1)[-1].isalnum():
        raise RuntimeError("Unexpected remote workspace path.")
    with tempfile.TemporaryDirectory() as temporary:
        bundle = Path(temporary) / "inputs.tar.gz"
        with tarfile.open(bundle, "w:gz") as archive:
            archive.add(SCRIPTS, "scripts/runpod", filter=lambda info: None if "__pycache__" in info.name else info)
            archive.add(ROOT / "scripts" / "render-orbital-assets.py", "scripts/render-orbital-assets.py")
            if inputs.is_dir():
                archive.add(inputs, "inputs")
        call([*scp, bundle, f"{host}:{workspace}/inputs.tar.gz"])
        remote = f"cd {shlex.quote(workspace)} && tar -xzf inputs.tar.gz && mkdir -p out"
        if bootstrap:
            remote += " && bash scripts/runpod/bootstrap_pod.sh"
        interpreter = "python"
        if stage in {"portrait", "all"}:
            remote += " && python -m venv --system-site-packages .venv"
            interpreter = ".venv/bin/python"
            remote += f" && {interpreter} -m pip install --quiet 'transformers>=4.56,<5' Pillow numpy"
        remote += f" && {interpreter} scripts/runpod/orchestrate.py --stage {stage} --inputs inputs --out out"
        call([*ssh, remote])
        out.mkdir(parents=True, exist_ok=True)
        call([*scp, "-r", f"{host}:{workspace}/out/.", out])


def create_ephemeral(args):
    identity = args.identity.resolve()
    public_key = Path(str(identity) + ".pub").read_text(encoding="ascii").strip()
    body = {
        "name": "vince-portfolio-cycles-batch",
        "image": IMAGE,
        "cloud": "SECURE",
        "gpu": {"id": args.gpu, "count": 1},
        "ports": ["22/tcp"],
        "disk": 25,
        "startSsh": True,
        "env": {
            "PUBLIC_KEY": public_key,
            "NVIDIA_DRIVER_CAPABILITIES": "compute,utility,graphics",
        },
    }
    if args.data_center:
        body["dataCenterIds"] = [args.data_center]
    pod = request_json(f"{API}/pods", "POST", body)
    pod_id = pod["id"]
    try:
        deadline = time.monotonic() + 360
        while time.monotonic() < deadline:
            pod = request_json(f"{API}/pods/{pod_id}")
            port = (pod.get("portMappings") or {}).get("22")
            if pod.get("publicIp") and port:
                readiness = [
                    "ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8",
                    "-o", "StrictHostKeyChecking=accept-new", "-p", str(port),
                    "-i", str(identity), f"root@{pod['publicIp']}", "true",
                ]
                if subprocess.run(readiness, capture_output=True).returncode == 0:
                    remote_files(f"root@{pod['publicIp']}", port, identity, args.stage, args.inputs, args.out, True)
                    return
            time.sleep(5)
        raise RuntimeError(f"Runpod Pod {pod_id} did not open direct SSH within six minutes.")
    finally:
        request_json(f"{API}/pods/{pod_id}", "DELETE")
        try:
            request_json(f"{API}/pods/{pod_id}")
        except HTTPError as error:
            if error.code == 404:
                print(f"Runpod Pod {pod_id} terminated.", flush=True)
            else:
                raise
        else:
            raise RuntimeError(f"Runpod Pod {pod_id} still exists after termination.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", choices=("guides", "earth", "portrait", "scenes", "compress", "all"), required=True)
    parser.add_argument("--inputs", type=Path, default=ROOT / ".agent" / "render-inputs")
    parser.add_argument("--out", type=Path, default=ROOT / ".agent" / "renders")
    parser.add_argument("--public", type=Path, default=ROOT / "public")
    parser.add_argument("--guide-plan", type=Path, help="JSON list of objects with file and Flux input fields.")
    parser.add_argument("--host", help="Existing render Pod with direct SSH, such as root@203.0.113.10.")
    parser.add_argument("--port", type=int, default=22)
    parser.add_argument("--identity", type=Path)
    parser.add_argument("--bootstrap", action="store_true")
    parser.add_argument("--create-pod", action="store_true", help="Create a billable, temporary GPU Pod.")
    parser.add_argument("--gpu", default="NVIDIA GeForce RTX 4090")
    parser.add_argument("--data-center")
    args = parser.parse_args()

    if args.stage == "guides":
        if not args.guide_plan:
            parser.error("--stage guides requires --guide-plan.")
        generate_guides(args.guide_plan, args.out)
        return
    if args.stage == "compress":
        compress(args.out, args.public)
        return
    if args.host and args.create_pod:
        parser.error("Choose exactly one remote execution method.")
    if (args.host or args.create_pod) and not args.identity:
        parser.error("Remote execution requires --identity.")
    if args.create_pod:
        create_ephemeral(args)
    elif args.host:
        remote_files(args.host, args.port, args.identity, args.stage, args.inputs, args.out, args.bootstrap)
    else:
        render_on_worker(args.stage, args.inputs, args.out)


if __name__ == "__main__":
    main()
