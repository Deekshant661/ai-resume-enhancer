// pdfjs-dist's legacy build references browser globals — `DOMMatrix`, `Path2D`,
// and `ImageData` — that do not exist in the Node/serverless runtime. Its own
// Node fallback only polyfills them when `@napi-rs/canvas` is installed;
// otherwise it warns and leaves them undefined, and a later reference throws
// `ReferenceError: DOMMatrix is not defined` (seen on Vercel, where the
// production runtime evaluates that reference — local dev does not).
//
// Text extraction never uses these globals functionally (they are undefined
// locally yet extraction works), so minimal, dependency-free stubs are enough
// to satisfy the references. This module MUST be imported before any pdfjs
// import so ES module evaluation runs it first.

// A minimal but functional 2D matrix — enough for any transform math pdfjs
// might touch on the text path, while staying dependency-free.
class DOMMatrixPolyfill {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;
  m11 = 1;
  m12 = 0;
  m13 = 0;
  m14 = 0;
  m21 = 0;
  m22 = 1;
  m23 = 0;
  m24 = 0;
  m31 = 0;
  m32 = 0;
  m33 = 1;
  m34 = 0;
  m41 = 0;
  m42 = 0;
  m43 = 0;
  m44 = 1;
  is2D = true;
  isIdentity = true;

  constructor(init?: number[] | string) {
    if (Array.isArray(init) && init.length >= 6) {
      this.setValues(init[0], init[1], init[2], init[3], init[4], init[5]);
    }
  }

  private setValues(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ) {
    this.a = this.m11 = a;
    this.b = this.m12 = b;
    this.c = this.m21 = c;
    this.d = this.m22 = d;
    this.e = this.m41 = e;
    this.f = this.m42 = f;
    this.isIdentity =
      a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0;
  }

  multiply(other: DOMMatrixPolyfill): DOMMatrixPolyfill {
    return new DOMMatrixPolyfill([
      this.a * other.a + this.c * other.b,
      this.b * other.a + this.d * other.b,
      this.a * other.c + this.c * other.d,
      this.b * other.c + this.d * other.d,
      this.a * other.e + this.c * other.f + this.e,
      this.b * other.e + this.d * other.f + this.f,
    ]);
  }

  translate(tx = 0, ty = 0): DOMMatrixPolyfill {
    return this.multiply(new DOMMatrixPolyfill([1, 0, 0, 1, tx, ty]));
  }

  scale(sx = 1, sy = sx): DOMMatrixPolyfill {
    return this.multiply(new DOMMatrixPolyfill([sx, 0, 0, sy, 0, 0]));
  }

  transformPoint(point?: { x?: number; y?: number }) {
    const x = point?.x ?? 0;
    const y = point?.y ?? 0;
    return {
      x: this.a * x + this.c * y + this.e,
      y: this.b * x + this.d * y + this.f,
    };
  }
}

// Rendering-only globals — never exercised on the text-extraction path, so
// empty stubs simply satisfy the references.
class Path2DPolyfill {}
class ImageDataPolyfill {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  constructor(width = 0, height = 0) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(Math.max(0, width * height * 4));
  }
}

const g = globalThis as Record<string, unknown>;
if (typeof g.DOMMatrix === "undefined") g.DOMMatrix = DOMMatrixPolyfill;
if (typeof g.Path2D === "undefined") g.Path2D = Path2DPolyfill;
if (typeof g.ImageData === "undefined") g.ImageData = ImageDataPolyfill;

export {};
