// Interface languages
export const LANGS = {
  en: 'English',
  ur: 'اردو (Urdu)',
  hi: 'हिन्दी (Hindi)',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch'
};

const D = {
  en: {
    singleplayer: 'Singleplayer', multiplayer: 'Multiplayer', settings: 'Settings',
    achievements: 'Achievements', language: 'Language', quit: 'Quit Game', back: 'Back',
    create: 'Create New World', play: 'Play Selected World', delete: 'Delete',
    name: 'World Name', seed: 'World Seed', mode: 'Game Mode', difficulty: 'Difficulty',
    survival: 'Survival', creative: 'Creative', hardcore: 'Hardcore',
    peaceful: 'Peaceful', easy: 'Easy', normal: 'Normal', hard: 'Hard',
    resume: 'Back to Game', savequit: 'Save and Quit to Title', save: 'Save Game',
    loading: 'Loading world...', respawn: 'Respawn', dead: 'You died!',
    worlds: 'Select World', done: 'Done', random: 'Random', cheats: 'Allow Cheats',
    biome: 'Biome', rules: 'Game Rules', inventory: 'Inventory', crafting: 'Crafting',
    quests: 'Quest Tracker', stage: 'Stage', join: 'Join Server', connect: 'Connect', chat: 'Chat'
  },
  ur: {
    singleplayer: 'سنگل پلیئر', multiplayer: 'ملٹی پلیئر', settings: 'ترتیبات',
    achievements: 'کامیابیاں', language: 'زبان', quit: 'گیم بند کریں', back: 'واپس',
    create: 'نئی دنیا بنائیں', play: 'منتخب دنیا کھیلیں', delete: 'حذف کریں',
    name: 'دنیا کا نام', seed: 'ورلڈ سیڈ', mode: 'گیم موڈ', difficulty: 'مشکل',
    survival: 'سروائیول', creative: 'تخلیقی', hardcore: 'ہارڈکور',
    peaceful: 'پرامن', easy: 'آسان', normal: 'عام', hard: 'مشکل',
    resume: 'گیم پر واپس جائیں', savequit: 'محفوظ کریں اور باہر جائیں', save: 'گیم محفوظ کریں',
    loading: 'دنیا لوڈ ہو رہی ہے...', respawn: 'دوبارہ جنم لیں', dead: 'آپ مر گئے!',
    worlds: 'دنیا منتخب کریں', done: 'ہو گیا', random: 'بے ترتیب', cheats: 'چیٹس کی اجازت',
    biome: 'بایوم', rules: 'گیم کے اصول', inventory: 'انوینٹری', crafting: 'کرافٹنگ',
    quests: 'مشن ٹریکر', stage: 'مرحلہ', join: 'سرور میں شامل ہوں', connect: 'جوڑیں', chat: 'چیٹ'
  },
  hi: {
    singleplayer: 'सिंगलप्लेयर', multiplayer: 'मल्टीप्लेयर', settings: 'सेटिंग्स',
    achievements: 'उपलब्धियां', language: 'भाषा', quit: 'गेम बंद करें', back: 'वापस',
    create: 'नई दुनिया बनाएं', play: 'चुनी हुई दुनिया खेलें', delete: 'हटाएं',
    name: 'दुनिया का नाम', seed: 'वर्ल्ड सीड', mode: 'गेम मोड', difficulty: 'कठिनाई',
    survival: 'सर्वाइवल', creative: 'क्रिएटिव', hardcore: 'हार्डकोर',
    peaceful: 'शांतिपूर्ण', easy: 'आसान', normal: 'सामान्य', hard: 'कठिन',
    resume: 'गेम पर वापस जाएं', savequit: 'सेव करें और बाहर निकलें', save: 'गेम सेव करें',
    loading: 'दुनिया लोड हो रही है...', respawn: 'पुनर्जन्म लें', dead: 'आप मर गए!',
    worlds: 'दुनिया चुनें', done: 'पूर्ण', random: 'रैंडम', cheats: 'चीट्स की अनुमति',
    biome: 'बायोम', rules: 'गेम नियम', inventory: 'इन्वेंटरी', crafting: 'क्राफ्टिंग',
    quests: 'क्वेस्ट ट्रैकर', stage: 'चरण', join: 'सर्वर से जुड़ें', connect: 'कनेक्ट', chat: 'चैट'
  },
  es: {
    singleplayer: 'Un jugador', multiplayer: 'Multijugador', settings: 'Ajustes',
    achievements: 'Logros', language: 'Idioma', quit: 'Salir del juego', back: 'Atrás',
    create: 'Crear mundo nuevo', play: 'Jugar mundo', delete: 'Borrar',
    name: 'Nombre del mundo', seed: 'Semilla', mode: 'Modo de juego', difficulty: 'Dificultad',
    survival: 'Supervivencia', creative: 'Creativo', hardcore: 'Extremo',
    peaceful: 'Pacífico', easy: 'Fácil', normal: 'Normal', hard: 'Difícil',
    resume: 'Volver al juego', savequit: 'Guardar y salir', save: 'Guardar',
    loading: 'Cargando mundo...', respawn: 'Reaparecer', dead: '¡Has muerto!',
    worlds: 'Elegir mundo', done: 'Hecho', random: 'Aleatoria', cheats: 'Trucos',
    biome: 'Bioma', rules: 'Reglas', inventory: 'Inventario', crafting: 'Fabricación',
    quests: 'Misiones', stage: 'Etapa', join: 'Unirse', connect: 'Conectar', chat: 'Chat'
  },
  fr: {
    singleplayer: 'Solo', multiplayer: 'Multijoueur', settings: 'Options',
    achievements: 'Succès', language: 'Langue', quit: 'Quitter le jeu', back: 'Retour',
    create: 'Créer un monde', play: 'Jouer', delete: 'Supprimer',
    name: 'Nom du monde', seed: 'Graine', mode: 'Mode de jeu', difficulty: 'Difficulté',
    survival: 'Survie', creative: 'Créatif', hardcore: 'Extrême',
    peaceful: 'Pacifique', easy: 'Facile', normal: 'Normal', hard: 'Difficile',
    resume: 'Reprendre', savequit: 'Sauvegarder et quitter', save: 'Sauvegarder',
    loading: 'Chargement...', respawn: 'Réapparaître', dead: 'Vous êtes mort !',
    worlds: 'Choisir un monde', done: 'Terminé', random: 'Aléatoire', cheats: 'Triche',
    biome: 'Biome', rules: 'Règles', inventory: 'Inventaire', crafting: 'Artisanat',
    quests: 'Quêtes', stage: 'Étape', join: 'Rejoindre', connect: 'Connexion', chat: 'Chat'
  },
  de: {
    singleplayer: 'Einzelspieler', multiplayer: 'Mehrspieler', settings: 'Einstellungen',
    achievements: 'Erfolge', language: 'Sprache', quit: 'Spiel beenden', back: 'Zurück',
    create: 'Neue Welt erstellen', play: 'Welt spielen', delete: 'Löschen',
    name: 'Weltname', seed: 'Startwert', mode: 'Spielmodus', difficulty: 'Schwierigkeit',
    survival: 'Überleben', creative: 'Kreativ', hardcore: 'Hardcore',
    peaceful: 'Friedlich', easy: 'Leicht', normal: 'Normal', hard: 'Schwer',
    resume: 'Zurück zum Spiel', savequit: 'Speichern und beenden', save: 'Speichern',
    loading: 'Welt wird geladen...', respawn: 'Wiederbeleben', dead: 'Du bist gestorben!',
    worlds: 'Welt wählen', done: 'Fertig', random: 'Zufall', cheats: 'Cheats',
    biome: 'Biom', rules: 'Spielregeln', inventory: 'Inventar', crafting: 'Handwerk',
    quests: 'Aufgaben', stage: 'Phase', join: 'Beitreten', connect: 'Verbinden', chat: 'Chat'
  },
};

let cur = 'en';
export function setLang(l) { if (D[l]) cur = l; document.documentElement.dir = l === 'ur' ? 'rtl' : 'ltr'; }
export const getLang = () => cur;
export const t = (k) => D[cur][k] || D.en[k] || k;
export const LANG_KEYS = Object.keys(D.en);
export const DICT = D;
