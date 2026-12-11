# Scouted444 AltStore source

**Install page:** https://scouted444.github.io/altstore/
**Source URL:** `https://scouted444.github.io/altstore/source.json` (works in AltStore and SideStore)

`source.json` is generated. Don't edit it by hand; it's rebuilt every 2 hours, whenever anything in this folder changes, and when you press **Actions → Update AltStore source → Run workflow**.

## Adding an app

**From your phone or browser:** open https://scouted444.github.io/altstore/#/manage, sign in once with a GitHub fine-grained token (only this repo, *Contents: Read and write*), then upload an `.ipa`, add a GitHub repo, or paste an `.ipa` link. You can remove apps there too.

Or do it by hand:

**1. Upload the .ipa (easiest).** On GitHub, open the `altstore/ipas` folder, click **Add file → Upload files**, drop in the `.ipa` and commit. It shows up in the source a minute later. (GitHub allows files up to 100 MB here.)

**2. A repo that publishes .ipa releases.** Add an entry to `apps` in `apps.json`. Every release that has a matching `.ipa` becomes a version, newest first:

```json
{
  "repo": "Scouted444/MyApp",
  "asset": "MyApp.ipa",
  "subtitle": "One-line pitch",
  "description": "Longer description shown in AltStore.",
  "category": "games",
  "tintColor": "#FF5A36"
}
```

`asset` is optional (it defaults to any `.ipa`) and can use `*`, like `MyApp-*.ipa`.

**3. A direct link to an .ipa** hosted anywhere:

```json
{ "url": "https://example.com/MyApp.ipa", "description": "…", "category": "utilities" }
```

To give an uploaded `.ipa` a description, add an entry with its `"bundleIdentifier"` plus `subtitle` / `description` / `category`.

Categories: `developer`, `entertainment`, `games`, `lifestyle`, `other`, `photo-video`, `social`, `utilities`.

## What's automatic

The bundle ID, name, version, build number, size, minimum iOS, entitlements, privacy descriptions and icon are all read out of each `.ipa`, so they always match what AltStore checks when installing. `keepVersions` in `apps.json` sets how many older versions stay available.

For AltStore to offer an update, a new `.ipa` needs a higher version or build number (`CFBundleShortVersionString` / `CFBundleVersion`) than the last one.
