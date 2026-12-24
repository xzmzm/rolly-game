export const key = 'rolly.language';
export const languages = { en: 'English', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文' };
const supported = Object.keys(languages);

export function systemLanguage(preferred = [navigator.language, ...(navigator.languages || [])]) {
  for (const tag of preferred) {
    const parts = String(tag).toLowerCase().split(/[-_]/);
    if (parts[0] === 'en') return 'en';
    if (parts[0] !== 'zh' && parts[0] !== 'yue') continue;
    if (parts.includes('hans')) return 'zh-Hans';
    if (parts.includes('hant') || parts[0] === 'yue' || parts.some(p => ['tw','hk','mo'].includes(p)))
      return 'zh-Hant';
    return 'zh-Hans';
  }
  return 'en';
}

export function getPreference(choice) {
  if (choice === undefined) {
    try { choice = localStorage.getItem(key); }
    catch { /* Storage may be disabled. */ }
  }
  return supported.includes(choice) ? choice : 'auto';
}

export function resolveLanguage(choice) {
  return choice === 'auto' ? systemLanguage() : choice;
}
