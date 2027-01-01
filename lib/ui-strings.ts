// Every word the site's own code writes for a visitor lives here, keyed.
// Pages pass uiStringsFor(config.language) into client tools as props; a
// client component never imports lib/site-config itself.

export type FurCodeEditorStrings = {
  toolTitle: string;
  furCodeLabel: string;
  furCodePlaceholder: string;
  furCodeHelp: string;
  furCodeError: string;
  poseLabel: string;
  faceLabel: string;
  wearLabel: string;
  sceneLabel: string;
  sizeLabel: string;
  saveAction: string;
  saveBusy: string;
  roundCropTitle: string;
  roundCropDark: string;
  roundCropLight: string;
  safeAreaHint: string;
  presetsTitle: string;
  presets: readonly { value: string; label: string }[];
  exampleChip: string;
  swatchNote: string;
  exampleLoaded: string;
  undoExample: string;
  resetAction: string;
  statusReady: string;
  statusSaved: string;
  statusSaveFailed: string;
  statusReset: string;
  missingCodeCue: string;
  coatApplied: string;
  poseLineIdle: string;
  poseLineWave: string;
  poseLineChestBeat: string;
  exportLine: string;
  invalidNote: string;
  canvasEmptyNote: string;
  invalidPress: string;
  liveNote: string;
  moreOptions: string;
};

export type SiteChromeStrings = {
  skipToContent: string;
  menuLabel: string;
  homeLinkAria: string;
};

export type ContactFormStrings = {
  nameLabel: string;
  namePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  emailInvalid: string;
  messageLabel: string;
  messagePlaceholder: string;
  sendAction: string;
  sendBusy: string;
  statusSending: string;
  statusSent: string;
  statusError: string;
  statusNetwork: string;
};

export type PricingStrings = {
  monthLabel: string;
  yearLabel: string;
  periodsLabel: string;
  perMonth: string;
  perYear: string;
  oneTime: string;
  prices: { free: string; proMonth: string; proYear: string; pack10: string; pack30: string };
  salesPausedNote: string;
  compareRowHeader: string;
  checkedLine: string;
};

export type LegalStrings = {
  rowHeader: string;
  checkedLine: string;
};

export type ClosingStrings = { title: string; line: string; action: string };

const en = {
  editor: {
    toolTitle: "Fur code editor",
    furCodeLabel: "Fur code",
    furCodePlaceholder: "e.g. 049",
    furCodeHelp: "Three digits, 0–9. Leading zeros count: 049 and 49 are different codes.",
    furCodeError: "Enter three digits 0–9, for example 049. Leading zeros count.",
    poseLabel: "Pose",
    faceLabel: "Face",
    wearLabel: "Wear",
    sceneLabel: "Scene",
    sizeLabel: "Export size",
    saveAction: "Save PNG",
    saveBusy: "Saving…",
    roundCropTitle: "Round-crop preview",
    roundCropDark: "Dark",
    roundCropLight: "Light",
    safeAreaHint: "Keep the head and any raised arm inside this circle — it is what chat apps crop to.",
    presetsTitle: "Quick looks",
    presets: [
      { value: "classic-wave", label: "Classic wave" },
      { value: "studio-grin", label: "Studio grin" },
      { value: "rays-beat", label: "Rays chest-beat" },
      { value: "talking-plain", label: "Plain talker" },
      { value: "propeller-idle", label: "Propeller idle" },
      { value: "banana-grin", label: "Banana grin" },
    ],
    exampleChip: "Try example: 049 + wave",
    swatchNote: "Example codes",
    exampleLoaded: "Example loaded",
    undoExample: "Undo example",
    resetAction: "Reset look",
    statusReady: "Your ape updates as you type. Nothing is uploaded — the picture is made on your device.",
    statusSaved: "Saved square PNG ({size}×{size}) to your device.",
    statusSaveFailed: "The browser blocked the save. Your look is unchanged — try again, or allow downloads for this site.",
    statusReset: "Look reset to defaults.",
    missingCodeCue: "Type your three-digit fur code first.",
    coatApplied: "#{code} coat applied to canvas within one second, no network request.",
    poseLineIdle: "The canvas shows the idle pose.",
    poseLineWave: "The canvas shows the wave pose with raised arm.",
    poseLineChestBeat: "The canvas shows the chest-beat pose.",
    exportLine: "{size}x{size} PNG downloads with the composed pixels, no watermark, no sign-in.",
    invalidNote: "{code} is not a valid fur code: you get an error message tied to the fur-code field, canvas keeps previous coat. The save button stays disabled until a valid code is entered.",
    canvasEmptyNote: "Type a three-digit fur code — the coat, pose and export receipt appear here as you edit.",
    invalidPress: "Fix the fur code — nothing saves until it is three digits 0–9.",
    liveNote: "Updates live on the canvas",
    moreOptions: "More options",
  },
  chrome: {
    skipToContent: "Skip to content",
    menuLabel: "Menu",
    homeLinkAria: "Gilla Pfp Maker home",
  },
  contact: {
    nameLabel: "Your name",
    namePlaceholder: "Sam",
    emailLabel: "Your email",
    emailPlaceholder: "you@example.com",
    emailInvalid: "Enter a valid email address so we can reply.",
    messageLabel: "Message",
    messagePlaceholder: "What do you need help with?",
    sendAction: "Send message",
    sendBusy: "Sending…",
    statusSending: "Sending your message…",
    statusSent: "Message sent. We reply by email.",
    statusError: "Sending failed. Your message is still in the form — try again.",
    statusNetwork: "Connection problem. Your message is still in the form — check your connection and try again.",
  },
  pricing: {
    monthLabel: "Monthly",
    yearLabel: "Yearly",
    periodsLabel: "Billing period",
    perMonth: "per month",
    perYear: "per year",
    oneTime: "one-time",
    prices: { free: "$0", proMonth: "$9", proYear: "$90", pack10: "$5", pack30: "$12" },
    salesPausedNote:
      "Checkout is switched off in this free-first launch: no plan can be bought or charged yet, so no buy button is shown. The editor is fully free, and the quotas above are the ones the paid tiers carry when sales open.",
    compareRowHeader: "What differs",
    checkedLine: "Checked against the linked source on {date}.",
    faqTitle: "Questions about the plans",
  },
  legal: {
    rowHeader: "Detail",
    checkedLine: "Checked against the linked source on {date}.",
    faqTitle: "Frequently asked questions",
  },
  closing: {
    title: "Your fur code, one exact coat.",
    line: "The editor on the home page saves your square PNG free — no account, no upload, no watermark.",
    action: "Save PNG in the editor",
  },
  samples: {
    sampleBadge: "Sample",
    sampleCaption: "Produced by this editor. Input: fur code 049, wave pose, plain-light scene, 512 px.",
    cropCaption: "The same export seen at round-crop size.",
  },
} as const;

export type SiteStrings = typeof en;

const strings: Record<string, SiteStrings> = { en };

export function uiStringsFor(language: string): SiteStrings {
  return strings[language?.toLowerCase?.().split("-")[0] ?? "en"] ?? strings.en;
}

export const uiStrings = uiStringsFor("en");
