import * as THREE from 'three';

// The marks the core shows when it is idle, drawn once into a mask. Every mark
// is an original PETROS -ART media glyph, drawn here in a 24 unit square: no
// brand, logo or game symbol of any other company appears.

export const LOGO_HALF = 0.9;
export const LOGO_KINDS = [
  'film', 'series', 'anime', 'music',
  'podcast', 'documentary', 'audiobook', 'dj',
  'cinema', 'vinyl', 'waveform', 'play',
  'gallery', 'reel', 'subtitles', 'headphones',
];
export const LOGO_LABELS = [
  'Film', 'Series', 'Anime', 'Music',
  'Podcast', 'Documentary', 'Audiobook', 'DJ',
  'Cinema', 'Vinyl', 'Sound', 'Play',
  'Gallery', 'Reel', 'Subtitles', 'Headphones',
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fill(ctx, draw) {
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  draw();
  ctx.fill();
}

function stroke(ctx, width, draw) {
  ctx.save();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  draw();
  ctx.stroke();
  ctx.restore();
}

function circle(ctx, x, y, r) {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

// One drawing per mark, in the 24 unit square the glyphs are drawn in.
const GLYPHS = {
  film(ctx) {
    stroke(ctx, 1.6, () => roundRect(ctx, 3, 5, 18, 14, 2));
    for (let i = 0; i < 3; i += 1) {
      fill(ctx, () => roundRect(ctx, 4.6, 6.4 + i * 4.2, 2.2, 2.2, 0.6));
      fill(ctx, () => roundRect(ctx, 17.2, 6.4 + i * 4.2, 2.2, 2.2, 0.6));
    }
    fill(ctx, () => {
      ctx.moveTo(9.4, 8.4);
      ctx.lineTo(15.2, 12);
      ctx.lineTo(9.4, 15.6);
      ctx.closePath();
    });
  },

  series(ctx) {
    stroke(ctx, 1.6, () => roundRect(ctx, 2.8, 5.4, 18.4, 12.6, 2));
    stroke(ctx, 1.8, () => {
      ctx.moveTo(12, 18);
      ctx.lineTo(12, 21);
      ctx.moveTo(8.4, 21);
      ctx.lineTo(15.6, 21);
    });
    fill(ctx, () => {
      ctx.moveTo(10, 8.4);
      ctx.lineTo(15.4, 11.7);
      ctx.lineTo(10, 15);
      ctx.closePath();
    });
  },

  anime(ctx) {
    fill(ctx, () => {
      ctx.moveTo(12, 1.8);
      ctx.quadraticCurveTo(13.2, 8.6, 22.2, 12);
      ctx.quadraticCurveTo(13.2, 15.4, 12, 22.2);
      ctx.quadraticCurveTo(10.8, 15.4, 1.8, 12);
      ctx.quadraticCurveTo(10.8, 8.6, 12, 1.8);
      ctx.closePath();
    });
  },

  music(ctx) {
    fill(ctx, () => {
      ctx.moveTo(9.4, 4.6);
      ctx.lineTo(18.6, 3.4);
      ctx.lineTo(18.6, 6.2);
      ctx.lineTo(9.4, 7.4);
      ctx.closePath();
    });
    stroke(ctx, 1.8, () => {
      ctx.moveTo(9.6, 6);
      ctx.lineTo(9.6, 17.4);
      ctx.moveTo(18.4, 4.8);
      ctx.lineTo(18.4, 16.2);
    });
    fill(ctx, () => circle(ctx, 6.8, 17.8, 3));
    fill(ctx, () => circle(ctx, 15.6, 16.6, 3));
  },

  podcast(ctx) {
    fill(ctx, () => roundRect(ctx, 8.8, 2.6, 6.4, 10.4, 3.2));
    stroke(ctx, 1.7, () => {
      ctx.arc(12, 10.8, 6.4, 0.16 * Math.PI, 0.84 * Math.PI);
    });
    stroke(ctx, 1.9, () => {
      ctx.moveTo(12, 17.4);
      ctx.lineTo(12, 21);
      ctx.moveTo(8.2, 21);
      ctx.lineTo(15.8, 21);
    });
  },

  documentary(ctx) {
    stroke(ctx, 1.6, () => roundRect(ctx, 3, 10.4, 18, 9.6, 1.6));
    stroke(ctx, 1.6, () => {
      ctx.moveTo(3.4, 9.2);
      ctx.lineTo(20.6, 4.8);
      ctx.lineTo(21.6, 8.4);
      ctx.lineTo(4.4, 12.8);
      ctx.closePath();
    });
    stroke(ctx, 1.4, () => {
      ctx.moveTo(8, 8.2);
      ctx.lineTo(9.2, 11.2);
      ctx.moveTo(13, 6.9);
      ctx.lineTo(14.2, 9.9);
    });
  },

  audiobook(ctx) {
    stroke(ctx, 1.6, () => {
      ctx.moveTo(12, 6.6);
      ctx.bezierCurveTo(9, 4.8, 5.6, 4.6, 2.6, 5.8);
      ctx.lineTo(2.6, 18.6);
      ctx.bezierCurveTo(5.6, 17.4, 9, 17.6, 12, 19.4);
      ctx.bezierCurveTo(15, 17.6, 18.4, 17.4, 21.4, 18.6);
      ctx.lineTo(21.4, 5.8);
      ctx.bezierCurveTo(18.4, 4.6, 15, 4.8, 12, 6.6);
      ctx.closePath();
      ctx.moveTo(12, 6.6);
      ctx.lineTo(12, 19.4);
    });
  },

  dj(ctx) {
    stroke(ctx, 1.7, () => circle(ctx, 11.4, 12.6, 8));
    stroke(ctx, 1.5, () => circle(ctx, 11.4, 12.6, 3.4));
    fill(ctx, () => circle(ctx, 11.4, 12.6, 1.2));
    stroke(ctx, 1.7, () => {
      ctx.moveTo(20.6, 3);
      ctx.lineTo(17, 9.4);
    });
    fill(ctx, () => circle(ctx, 20.8, 2.8, 1.5));
  },

  cinema(ctx) {
    fill(ctx, () => roundRect(ctx, 1.8, 8.8, 4.6, 6.4, 1.4));
    fill(ctx, () => {
      ctx.moveTo(6.4, 10.6);
      ctx.lineTo(21.6, 4.4);
      ctx.lineTo(21.6, 19.6);
      ctx.lineTo(6.4, 13.4);
      ctx.closePath();
    });
    stroke(ctx, 1.4, () => {
      ctx.moveTo(6.4, 15.6);
      ctx.lineTo(6.4, 19.4);
      ctx.lineTo(10.4, 19.4);
    });
  },

  vinyl(ctx) {
    stroke(ctx, 1.6, () => circle(ctx, 12, 12, 9.2));
    stroke(ctx, 1.3, () => circle(ctx, 12, 12, 6.2));
    stroke(ctx, 1.1, () => circle(ctx, 12, 12, 4));
    fill(ctx, () => circle(ctx, 12, 12, 1.7));
  },

  waveform(ctx) {
    const bars = [
      [3.2, 7.5], [6.8, 12.5], [10.4, 17], [14, 9.5], [17.6, 15], [21.2, 6],
    ];
    for (const [x, height] of bars) {
      fill(ctx, () => roundRect(ctx, x - 1.1, 12 - height / 2, 2.2, height, 1.1));
    }
  },

  play(ctx) {
    stroke(ctx, 1.6, () => roundRect(ctx, 2.8, 2.8, 18.4, 18.4, 5));
    fill(ctx, () => {
      ctx.moveTo(9.8, 7.8);
      ctx.lineTo(17, 12);
      ctx.lineTo(9.8, 16.2);
      ctx.closePath();
    });
  },

  gallery(ctx) {
    stroke(ctx, 1.6, () => roundRect(ctx, 2.8, 4, 18.4, 16, 2.4));
    fill(ctx, () => circle(ctx, 8.4, 9, 1.7));
    stroke(ctx, 1.5, () => {
      ctx.moveTo(5, 17.4);
      ctx.lineTo(10.2, 11.4);
      ctx.lineTo(13.4, 14.8);
      ctx.lineTo(16, 12.2);
      ctx.lineTo(19.4, 17.4);
    });
  },

  reel(ctx) {
    stroke(ctx, 1.7, () => circle(ctx, 12, 12, 8.8));
    fill(ctx, () => circle(ctx, 12, 6.6, 1.9));
    fill(ctx, () => circle(ctx, 16.6, 14.6, 1.9));
    fill(ctx, () => circle(ctx, 7.4, 14.6, 1.9));
    fill(ctx, () => circle(ctx, 12, 12, 1.3));
  },

  subtitles(ctx) {
    stroke(ctx, 1.6, () => roundRect(ctx, 2.4, 5, 19.2, 14, 3));
    fill(ctx, () => roundRect(ctx, 6, 9.2, 8.4, 1.9, 0.95));
    fill(ctx, () => roundRect(ctx, 6, 13.2, 5, 1.9, 0.95));
    fill(ctx, () => roundRect(ctx, 12.4, 13.2, 5.6, 1.9, 0.95));
  },

  headphones(ctx) {
    stroke(ctx, 2, () => {
      ctx.arc(12, 13, 7.2, Math.PI, Math.PI * 2);
    });
    fill(ctx, () => roundRect(ctx, 3.2, 12.4, 4, 7.6, 1.8));
    fill(ctx, () => roundRect(ctx, 16.8, 12.4, 4, 7.6, 1.8));
  },
};

function drawGlyph(ctx, kind, size) {
  const draw = GLYPHS[kind] || GLYPHS.play;
  ctx.save();
  ctx.scale(size / 24, size / 24);
  draw(ctx);
  ctx.restore();
}

function makeTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

export function createLogoArt(size = 384) {
  const make = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  };
  const sharp = make(size, size);
  const small = make(64, 64);
  const blur = make(size, size);
  const art = {
    size,
    sharp,
    sharpCtx: sharp.getContext('2d', { willReadFrequently: true }),
    small,
    smallCtx: small.getContext('2d'),
    blur,
    blurCtx: blur.getContext('2d'),
  };
  art.sharpTexture = makeTexture(sharp);
  art.blurTexture = makeTexture(blur);
  return art;
}

// Draws a logo into the sharp mask, and a soft copy into the blur mask.
export function drawLogo(art, kind) {
  const { size, sharpCtx: ctx } = art;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const s = (size * 0.8) / 24;
  const offset = (size - 24 * s) / 2;
  ctx.setTransform(s, 0, 0, s, offset, offset);
  drawGlyph(ctx, kind, 24);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  art.smallCtx.clearRect(0, 0, 64, 64);
  art.smallCtx.drawImage(art.sharp, 0, 0, 64, 64);
  art.blurCtx.clearRect(0, 0, size, size);
  art.blurCtx.drawImage(art.small, 0, 0, size, size);

  art.sharpTexture.needsUpdate = true;
  art.blurTexture.needsUpdate = true;
}

// The mark itself as a cloud: every point inside the glyph, so the logo is
// made of points and not of a cut plate.
export function fillTargets(canvas, count) {
  const size = canvas.width;
  const data = canvas.getContext('2d').getImageData(0, 0, size, size).data;
  const inside = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] > 127) inside.push(y * size + x);
    }
  }

  const out = new Float32Array(count * 3);
  if (!inside.length) return out;
  const jitter = LOGO_HALF * 0.004;
  for (let i = 0; i < count; i++) {
    const idx = inside[Math.floor(Math.random() * inside.length)];
    const cx = idx % size;
    const cy = Math.floor(idx / size);
    out[i * 3] = ((cx + 0.5) / size * 2 - 1) * LOGO_HALF + (Math.random() - 0.5) * jitter;
    out[i * 3 + 1] = -((cy + 0.5) / size * 2 - 1) * LOGO_HALF + (Math.random() - 0.5) * jitter;
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.06;
  }
  return out;
}

export function disposeLogoArt(art) {
  art.sharpTexture.dispose();
  art.blurTexture.dispose();
}
