#!/usr/bin/env bash
# Build NSR's patched COSMIC components inside the Containerfile "components" stage.
#
# The stage runs FROM the NSR base image itself, so `rpm -q` gives the exact Fedora build
# that the final image ships. For each component we fetch that exact source RPM, let
# rpmbuild run Fedora's own %prep (sources + vendored crates + Fedora patches), apply NSR's
# patches from os/components/<name>/*.patch, run Fedora's own %build, and keep the binary.
# If Fedora moves to a release our patches do not apply to, the build stops here loudly.
#
# Usage: build.sh OUT_DIR NAME[:BINARY,BINARY]...
set -euo pipefail

out="$1"; shift
here="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$out/usr/share/nsr/components.d"
# bootc images point /root into /var, which may not exist at build time: keep everything in /var/tmp.
export HOME=/var/tmp/nsr-home
mkdir -p "$HOME"
top=/var/tmp/nsr-rpmbuild

dnf5 -y install --setopt=install_weak_deps=False rpm-build dnf5-plugins cargo-rpm-macros patch >/dev/null

# Thin LTO instead of the upstream "fat" setting: same runtime code quality in practice,
# a fraction of the link time and memory (matters on modest build machines).
export CARGO_PROFILE_RELEASE_LTO=thin
# A cache mount (see the Containerfile): compiled crates survive between image builds.
export CARGO_TARGET_DIR=/var/tmp/nsr-target

for spec in "$@"; do
    name="${spec%%:*}"; bins="${spec#*:}"; [[ "$bins" == "$spec" ]] && bins="$name"
    evr="$(rpm -q --qf '%{VERSION}-%{RELEASE}' "$name")"
    echo "==> $name $evr"
    work="$(mktemp -d)"
    (cd "$work" && dnf5 -q download --source \
        --enablerepo=fedora-source --enablerepo=updates-source "$name-$evr")
    srpm="$(ls "$work"/*.src.rpm)"
    dnf5 -y builddep --setopt=install_weak_deps=False "$srpm" >/dev/null
    rpm -i --define "_topdir $top" "$srpm"
    rpmbuild --define "_topdir $top" -bp "$top/SPECS/$name.spec" >/dev/null

    src="$(dirname "$(find "$top/BUILD" -maxdepth 3 -name Cargo.toml -path "*$name*" | sort | head -1)")"
    # Bundled crates with a known flaw make room for the version without it.
    if [[ -f "$here/$name/fixed-crates" ]]; then
        (
            cd "$src"
            settings=.cargo/config.toml; [[ -f "$settings" ]] || settings=.cargo/config
            mv "$settings" "$work/settings"
            export CARGO_HOME="$CARGO_TARGET_DIR/cargo-home"
            grep -v '^#' "$here/$name/fixed-crates" | while read -r crate old new; do
                echo "    $crate $old -> $new"
                cargo update --quiet -p "$crate@$old" --precise "$new"
            done
            rm -rf vendor
            cargo vendor --quiet --locked vendor >/dev/null
            # They say that every crate comes from "vendor", which is as true as before.
            mv "$work/settings" "$settings"
        )
    fi
    for p in "$here/$name"/*.patch; do
        echo "    applying $(basename "$p")"
        patch -d "$src" -p1 --forward --no-backup-if-mismatch < "$p"
    done
    # Cargo takes bundled crates for unchangeable: it refuses changed files, and reuses an earlier
    # build of the crate from the cache. Tell it about the ones our patches touch.
    for crate in $(sed -n 's#^+++ b/vendor/\([^/]*\)/.*#\1#p' "$here/$name"/*.patch | sort -u); do
        echo '{"files":{},"package":null}' > "$src/vendor/$crate/.cargo-checksum.json"
        rm -rf "$CARGO_TARGET_DIR"/release/{build/"$crate",.fingerprint/"$crate"-*,build/"$crate"-*}
    done

    rpmbuild --define "_topdir $top" -bc --short-circuit "$top/SPECS/$name.spec" \
        > "$work/build.log" 2>&1 || { tail -60 "$work/build.log"; exit 1; }
    for bin in ${bins//,/ }; do
        install -Dm0755 "$CARGO_TARGET_DIR/release/$bin" "$out/usr/bin/$bin"
        strip "$out/usr/bin/$bin"
    done
    # Which version of every library is inside: tools/release/check-holes.sh reads it.
    install -Dm0644 "$src/Cargo.lock" "$out/usr/share/nsr/libraries/$name.lock"
    echo "$name $evr + $(cd "$here/$name" && ls *.patch | tr '\n' ' ')" > "$out/usr/share/nsr/components.d/$name"
    rm -rf "$work" "$top"
done
