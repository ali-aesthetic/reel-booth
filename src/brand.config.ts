/**
 * ONE FILE TO REBRAND THE BOOTH.
 * Change the name, colors, logo, date, hashtag and all texts here.
 * "SAYL" is a made-up demo campaign. It is not a real brand.
 */

export type Lang = 'ru' | 'uz' | 'en';

export const brand = {
  /** Big campaign word on every reel. Short works best (3–8 letters). */
  title: 'SAYL',
  /** Line under the title, per language. */
  tagline: { ru: 'Городской фестиваль', uz: 'Shahar festivali', en: 'City festival' } as Record<Lang, string>,
  /** Shown on the reel. Any text. */
  date: '20.12.2026',
  /** Shown on the reel and passed to the share sheet. */
  hashtag: '#SAYL2026',
  /** Text that runs in tickers and on the stamp. */
  ticker: 'SAYL 2026',
  /** Logo in /public. SVG or PNG, square. Set to null to hide the logo slot. */
  logo: '/logo.svg' as string | null,
  /** File name start for saved videos. */
  fileName: 'sayl-2026',

  colors: {
    ink: '#0E0E0C', // near-black
    paper: '#EFE9DD', // warm off-white
    signal: '#FF4A1C', // main accent (vermilion)
    second: '#2440E6', // second accent (cobalt)
  },

  /** Recording limits, seconds. */
  minSeconds: 5,
  maxSeconds: 15,

  /** Default language when the phone language is not ru/uz. */
  defaultLang: 'uz' as Lang,
  /** Languages in the switcher, in order. */
  langs: ['uz', 'ru', 'en'] as Lang[],
};

export type TemplateId = 'afisha' | 'chipta' | 'kadr';

/** Templates shown in the picker, in order. Names per language. */
export const templates: { id: TemplateId; name: Record<Lang, string> }[] = [
  { id: 'afisha', name: { ru: 'Афиша', uz: 'Afisha', en: 'Poster' } },
  { id: 'chipta', name: { ru: 'Билет', uz: 'Chipta', en: 'Ticket' } },
  { id: 'kadr', name: { ru: 'Кадр', uz: 'Kadr', en: 'Frame' } },
];

/** Every word the visitor sees. */
export const texts = {
  ru: {
    kicker: 'Видеобудка',
    heroA: 'Ролик',
    heroB: 'за 15 секунд',
    sub: 'Выберите рамку, снимитесь и выложите к себе.',
    pick: 'Рамка',
    open: 'Открыть камеру',
    privacy: 'Видео не покидает телефон. Мы ничего не загружаем и не храним.',
    permTitle: 'Нужна камера',
    permBody: 'Браузер спросит доступ к камере и микрофону. Нажмите «Разрешить».',
    permBtn: 'Продолжить',
    deniedTitle: 'Камера закрыта',
    deniedBody: 'Откройте настройки сайта в браузере и разрешите камеру. Или посмотрите, как это работает, без неё.',
    retry: 'Попробовать ещё раз',
    demo: 'Демо без камеры',
    demoBadge: 'Демо: вместо камеры заставка',
    hint: 'Нажмите — будет отсчёт',
    min: 'Ещё немного',
    stopHint: 'Нажмите, чтобы закончить',
    flip: 'Сменить камеру',
    close: 'Назад',
    nextTpl: 'Другая рамка',
    making: 'Склеиваем ролик',
    doneTitle: 'Готово',
    retake: 'Переснять',
    share: 'Поделиться',
    sound: 'Звук',
    sheetTitle: 'Выложить ролик',
    ticket: 'Билет',
    sheetBody: 'Откроется меню телефона. Выберите Instagram, TikTok или Telegram. Публикуете вы сами, мы ничего не отправляем.',
    shareBtn: 'Открыть меню «Поделиться»',
    saveBtn: 'Сохранить видео',
    noShare: 'Этот браузер не умеет делиться файлом. Сохраните видео и выложите из галереи:',
    howIg: 'Instagram: + → Reels → видео из галереи',
    howTt: 'TikTok: + → Загрузить → видео',
    howTg: 'Telegram: чат или канал → скрепка → Галерея',
    saved: 'Видео сохранено',
    desktopTitleA: 'Будка',
    desktopTitleB: 'живёт в телефоне',
    desktopBody: 'Наведите камеру телефона на код. Снимать, смотреть и выкладывать можно прямо в браузере, без приложения.',
    desktopDemo: 'Посмотреть демо здесь',
    fictional: 'SAYL — вымышленная кампания для демо',
    formatNote: 'Этот браузер пишет WebM. Instagram на iPhone его может не принять — лучше снимать в Safari или Chrome.',
    camError: 'Камера не запустилась.',
  },
  uz: {
    kicker: 'Videobudka',
    heroA: 'Rolik',
    heroB: '15 soniyada',
    sub: 'Ramka tanlang, suratga tushing va sahifangizga joylang.',
    pick: 'Ramka',
    open: 'Kamerani ochish',
    privacy: 'Video telefoningizdan chiqmaydi. Biz hech narsani yuklamaymiz va saqlamaymiz.',
    permTitle: 'Kamera kerak',
    permBody: 'Brauzer kamera va mikrofonga ruxsat soʻraydi. «Ruxsat berish»ni bosing.',
    permBtn: 'Davom etish',
    deniedTitle: 'Kamera yopiq',
    deniedBody: 'Brauzerda sayt sozlamalarini oching va kameraga ruxsat bering. Yoki kamerasiz qanday ishlashini koʻring.',
    retry: 'Yana urinib koʻrish',
    demo: 'Kamerasiz demo',
    demoBadge: 'Demo: kamera oʻrnida namuna',
    hint: 'Bosing — 3-2-1 sanaladi',
    min: 'Yana biroz',
    stopHint: 'Tugatish uchun bosing',
    flip: 'Kamerani almashtirish',
    close: 'Orqaga',
    nextTpl: 'Boshqa ramka',
    making: 'Rolik tayyorlanmoqda',
    doneTitle: 'Tayyor',
    retake: 'Qayta olish',
    share: 'Ulashish',
    sound: 'Ovoz',
    sheetTitle: 'Rolikni joylash',
    ticket: 'Chipta',
    sheetBody: 'Telefon menyusi ochiladi. Instagram, TikTok yoki Telegramni tanlang. Joylashni oʻzingiz bosasiz, biz hech narsa yubormaymiz.',
    shareBtn: '«Ulashish» menyusini ochish',
    saveBtn: 'Videoni saqlash',
    noShare: 'Bu brauzer faylni ulasha olmaydi. Videoni saqlang va galereyadan joylang:',
    howIg: 'Instagram: + → Reels → galereyadagi video',
    howTt: 'TikTok: + → Yuklash → video',
    howTg: 'Telegram: chat yoki kanal → qisqich → Galereya',
    saved: 'Video saqlandi',
    desktopTitleA: 'Budka',
    desktopTitleB: 'telefonda ishlaydi',
    desktopBody: 'Telefon kamerasini kodga qarating. Suratga olish, koʻrish va joylash — hammasi brauzerda, ilovasiz.',
    desktopDemo: 'Demoni shu yerda koʻrish',
    fictional: 'SAYL — demo uchun oʻylab topilgan kampaniya',
    formatNote: 'Bu brauzer WebM yozadi. iPhone’dagi Instagram uni qabul qilmasligi mumkin — Safari yoki Chrome’da oling.',
    camError: 'Kamera ishga tushmadi.',
  },
  en: {
    kicker: 'Video booth',
    heroA: 'A reel',
    heroB: 'in 15 seconds',
    sub: 'Pick a frame, film yourself, post it to your page.',
    pick: 'Frame',
    open: 'Open camera',
    privacy: 'The video never leaves your phone. Nothing is uploaded or stored.',
    permTitle: 'Camera needed',
    permBody: 'Your browser will ask for the camera and mic. Tap “Allow”.',
    permBtn: 'Continue',
    deniedTitle: 'Camera is blocked',
    deniedBody: 'Open this site’s settings in your browser and allow the camera. Or see how it works without one.',
    retry: 'Try again',
    demo: 'Demo without camera',
    demoBadge: 'Demo: a stand-in instead of the camera',
    hint: 'Tap — 3-2-1 countdown',
    min: 'A bit more',
    stopHint: 'Tap to finish',
    flip: 'Switch camera',
    close: 'Back',
    nextTpl: 'Next frame',
    making: 'Putting your reel together',
    doneTitle: 'Done',
    retake: 'Retake',
    share: 'Share',
    sound: 'Sound',
    sheetTitle: 'Post your reel',
    ticket: 'Ticket',
    sheetBody: 'Your phone’s share menu opens. Pick Instagram, TikTok or Telegram. You tap post yourself; we send nothing.',
    shareBtn: 'Open the share menu',
    saveBtn: 'Save video',
    noShare: 'This browser can’t share files. Save the video and post it from your gallery:',
    howIg: 'Instagram: + → Reels → video from gallery',
    howTt: 'TikTok: + → Upload → video',
    howTg: 'Telegram: chat or channel → paperclip → Gallery',
    saved: 'Video saved',
    desktopTitleA: 'The booth',
    desktopTitleB: 'lives on your phone',
    desktopBody: 'Point your phone camera at the code. Film, watch and post right in the browser, no app needed.',
    desktopDemo: 'See the demo here',
    fictional: 'SAYL is a made-up campaign for this demo',
    formatNote: 'This browser records WebM. Instagram on iPhone may refuse it — film in Safari or Chrome instead.',
    camError: 'The camera didn’t start.',
  },
} satisfies Record<Lang, Record<string, string>>;

export type TextKey = keyof typeof texts.ru;
