# Alondra

Alondra is an online photo booth for one or two people. Take photos with your camera (or upload them), drop them into one of 15 photo-strip templates, edit the text, and download a print-ready PNG or JPG.

## Run it

You need Node.js 18 or newer.

```bash
npm install
npm start
```

Open <http://localhost:3000>.

- **Just me:** choose *Just me*, then *Start solo booth*.
- **Me + partner:** choose *Create room*, share the 6-character code, and your partner joins from another tab or device with *Join*. Both cameras fire on the same countdown.
- **Phones:** browsers only allow the camera on HTTPS (or `localhost`). A LAN address such as `http://192.168.x.x:3000` loads the page but cannot use the camera. Use an HTTPS tunnel or deploy it. If the camera is blocked, the **Upload photos** button finishes the whole flow with photos from the device.

## Project layout

| File | What it does |
| --- | --- |
| `server.js` | Express + Socket.IO. Serves the app, creates room codes, relays WebRTC signalling. It never stores photos. |
| `index.html` | The three screens: home, camera, design and crop. There is no site header on the camera and editing screens; **Leave booth** sits at the top left. |
| `style.css` | The dark viewfinder look. |
| `app.js` | Camera, rooms, countdown, capture, upload fallback, editor tabs, drag-to-crop, stickers, export. |
| `strips.js` | The 15 templates, drawn on canvas from code in a 200 x 600 design space copied from `15 Photo Booth Strip Templates.html`. |

## Using the editor

- **Templates:** each thumbnail is rendered with your real photos. Photos are kept when you switch.
- **Crop:** every photo is cover-cropped to its frame (centred on a face where the browser supports the Face Detection API). **Drag** a photo to reposition it. **Tap** a frame to swap in another shot.
- **Film:** 18 camera looks plus brightness, contrast, saturation, exposure, temperature, tint, grain, vignette, blur and fade. Black-and-white templates force grayscale; the bridesmaid strip adds a sepia tone.
- **Details:** one input for every line of text on the selected strip, plus a font choice. Edits are remembered per template while the page is open. Double-click text on the preview to jump to its input.
- **Decorate:** hearts, stars, sparkles and bows drawn as vector shapes, or upload your own PNG/WebP. Drag them on the preview.
- **Print size:** *2 x 6 in strip* exports 1200 x 3600 px; *4 x 6 in, 2 strips* exports 2400 x 3600 px with two copies side by side.

## Deploying

Push to GitHub and create a Node web service (Render, Railway, Fly.io, etc.):

- **Build command:** `npm install`
- **Start command:** `npm start`
- **Node version:** 18 or newer

Camera access needs HTTPS, which these hosts provide. For users on strict networks, set `ICE_SERVERS` to a JSON array of STUN/TURN servers and keep TURN credentials out of the repo:

```bash
ICE_SERVERS='[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:turn.example.com","username":"u","credential":"p"}]' npm start
```

Fonts (Unbounded, Manrope) load from Google Fonts for the interface; the strips use system fonts, so exports work offline.
