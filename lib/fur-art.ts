// The editor's signature visual: an original 2D ape drawn entirely in code,
// recolored exactly from the visitor's three-digit fur code. No images, no
// WebGL — plain canvas 2D, so it also runs on phones that fail on 3D editors.
// All coordinates are normalized to the unit square and scaled by the canvas
// size, so one drawing serves the 98px preview tile and the 512/1024 exports.

export type Pose = "idle" | "wave" | "chest-beat";
export type Face = "neutral" | "talking" | "grin";
export type Wear = "none" | "propeller-hat" | "banana-chain";
export type Scene = "plain-light" | "studio" | "rays";

export type FurLook = {
  pose: Pose;
  face: Face;
  wear: Wear;
  scene: Scene;
};

export const DEFAULT_LOOK: FurLook = {
  pose: "idle",
  face: "neutral",
  wear: "none",
  scene: "plain-light",
};

export const FUR_CODE_PATTERN = /^[0-9]{3}$/;

/** A fur code is the color: each digit repeats as a hex pair. 049 -> #004499. */
export function furCodeToHex(code: string): string | null {
  if (!FUR_CODE_PATTERN.test(code)) return null;
  const [a, b, c] = code.split("");
  return `#${a}${a}${b}${b}${c}${c}`;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const n = parseInt(full.slice(0, 6).padEnd(6, "0"), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const part = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** amt < 0 darkens toward black, amt > 0 lightens toward white. */
export function shade(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const target = amt < 0 ? 0 : 255;
  const t = Math.abs(amt);
  return rgbToHex(r + (target - r) * t, g + (target - g) * t, b + (target - b) * t);
}

function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const PLACEHOLDER_FUR = "#8d867d";

type Ctx = CanvasRenderingContext2D;

/** Draw the full composed picture at `size` pixels, square. */
export function drawApe(ctx: Ctx, size: number, furCode: string | null, look: FurLook): void {
  const S = size;
  const u = (v: number) => v * S;
  const fur = furCode ? furCodeToHex(furCode) ?? PLACEHOLDER_FUR : PLACEHOLDER_FUR;
  const dark = shade(fur, -0.26);
  const outline = shade(fur, -0.52);
  const light = shade(fur, 0.24);
  const cream = "#f8efe3";
  const lineW = u(0.011);

  const stroke = (color: string = outline, w: number = lineW) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  };

  const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, doStroke = false) => {
    ctx.beginPath();
    ctx.ellipse(u(cx), u(cy), u(rx), u(ry), 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (doStroke) stroke();
  };

  const capsule = (x1: number, y1: number, x2: number, y2: number, w: number, color: string) => {
    ctx.beginPath();
    ctx.lineCap = "round";
    ctx.lineWidth = u(w);
    ctx.strokeStyle = color;
    ctx.moveTo(u(x1), u(y1));
    ctx.lineTo(u(x2), u(y2));
    ctx.stroke();
    ctx.lineCap = "butt";
  };

  const rrect = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    ctx.beginPath();
    const x0 = u(x);
    const y0 = u(y);
    const ww = u(w);
    const hh = u(h);
    const rr = Math.min(u(r), ww / 2, hh / 2);
    ctx.moveTo(x0 + rr, y0);
    ctx.arcTo(x0 + ww, y0, x0 + ww, y0 + hh, rr);
    ctx.arcTo(x0 + ww, y0 + hh, x0, y0 + hh, rr);
    ctx.arcTo(x0, y0 + hh, x0, y0, rr);
    ctx.arcTo(x0, y0, x0 + ww, y0, rr);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const skin = "#57493f";
  const skinLight = "#6e5c4e";
  const skinDark = "#3c2f26";
  const ink = "#20140c";

  ctx.clearRect(0, 0, S, S);
  drawScene(ctx, S, look.scene, cream);

  // Ground shadow
  const shadowAlpha = look.scene === "plain-light" ? 0.1 : 0.3;
  ellipse(0.5, 0.975, 0.3, 0.032, `rgba(0,0,0,${shadowAlpha})`);

  // Feet (knuckle-walk stance, grounded at the bottom edge)
  ellipse(0.385, 0.965, 0.072, 0.03, skinDark, true);
  ellipse(0.615, 0.965, 0.072, 0.03, skinDark, true);

  // Neck
  ctx.fillStyle = fur;
  ctx.fillRect(u(0.5 - 0.085), u(0.44), u(0.17), u(0.13));

  // Torso: broad shoulders, rounded bottom
  ctx.beginPath();
  ctx.moveTo(u(0.265), u(0.555));
  ctx.quadraticCurveTo(u(0.28), u(0.5), u(0.36), u(0.505));
  ctx.quadraticCurveTo(u(0.44), u(0.515), u(0.5), u(0.512));
  ctx.quadraticCurveTo(u(0.56), u(0.515), u(0.64), u(0.505));
  ctx.quadraticCurveTo(u(0.72), u(0.5), u(0.735), u(0.555));
  ctx.quadraticCurveTo(u(0.745), u(0.78), u(0.7), u(0.94));
  ctx.quadraticCurveTo(u(0.6), u(0.985), u(0.5), u(0.985));
  ctx.quadraticCurveTo(u(0.4), u(0.985), u(0.3), u(0.94));
  ctx.quadraticCurveTo(u(0.255), u(0.78), u(0.265), u(0.555));
  ctx.closePath();
  ctx.fillStyle = fur;
  ctx.fill();
  stroke();

  // Belly patch (lighter fur — keeps the coat readable under wear)
  ellipse(0.5, 0.775, 0.122, 0.15, light);

  // Arms per pose
  if (look.pose === "wave") {
    // Left arm hangs; right arm raised with an open hand (kept inside the crop circle)
    capsule(0.3, 0.575, 0.23, 0.875, 0.09, fur);
    capsule(0.715, 0.575, 0.79, 0.42, 0.092, fur);
    capsule(0.79, 0.42, 0.808, 0.29, 0.085, fur);
    ellipse(0.23, 0.89, 0.048, 0.046, skinDark, true);
    // open palm + fingers
    ellipse(0.812, 0.262, 0.043, 0.04, skinDark, true);
    const fingers: [number, number, number, number][] = [
      [0.778, 0.25, 0.756, 0.2],
      [0.8, 0.235, 0.792, 0.172],
      [0.826, 0.234, 0.834, 0.17],
      [0.846, 0.252, 0.872, 0.208],
    ];
    for (const [x1, y1, x2, y2] of fingers) capsule(x1, y1, x2, y2, 0.028, skinDark);
  } else if (look.pose === "chest-beat") {
    capsule(0.3, 0.575, 0.185, 0.66, 0.092, fur);
    capsule(0.7, 0.575, 0.815, 0.66, 0.092, fur);
    ellipse(0.398, 0.662, 0.055, 0.052, skinDark, true);
    ellipse(0.602, 0.662, 0.055, 0.052, skinDark, true);
    ellipse(0.818, 0.672, 0.048, 0.046, skinDark, true);
    ellipse(0.182, 0.672, 0.048, 0.046, skinDark, true);
  } else {
    capsule(0.3, 0.575, 0.235, 0.875, 0.09, fur);
    capsule(0.7, 0.575, 0.765, 0.875, 0.09, fur);
    ellipse(0.232, 0.892, 0.048, 0.046, skinDark, true);
    ellipse(0.768, 0.892, 0.048, 0.046, skinDark, true);
  }

  // Head
  ellipse(0.5, 0.335, 0.178, 0.188, fur, true);
  // ears
  ellipse(0.322, 0.35, 0.038, 0.042, dark, true);
  ellipse(0.678, 0.35, 0.038, 0.042, dark, true);
  // brow ridge
  rrect(0.39, 0.262, 0.22, 0.032, 0.014, dark);

  // Face plate
  ellipse(0.5, 0.362, 0.128, 0.126, skin, true);
  // muzzle
  ellipse(0.5, 0.418, 0.098, 0.075, skinLight, true);

  // Eyes
  for (const side of [-1, 1]) {
    const ex = 0.5 + side * 0.052;
    ellipse(ex, 0.318, 0.034, 0.032, shade(skin, -0.22));
    const browY = look.face === "grin" ? 0.268 : look.face === "talking" ? 0.274 : 0.281;
    ctx.beginPath();
    ctx.strokeStyle = fur === "#000000" ? "#2b2b2b" : outline;
    ctx.lineWidth = u(0.02);
    ctx.lineCap = "round";
    ctx.moveTo(u(ex - 0.03), u(browY + (look.face === "neutral" ? 0.008 * side : 0)));
    ctx.lineTo(u(ex + 0.03), u(browY - (look.face === "neutral" ? 0.008 * side : 0)));
    ctx.stroke();
    ctx.lineCap = "butt";
    // sclera + pupil
    ellipse(ex, 0.318, 0.02, 0.0165, cream);
    ellipse(ex + side * 0.004, 0.32, 0.0105, 0.0105, ink);
    ellipse(ex + side * 0.0 + 0.006, 0.3145, 0.004, 0.004, "#ffffff");
  }

  // Nostrils
  ellipse(0.5 - 0.024, 0.388, 0.009, 0.013, skinDark);
  ellipse(0.5 + 0.024, 0.388, 0.009, 0.013, skinDark);

  // Mouth per face
  if (look.face === "talking") {
    ctx.beginPath();
    ctx.ellipse(u(0.5), u(0.445), u(0.03), u(0.024), 0, 0, Math.PI * 2);
    ctx.fillStyle = ink;
    ctx.fill();
    stroke(skinDark, lineW * 0.8);
    ctx.beginPath();
    ctx.ellipse(u(0.5), u(0.457), u(0.016), u(0.008), 0, 0, Math.PI);
    ctx.fillStyle = "#8a5a4a";
    ctx.fill();
  } else if (look.face === "grin") {
    ctx.beginPath();
    ctx.moveTo(u(0.44), u(0.438));
    ctx.quadraticCurveTo(u(0.5), u(0.478), u(0.56), u(0.438));
    ctx.quadraticCurveTo(u(0.5), u(0.452), u(0.44), u(0.438));
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    // teeth band
    rrect(0.452, 0.436, 0.096, 0.017, 0.006, cream);
    ctx.beginPath();
    ctx.strokeStyle = shade(cream, -0.35);
    ctx.lineWidth = u(0.003);
    ctx.moveTo(u(0.484), u(0.437));
    ctx.lineTo(u(0.484), u(0.452));
    ctx.moveTo(u(0.516), u(0.437));
    ctx.lineTo(u(0.516), u(0.452));
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.strokeStyle = skinDark;
    ctx.lineWidth = u(0.009);
    ctx.lineCap = "round";
    ctx.moveTo(u(0.462), u(0.443));
    ctx.quadraticCurveTo(u(0.5), u(0.455), u(0.538), u(0.443));
    ctx.stroke();
    ctx.lineCap = "butt";
  }

  // Wear layers on top
  if (look.wear === "propeller-hat") {
    const amber = "#e9a23b";
    const amberDark = "#b97a1e";
    const amberLight = "#ffd063";
    ctx.beginPath();
    ctx.ellipse(u(0.5), u(0.212), u(0.152), u(0.068), 0, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = amber;
    ctx.fill();
    stroke(shade(amber, -0.45), lineW);
    rrect(0.348, 0.212, 0.304, 0.02, 0.008, amberDark);
    ctx.fillStyle = amberDark;
    ctx.fillRect(u(0.496), u(0.148), u(0.008), u(0.036));
    for (const angle of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      ctx.save();
      ctx.translate(u(0.5), u(0.138));
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, u(0.082), u(0.016), 0, 0, Math.PI * 2);
      ctx.fillStyle = amberLight;
      ctx.fill();
      stroke(shade(amber, -0.45), lineW * 0.8);
      ctx.restore();
    }
    ellipse(0.5, 0.138, 0.013, 0.013, amberDark);
  } else if (look.wear === "banana-chain") {
    ctx.beginPath();
    ctx.strokeStyle = "#3d2c1e";
    ctx.lineWidth = u(0.007);
    ctx.moveTo(u(0.37), u(0.60));
    ctx.quadraticCurveTo(u(0.5), u(0.7), u(0.63), u(0.60));
    ctx.stroke();
    const count = 5;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const bx = 0.37 + 0.26 * t;
      // quadratic bezier y for control (0.5, 0.70)
      const by = (1 - t) * (1 - t) * 0.6 + 2 * (1 - t) * t * 0.7 + t * t * 0.6;
      ctx.save();
      ctx.translate(u(bx), u(by + 0.018));
      ctx.rotate((t - 0.5) * 0.9);
      ctx.beginPath();
      ctx.arc(0, 0, u(0.022), Math.PI * 0.15, Math.PI * 0.85);
      ctx.arc(0, -u(0.008), u(0.016), Math.PI * 0.8, Math.PI * 0.2, true);
      ctx.closePath();
      ctx.fillStyle = "#ffd23e";
      ctx.fill();
      stroke("#8a6a1f", lineW * 0.7);
      ctx.beginPath();
      ctx.arc(0, u(0.02), u(0.005), 0, Math.PI * 2);
      ctx.fillStyle = "#6b4d12";
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawScene(ctx: Ctx, S: number, scene: Scene, cream: string): void {
  if (scene === "plain-light") {
    ctx.fillStyle = "#f4ecdd";
    ctx.fillRect(0, 0, S, S);
    return;
  }
  if (scene === "studio") {
    ctx.fillStyle = "#2a1d14";
    ctx.fillRect(0, 0, S, S);
    const glow = ctx.createRadialGradient(S * 0.5, S * 0.42, S * 0.05, S * 0.5, S * 0.42, S * 0.62);
    glow.addColorStop(0, "rgba(233,162,59,0.30)");
    glow.addColorStop(1, "rgba(233,162,59,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(0, S * 0.87, S, S * 0.13);
    return;
  }
  // rays
  ctx.fillStyle = "#33241a";
  ctx.fillRect(0, 0, S, S);
  const glow = ctx.createRadialGradient(S * 0.5, S * 0.32, S * 0.04, S * 0.5, S * 0.32, S * 0.7);
  glow.addColorStop(0, "rgba(233,162,59,0.28)");
  glow.addColorStop(1, "rgba(233,162,59,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, S, S);
  const cx = S * 0.5;
  const cy = S * 0.3;
  const reach = S * 1.6;
  for (let i = 0; i < 12; i++) {
    if (i % 2 !== 0) continue;
    const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const spread = Math.PI / 36;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle - spread) * reach, cy + Math.sin(angle - spread) * reach);
    ctx.lineTo(cx + Math.cos(angle + spread) * reach, cy + Math.sin(angle + spread) * reach);
    ctx.closePath();
    ctx.fillStyle = withAlpha(cream, 0.055);
    ctx.fill();
  }
}
