#!/usr/bin/env bash
set -euo pipefail

BLENDER_VERSION=4.5.11
KTX_VERSION=4.3.2
INSTALL_ROOT=${VINCE_RENDER_INSTALL_ROOT:-/workspace/vince-tools}
BLENDER_DIR="$INSTALL_ROOT/blender-$BLENDER_VERSION"
KTX_DEB="KTX-Software-$KTX_VERSION-Linux-x86_64.deb"

apt-get update -qq
apt-get install -y --no-install-recommends \
  ca-certificates curl xz-utils zstd libgl1 libegl1 libxi6 libxxf86vm1 \
  libxfixes3 libxrender1 libxkbcommon0 libsm6 libice6

mkdir -p "$INSTALL_ROOT"
if [[ ! -x "$BLENDER_DIR/blender" ]]; then
  stage=$(mktemp -d "$INSTALL_ROOT/.install-blender.XXXXXX")
  trap 'rm -r -- "$stage"' EXIT
  curl --fail --silent --show-error --location --retry 3 \
    "https://download.blender.org/release/Blender4.5/blender-$BLENDER_VERSION-linux-x64.tar.xz" \
    --output "$stage/blender.tar.xz"
  mkdir "$stage/program"
  tar -xf "$stage/blender.tar.xz" --strip-components=1 -C "$stage/program"
  mv -- "$stage/program" "$BLENDER_DIR"
fi
ln -sfn "$BLENDER_DIR/blender" /usr/local/bin/blender

if ! command -v toktx >/dev/null; then
  curl --fail --silent --show-error --location --retry 3 \
    "https://github.com/KhronosGroup/KTX-Software/releases/download/v$KTX_VERSION/$KTX_DEB" \
    --output "$INSTALL_ROOT/$KTX_DEB"
  apt-get install -y "$INSTALL_ROOT/$KTX_DEB"
fi

blender --version | head -n 1
toktx --version
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader
