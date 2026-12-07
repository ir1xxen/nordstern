# NOVA Dynamics

a tiny windows app for when your pc feels slow or your internet is being weird.

it's one exe. no installer, no account, just run it.

## what's in it

- **overview**: tells you straight up if something's wrong, plus live charts
- **processes**: see what's eating your memory or cpu, and end it if you want
- **network**: how fast your connection responds, and which program is using which port
- **storage**: find the big folders hogging your drive. it only looks, it never deletes anything
- **settings**: light or dark, start with windows, updates

`ctrl+1` to `ctrl+5` jumps between them.

## stuff to know

- windows might warn you the first time because the exe isn't code signed. hit "more info" then "run anyway" if you trust it
- it needs WebView2, which windows 11 already has
- ending a process loses unsaved work in it, so look before you click

## what goes over the internet

a quick connection test to 1.1.1.1 every few seconds, and a check for updates on GitHub. nothing about your pc gets sent.

## building it yourself

you need node and rust.

```
npm install
powershell -ExecutionPolicy Bypass -File scripts\build.ps1
```

the exe lands in `src-tauri\target\release`.

## license

MIT. do what you want with it, just keep the notice.
