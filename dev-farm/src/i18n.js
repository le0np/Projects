// The language of the game. Croatian is the original and also the key: tr`Dan ${n}` looks up
// "Dan {0}" in en.js and falls back to the Croatian text when there is no translation.
// The language is fixed while the page is open (data.js is translated as it loads); the
// switch in the settings saves the choice and reloads the page.
import { EN, PLURALS, STORED } from './en.js';

export const LANG_KEY = 'dev-farm/lang';
export const LANGUAGES = { hr: 'Hrvatski', en: 'English' };

// The player's own choice first, then the browser: neighbours who read Croatian get it, everyone else English.
export function pickLang(saved, browser) {
  if (Object.hasOwn(LANGUAGES, saved ?? '')) return saved;
  return !browser || /^(hr|bs|sr|sh|cnr)\b/i.test(browser) ? 'hr' : 'en';
}
function readSaved() {
  try { return globalThis.localStorage?.getItem(LANG_KEY) ?? null; } catch { return null; }
}
// Node (tests, balance tools) has no document and stays Croatian.
export const lang = pickLang(readSaved(), typeof document === 'undefined' ? null : navigator.language);
export const english = lang === 'en';
export const locale = english ? 'en-GB' : 'hr-HR';

// Names kept in saves in Croatian (customers, gigs, finds, units) are translated when shown.
const shown = (v) => (typeof v === 'string' && Object.hasOwn(STORED, v) ? STORED[v] : v);

// {0} puts in a value, {0|day|days} picks a word by the value.
const fill = (text, values) => text.replace(/\{(\d+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) =>
  (one === undefined ? String(shown(values[i])) : Number(values[i]) === 1 ? one : many));

// Leading and trailing spaces belong to the sentence around the text, not to the key.
export function translate(key) {
  const [, before, text, after] = key.match(/^(\s*)([^]*?)(\s*)$/);
  return Object.hasOwn(EN, text) ? before + EN[text] + after : key;
}

// tr`text ${value}` for text in the code, tr(value) for text that comes from a save.
export function tr(strings, ...values) {
  if (!Array.isArray(strings)) return english ? shown(strings) : strings;
  if (!english) return strings.reduce((out, s, i) => out + values[i - 1] + s);
  return fill(translate(strings.reduce((out, s, i) => `${out}{${i - 1}}${s}`)), values);
}

// Croatian counts 1 stablo, 2–4 stabla, 5+ stabala (11–14 count as many); English has two forms.
export function noun(n, one, few, many) {
  if (english) return PLURALS[one][n === 1 ? 0 : 1];
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
}

// 1.5 → "1,5" in Croatian
export const decimal = (n) => (english ? String(n) : String(n).replace('.', ','));

// The texts written straight into index.html.
export function translatePage(root = document.documentElement) {
  root.lang = lang;
  if (!english) return;
  const walker = document.createTreeWalker(root.querySelector('body'), NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) n.nodeValue = translate(n.nodeValue);
  for (const name of ['title', 'aria-label', 'placeholder', 'alt']) {
    for (const el of root.querySelectorAll(`[${name}]`)) el.setAttribute(name, translate(el.getAttribute(name)));
  }
}
