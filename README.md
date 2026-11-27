# Tiles 11 · Tiles Web

Tiles Web is a browser-based device preview for the Tiles 11 system. Open the live site, unlock the device, then use Start to open apps. Switch between Phone and Console above the device. Install it from the browser menu to use it as a PWA.

The web edition includes a live Open-Meteo weather client, an RSS reader, a browser surface, local photo/file/music pickers, camera capture, a searchable F-Droid catalog, and local messages/settings. Browser permissions and local files remain under the user's control.

This static web edition cannot run the Linux kernel, Android capsule, modem, or native SMS service. It does not send SMS or install APKs. Those features require native Tiles; browser demo data stays in local storage.

## Run locally

```sh
python3 -m http.server 8000
```
