/** Apply a filter in-place to the buffer data. */
export function applyFilterToBuffer(fb, opts) {
    const amount = opts.amount ?? 1;
    switch (opts.type) {
        case 'grayscale':
            filterGrayscale(fb);
            break;
        case 'sepia':
            filterSepia(fb);
            break;
        case 'invert':
            filterInvert(fb);
            break;
        case 'brightness':
            filterBrightness(fb, amount);
            break;
        case 'contrast':
            filterContrast(fb, amount);
            break;
        case 'saturation':
            filterSaturation(fb, amount);
            break;
        case 'hue-rotate':
            filterHueRotate(fb, amount);
            break;
        case 'blur':
            filterBoxBlur(fb, Math.max(1, Math.round(amount)));
            break;
        case 'sharpen':
            filterSharpen(fb);
            break;
        case 'vignette':
            filterVignette(fb, amount);
            break;
    }
}
function filterGrayscale(fb) {
    for (let i = 0; i < fb.data.length; i += 4) {
        const g = Math.round(0.299 * fb.data[i] + 0.587 * fb.data[i + 1] + 0.114 * fb.data[i + 2]);
        fb.data[i] = fb.data[i + 1] = fb.data[i + 2] = g;
    }
}
function filterSepia(fb) {
    for (let i = 0; i < fb.data.length; i += 4) {
        const r = fb.data[i], g = fb.data[i + 1], b = fb.data[i + 2];
        fb.data[i] = Math.min(255, Math.round(0.393 * r + 0.769 * g + 0.189 * b));
        fb.data[i + 1] = Math.min(255, Math.round(0.349 * r + 0.686 * g + 0.168 * b));
        fb.data[i + 2] = Math.min(255, Math.round(0.272 * r + 0.534 * g + 0.131 * b));
    }
}
function filterInvert(fb) {
    for (let i = 0; i < fb.data.length; i += 4) {
        fb.data[i] = 255 - fb.data[i];
        fb.data[i + 1] = 255 - fb.data[i + 1];
        fb.data[i + 2] = 255 - fb.data[i + 2];
    }
}
function filterBrightness(fb, amount) {
    for (let i = 0; i < fb.data.length; i += 4) {
        fb.data[i] = Math.min(255, Math.max(0, Math.round(fb.data[i] * amount)));
        fb.data[i + 1] = Math.min(255, Math.max(0, Math.round(fb.data[i + 1] * amount)));
        fb.data[i + 2] = Math.min(255, Math.max(0, Math.round(fb.data[i + 2] * amount)));
    }
}
function filterContrast(fb, amount) {
    const factor = (259 * (amount * 255 + 255)) / (255 * (259 - amount * 255));
    for (let i = 0; i < fb.data.length; i += 4) {
        fb.data[i] = Math.min(255, Math.max(0, Math.round(factor * (fb.data[i] - 128) + 128)));
        fb.data[i + 1] = Math.min(255, Math.max(0, Math.round(factor * (fb.data[i + 1] - 128) + 128)));
        fb.data[i + 2] = Math.min(255, Math.max(0, Math.round(factor * (fb.data[i + 2] - 128) + 128)));
    }
}
function filterSaturation(fb, amount) {
    for (let i = 0; i < fb.data.length; i += 4) {
        const gray = 0.299 * fb.data[i] + 0.587 * fb.data[i + 1] + 0.114 * fb.data[i + 2];
        fb.data[i] = Math.min(255, Math.max(0, Math.round(gray + amount * (fb.data[i] - gray))));
        fb.data[i + 1] = Math.min(255, Math.max(0, Math.round(gray + amount * (fb.data[i + 1] - gray))));
        fb.data[i + 2] = Math.min(255, Math.max(0, Math.round(gray + amount * (fb.data[i + 2] - gray))));
    }
}
function filterHueRotate(fb, degrees) {
    const rad = (degrees * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    // Hue rotation matrix (approximate, luminance-preserving)
    const m00 = 0.213 + cos * 0.787 - sin * 0.213;
    const m01 = 0.715 - cos * 0.715 - sin * 0.715;
    const m02 = 0.072 - cos * 0.072 + sin * 0.928;
    const m10 = 0.213 - cos * 0.213 + sin * 0.143;
    const m11 = 0.715 + cos * 0.285 + sin * 0.140;
    const m12 = 0.072 - cos * 0.072 - sin * 0.283;
    const m20 = 0.213 - cos * 0.213 - sin * 0.787;
    const m21 = 0.715 - cos * 0.715 + sin * 0.715;
    const m22 = 0.072 + cos * 0.928 + sin * 0.072;
    for (let i = 0; i < fb.data.length; i += 4) {
        const r = fb.data[i], g = fb.data[i + 1], b = fb.data[i + 2];
        fb.data[i] = Math.min(255, Math.max(0, Math.round(r * m00 + g * m01 + b * m02)));
        fb.data[i + 1] = Math.min(255, Math.max(0, Math.round(r * m10 + g * m11 + b * m12)));
        fb.data[i + 2] = Math.min(255, Math.max(0, Math.round(r * m20 + g * m21 + b * m22)));
    }
}
function filterBoxBlur(fb, radius) {
    const copy = new Uint8ClampedArray(fb.data);
    const size = radius * 2 + 1;
    const area = size * size;
    for (let y = 0; y < fb.height; y++) {
        for (let x = 0; x < fb.width; x++) {
            let r = 0, g = 0, b = 0, a = 0;
            for (let dy = -radius; dy <= radius; dy++) {
                for (let dx = -radius; dx <= radius; dx++) {
                    const sx = Math.max(0, Math.min(fb.width - 1, x + dx));
                    const sy = Math.max(0, Math.min(fb.height - 1, y + dy));
                    const si = (sy * fb.width + sx) * 4;
                    r += copy[si];
                    g += copy[si + 1];
                    b += copy[si + 2];
                    a += copy[si + 3];
                }
            }
            const di = (y * fb.width + x) * 4;
            fb.data[di] = Math.round(r / area);
            fb.data[di + 1] = Math.round(g / area);
            fb.data[di + 2] = Math.round(b / area);
            fb.data[di + 3] = Math.round(a / area);
        }
    }
}
function filterSharpen(fb) {
    const copy = new Uint8ClampedArray(fb.data);
    // 3x3 sharpen kernel: [0,-1,0,-1,5,-1,0,-1,0]
    const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
    for (let y = 1; y < fb.height - 1; y++) {
        for (let x = 1; x < fb.width - 1; x++) {
            let r = 0, g = 0, b = 0;
            let ki = 0;
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const si = ((y + dy) * fb.width + (x + dx)) * 4;
                    r += copy[si] * kernel[ki];
                    g += copy[si + 1] * kernel[ki];
                    b += copy[si + 2] * kernel[ki];
                    ki++;
                }
            }
            const di = (y * fb.width + x) * 4;
            fb.data[di] = Math.min(255, Math.max(0, Math.round(r)));
            fb.data[di + 1] = Math.min(255, Math.max(0, Math.round(g)));
            fb.data[di + 2] = Math.min(255, Math.max(0, Math.round(b)));
        }
    }
}
function filterVignette(fb, strength) {
    const cx = fb.width / 2, cy = fb.height / 2;
    const maxDist = Math.sqrt(cx * cx + cy * cy);
    for (let y = 0; y < fb.height; y++) {
        for (let x = 0; x < fb.width; x++) {
            const dx = x - cx, dy = y - cy;
            const dist = Math.sqrt(dx * dx + dy * dy) / maxDist;
            const factor = 1 - dist * dist * strength;
            const i = (y * fb.width + x) * 4;
            fb.data[i] = Math.round(fb.data[i] * Math.max(0, factor));
            fb.data[i + 1] = Math.round(fb.data[i + 1] * Math.max(0, factor));
            fb.data[i + 2] = Math.round(fb.data[i + 2] * Math.max(0, factor));
        }
    }
}
//# sourceMappingURL=filters.js.map