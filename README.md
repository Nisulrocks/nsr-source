# NSR 1: source code of the open source parts

NSR 1 by Nisulrocks Studios is based on Fedora Linux. Many programs in it are under licences such as the GNU GPL, which give you a right to their source code. This is where you get it.

NSR's own programs (the window system, the dock, Settings, Files, the App Store and so on) are separate programs and are not here.

**Website: https://nisulrocks.github.io/nsr/**

## What is where

| | |
|---|---|
| [`changes/`](changes) | Everything we changed in other people's programs |
| [`versions/`](versions) | One list per version of NSR: each source package, its licence, and where its source is |
| [`libraries/licences.txt`](libraries/licences.txt) | The open source libraries inside NSR's own programs, with their licence texts |
| [Releases](https://github.com/Nisulrocks/nsr-source/releases) | The source packages themselves, as Fedora published and signed them |

## Finding the source of a program

1. Look up your version in *About This Computer*, for example 1.20261226.1245.
2. Open the list of that version in [`versions/`](versions) and search for the program.
3. The address in the last column is the file with its source. The Linux kernel is a file of its own, and so are COSMIC's compositor and login screen in older versions. The others are together in the `fedora-sources` archives.

Packages with licences that don't ask for the source, such as MIT and BSD, are in the list too. Their address leads to Fedora.

Each version also has a [tag](https://github.com/Nisulrocks/nsr-source/tags) with `changes/` exactly as that version had them.

## What we changed

| Program | Changes |
|---|---|
| `libcosmic` with its copy of iced, the toolkit | The repairs in `changes/toolkit` |
| COSMIC programs, where a version still has them | Only the names they show (`changes/rebrand.py`) |

Everything else is Fedora's, unchanged. That includes the Linux kernel.

Versions up to 1.20261230.0336 also had a changed `cosmic-comp`, COSMIC's compositor. NSR has its own window system since then. The changes, and the script that builds them, are in `changes/` under the [tag](https://github.com/Nisulrocks/nsr-source/tags) of each of those versions.

## Something missing?

[Open an issue](https://github.com/Nisulrocks/nsr-source/issues) and name the version of NSR and the program.

## Licences

Each program stays under its own licence. Our changes are under the licence of the program they belong to: MPL-2.0 for `libcosmic`. `apply.sh` and `rebrand.py` are under GPL-3.0-only.

Linux is a registered trademark of Linus Torvalds, Fedora is a trademark of Red Hat, Inc., COSMIC is a trademark of System76, Inc. NSR is not affiliated with or endorsed by any of them.
