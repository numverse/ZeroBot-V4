/**
 * 숫자를 4자리씩 쪼개서 유니코드 문자로 인코딩합니다.
 * @param decimal 인코딩할 숫자
 * @returns 인코딩된 유니코드 문자열
 */
export function encodeDecimalToUnicode(decimal: number | bigint): string {
  const str = String(decimal);
  const parts: number[] = [];
  for (let i = 0; i < str.length; i += 4) {
    const chunk = str.slice(i, i + 4);
    parts.push(Number(chunk) + chunk.length * 10_000);
  }
  return String.fromCodePoint(...parts);
}

/**
 * 유니코드 문자로 인코딩된 숫자를 디코딩합니다.
 * @param encoded 디코딩할 유니코드 문자열
 * @returns 디코딩된 숫자
 */
export function decodeUnicodeToDecimal(encoded: string): bigint {
  return BigInt(decodeUnicodeToDecimalButString(encoded));
}

/**
 * 유니코드 문자로 인코딩된 숫자를 디코딩하여 문자열로 반환합니다.
 * @param encoded 디코딩할 유니코드 문자열
 * @returns 디코딩된 숫자 문자열
 */
export function decodeUnicodeToDecimalButString(encoded: string): string {
  let result = "";
  for (const char of encoded) {
    const code = char.codePointAt(0);
    if (code === undefined) {
      continue;
    }
    const digitCount = Math.trunc(code / 10_000);
    const chunk = String(code - digitCount * 10_000).padStart(digitCount, "0");
    result += chunk;
  }
  return result;
}
