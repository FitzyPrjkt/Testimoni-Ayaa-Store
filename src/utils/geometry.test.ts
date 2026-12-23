import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TEMPLATE_CONFIG,
  clamp,
  computeOverlayDrawRect,
  computeScreenshotDrawRect,
  formatFileSize,
  formatProofFilename,
  getCutoutPixelRect,
  isSupportedImageFile,
} from './geometry';

test('isSupportedImageFile accepts JPG, JPEG, PNG, and WEBP only', () => {
  assert.equal(isSupportedImageFile({ name: 'chat.jpg', type: 'image/jpeg' }), true);
  assert.equal(isSupportedImageFile({ name: 'chat.JPEG', type: '' }), true);
  assert.equal(isSupportedImageFile({ name: 'proof.png', type: 'image/png' }), true);
  assert.equal(isSupportedImageFile({ name: 'ss.webp', type: 'image/webp' }), true);
  assert.equal(isSupportedImageFile({ name: 'doc.pdf', type: 'application/pdf' }), false);
  assert.equal(isSupportedImageFile({ name: 'anim.gif', type: 'image/gif' }), false);
});

test('getCutoutPixelRect produces exact default Ayaa Store cutout bounds', () => {
  const rect = getCutoutPixelRect(DEFAULT_TEMPLATE_CONFIG.cutout, 900, 1600);
  assert.equal(rect.x, 193);
  assert.equal(rect.y, 199);
  assert.equal(rect.width, 545);
  assert.equal(rect.height, 1094);
});

test('computeScreenshotDrawRect preserves aspect ratio in contain and cover modes', () => {
  const cutout = { x: 193, y: 199, width: 545, height: 1094 };
  // Sample chat image: 807x1600 (slightly wider than cutout ratio)
  const contained = computeScreenshotDrawRect(807, 1600, cutout, 'contain', 1, 0, 0);
  assert.ok(contained.width <= cutout.width + 0.01);
  assert.ok(contained.height <= cutout.height + 0.01);
  assert.ok(Math.abs(contained.height / contained.width - 1600 / 807) < 0.001);

  const covered = computeScreenshotDrawRect(807, 1600, cutout, 'cover', 1, 0, 0);
  assert.ok(covered.width >= cutout.width - 0.01);
  assert.ok(covered.height >= cutout.height - 0.01);
  assert.ok(Math.abs(covered.height / covered.width - 1600 / 807) < 0.001);
});

test('computeScreenshotDrawRect applies zoom and clamped offsets centered on cutout', () => {
  const cutout = { x: 100, y: 200, width: 400, height: 800 };
  const rect = computeScreenshotDrawRect(400, 800, cutout, 'contain', 1.5, 5, -5);
  assert.equal(rect.width, 600);
  assert.equal(rect.height, 1200);
  // Offset clamped to [-1, 1] -> shift by +/- 50% of cutout dimension
  assert.equal(rect.x, 100 + (400 - 600) / 2 + 200);
  assert.equal(rect.y, 200 + (800 - 1200) / 2 - 400);
});

test('computeOverlayDrawRect preserves 1:1 watermark aspect ratio and centers accurately', () => {
  const cutout = { x: 193, y: 199, width: 545, height: 1094 };
  const wmRect = computeOverlayDrawRect(
    1600,
    1600,
    DEFAULT_TEMPLATE_CONFIG.watermark,
    cutout,
    900,
    1600
  );
  assert.ok(Math.abs(wmRect.width - wmRect.height) < 0.001);
  const cx = wmRect.x + wmRect.width / 2;
  const cy = wmRect.y + wmRect.height / 2;
  assert.ok(Math.abs(cx - DEFAULT_TEMPLATE_CONFIG.watermark.x * 900) < 0.01);
  assert.ok(Math.abs(cy - DEFAULT_TEMPLATE_CONFIG.watermark.y * 1600) < 0.01);
});

test('formatProofFilename produces sequential padded names', () => {
  assert.equal(formatProofFilename(1, 'png'), 'Ayaa-Proof-001.png');
  assert.equal(formatProofFilename(12, 'png'), 'Ayaa-Proof-012.png');
  assert.equal(formatProofFilename(105, 'jpeg'), 'Ayaa-Proof-105.jpg');
});

test('clamp and formatFileSize handle boundary inputs cleanly', () => {
  assert.equal(clamp(NaN, 0, 10), 0);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(25, 0, 10), 10);
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(1572864), '1.50 MB');
});
