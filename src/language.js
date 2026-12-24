// The English copy doubles as the message key. The Chinese catalogue is
// bundled in the offline file and downloaded on demand on Pages.
import { getPreference, resolveLanguage, key } from './locale.js';
export { languages, systemLanguage } from './locale.js';
export let preference = 'auto', language = 'en';
let messages, revision = 0;

export async function setLanguage(choice, remember = false) {
  const id = ++revision;
  choice = getPreference(choice);
  const next = resolveLanguage(choice);
  if (next !== 'en' && !messages) messages = (await import('./zh.js')).default;
  if (id !== revision) return false;
  preference = choice;
  language = next;
  document.documentElement.lang = next;
  document.querySelector('meta[name=description]').content = t('Roll five rides through Lantern Hall, tune how they handle, and race six sky courses in Rolly.');
  document.getElementById('c').setAttribute('aria-label', t('Rolly game view'));
  if (remember) {
    try { localStorage.setItem(key, choice); } catch { /* Keep this session's selection. */ }
  }
  return true;
}

export function t(text, values) {
  const entry = language === 'en' ? null : messages[text];
  const copy = (Array.isArray(entry) ? entry[language === 'zh-Hant' ? 1 : 0] : entry) ?? text;
  return values ? copy.replace(/\{(\w+)\}/g, (_, key) => values[key]) : copy;
}
