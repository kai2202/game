function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        if (/^https?:/i.test(src)) {
            img.crossOrigin = 'anonymous';
        }
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

function getCornerAverage(data, width, height, sampleSize = 10) {
    const points = [
        [0, 0],
        [width - sampleSize, 0],
        [0, height - sampleSize],
        [width - sampleSize, height - sampleSize]
    ];

    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;

    for (const [startX, startY] of points) {
        for (let y = Math.max(0, startY); y < Math.min(height, startY + sampleSize); y++) {
            for (let x = Math.max(0, startX); x < Math.min(width, startX + sampleSize); x++) {
                const i = (y * width + x) * 4;
                const a = data[i + 3];
                if (a < 8) continue;
                r += data[i];
                g += data[i + 1];
                b += data[i + 2];
                count++;
            }
        }
    }

    if (count === 0) {
        return { r: 255, g: 255, b: 255 };
    }

    return {
        r: r / count,
        g: g / count,
        b: b / count
    };
}

function colorDistanceSq(r1, g1, b1, r2, g2, b2) {
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    return dr * dr + dg * dg + db * db;
}

function hasTransparentPixels(data) {
    for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 250) return true;
    }
    return false;
}

function findLargestComponent(mask, width, height) {
    const visited = new Uint8Array(mask.length);
    let best = null;

    for (let i = 0; i < mask.length; i++) {
        if (!mask[i] || visited[i]) continue;

        const stack = [i];
        visited[i] = 1;
        let area = 0;
        let minX = width;
        let minY = height;
        let maxX = 0;
        let maxY = 0;

        while (stack.length) {
            const idx = stack.pop();
            const x = idx % width;
            const y = (idx / width) | 0;

            area++;
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;

            const neighbors = [idx - 1, idx + 1, idx - width, idx + width];
            for (const n of neighbors) {
                if (n < 0 || n >= mask.length) continue;
                const nx = n % width;
                if ((n === idx - 1 || n === idx + 1) && Math.abs(nx - x) !== 1) continue;
                if (!mask[n] || visited[n]) continue;
                visited[n] = 1;
                stack.push(n);
            }
        }

        if (!best || area > best.area) {
            best = { area, minX, minY, maxX, maxY };
        }
    }

    return best;
}

export async function autoCropAvatar(src) {
    const original = await loadImage(src);

    const detectMax = 512;
    const detectScale = Math.min(1, detectMax / Math.max(original.width, original.height));
    const detectW = Math.max(1, Math.round(original.width * detectScale));
    const detectH = Math.max(1, Math.round(original.height * detectScale));

    const detectCanvas = document.createElement('canvas');
    detectCanvas.width = detectW;
    detectCanvas.height = detectH;
    const detectCtx = detectCanvas.getContext('2d', { willReadFrequently: true });
    detectCtx.drawImage(original, 0, 0, detectW, detectH);

    let imageData;
    try {
        imageData = detectCtx.getImageData(0, 0, detectW, detectH);
    } catch {
        return {
            src,
            removedBackground: false,
            reason: 'cors'
        };
    }

    const data = imageData.data;
    const bg = getCornerAverage(data, detectW, detectH, 12);
    const alphaThreshold = 20;
    const colorThresholdSq = 42 * 42;
    const isAlphaImage = hasTransparentPixels(data);

    const mask = new Uint8Array(detectW * detectH);

    for (let y = 0; y < detectH; y++) {
        for (let x = 0; x < detectW; x++) {
            const i = (y * detectW + x) * 4;
            const a = data[i + 3];
            if (a <= alphaThreshold) continue;

            if (isAlphaImage) {
                // PNG trong suốt: ưu tiên lấy toàn bộ phần opaque để không mất chi tiết áo/trắng.
                mask[y * detectW + x] = 1;
                continue;
            }

            const distSq = colorDistanceSq(data[i], data[i + 1], data[i + 2], bg.r, bg.g, bg.b);
            if (distSq > colorThresholdSq) {
                mask[y * detectW + x] = 1;
            }
        }
    }

    const component = findLargestComponent(mask, detectW, detectH);
    if (!component || component.area < detectW * detectH * 0.005) {
        return {
            src,
            removedBackground: false,
            reason: 'no-foreground'
        };
    }

    const pad = 6;
    const minX = Math.max(0, component.minX - pad);
    const minY = Math.max(0, component.minY - pad);
    const maxX = Math.min(detectW - 1, component.maxX + pad);
    const maxY = Math.min(detectH - 1, component.maxY + pad);

    const scaleBack = 1 / detectScale;
    const cropX = Math.max(0, Math.floor(minX * scaleBack));
    const cropY = Math.max(0, Math.floor(minY * scaleBack));
    const cropW = Math.min(original.width - cropX, Math.ceil((maxX - minX + 1) * scaleBack));
    const cropH = Math.min(original.height - cropY, Math.ceil((maxY - minY + 1) * scaleBack));

    if (cropW < 4 || cropH < 4) {
        return {
            src,
            removedBackground: false,
            reason: 'invalid-crop'
        };
    }

    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = cropW;
    outputCanvas.height = cropH;
    const outputCtx = outputCanvas.getContext('2d', { willReadFrequently: true });
    outputCtx.drawImage(original, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    // Ảnh đã có alpha thì chỉ cần crop; ảnh nền đặc thì xóa nền theo mask đã detect.
    if (!isAlphaImage) {
        const outData = outputCtx.getImageData(0, 0, cropW, cropH);
        const outPixels = outData.data;
        const nearBgThresholdSq = 34 * 34;

        for (let y = 0; y < cropH; y++) {
            for (let x = 0; x < cropW; x++) {
                const originalX = cropX + x;
                const originalY = cropY + y;
                const detectX = Math.min(detectW - 1, Math.max(0, Math.floor(originalX * detectScale)));
                const detectY = Math.min(detectH - 1, Math.max(0, Math.floor(originalY * detectScale)));
                const isForeground = mask[detectY * detectW + detectX] === 1;
                const idx = (y * cropW + x) * 4;

                const distSq = colorDistanceSq(
                    outPixels[idx],
                    outPixels[idx + 1],
                    outPixels[idx + 2],
                    bg.r,
                    bg.g,
                    bg.b
                );

                const nearBackgroundColor = distSq < nearBgThresholdSq;

                if (!isForeground || nearBackgroundColor) {
                    outPixels[idx + 3] = 0;
                } else {
                    // Hard edge: foreground luôn opaque để tránh viền mờ.
                    outPixels[idx + 3] = 255;
                }
            }
        }

        outputCtx.putImageData(outData, 0, 0);
    }

    return {
        src: outputCanvas.toDataURL('image/png'),
        removedBackground: true,
        reason: isAlphaImage ? 'alpha' : 'color'
    };
}
