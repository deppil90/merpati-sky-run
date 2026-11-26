// Merpati Sky Run — the dove jet, drawn from behind and above.
// One canvas path set, rolled by the bank angle: the aircraft the player
// watches the whole flight, so it has to look built, not sketched.

const BODY = '#e9eef2';
const BODY_SHADE = '#b9c4cc';
const STRIPE = '#1f8a70';
const CANOPY = '#7fc4e8';
const CANOPY_DARK = '#2c5f92';
const OUTLINE = '#22303a';
const GLOW = '#ffb347';

/** Draw the aircraft at (cx, cy), rolled by `roll` radians, at `scale`. */
export function drawPlane(ctx, cx, cy, roll, scale, throttle, flicker) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Engine glow first, so the body draws over its root.
  const glow = 10 + throttle * 22 + flicker * 5;
  const grad = ctx.createRadialGradient(0, 26, 2, 0, 26, glow);
  grad.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
  grad.addColorStop(0.5, 'rgba(255, 140, 50, 0.55)');
  grad.addColorStop(1, 'rgba(255, 140, 50, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 26, glow, 0, Math.PI * 2);
  ctx.fill();

  // Swept wings.
  ctx.fillStyle = BODY_SHADE;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, 2);
  ctx.lineTo(-64, 26);
  ctx.lineTo(-58, 32);
  ctx.lineTo(-4, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, 2);
  ctx.lineTo(64, 26);
  ctx.lineTo(58, 32);
  ctx.lineTo(4, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tailplane.
  ctx.fillStyle = BODY_SHADE;
  ctx.beginPath();
  ctx.moveTo(-4, 20);
  ctx.lineTo(-26, 34);
  ctx.lineTo(-22, 38);
  ctx.lineTo(0, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4, 20);
  ctx.lineTo(26, 34);
  ctx.lineTo(22, 38);
  ctx.lineTo(0, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail fin.
  ctx.fillStyle = STRIPE;
  ctx.beginPath();
  ctx.moveTo(-3, 18);
  ctx.lineTo(-7, -2);
  ctx.lineTo(-1, -6);
  ctx.lineTo(3, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fuselage: a tapered body with a teal dove stripe.
  ctx.fillStyle = BODY;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(7, -18, 6, 4);
  ctx.quadraticCurveTo(5, 20, 0, 26);
  ctx.quadraticCurveTo(-5, 20, -6, 4);
  ctx.quadraticCurveTo(-7, -18, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = STRIPE;
  ctx.beginPath();
  ctx.moveTo(-5.4, -6);
  ctx.quadraticCurveTo(0, -2, 5.4, -6);
  ctx.lineTo(5.8, 2);
  ctx.quadraticCurveTo(0, 6, -5.8, 2);
  ctx.closePath();
  ctx.fill();

  // Canopy.
  ctx.fillStyle = CANOPY;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(4.4, -20, 3.4, -10);
  ctx.quadraticCurveTo(0, -7, -3.4, -10);
  ctx.quadraticCurveTo(-4.4, -20, 0, -30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CANOPY_DARK;
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.quadraticCurveTo(2.6, -20, 2, -13);
  ctx.quadraticCurveTo(0, -11, -2, -13);
  ctx.quadraticCurveTo(-2.6, -20, 0, -28);
  ctx.closePath();
  ctx.fill();

  // Engine nozzles.
  ctx.fillStyle = '#39424b';
  ctx.beginPath();
  ctx.arc(-4, 24, 2.6, 0, Math.PI * 2);
  ctx.arc(4, 24, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Wingtip lights: red left, green right.
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(-60, 28, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#54e07a';
  ctx.beginPath();
  ctx.arc(60, 28, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** The aircraft's soft shadow on the ground below it. */
export function drawShadow(ctx, cx, cy, width, alpha) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(0.4, alpha));
  ctx.fillStyle = '#10202e';
  ctx.beginPath();
  ctx.ellipse(cx, cy, width, width * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A small glowing ring marker, for the next-ring indicator. */
export function drawRingMarker(ctx, x, y, radius, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
