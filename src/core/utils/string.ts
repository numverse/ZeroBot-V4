const rCho = [
  "ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ",
  "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
];
const rJung = [
  "ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ",
  "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ",
];
const rJong = [
  "", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ",
  "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ",
  "ㅍ", "ㅎ",
];

function handleSyllables(arr: string[]): string[] {
  const resultArr: string[] = [];
  const chos: string[] = [];
  for (const str of arr) {
    const code = str.codePointAt(0);
    if (code === undefined) {
      continue;
    }
    const tempStr = code - 0xAC_00;
    const jong = tempStr % 28;
    const jung = ((tempStr - jong) / 28) % 21;
    const cho = ((tempStr - jong) / 28 - jung) / 21;
    const choChar = rCho[cho];
    if (choChar !== undefined) {
      resultArr.push(choChar);
      chos.push(choChar);
    }
    const jungChar = rJung[jung];
    if (jungChar !== undefined) {
      resultArr.push(jungChar);
    }
    const jongChar = rJong[jong];
    if (jongChar !== undefined && jongChar !== "") {
      resultArr.push(jongChar);
    }
  }
  resultArr.push(...chos);
  return resultArr;
}

function getStrArr(str: string): string[] {
  const arr: string[] = [];
  const koreanArr: string[] = [];
  for (const char of str) {
    const asciiDec = char.codePointAt(0);
    if (asciiDec !== undefined && asciiDec >= 44_032 && asciiDec <= 55_215) {
      koreanArr.push(char);
    } else {
      arr.push(char);
    }
  }
  arr.push(...handleSyllables(koreanArr));
  const resultArr: string[] = [];
  for (let i = 0; i < arr.length - 1; i++) {
    resultArr.push(`${arr[i]}${arr[i + 1]}`);
  }
  return resultArr;
}

export function ellipsis(str: string | null | undefined, max: number): string {
  if (str === null || str === undefined || str === "") {
    return "";
  }
  if (str.length > max) {
    if (str.includes("\n")) {
      return `${str.slice(0, max - 5)}\n\n...`;
    }
    return `${str.slice(0, max - 3)}...`;
  }
  return str;
}

export function similarity(cmp1: string, cmp2: string): number {
  const str1 = getStrArr(cmp1.toLowerCase());
  const str2 = getStrArr(cmp2.toLowerCase());
  const totalLength = str1.length + str2.length;
  if (totalLength === 0) {
    return 0;
  }

  let intersections = 0;
  for (const pair of str1) {
    const index = str2.indexOf(pair);
    if (index !== -1) {
      intersections++;
      str2[index] = "";
    }
  }

  return (2 * intersections) / totalLength;
}
