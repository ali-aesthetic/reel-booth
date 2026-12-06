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

export type TemplateId = 'afisha' | 'chipta' | 'kadr' | 'lenta' | 'tablo' | 'stiker';

/** Templates shown in the picker, in order. Names per language. */
export const templates: { id: TemplateId; name: Record<Lang, string> }[] = [
  { id: 'afisha', name: { ru: 'Афиша', uz: 'Afisha', en: 'Poster' } },
  { id: 'chipta', name: { ru: 'Билет', uz: 'Chipta', en: 'Ticket' } },
  { id: 'kadr', name: { ru: 'Кадр', uz: 'Kadr', en: 'Frame' } },
  { id: 'tablo', name: { ru: 'Табло', uz: 'Tablo', en: 'Board' } },
  { id: 'lenta', name: { ru: 'Плёнка', uz: 'Lenta', en: 'Film' } },
  { id: 'stiker', name: { ru: 'Стикеры', uz: 'Stikerlar', en: 'Stickers' } },
];

/**
 * Music beds in /public/music. Made for this booth in code (scripts/make-music.mjs), no samples,
 * no copyrighted songs. Add your own: any mp3/m4a, about 20 s, it loops.
 */
export type MusicId = 'none' | 'bozor' | 'neon' | 'kech';
export const music: { id: MusicId; file: string | null; name: Record<Lang, string> }[] = [
  { id: 'none', file: null, name: { ru: 'Без музыки', uz: 'Musiqasiz', en: 'No music' } },
  { id: 'bozor', file: '/music/bozor.mp3', name: { ru: 'Базар', uz: 'Bozor', en: 'Bazaar' } },
  { id: 'neon', file: '/music/neon.mp3', name: { ru: 'Неон', uz: 'Neon', en: 'Neon' } },
  { id: 'kech', file: '/music/kech.mp3', name: { ru: 'Вечер', uz: 'Kechqurun', en: 'Evening' } },
];
/** Music picked when the booth opens. 'none' keeps only the voice. */
export const defaultMusic: MusicId = 'bozor';
/** How loud the music sits under the voice, 0..1. */
export const musicLevel = 0.42;

/**
 * Post caption the visitor copies. {no} = ticket number, {name} = name on the reel (or nothing).
 */
export const captions: Record<Lang, string> = {
  ru: 'Мой ролик из видеобудки SAYL. Городской фестиваль, 20.12.2026. Билет № {no} {hashtag}',
  uz: 'SAYL videobudkasidagi rolikim. Shahar festivali, 20.12.2026. Chipta № {no} {hashtag}',
  en: 'My reel from the SAYL video booth. City festival, 20.12.2026. Ticket № {no} {hashtag}',
};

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
    demoBadge: 'Демо: заставка вместо камеры',
    hint: 'Жмите. Будет отсчёт 3-2-1',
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
    sheetBody: 'Публикуете вы сами. Мы ничего не загружаем и не отправляем.',
    shareBtn: 'Поделиться видео',
    saveBtn: 'Сохранить видео',
    noShare: 'Этот браузер не умеет делиться файлом. Сохраните видео и выложите из галереи.',
    saved: 'Видео сохранено',
    desktopTitleA: 'Будка',
    desktopTitleB: 'живёт в телефоне',
    desktopBody: 'Наведите камеру телефона на код. Снимаете и выкладываете прямо в браузере, приложение не нужно.',
    desktopDemo: 'Посмотреть демо здесь',
    fictional: 'SAYL — вымышленная кампания для демо',
    formatNote: 'Этот браузер пишет WebM. Instagram на iPhone может его не принять. Лучше снимать в Safari или Chrome.',
    camError: 'Камера не запустилась.',
    nameLabel: 'Имя на ролике',
    namePh: 'Например, Лола и Тимур',
    optional: 'можно пропустить',
    music: 'Музыка',
    musicOn: 'Музыка: {name}',
    preview: 'Послушать',
    deniedIos: 'Нажмите «аА» слева от адреса → Настройки веб-сайта → Камера → Разрешить. Потом нажмите «Попробовать ещё раз».',
    deniedAndroid: 'Нажмите на значок слева от адреса → Разрешения → Камера. Потом нажмите «Попробовать ещё раз».',
    lowLight: 'Темновато. Встаньте лицом к свету',
    rotate: 'Поверните телефон вертикально',
    captionTitle: 'Подпись к посту',
    copyCaption: 'Скопировать',
    copied: 'Подпись скопирована',
    sharedCopied: 'Подпись уже скопирована. Вставьте её в описание',
    howTitle: 'Как выложить',
    igShare: 'Поделиться → Instagram → Reels',
    igSave: 'Instagram → + → Reels → видео из галереи',
    ttShare: 'Поделиться → TikTok',
    ttSave: 'TikTok → + → Загрузить → видео',
    tgShare: 'Поделиться → Telegram → чат или канал',
    tgSave: 'Telegram → скрепка → Галерея → видео',
    pasteCaption: 'Вставьте подпись в описание',
    publish: 'Опубликуйте',
    pitchLink: 'Для агентства: как это работает',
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
    hint: 'Bosing. 3-2-1 sanaladi',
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
    sheetBody: 'Joylashni oʻzingiz bosasiz. Biz hech narsani yuklamaymiz va yubormaymiz.',
    shareBtn: 'Videoni ulashish',
    saveBtn: 'Videoni saqlash',
    noShare: 'Bu brauzer faylni ulasha olmaydi. Videoni saqlang va galereyadan joylang.',
    saved: 'Video saqlandi',
    desktopTitleA: 'Budka',
    desktopTitleB: 'telefonda ishlaydi',
    desktopBody: 'Telefon kamerasini kodga qarating. Suratga olasiz va joylaysiz, hammasi brauzerda, ilova kerak emas.',
    desktopDemo: 'Demoni shu yerda koʻrish',
    fictional: 'SAYL — demo uchun oʻylab topilgan kampaniya',
    formatNote: "Bu brauzer WebM yozadi. iPhone'dagi Instagram uni qabul qilmasligi mumkin. Safari yoki Chrome'da oling.",
    camError: 'Kamera ishga tushmadi.',
    nameLabel: 'Rolikdagi ism',
    namePh: 'Masalan, Lola va Temur',
    optional: 'ixtiyoriy',
    music: 'Musiqa',
    musicOn: 'Musiqa: {name}',
    preview: 'Tinglash',
    deniedIos: 'Manzil chapidagi «aA» belgisini bosing → Veb-sayt sozlamalari → Kamera → Ruxsat. Keyin «Yana urinib koʻrish»ni bosing.',
    deniedAndroid: 'Manzil chapidagi belgini bosing → Ruxsatlar → Kamera. Keyin «Yana urinib koʻrish»ni bosing.',
    lowLight: 'Biroz qorongʻi. Yorugʻlikka yuzlanib turing',
    rotate: 'Telefonni tik holatda tuting',
    captionTitle: 'Post uchun izoh',
    copyCaption: 'Nusxalash',
    copied: 'Izoh nusxalandi',
    sharedCopied: 'Izoh nusxalandi. Uni tavsifga qoʻying',
    howTitle: 'Qanday joylash',
    igShare: 'Ulashish → Instagram → Reels',
    igSave: 'Instagram → + → Reels → galereyadagi video',
    ttShare: 'Ulashish → TikTok',
    ttSave: 'TikTok → + → Yuklash → video',
    tgShare: 'Ulashish → Telegram → chat yoki kanal',
    tgSave: 'Telegram → qisqich → Galereya → video',
    pasteCaption: 'Izohni tavsifga qoʻying',
    publish: 'Joylang',
    pitchLink: 'Agentlik uchun: qanday ishlaydi',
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
    permBody: 'Your browser will ask for the camera and mic. Tap "Allow".',
    permBtn: 'Continue',
    deniedTitle: 'Camera is blocked',
    deniedBody: "Open this site's settings in your browser and allow the camera. Or see how it works without one.",
    retry: 'Try again',
    demo: 'Demo without camera',
    demoBadge: 'Demo: a stand-in instead of the camera',
    hint: 'Tap. 3-2-1, then go',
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
    sheetBody: 'You post it yourself. We upload and send nothing.',
    shareBtn: 'Share the video',
    saveBtn: 'Save video',
    noShare: "This browser can't share files. Save the video and post it from your gallery.",
    saved: 'Video saved',
    desktopTitleA: 'The booth',
    desktopTitleB: 'lives on your phone',
    desktopBody: 'Point your phone camera at the code. You film and post right in the browser. No app.',
    desktopDemo: 'See the demo here',
    fictional: 'SAYL is a made-up campaign for this demo',
    formatNote: 'This browser records WebM. Instagram on iPhone may refuse it. Film in Safari or Chrome instead.',
    camError: "The camera didn't start.",
    nameLabel: 'Name on the reel',
    namePh: 'e.g. Lola & Timur',
    optional: 'optional',
    music: 'Music',
    musicOn: 'Music: {name}',
    preview: 'Listen',
    deniedIos: 'Tap "aA" left of the address → Website Settings → Camera → Allow. Then tap "Try again".',
    deniedAndroid: 'Tap the icon left of the address → Permissions → Camera. Then tap "Try again".',
    lowLight: 'A bit dark. Face the light',
    rotate: 'Turn your phone upright',
    captionTitle: 'Post caption',
    copyCaption: 'Copy',
    copied: 'Caption copied',
    sharedCopied: 'Caption copied. Paste it into the description',
    howTitle: 'How to post',
    igShare: 'Share → Instagram → Reels',
    igSave: 'Instagram → + → Reels → video from gallery',
    ttShare: 'Share → TikTok',
    ttSave: 'TikTok → + → Upload → video',
    tgShare: 'Share → Telegram → a chat or channel',
    tgSave: 'Telegram → paperclip → Gallery → video',
    pasteCaption: 'Paste the caption into the description',
    publish: 'Post it',
    pitchLink: 'For the agency: how it works',
  },
} satisfies Record<Lang, Record<string, string>>;

export type TextKey = keyof typeof texts.ru;
