# Reel Booth

A video booth that runs in the phone browser. A visitor scans a QR code at the event, picks a frame, types a name, films 5–15 seconds, and gets a branded vertical reel to post on Instagram, TikTok or Telegram.

- No app, no account, no upload. The video is made and stays on the phone.
- Languages: Uzbek (Latin), Russian, English.
- Six frames: Poster, Ticket, Frame, Board (split-flap), Film, Stickers. Each reel opens with a title card and ends with an end card: hashtag, the visitor's name and ticket number (№ 0514), and a confetti burst.
- Optional music bed under the voice (three tracks made in code for this booth, no samples).
- `/pitch` is a one-page explainer for the agency (Russian).
- On a computer it shows a QR code and a demo inside a phone frame. No camera or camera blocked: a drawn stand-in shows the full flow (`?demo=1` forces it, `?mute=1` silences the speaker for testing).

## Rebrand in one file

Edit `src/brand.config.ts`: name, tagline, date, hashtag, colors, logo (`public/logo.svg`), recording limits, music list, post caption and every text in all languages. "SAYL" is a made-up demo campaign.

## How the reel is made

1. The camera is drawn onto a 720×1280 canvas every frame, with the template on top (`src/templates.ts`). In a dark room the picture is lifted and the visitor is told to face the light.
2. The canvas stream plus the audio is recorded with `MediaRecorder`. The audio is the mic mixed with the music bed in Web Audio (`src/audio.ts`); the music goes only into the file, never to the speaker, so the mic cannot pick it up twice.
3. MP4 (H.264 + AAC) is preferred, so the file posts to Instagram on iPhone and Android. WebM is the fallback, only on browsers without MP4 recording.
4. Share uses the phone's own share menu (`navigator.share` with the file). The post caption is copied at the same tap. Without file sharing: Save video, plus steps for each app.

Haptics (`navigator.vibrate`) work on Android; iPhones ignore them. The screen stays awake while the booth is open (Wake Lock). A take stops cleanly if the phone locks or a call takes the camera.

## Music

`node scripts/make-music.mjs` renders `public/music/*.mp3` (needs ffmpeg). Every sound is synthesized in the script, levelled to −14 LUFS.

## Run

```bash
npm install
npm run dev
```

Deploys to Vercel on every push to `main`.
