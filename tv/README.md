# TV launcher

One-click launcher for TV mode on a Linux HTPC (tested on Fedora with Plasma Bigscreen, Flatpak Chrome).

```
sed 's#YOUR-SERVER#your.server.name#' tv/xlab-yt-tv.desktop > ~/.local/share/applications/xlab-yt-tv.desktop
```

Then open the app menu and look for **xlab-yt TV** (log out and in, or run `kbuildsycoca6` if it does not show up yet).
It opens xlab-yt in its own app window with TV mode on. On the Home page, press Back twice to close it.

For non-Flatpak Chrome or Chromium, change the `Exec=` line to `google-chrome --app=...` or `chromium --app=...`.
