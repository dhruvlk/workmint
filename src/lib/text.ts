/**
 * Plain-text normalisers for visitor input that ends up in emails.
 * They never produce HTML: callers must still escape before interpolating into markup.
 */

// Every C0/C1 control character except tab (\x09) and line feed (\x0A).
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
// Zero-width and bidirectional override characters used to disguise text.
const INVISIBLE = /[​-‏‪-‮⁠-⁤﻿]/g;

/** Single-line value (names, subjects): no line breaks, so it is safe in an email header. */
export function cleanLine(value: string, max = 200) {
  return value
    .replace(/[\r\n\t]+/g, " ")
    .replace(CONTROL, "")
    .replace(INVISIBLE, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, max);
}

/** Multi-line value (message bodies): keeps paragraphs, drops control characters. */
export function cleanMultiline(value: string, max = 8000) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL, "")
    .replace(INVISIBLE, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}
