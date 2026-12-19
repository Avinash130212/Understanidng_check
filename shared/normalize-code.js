function replaceEscapesOutsideStrings(code) {
  let result = "";
  let quote = null;
  let escaped = false;

  for (let index = 0; index < code.length; index += 1) {
    const char = code[index];

    if (quote) {
      result += char;
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === "\"" || char === "'" || char === "`") {
      quote = char;
      result += char;
      continue;
    }

    if (char === "\\" && code[index + 1] === "n") {
      result += "\n";
      index += 1;
      continue;
    }

    if (char === "\\" && code[index + 1] === "t") {
      result += "  ";
      index += 1;
      continue;
    }

    if (char === "\\" && code[index + 1] === "r") {
      index += 1;
      continue;
    }

    result += char;
  }

  return result;
}

/**
 * Some editors/JSON payloads paste newlines as the literal characters "\n".
 * Normalize those only when the whole code block is a single line and the
 * escapes are outside string/char literals, so real code like "\n" survives.
 */
export function normalizePastedCode(code) {
  if (typeof code !== "string") return code;

  const hasRealNewline = /[\r\n]/.test(code);
  const escapedNewlines = code.match(/(?:\\r)?\\n/g)?.length || 0;
  if (hasRealNewline || escapedNewlines < 2) return code;

  const normalized = replaceEscapesOutsideStrings(code);
  return normalized.includes("\n") ? normalized : code;
}
