import { getLanguage, translate, translateText, type MessageKey } from "@/lib/i18n";

// The API answers in English. In another language these map the messages the API is
// known to send, by their code or exact text, to the app's own words. Anything not
// known passes through unchanged, so a new server message still shows up.

const FIELD_TEXT: Record<string, MessageKey> = {
  "The current password is incorrect.": "field.currentPasswordIncorrect",
  "Use a different password.": "field.differentPassword",
  "The passwords do not match.": "field.passwordsDontMatch",
  "This email is already in use.": "field.emailInUse",
  "The code is incorrect or has expired. Request a new code if needed.":
    "field.codeIncorrect",
  "Enter a full name.": "validation.fullName",
  "Enter an email address.": "validation.email",
  "Enter a valid email address.": "validation.emailInvalid",
  "Enter the bot token from @BotFather.": "field.botTokenRequired",
  "Telegram did not accept this bot token.": "field.botTokenRejected",
  "Enter the group chat ID, for example -1001234567890.": "field.chatIdInvalid",
  "Invalid value.": "field.invalidValue",
};

export function localizeApiMessage(code: string, message: string): string {
  if (getLanguage() === "en") return message;
  const key = code === "unauthenticated" ? "error.unauthenticated" : `apiError.${code}`;
  const localized = translateText(key);
  // `translateText` hands back the key itself when the app has no words for it.
  if (localized !== key) return localized;
  // The server's 5xx-style codes all read as the same generic failure.
  if (code === "internal_error" || code === "unsupported_media_type") {
    return translate("error.server");
  }
  return message;
}

export function localizeFieldMessage(message: string): string {
  if (getLanguage() === "en") return message;

  const known = FIELD_TEXT[message];
  if (known) return translate(known);

  const length = /^Use at (least|most) (\d+) characters\.$/.exec(message);
  if (length) {
    return translate(length[1] === "least" ? "validation.minLength" : "validation.maxLength", {
      n: length[2],
    });
  }

  // Schema checks come back as "Expected string ...", which no one should have to read.
  if (message.startsWith("Expected ")) return translate("field.invalidValue");
  return message;
}
