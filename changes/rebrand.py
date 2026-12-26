#!/usr/bin/python3
"""Give the interim desktop's apps plain NSR names ("COSMIC Files" -> "Files").

COSMIC's programs carry their translations as readable Fluent text ("menu-about = About COSMIC
Files...") inside the binary. This edits only the value of such lines, in place, and pads with
spaces at the end of the line (which Fluent ignores), so nothing in the file moves. Launcher
entries (.desktop) and app descriptions (metainfo) are edited as ordinary text.

The programs stay under their own licences (GPL-3.0 / MPL-2.0); this script is the complete
description of the change and is listed in /usr/share/nsr/components.txt.
"""
import re
import sys
from pathlib import Path

ENTRY = re.compile(rb"^([a-z][A-Za-z0-9_-]*)( = )([^\r\n\x00]*COSMIC[^\r\n\x00]*)", re.M)
# lines where the word names the desktop itself rather than decorating an app name
AS_NAME = (b"made-for", b"comment", b"xdg-comment", b"description", b"cosmic-desktop", b"desktop")


def value(key: bytes, text: bytes) -> bytes:
    if any(k in key for k in AS_NAME):
        return text.replace(b"COSMIC", b"NSR")
    out = re.sub(rb"[ ]?\bCOSMIC\b[ ]?", lambda m: b" " if m[0][:1] == b" " and m[0][-1:] == b" " else b"", text)
    out = out.strip(b" ")
    return out if len(out.decode("utf-8", "ignore")) >= 3 else text.replace(b"COSMIC", b"NSR")


def patch_binary(path: Path) -> int:
    data = path.read_bytes()
    count = 0

    def repl(m):
        nonlocal count
        key, eq, old = m.groups()
        if b"keywords" in key or b"{" in old and b"COSMIC" in old[old.index(b"{"):old.rfind(b"}")]:
            return m[0]
        new = value(key, old)
        if len(new) > len(old):
            return m[0]
        count += 1
        return key + eq + new + b" " * (len(old) - len(new))

    out = ENTRY.sub(repl, data)
    assert len(out) == len(data), path
    if count:
        path.write_bytes(out)           # same inode, so mode, owner and SELinux label stay
    return count


NAMES = {  # English display names; other languages just lose the prefix
    "com.system76.CosmicStore": "App Store", "com.system76.CosmicSettings": "System Settings",
    "com.system76.CosmicEdit": "Text Editor", "com.system76.CosmicTerm": "Terminal",
    "com.system76.CosmicFiles": "Files",
    "com.system76.CosmicScreenshot": "Screenshot",
    "system-config-printer": "Printers",
}


def patch_desktop(path: Path):
    lines = path.read_text(encoding="utf-8").splitlines()
    section, out = "", []
    for line in lines:
        if line.startswith("["):
            section = line
        key, sep, val = line.partition("=")
        base = key.split("[")[0]
        if sep and base in ("Name", "GenericName"):
            val = re.sub(r"\s?\bCOSMIC\b\s?", " ", val).strip() or val
            if key in ("Name", "Name[en]", "Name[en_GB]") and section == "[Desktop Entry]":
                val = NAMES.get(path.stem, val)
        elif sep and base in ("Comment", "Keywords"):
            val = val.replace("COSMIC;", "").replace("COSMIC", "NSR")
        out.append(key + sep + val if sep else line)
    path.write_text("\n".join(out) + "\n", encoding="utf-8")


def main():
    total = 0
    for name in sys.argv[1:]:
        p = Path(name)
        if p.is_file() and not p.is_symlink():
            n = patch_binary(p)
            total += n
            print(f"  {p.name}: {n} strings")
    assert total > 50, "the apps no longer carry their translations as plain text"
    apps = Path("/usr/share/applications")
    for p in [*apps.glob("com.system76.*.desktop"), *(apps / f"{n}.desktop" for n in NAMES)]:
        if p.is_file():
            patch_desktop(p)
    for p in Path("/usr/share/metainfo").glob("com.system76.*.xml"):
        s = p.read_text(encoding="utf-8")
        s = re.sub(r"(<name[^>]*>[^<]*?)\s?\bCOSMIC\b\s?([^<]*</name>)", r"\1\2", s)
        p.write_text(re.sub(r"(<(?:summary|p|caption)[^>]*>[^<]*?)\bCOSMIC\b", r"\1NSR", s), encoding="utf-8")


main()
