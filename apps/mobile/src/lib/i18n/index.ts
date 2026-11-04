import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

import { en, type MessageKey } from "./en";
import { id } from "./id";

export type { MessageKey };
export type Language = "id" | "en";

// The order is the order they are listed in Settings.
export const languages: { code: Language; flag: string; name: string }[] = [
  { code: "id", flag: "🇮🇩", name: "Bahasa Indonesia" },
  { code: "en", flag: "🇬🇧", name: "English" },
];

const catalogs: Record<Language, Record<MessageKey, string>> = { en, id };

// Not a secret, so it sits in the same store as the other small local settings.
const STORAGE_KEY = "smartsafe_language";

// Until a saved choice loads, the phone's own language decides.
function deviceLanguage(): Language {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    return locale.toLowerCase().startsWith("id") ? "id" : "en";
  } catch {
    return "en";
  }
}

let current: Language = deviceLanguage();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getLanguage = () => current;

function apply(language: Language) {
  if (language === current) return;
  current = language;
  for (const listener of listeners) listener();
}

type Params = Record<string, string | number>;

function format(template: string, params?: Params) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

function makeTranslator(language: Language) {
  const t = (key: MessageKey, params?: Params) =>
    format(catalogs[language][key], params);
  // For text that may be a message key or plain text, such as the sample data, where
  // a product name like "RFID" has nothing to translate and passes through as it is.
  const text = (value: string, params?: Params) =>
    format((catalogs[language] as Record<string, string>)[value] ?? value, params);
  return Object.assign(t, { text });
}

// One function per language, so its identity changes when the language does. That is
// what makes a memoized screen draw again with the new words.
const translators = { en: makeTranslator("en"), id: makeTranslator("id") };

export type Translate = (typeof translators)["en"];

/** Translates with the language in use right now. For code that is not a component. */
export function translate(key: MessageKey, params?: Params) {
  return translators[current](key, params);
}

/** Like `translate`, for text that may be a message key or plain text. */
export function translateText(value: string, params?: Params) {
  return translators[current].text(value, params);
}

/** The translator for screens. It draws the screen again when the language changes. */
export function useT(): Translate {
  return translators[useSyncExternalStore(subscribe, getLanguage)];
}

export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage);
}

/** Loads the saved choice when the app starts. */
export async function loadLanguage() {
  try {
    const saved = await SecureStore.getItemAsync(STORAGE_KEY);
    if (saved === "id" || saved === "en") apply(saved);
  } catch {
    // Without a saved choice the phone's language stays.
  }
}

/** Switches the language right away and keeps the choice for the next launch. */
export async function setLanguage(language: Language) {
  apply(language);
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, language);
  } catch {
    // The choice still applies for this run.
  }
}
