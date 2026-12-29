# LXPackParallax

**0.2.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare two local modpack manifests and check manually added files.

[**Download LXPackParallax.html**](https://github.com/xytlx/LXPackParallax/releases/latest/download/LXPackParallax.html) · [All downloads](https://github.com/xytlx/LXPackParallax/releases/latest) · [Chinese guide](README.zh-CN.md)

![The LXPackParallax workspace using demonstration data](docs/preview.png)

## Getting started

Save **LXPackParallax.html** and open it in a recent desktop version of Edge or Chrome. The source ZIP is for developers. The interface starts in English. Switch to Simplified Chinese in the app. If local preference storage is unavailable, the switch works for the current session.

1. Try **Version update**, **Loader change** or **Extra mods** with the fictional packs. Expand any row to see the filenames, hashes and comparison reason.
2. Choose **Back to my files**. Drop your current and new Modrinth .mrpack files on the two sides without extracting them. Review game and loader changes before the file list.
3. Optionally select the folder named **mods**. Your browser may use the word “upload” for a directory selection. The page compares top-level JAR files locally. Check each possible extra manually.
4. **Export full report** saves a text file with all rows, even when a filter is active. Check pack names, paths and local filenames before sharing it.

Only format 1 manifests are compared. The limit is 2 GiB per pack, 8 MiB for the manifest and 10,000 entries. Local hashing skips files over 32 MiB and stops at a 512 MiB budget. This tool does not install, remove or run anything. Results cannot establish compatibility, authenticity or complete file history. Back up your entire instance and test a copy.

## Project history

This utility was previously called LXPackDelta. Existing release tags and history are retained. Update any bookmarks.

## Verification and support

The latest release provides the downloadable files and SHA256SUMS.txt. Keep the old version and export important data before upgrading. Check the new copy before retiring the previous one. For bug reports, include a small synthetic example and the app version. Never post private files or credentials.

[Build and test](docs/verification.md) · [Release notes](CHANGELOG.md) · [Rights and credits](RIGHTS.md) · [MIT license](LICENSE)
