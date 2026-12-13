// Code 128 symbol run widths (standard symbol order 0–106).
// Cross-checked against ZXing's Code128Reader symbol table.
const patterns = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212",
  "221213", "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221",
  "223211", "221132", "221231", "213212", "223112", "312131", "311222", "321122", "321221",
  "312212", "322112", "322211", "212123", "212321", "232121", "111323", "131123", "131321",
  "112313", "132113", "132311", "211313", "231113", "231311", "112133", "112331", "132131",
  "113123", "113321", "133121", "313121", "211331", "231131", "213113", "213311", "213131",
  "311123", "311321", "331121", "312113", "312311", "332111", "314111", "221411", "431111",
  "111224", "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111", "111242",
  "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311",
  "113141", "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
] as const;

const startB = 104, switchB = 100, switchC = 99, stop = 106;

export function bookingBarcode(reference: string) {
  // Only a booking ID may be encoded, never a URL or other receipt fields.
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(reference)) return null;
  const codes = [startB];
  for (let i = 0; i < reference.length;) {
    const digits = /^\d+/.exec(reference.slice(i))?.[0].length ?? 0;
    // Compact even digit runs using Set C, without changing decoded content.
    if (digits >= (i + digits === reference.length ? 4 : 6)) {
      if (digits % 2) codes.push(reference.charCodeAt(i++) - 32);
      const end = i + digits - (digits % 2);
      codes.push(switchC);
      while (i < end) {
        codes.push(Number(reference.slice(i, i + 2)));
        i += 2;
      }
      if (i < reference.length) codes.push(switchB);
    } else {
      codes.push(reference.charCodeAt(i++) - 32);
    }
  }
  codes.push(codes.reduce((sum, code, i) => sum + code * (i || 1), 0) % 103, stop);
  const bars: { offset: number; width: number }[] = [];
  let modules = 0;
  for (const code of codes) {
    Array.from(patterns[code]).forEach((digit, run) => {
      const width = Number(digit);
      if ((run & 1) === 0) bars.push({ offset: modules, width });
      modules += width;
    });
  }
  return { bars, modules };
}
