// Every language the subtitles can be translated into, named in English and
// in its own script, with the BCP-47 code the Petros AI is asked to translate to.

export interface SubtitleLanguage {
  code: string;
  name: string;
}

export const SUBTITLE_LANGUAGES: SubtitleLanguage[] = [
  { code: 'fa', name: 'Persian (فارسی)' },
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'Arabic (العربية)' },
  { code: 'tr', name: 'Turkish (Türkçe)' },
  { code: 'ku', name: 'Kurdish (Kurdî)' },
  { code: 'az', name: 'Azerbaijani (Azərbaycanca)' },
  { code: 'he', name: 'Hebrew (עברית)' },
  { code: 'ur', name: 'Urdu (اردو)' },
  { code: 'hi', name: 'Hindi (हिन्दी)' },
  { code: 'bn', name: 'Bengali (বাংলা)' },
  { code: 'ta', name: 'Tamil (தமிழ்)' },
  { code: 'te', name: 'Telugu (తెలుగు)' },
  { code: 'mr', name: 'Marathi (मराठी)' },
  { code: 'gu', name: 'Gujarati (ગુજરાતી)' },
  { code: 'pa', name: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'kn', name: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ml', name: 'Malayalam (മലയാളം)' },
  { code: 'si', name: 'Sinhala (සිංහල)' },
  { code: 'ne', name: 'Nepali (नेपाली)' },
  { code: 'ps', name: 'Pashto (پښتو)' },
  { code: 'sw', name: 'Swahili (Kiswahili)' },
  { code: 'am', name: 'Amharic (አማርኛ)' },
  { code: 'ru', name: 'Russian (Русский)' },
  { code: 'uk', name: 'Ukrainian (Українська)' },
  { code: 'pl', name: 'Polish (Polski)' },
  { code: 'cs', name: 'Czech (Čeština)' },
  { code: 'sk', name: 'Slovak (Slovenčina)' },
  { code: 'hu', name: 'Hungarian (Magyar)' },
  { code: 'ro', name: 'Romanian (Română)' },
  { code: 'bg', name: 'Bulgarian (Български)' },
  { code: 'sr', name: 'Serbian (Српски)' },
  { code: 'hr', name: 'Croatian (Hrvatski)' },
  { code: 'sl', name: 'Slovenian (Slovenščina)' },
  { code: 'el', name: 'Greek (Ελληνικά)' },
  { code: 'de', name: 'German (Deutsch)' },
  { code: 'fr', name: 'French (Français)' },
  { code: 'es', name: 'Spanish (Español)' },
  { code: 'pt', name: 'Portuguese (Português)' },
  { code: 'pt-BR', name: 'Brazilian Portuguese (Português do Brasil)' },
  { code: 'it', name: 'Italian (Italiano)' },
  { code: 'nl', name: 'Dutch (Nederlands)' },
  { code: 'sv', name: 'Swedish (Svenska)' },
  { code: 'no', name: 'Norwegian (Norsk)' },
  { code: 'da', name: 'Danish (Dansk)' },
  { code: 'fi', name: 'Finnish (Suomi)' },
  { code: 'et', name: 'Estonian (Eesti)' },
  { code: 'lv', name: 'Latvian (Latviešu)' },
  { code: 'lt', name: 'Lithuanian (Lietuvių)' },
  { code: 'sq', name: 'Albanian (Shqip)' },
  { code: 'hy', name: 'Armenian (Հայերեն)' },
  { code: 'ka', name: 'Georgian (ქართული)' },
  { code: 'uz', name: 'Uzbek (Oʻzbekcha)' },
  { code: 'kk', name: 'Kazakh (Қазақша)' },
  { code: 'ms', name: 'Malay (Bahasa Melayu)' },
  { code: 'id', name: 'Indonesian (Bahasa Indonesia)' },
  { code: 'tl', name: 'Filipino (Filipino)' },
  { code: 'vi', name: 'Vietnamese (Tiếng Việt)' },
  { code: 'th', name: 'Thai (ไทย)' },
  { code: 'zh', name: 'Chinese (中文)' },
  { code: 'zh-TW', name: 'Traditional Chinese (繁體中文)' },
  { code: 'ja', name: 'Japanese (日本語)' },
  { code: 'ko', name: 'Korean (한국어)' },
  { code: 'mn', name: 'Mongolian (Монгол)' },
];

export function languageByCode(code: string): SubtitleLanguage | null {
  return SUBTITLE_LANGUAGES.find((one) => one.code === code) || null;
}

export function languageByName(name: string): SubtitleLanguage | null {
  const key = String(name || '').trim().toLowerCase();
  return SUBTITLE_LANGUAGES.find((one) => one.name.toLowerCase().includes(key)) || null;
}
