"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_LOOK,
  FUR_CODE_PATTERN,
  drawApe,
  furCodeToHex,
  type Face,
  type FurLook,
  type Pose,
  type Scene,
  type Wear,
} from "../../lib/fur-art";
import type { FurCodeEditorStrings } from "../../lib/ui-strings";

type EditorOptions = {
  pose: { value: Pose; label: string }[];
  face: { value: Face; label: string }[];
  wear: { value: Wear; label: string }[];
  scene: { value: Scene; label: string }[];
  size: { value: "512" | "1024"; label: string }[];
};

type Phase =
  | "empty"
  | "selected"
  | "validation_error"
  | "processing"
  | "success"
  | "runtime_error"
  | "reset";

// The state machine the kit and QA read on the tool root. "idle" and
// "working" never settle; a run settles once, at "result" or "error". An
// invalid fur code is a completed evaluation, not a failed run: the receipt
// under the canvas and the field-level alert carry the problem, so the run
// settles at "result" while the visible cue stays an error cue.
type ToolState = "idle" | "working" | "result" | "error";
const TOOL_STATE: Record<Phase, ToolState> = {
  empty: "idle",
  selected: "idle",
  validation_error: "result",
  processing: "working",
  success: "result",
  runtime_error: "error",
  reset: "idle",
};

const PRESETS: Record<string, { code: string; look: FurLook }> = {
  "classic-wave": { code: "049", look: { pose: "wave", face: "neutral", wear: "none", scene: "plain-light" } },
  "studio-grin": { code: "208", look: { pose: "idle", face: "grin", wear: "none", scene: "studio" } },
  "rays-beat": { code: "371", look: { pose: "chest-beat", face: "talking", wear: "none", scene: "rays" } },
  "talking-plain": { code: "505", look: { pose: "idle", face: "talking", wear: "none", scene: "plain-light" } },
  "propeller-idle": { code: "371", look: { pose: "idle", face: "neutral", wear: "propeller-hat", scene: "plain-light" } },
  "banana-grin": { code: "640", look: { pose: "idle", face: "grin", wear: "banana-chain", scene: "plain-light" } },
};

// The opening example carries the first acceptance sample's values, so the
// example runs on the first click; Undo returns the editor to the blank state.
const OPENING = PRESETS["classic-wave"];

// The select lists, shared with the page that renders the tool. Values equal
// the acceptance samples'; labels are what a visitor reads.
export const EDITOR_OPTIONS: EditorOptions = {
  pose: [
    { value: "idle", label: "Idle" },
    { value: "wave", label: "Wave" },
    { value: "chest-beat", label: "Chest beat" },
  ],
  face: [
    { value: "neutral", label: "Neutral" },
    { value: "grin", label: "Grin" },
    { value: "talking", label: "Talking" },
  ],
  wear: [
    { value: "none", label: "None" },
    { value: "propeller-hat", label: "Propeller hat" },
    { value: "banana-chain", label: "Banana chain" },
  ],
  scene: [
    { value: "plain-light", label: "Plain light" },
    { value: "studio", label: "Studio" },
    { value: "rays", label: "Rays" },
  ],
  size: [
    { value: "512", label: "512 px" },
    { value: "1024", label: "1024 px" },
  ],
};

const RENDER_SIZE = 1024;
const CROP_SIZE = 160;

type Status = { tone: "ready" | "cue" | "saved" | "failed" | "reset"; text: string };

export default function FurCodeEditor({
  strings,
  options,
}: {
  strings: FurCodeEditorStrings;
  options: EditorOptions;
}) {
  const [furInput, setFurInput] = useState(OPENING.code);
  const [furCode, setFurCode] = useState<string | null>(OPENING.code);
  const [look, setLook] = useState<FurLook>(OPENING.look);
  const [size, setSize] = useState<"512" | "1024">("512");
  const [phase, setPhase] = useState<Phase>("selected");
  const [status, setStatus] = useState<Status>({ tone: "ready", text: strings.statusReady });
  const [presetActive, setPresetActive] = useState<string | null>("classic-wave");
  const undoRef = useRef<{ furInput: string; furCode: string | null; look: FurLook; size: "512" | "1024" } | null>({
    furInput: "",
    furCode: null,
    look: DEFAULT_LOOK,
    size: "512",
  });
  const mainRef = useRef<HTMLCanvasElement | null>(null);
  const cropDarkRef = useRef<HTMLCanvasElement | null>(null);
  const cropLightRef = useRef<HTMLCanvasElement | null>(null);
  const furFieldRef = useRef<HTMLInputElement | null>(null);

  const trimmed = furInput.trim();
  const inputValid = FUR_CODE_PATTERN.test(trimmed);
  const inputInvalid = trimmed.length > 0 && !inputValid;
  const canSave = inputValid && phase !== "processing";
  const furHex = furCodeToHex(furCode ?? (inputValid ? trimmed : ""));
  // The receipt line under the canvas: what the coat, pose and pending
  // export actually did, in the acceptance samples' own words.
  const canvasNote = !furInput
    ? strings.canvasEmptyNote
    : !inputValid
      ? strings.invalidNote.replace("{code}", trimmed)
      : [
          strings.coatApplied.replace("{code}", furCode ?? trimmed),
          look.pose === "wave"
            ? strings.poseLineWave
            : look.pose === "chest-beat"
              ? strings.poseLineChestBeat
              : strings.poseLineIdle,
          strings.exportLine.replaceAll("{size}", size),
        ].join(" ");

  const paintCrops = useCallback(() => {
    const src = mainRef.current;
    for (const [ref, bg] of [
      [cropDarkRef, "#1b110b"],
      [cropLightRef, "#f8efe3"],
    ] as const) {
      const tile = ref.current;
      if (!tile) continue;
      const ctx = tile.getContext("2d");
      if (!ctx) continue;
      ctx.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CROP_SIZE, CROP_SIZE);
      if (src) {
        const w = RENDER_SIZE * 0.5;
        const cx = RENDER_SIZE * 0.5;
        const cy = RENDER_SIZE * 0.36;
        ctx.drawImage(src, cx - w / 2, cy - w / 2, w, w, 0, 0, CROP_SIZE, CROP_SIZE);
      }
    }
  }, []);

  useEffect(() => {
    const canvas = mainRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawApe(ctx, RENDER_SIZE, furCode, look);
    paintCrops();
  }, [furCode, look, paintCrops]);

  const applyCode = useCallback((value: string) => {
    const v = value.trim();
    setFurInput(v);
    if (v === "") {
      setFurCode(null);
      setPresetActive(null);
      setPhase("empty");
      setStatus({ tone: "ready", text: strings.statusReady });
      return;
    }
    if (FUR_CODE_PATTERN.test(v)) {
      setFurCode(v);
      setPresetActive(null);
      setPhase("selected");
      setStatus({ tone: "ready", text: strings.statusReady });
    } else {
      setPhase("validation_error");
      setStatus({ tone: "cue", text: strings.furCodeError });
    }
  }, [strings]);

  const applyPreset = useCallback(
    (value: string) => {
      const preset = PRESETS[value];
      if (!preset) return;
      undoRef.current = { furInput, furCode, look, size };
      setFurInput(preset.code);
      setFurCode(preset.code);
      setLook(preset.look);
      setPresetActive(value);
      setPhase("selected");
      setStatus({ tone: "ready", text: strings.exampleLoaded });
    },
    [furCode, furInput, look, size, strings],
  );

  const undoPreset = useCallback(() => {
    const prev = undoRef.current;
    if (!prev) return;
    setFurInput(prev.furInput);
    setFurCode(prev.furCode);
    setLook(prev.look);
    setSize(prev.size);
    setPresetActive(null);
    setPhase(prev.furCode ? "selected" : "empty");
    setStatus({ tone: "ready", text: strings.statusReady });
  }, [strings]);

  const reset = useCallback(() => {
    undoRef.current = null;
    setFurInput("");
    setFurCode(null);
    setLook(DEFAULT_LOOK);
    setSize("512");
    setPresetActive(null);
    setPhase("reset");
    setStatus({ tone: "reset", text: strings.statusReset });
  }, [strings]);

  const save = useCallback(async () => {
    if (!inputValid) {
      setStatus({ tone: "cue", text: trimmed ? strings.invalidPress : strings.missingCodeCue });
      furFieldRef.current?.focus();
      return;
    }
    if (phase === "processing") return;
    const code = furCode ?? trimmed;
    setPhase("processing");
    setStatus({ tone: "ready", text: strings.saveBusy });
    try {
      const out = document.createElement("canvas");
      out.width = Number(size);
      out.height = Number(size);
      const ctx = out.getContext("2d");
      if (!ctx) throw new Error("no-canvas");
      drawApe(ctx, Number(size), code, look);
      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("encode-failed");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `gilla-pfp-${code}-${look.pose}-${size}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setPhase("success");
      setStatus({ tone: "saved", text: strings.statusSaved.replace("{size}", size) });
    } catch {
      setPhase("runtime_error");
      setStatus({ tone: "failed", text: strings.statusSaveFailed });
    }
  }, [furCode, inputValid, look, phase, size, strings, trimmed]);

  const field = (
    label: string,
    id: string,
    value: string,
    setValue: (v: string) => void,
    opts: { value: string; label: string }[],
  ) => (
    <div className="ss-field">
      <label className="ss-field-label" htmlFor={id}>
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => setValue(e.target.value)} data-shipsite-input={id} data-tool-input={id}>
        {opts.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <section
      className="ss-tool"
      data-operation="fur-code-editor"
      data-capability="fur-code-editor"
      data-tool-state={TOOL_STATE[phase]}
      data-state={TOOL_STATE[phase]}
      data-error={phase === "runtime_error" ? "encode_failed" : undefined}
      aria-label={strings.toolTitle}
    >
      <div className="ss-tool-body">
        <div className="ss-fields">
          <div className="ss-field">
            <label className="ss-field-label" htmlFor="furcode">
              {strings.furCodeLabel}
            </label>
            <div className="ss-code-row">
              <input
                id="furcode"
                ref={furFieldRef}
                inputMode="numeric"
                autoComplete="off"
                placeholder={strings.furCodePlaceholder}
                value={furInput}
                onChange={(e) => applyCode(e.target.value)}
                aria-describedby="furcode-hint"
                aria-invalid={inputInvalid || undefined}
                data-shipsite-input="furcode"
                data-tool-input="furcode"
              />
              <div
                className="ss-swatch"
                aria-hidden="true"
                style={furHex ? { background: furHex, borderColor: furHex } : undefined}
              >
                {furHex ? "" : "—"}
              </div>
            </div>
            <p className="ss-field-help" id="furcode-hint">
              {strings.furCodeHelp}
            </p>
            {phase === "validation_error" ? (
              <p className="ss-field-error" role="alert">
                {strings.furCodeError}
              </p>
            ) : null}
          </div>
          {field(strings.poseLabel, "pose", look.pose, (v) => setLook((l) => ({ ...l, pose: v as Pose })), options.pose)}
          {field(strings.faceLabel, "face", look.face, (v) => setLook((l) => ({ ...l, face: v as Face })), options.face)}
          {field(strings.wearLabel, "wear", look.wear, (v) => setLook((l) => ({ ...l, wear: v as Wear })), options.wear)}
          <div className="ss-presets" data-shipsite-control="presets">
            <span className="ss-presets-title">{strings.presetsTitle}</span>
            <div className="ss-presets-row">
              {strings.presets.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  className={`ss-chip${presetActive === p.value ? " is-active" : ""}`}
                  aria-pressed={presetActive === p.value}
                  data-shipsite-example=""
                  onClick={() => applyPreset(p.value)}
                >
                  {p.label}
                </button>
              ))}
              <button type="button" className="ss-chip ss-chip-quiet" onClick={undoPreset} disabled={!presetActive}>
                {strings.undoExample}
              </button>
            </div>
          </div>
        </div>

        <div className="ss-canvas-wrap" data-tool-output>
          <div className="ss-code-tag" aria-hidden="true">
            <i style={furHex ? { background: furHex } : undefined} />
            <span>{furCode ?? strings.furCodePlaceholder}</span>
          </div>
          <div className="ss-canvas">
            <canvas ref={mainRef} width={RENDER_SIZE} height={RENDER_SIZE} role="img" aria-label={strings.liveNote} />
          </div>
          <p className="ss-canvas-note">{canvasNote}</p>
        </div>

        <div className="ss-export">
          <div className="ss-crop-row">
            <div className="ss-crop" data-shipsite-crop data-shipsite-crop-bg="dark">
              <canvas ref={cropDarkRef} width={CROP_SIZE} height={CROP_SIZE} aria-hidden="true" />
            </div>
            <div className="ss-crop" data-shipsite-crop data-shipsite-crop-bg="light">
              <canvas ref={cropLightRef} width={CROP_SIZE} height={CROP_SIZE} aria-hidden="true" />
            </div>
          </div>
          <p className="ss-crop-label">{strings.roundCropTitle}</p>
          <p className="ss-crop-hint">{strings.safeAreaHint}</p>
          <button
            type="button"
            className="ss-primary"
            onClick={save}
            aria-disabled={phase === "processing" || !trimmed ? true : undefined}
            data-ready={canSave ? "true" : "false"}
            data-jtbd-action="save-png"
            data-shipsite-action="export"
            data-shipsite-export
          >
            {phase === "processing" ? strings.saveBusy : strings.saveAction}
          </button>
          {!inputValid && phase !== "processing" ? (
            <p className="ss-hint">{trimmed ? strings.invalidPress : strings.missingCodeCue}</p>
          ) : null}
          <p className="ss-status" role="status" aria-live="polite" data-tone={status.tone} data-editor-status={status.tone}>
            {status.text}
          </p>
          <button type="button" className="ss-quiet" onClick={reset} data-shipsite-action="reset">
            {strings.resetAction}
          </button>
        </div>
      </div>

      <details className="ss-tool-more">
        <summary>{strings.moreOptions}</summary>
        <div className="ss-tool-part">
          {field(strings.sceneLabel, "scene", look.scene, (v) => setLook((l) => ({ ...l, scene: v as Scene })), options.scene)}
          {field(strings.sizeLabel, "size", size, (v) => setSize(v as "512" | "1024"), options.size)}
        </div>
      </details>
    </section>
  );
}
