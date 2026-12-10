// Initial values from design plan V0.2 chapter 16 (Admin Settings).
// Material types, outlets, style and temp now come from the database;
// unit, currency and language stay fixed here.
export const settingGroups = [
  {
    key: "beverageStyle",
    values: ["Coffee", "Tea", "Cocktail", "Mocktail", "Prep Material"],
  },
  { key: "unit", values: ["g", "ml", "nos"] },
  { key: "temp", values: ["Hot", "Cold", "Frozen"] },
  {
    key: "materialType",
    values: [
      "Alcoholic",
      "Liquor",
      "Cordial Tincture",
      "Tincture",
      "Cordial",
      "Syrup",
      "Base",
      "Juice",
      "Sauce",
      "Other",
    ],
  },
  {
    key: "outlet",
    values: [
      "JB - Brooos & Co",
      "JB - The Factory 30",
      "JB - You Bar",
      "KL - Coffee Mamak",
      "KL - Neighbourclub",
      "KL - The Messengers",
      "JB - Cabinet 8",
      "KL - Cabinet 8",
    ],
  },
  { key: "currency", values: ["MYR"] },
  { key: "language", values: ["en", "zh-CN", "ms"] },
] as const;
