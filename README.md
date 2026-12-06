# Reel Booth

A video booth that runs in the phone browser. A visitor scans a QR code at the event, picks a frame, films 5–15 seconds, and gets a branded vertical reel to post on Instagram, TikTok or Telegram.

- No app, no account, no upload. The video is made and stays on the phone.
- Languages: Uzbek (Latin), Russian, English.
- On a computer it shows a QR code and a demo inside a phone frame.
- No camera or camera blocked: a drawn stand-in shows the full flow (`?demo=1` forces it).

## Rebrand in one file

Edit `src/brand.config.ts`: name, tagline, date, hashtag, colors, logo (`public/logo.svg`), recording limits and every text in all languages. "SAYL" is a made-up demo campaign.

## How the reel is made

1. The camera is drawn onto a 720×1280 canvas every frame, with the template on top (`src/templates.ts`).
2. The canvas stream plus the mic is recorded with `MediaRecorder`. MP4 (H.264) is preferred, so the file posts to Instagram on iPhone and Android. WebM is the fallback, only on browsers without MP4 recording.
3. A 1.4 s end card is added at the end.
4. Share uses the phone's own share menu (`navigator.share` with the file). Without it: Save video, plus short steps for each app. The visitor taps post themselves.

## Run

```bash
npm install
npm run dev
```

Deploys to Vercel on every push to `main`.
