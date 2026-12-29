# NSR 1: source code of the open source parts

NSR 1 by Nisulrocks Studios is based on Fedora Linux. Many programs in it are under licences such as the GNU GPL, which give you a right to their source code. This is where you get it.

NSR's own programs (the dock, Settings, Files, the App Store and so on) are separate programs and are not here.

**Website: https://nisulrocks.github.io/nsr/**

## What is where

| | |
|---|---|
| [`changes/`](changes) | Everything we changed in other people's programs, and the scripts that build them |
| [`versions/`](versions) | One list per version of NSR: each source package, its licence, and where its source is |
| [`libraries/licences.txt`](libraries/licences.txt) | The open source libraries inside NSR's own programs, with their licence texts |
| [Releases](https://github.com/Nisulrocks/nsr-source/releases) | The source packages themselves, as Fedora published and signed them |

## Finding the source of a program

1. Look up your version in *About This Computer*, for example 1.20261226.1245.
2. Open the list of that version in [`versions/`](versions) and search for the program.
3. The address in the last column is the file with its source. The Linux kernel, the compositor and the login screen are single files. The others are together in the `fedora-sources` archives. Libraries that we build newer than Fedora are in `newer-libraries`.

Packages with licences that don't ask for the source, such as MIT and BSD, are in the list too. Their address leads to Fedora.

Each version also has a [tag](https://github.com/Nisulrocks/nsr-source/tags) with `changes/` exactly as that version had them.

## What we changed

| Program | Changes |
|---|---|
| `cosmic-comp`, the compositor | Our glass, the fade from the start-up screen, X11 only when an app needs it, closed windows leave memory at once, no waiting when the login screen is done, newer versions of libraries with known holes (`fixed-crates`) |
| `cosmic-greeter`, the login and lock screen | Our layout, two repairs, the pause after wrong passwords, newer libraries (`fixed-crates`) |
| `libcosmic` with its copy of iced, the toolkit | The repairs in `changes/toolkit` |
| COSMIC programs, where a version still has them | Only the names they show (`changes/rebrand.py`) |

Everything else is Fedora's, unchanged. That includes the Linux kernel.

## Building the changed programs

On Fedora 45, as root, with the `cosmic-comp` or `cosmic-greeter` package of the version named in `changes/components.txt` installed:

```
bash changes/build.sh /tmp/out cosmic-comp
bash changes/build.sh /tmp/out cosmic-greeter
```

The script fetches Fedora's source package, applies the patches and builds it the way Fedora does. The finished program is then in `/tmp/out/usr/bin`.

## Something missing?

[Open an issue](https://github.com/Nisulrocks/nsr-source/issues) and name the version of NSR and the program.

## Licences

Each program stays under its own licence. Our changes are under the licence of the program they belong to: GPL-3.0-only for `cosmic-comp` and `cosmic-greeter`, MPL-2.0 for `libcosmic`. `build.sh`, `apply.sh` and `rebrand.py` are under GPL-3.0-only as well.

Linux is a registered trademark of Linus Torvalds, Fedora is a trademark of Red Hat, Inc., COSMIC is a trademark of System76, Inc. NSR is not affiliated with or endorsed by any of them.
