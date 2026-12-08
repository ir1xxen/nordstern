# NOVA Dynamics

a tiny windows app for when your pc feels slow or your internet is being weird

it's one exe. no installer, no account, just run it

## what's in it

- **overview**: everything that's wrong in one list, worst first, with a button to fix it, plus live charts you can drag into your own order
- **health**: drive health, antivirus, pending updates and restarts, blue screens and app crashes
- **what changed**: programs, updates, drivers and startup entries from the last two weeks
- **blue screens**: the stop code and what usually causes it
- **internet drops**: logs when your connection cut out and for how long
- **ping for games**: response time and jitter to servers around the world
- **copy report**: your specs and checkup as text, to paste to a friend or support
- **processes**: see what's eating your memory or cpu, and end it if you want
- **network**: how fast your connection responds, and which program is using which port
- **storage**: find the big folders hogging your drive. it only looks, it never deletes anything
- **speed test**: download and upload speed, with a history
- **startup apps**: switch off stuff that launches with windows. nothing gets uninstalled
- **pc info**: your specs with a copy button, plus battery health on laptops
- **tray**: can sit by the clock and warn you when a drive or memory is nearly full
- **small view**: a tiny window with only the numbers you pick. grid, column or bar, your colors, see-through, and it remembers its spot
- **before you play**: flags heavy apps, waiting updates, full drives and bad ping
- **search**: `ctrl+k` jumps to any page, process or app
- **why is it slow**: watches for a minute and tells you the likely cause
- **history**: processor, memory, gpu temperature and ping over the last day
- **apps**: what's installed, biggest first
- **wifi**: signal, channel and your saved password, only shown when you ask
- **settings**: light, dark gray, black or midnight blue, your own color, start with windows, updates

`ctrl+1` to `ctrl+0` jumps between pages, `ctrl+,` opens settings

## stuff to know

- windows might warn you the first time because the exe isn't code signed. hit "more info" then "run anyway" if you trust it
- it needs WebView2, which windows 11 already has
- ending a process loses unsaved work in it, so look before you click

## what goes over the internet

a quick connection test to 1.1.1.1 every few seconds, a check for updates on GitHub, and test data to Cloudflare when you run a speed test (that can use over 1 GB on a fast line), plus connections to Amazon servers when you test ping. nothing about your pc gets sent

## building it yourself

you need node and rust

```
npm install
powershell -ExecutionPolicy Bypass -File scripts\build.ps1
```

the exe lands in `src-tauri\target\release`

## license

MIT. do what you want with it, just keep the notice
