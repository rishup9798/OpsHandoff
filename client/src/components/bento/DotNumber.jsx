/** The dot-matrix figure from the reference: a 5x7 font drawn with circles. */
const FONT = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

export default function DotNumber({ value, pitch = 7 }) {
  const glyphs = String(value).split('').map((c) => FONT[c] || FONT[0]);
  const columns = glyphs.length * 6 - 1;
  return (
    <svg width={columns * pitch} height={7 * pitch} role="img" aria-label={String(value)} className="block">
      {glyphs.map((glyph, g) =>
        glyph.map((row, r) =>
          row.split('').map((bit, k) => (
            <circle
              key={`${g}-${r}-${k}`}
              cx={(g * 6 + k) * pitch + pitch / 2}
              cy={r * pitch + pitch / 2}
              r={pitch * 0.36}
              fill="#fff"
              opacity={bit === '1' ? 1 : 0.1}
              style={{ transition: `opacity .26s ${(g * 6 + k) * 7}ms` }}
            />
          ))
        )
      )}
    </svg>
  );
}
