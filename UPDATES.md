# how updates work

the app checks when it opens and every 4 hours. if there's a newer version signed with your key, it swaps itself out and offers a restart. keep the exe somewhere you can write to, so not `Program Files`.

## set up once

1. make your signing key. pick a password and back both up:

   ```
   npx tauri signer generate -w "$HOME\.tauri\nova.key"
   ```

2. make a **public** GitHub repo for the releases
3. fill in `src-tauri/update.json`:
   - `repo`: `owner/name`
   - `publicKey`: whatever's inside `nova.key.pub`
4. release once and use that exe from then on. anything built before this never updates

never share or commit `nova.key`. lose it and old copies can't update anymore.

## every release

```
powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version 0.2.1
```

then run the `gh release create` line it prints. or do it on the website: go to your repo's releases, make a tag like `v0.2.1`, drop in the exe and `latest.json` from the `release` folder, and publish (not as a draft or pre-release).
