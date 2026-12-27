// EAN-13: Prüfziffer + SVG-Rendering (ohne Abhängigkeiten)
(function () {
  const L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
  const G = ["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
  const R = ["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"];
  const PARITY = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];

  function checkDigit(d12) {
    let s = 0;
    for (let i = 0; i < 12; i++) s += (+d12[i]) * (i % 2 ? 3 : 1);
    return (10 - (s % 10)) % 10;
  }
  function isValid(code) {
    return /^\d{13}$/.test(code) && checkDigit(code.slice(0, 12)) === +code[12];
  }
  function modules(code) {
    const p = PARITY[+code[0]];
    let m = "101";
    for (let i = 0; i < 6; i++) m += (p[i] === "L" ? L : G)[+code[1 + i]];
    m += "01010";
    for (let i = 0; i < 6; i++) m += R[+code[7 + i]];
    return m + "101";
  }
  // Normgerechte Proportionen: 95 Module + je 11/7 Module Ruhezone
  function svg(code) {
    const m = modules(code), q1 = 11, q2 = 7, W = 95 + q1 + q2, bh = 60, gh = 5, H = bh + 12;
    const guard = (i) => i < 3 || (i >= 45 && i < 50) || i >= 92;
    let bars = "", i = 0;
    while (i < 95) {
      if (m[i] === "1") {
        let j = i; while (j < 95 && m[j] === "1") j++;
        const h = (guard(i) || guard(j - 1)) ? bh + gh : bh;
        bars += `<rect x="${q1 + i}" y="0" width="${j - i}" height="${h}"/>`;
        i = j;
      } else i++;
    }
    const t = (x, s) => `<text x="${x}" y="${bh + 10}" text-anchor="middle">${s}</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" role="img" aria-label="EAN-13 ${code}">` +
      `<rect width="${W}" height="${H}" fill="#fff"/><g fill="#000">${bars}</g>` +
      `<g font-family="monospace" font-size="9" fill="#000">${t(q1 - 5, code[0])}${t(q1 + 3 + 21, code.slice(1, 7))}${t(q1 + 50 + 21, code.slice(7))}</g></svg>`;
  }
  window.EAN13 = { checkDigit, isValid, svg };
})();
