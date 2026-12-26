#!/usr/bin/env bash
# Applies our repairs to the toolkit (libcosmic with its copy of iced) that NSR's own programs are
# built with. Run it after `cargo fetch` and before `cargo build`; running it again does nothing.
#
#   apply.sh CARGO_TOML CARGO_HOME TARGET_DIR
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
rev="$(sed -n 's/^libcosmic = .*rev = "\([0-9a-f]\{7\}\).*/\1/p' "$1")"
sum="$(cat "$here"/*.patch "$here/apply.sh" | sha256sum | cut -c1-16)"
found=
for top in "$2"/git/checkouts/libcosmic-*/"$rev"; do
    [[ -d "$top" ]] || continue
    found=1
    [[ "$(cat "$top/.nsr-toolkit" 2>/dev/null)" == "$sum" ]] && continue
    # Always from the original files: an older set of repairs may be in them already.
    for f in $(sed -n 's#^+++ b/\([^[:space:]]*\).*#\1#p' "$here"/*.patch | sort -u); do
        [[ -e "$top/$f.nsr-orig" ]] || cp "$top/$f" "$top/$f.nsr-orig"
        cp "$top/$f.nsr-orig" "$top/$f"
    done
    for p in "$here"/*.patch; do
        echo "toolkit: applying $(basename "$p")"
        patch -d "$top" -p1 --forward --no-backup-if-mismatch < "$p"
    done
    echo "$sum" > "$top/.nsr-toolkit"
done
[[ -n "$found" ]] || { echo "toolkit: no libcosmic $rev in $2, run cargo fetch first" >&2; exit 1; }

# Cargo takes such crates for unchangeable and would use what it built before. Every crate that a
# repair touches is named here; older versions of Cargo keep them in other folders than newer ones.
if [[ "$(cat "$3/.nsr-toolkit" 2>/dev/null)" != "$sum" ]]; then
    for crate in iced_winit libcosmic cosmic-config; do
        rm -rf "$3"/*/{build/"$crate",build/"$crate"-*,.fingerprint/"$crate"-*}
    done
    mkdir -p "$3"
    echo "$sum" > "$3/.nsr-toolkit"
fi
