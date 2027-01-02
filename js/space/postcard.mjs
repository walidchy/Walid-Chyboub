// A picture of the Star Map to keep: what its canvas shows, the names that stand on it, and a line
// that says which place it is and where it was taken.
const SANS = '"Space Grotesk", sans-serif', MONO = '"JetBrains Mono", monospace';

// The names come as they stand on the page, in CSS pixels from the corner of the canvas; scale is the number of
// points of the canvas to one of them.
export function postcard(canvas, { title, tone, place, note, names, scale }) {
  const card = document.createElement('canvas'), pen = card.getContext('2d'), { width, height } = canvas;
  card.width = width; card.height = height;
  pen.drawImage(canvas, 0, 0);

  // The caption grows with the picture, from a phone's to a wide screen's.
  const u = scale * Math.min(1.5, Math.max(.9, Math.min(width, height) / scale / 720)), edge = 30 * u, foot = height - edge;
  const shade = pen.createLinearGradient(0, height - 170 * u, 0, height);
  shade.addColorStop(0, '#02030a00'); shade.addColorStop(1, '#02030ad9');
  pen.fillStyle = shade; pen.fillRect(0, height - 170 * u, width, 170 * u);
  pen.textAlign = 'left'; pen.textBaseline = 'alphabetic';
  pen.fillStyle = tone; pen.beginPath(); pen.arc(edge + 6 * u, foot - 38 * u, 6 * u, 0, 7); pen.fill();
  pen.font = `600 ${34 * u}px ${SANS}`; pen.fillStyle = '#fff'; pen.fillText(title, edge + 24 * u, foot - 26 * u);
  const reach = edge + 24 * u + pen.measureText(title).width, head = foot - 62 * u;
  pen.font = `400 ${13.5 * u}px ${MONO}`; pen.fillStyle = '#c3cfe4'; pen.fillText(place, edge, foot);
  const wide = pen.measureText(note).width, from = width - edge - wide;
  if (from > edge + pen.measureText(place).width + 24 * u) pen.fillText(note, from, foot);

  // A name that would stand in the caption stays out.
  pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#eef3ff'; pen.shadowColor = '#000'; pen.shadowBlur = 9 * scale;
  for (const { text, x, y, size } of names) {
    pen.font = `500 ${size * scale}px ${SANS}`;
    const half = pen.measureText(text).width / 2, low = (y + size) * scale;
    if (low > head && x * scale - half < reach || low > foot - 20 * u && x * scale + half > from) continue;
    for (let i = 0; i < 2; i++) pen.fillText(text, x * scale, y * scale);
  }

  return new Promise((done, failed) => card.toBlob(blob => blob ? done(blob) : failed(Error('The picture is empty')), 'image/jpeg', .92));
}

// A phone has its own ways of keeping and sending a picture. Elsewhere it is saved as a file.
export async function hand(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'sent'; }
    catch (e) { if (e.name === 'AbortError') return 'kept back'; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob); link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return 'saved';
}
