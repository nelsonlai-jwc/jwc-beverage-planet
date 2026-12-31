// Preset return reasons for raw material approvals; keys under RawMaterials.returnPresets in messages.
export const MATERIAL_RETURN_PRESETS = [
  "naming",
  "duplicate",
  "wrongType",
  "packSize",
  "price",
  "brand",
  "priceJump",
  "freeReason",
  "missingInfo",
] as const;

export type MaterialReturnPreset = (typeof MATERIAL_RETURN_PRESETS)[number];
