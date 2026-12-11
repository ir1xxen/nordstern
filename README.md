# Nordstern

app to check on your pc and internet, for windows and linux

> use it at your own risk. it comes with no warranty, and we are not responsible for any damage, data loss, bans or other problems from using it

## get it

download the exe from [releases](https://github.com/ir1xxen/nordstern/releases/latest) and run it, no install. it updates itself

if windows warns you, hit "more info" then "run anyway"

### linux

grab a file from [releases](https://github.com/ir1xxen/nordstern/releases/latest):

- **AppImage**, works on most distros, no install: `chmod +x Nordstern_*.AppImage` then run it. it needs `fuse2` (`libfuse2` on ubuntu)
- **.deb** for debian and ubuntu: `sudo apt install ./Nordstern_*.deb`
- **.rpm** for fedora and opensuse: `sudo dnf install ./Nordstern-*.rpm`
- **arch**: no aur package yet, but this installs it the arch way (needs `base-devel`). it downloads the deb from releases and checks its checksum:

  ```
  mkdir nordstern && cd nordstern
  curl -LO https://raw.githubusercontent.com/ir1xxen/nordstern/main/packaging/aur/PKGBUILD
  makepkg -si
  ```

the linux version doesn't update itself yet, grab the new file from releases. it reads your pc through `/sys`, `lspci`, and `nmcli` for wi-fi. some parts (the health checkup, ram slots) are windows only for now

## inside

- pc stats and health
- internet speed, ping and drops
- storage, startup apps and installed apps
- a small window with just the numbers
- converters for units and pictures, passwords, qr codes and a file check, all offline

it does not delete your files and does not send anything about your pc

## build it

needs node and rust

windows:

```
npm install
powershell -ExecutionPolicy Bypass -File scripts\build.ps1
```

linux (needs webkit2gtk 4.1 and the usual tauri libraries, see [tauri's setup page](https://tauri.app/start/prerequisites/#linux)):

```
npm ci
npm run tauri build
```

## made by

me and my best friend claude

## license

MIT
