# Dev environment for the file explorer (Tauri 2 + React) on NixOS:  nix-shell  then  pnpm dev:app
{ pkgs ? import <nixpkgs> { } }:
let
  # video/audio playback in the web view (WebKitGTK plays media through GStreamer)
  gst = with pkgs.gst_all_1; [
    gstreamer gst-plugins-base gst-plugins-good gst-plugins-bad gst-plugins-ugly gst-libav
  ];
in
pkgs.mkShell {
  nativeBuildInputs = with pkgs; [ pkg-config rustup nodejs pnpm_10 wrapGAppsHook3 ];
  buildInputs = with pkgs; [
    webkitgtk_4_1 gtk3 libsoup_3 libayatana-appindicator librsvg openssl dbus glib
  ] ++ gst;
  shellHook = ''
    export XDG_DATA_DIRS=${pkgs.gsettings-desktop-schemas}/share/gsettings-schemas/${pkgs.gsettings-desktop-schemas.name}:${pkgs.gtk3}/share/gsettings-schemas/${pkgs.gtk3.name}:$XDG_DATA_DIRS
    # WebKitGTK + NVIDIA on Wayland: avoid blank windows from the DMA-BUF renderer
    export WEBKIT_DISABLE_DMABUF_RENDERER=1
    export LD_LIBRARY_PATH=${pkgs.lib.makeLibraryPath (with pkgs; [ libayatana-appindicator ])}:$LD_LIBRARY_PATH
    export GST_PLUGIN_SYSTEM_PATH_1_0=${pkgs.lib.makeSearchPathOutput "lib" "lib/gstreamer-1.0" gst}
  '';
}
