/* مولّد PDF بسيط: صفحات A4 كل صفحة صورة JPEG + عنوان — بدون أي مكتبة خارجية */
(function (root) {
  var PW = 595, PH = 842, M = 36;
  function bytesFromDataURL(u) {
    var b64 = u.split(',')[1], bin = atob(b64), n = bin.length, out = new Uint8Array(n);
    for (var i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function ascii(s) { return String(s).replace(/[^\x20-\x7E]/g, '').trim() }
  function esc(s) { return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') }
  function build(pages) {
    var objs = [];
    var kids = pages.map(function (_, i) { return (4 + i * 3) + ' 0 R' });
    objs.push('<< /Type /Catalog /Pages 2 0 R >>');
    objs.push('<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids.join(' ') + '] >>');
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    pages.forEach(function (p, i) {
      var pn = 4 + i * 3, cn = pn + 1, imn = pn + 2;
      var maxW = PW - 2 * M, maxH = PH - 2 * M - 46;
      var sc = Math.min(maxW / p.w, maxH / p.h), w = p.w * sc, h = p.h * sc;
      var x = (PW - w) / 2, y = (PH - h) / 2 - 8;
      var title = ascii(p.title || '');
      var c = 'q\n' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' cm\n/Im' + i + ' Do\nQ\n';
      if (title) c += 'BT /F1 15 Tf ' + M + ' ' + (PH - M - 8) + ' Td (' + esc(title) + ') Tj ET\n';
      c += 'BT /F1 9 Tf ' + M + ' 20 Td (alwani.itqan-ifrs.com) Tj ET\n';
      objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im' + i + ' ' + imn + ' 0 R >> /Font << /F1 3 0 R >> >> /Contents ' + cn + ' 0 R >>');
      objs.push('<< /Length ' + c.length + ' >>\nstream\n' + c + 'endstream');
      objs.push({ img: p.jpeg, w: p.w, h: p.h });
    });
    var enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
    function strBytes(s) {
      if (enc) return enc.encode(s);
      var a = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xff;
      return a;
    }
    var chunks = [], pos = 0, offsets = [];
    function put(u8) { chunks.push(u8); pos += u8.length }
    put(strBytes('%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n'));
    objs.forEach(function (o, i) {
      offsets.push(pos);
      if (typeof o === 'string') {
        put(strBytes((i + 1) + ' 0 obj\n' + o + '\nendobj\n'));
      } else {
        put(strBytes((i + 1) + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + o.w + ' /Height ' + o.h +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + o.img.length + ' >>\nstream\n'));
        put(o.img);
        put(strBytes('\nendstream\nendobj\n'));
      }
    });
    var xrefPos = pos;
    var x = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (off) { x += ('0000000000' + off).slice(-10) + ' 00000 n \n' });
    x += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
    put(strBytes(x));
    var total = 0; chunks.forEach(function (c) { total += c.length });
    var out = new Uint8Array(total), at = 0;
    chunks.forEach(function (c) { out.set(c, at); at += c.length });
    return out;
  }
  root.PDF = { build: build, bytesFromDataURL: bytesFromDataURL };
  if (typeof module !== 'undefined') module.exports = root.PDF;
})(typeof window !== 'undefined' ? window : global);
