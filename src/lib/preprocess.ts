/** Rewrites RGBA pixels in place as dark text on white, including the portal's white-on-blue headings. */
export function normaliseForOcr(data: Uint8ClampedArray | Uint8Array, width: number, height: number) {
  const step = Math.max(1, Math.floor(width / 200));
  const isBlue = (i: number) => data[i + 2] - data[i] > 70 && data[i + 2] > 200 && data[i + 1] > 150;

  // The blue bands are full table width. Outside them is page margin, which would
  // otherwise invert to a solid black bar touching the first letter of each date.
  let left = width;
  let right = 0;
  for (let y = 0; y < height; y += 2) {
    let first = -1;
    let last = -1;
    let count = 0;
    for (let x = 0; x < width; x++) {
      if (!isBlue((y * width + x) * 4)) continue;
      if (first < 0) first = x;
      last = x;
      count++;
    }
    if (count > width * 0.4) {
      left = Math.min(left, first);
      right = Math.max(right, last);
    }
  }

  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    let blue = 0;
    let dark = 0;
    let samples = 0;
    for (let x = 0; x < width; x += step) {
      const i = row + x * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (isBlue(i)) blue++;
      if (r < 60 && g < 60 && b < 60) dark++;
      samples++;
    }
    const isHeading = blue > samples * 0.4;
    const isBorder = dark > samples * 0.7;
    for (let x = 0; x < width; x++) {
      const i = row + x * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      let v: number;
      if (isBorder) v = 255;
      else if (isHeading && (x < left || x > right)) v = 255;
      else if (isHeading) v = 255 - Math.max(0, Math.min(255, (r - 165) * 3.2));
      else v = Math.min(255, Math.min(r, g, b) * 1.08);
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
    // Rules between rows: no line of text is inked across half the width.
    let ink = 0;
    for (let x = 0; x < width; x++) if (data[row + x * 4] < 215) ink++;
    if (ink > width * 0.5) data.fill(255, row, row + width * 4);
  }
  // Window edges captured at the sides of a screenshot read as stray letters.
  for (let x = 0; x < width; x++) {
    if (x > width * 0.02 && x < width * 0.98) continue;
    let dark = 0;
    for (let y = 0; y < height; y++) if (data[(y * width + x) * 4] < 90) dark++;
    if (dark < height * 0.5) continue;
    for (let y = 0; y < height; y++) {
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
    }
  }
}

/** Splits a tall, normalised image at blank rows so no line of text is cut in half. */
export function findSlices(data: Uint8ClampedArray | Uint8Array, width: number, height: number, target = 900) {
  const isBlank = (y: number) => {
    let ink = 0;
    for (let x = 0; x < width; x++) if (data[(y * width + x) * 4] < 140) ink++;
    return ink <= width * 0.001;
  };
  const slices: { top: number; height: number }[] = [];
  let top = 0;
  while (height - top > target * 1.3) {
    let cut = top + target;
    for (let y = cut; y > top + target / 2; y--) {
      if (isBlank(y)) { cut = y; break; }
    }
    slices.push({ top, height: cut - top });
    top = cut;
  }
  slices.push({ top, height: height - top });
  return slices;
}
