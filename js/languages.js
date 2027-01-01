// The languages on the wall, and what each one's screens say. The order is the order of the buttons,
// and of the rows in img/channels.webp (see channels.js).
// words: news, sport, movies, series, kids, music, nature, cooking
export const GENRES = ['חדשות', 'ספורט', 'סרטים', 'סדרות', 'ילדים', 'מוזיקה', 'טבע', 'בישול'];

export const LANGUAGES = [
  { id: 'he', he: 'עברית', hello: 'שלום', rtl: true, words: GENRES },
  { id: 'en', he: 'אנגלית', hello: 'Hello', words: ['News', 'Sport', 'Movies', 'Series', 'Kids', 'Music', 'Nature', 'Cooking'] },
  { id: 'ru', he: 'רוסית', hello: 'Привет', words: ['Новости', 'Спорт', 'Кино', 'Сериалы', 'Детям', 'Музыка', 'Природа', 'Кухня'] },
  { id: 'fa', he: 'פרסית', hello: 'سلام', rtl: true, words: ['اخبار', 'ورزش', 'فیلم', 'سریال', 'کودک', 'موسیقی', 'طبیعت', 'آشپزی'] },
  { id: 'fr', he: 'צרפתית', hello: 'Bonjour', words: ['Infos', 'Sport', 'Cinéma', 'Séries', 'Enfants', 'Musique', 'Nature', 'Cuisine'] },
  { id: 'es', he: 'ספרדית', hello: 'Hola', words: ['Noticias', 'Deportes', 'Cine', 'Series', 'Infantil', 'Música', 'Naturaleza', 'Cocina'] },
  { id: 'ar', he: 'ערבית', hello: 'مرحبا', rtl: true, words: ['أخبار', 'رياضة', 'أفلام', 'مسلسلات', 'أطفال', 'موسيقى', 'طبيعة', 'طبخ'] },
];
