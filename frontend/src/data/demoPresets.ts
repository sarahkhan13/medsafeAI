import type { ExtractedMedicine } from "@/lib/types";

export interface DemoPreset {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  severityHint: "HIGH" | "SAFE";
  medicines: ExtractedMedicine[];
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: "paracetamol-overdose",
    badge: "Preset 1 • Duplicate Salt",
    title: "Accidental Paracetamol Overdose",
    subtitle: "Dolo 650 + Sinarest Cold Tablet",
    severityHint: "HIGH",
    medicines: [
      {
        id: "demo-dolo-650",
        brand_name: "Dolo 650",
        active_salts: [{ salt: "Paracetamol", strength_mg: 650, unit: "mg" }],
        dosage_form: "Tablet",
        expiry_date: "2027-10",
        confidence_score: 0.98,
        schedule_slots: ["morning", "night"],
        food_timing: "after_food",
        source: "demo",
      },
      {
        id: "demo-sinarest",
        brand_name: "Sinarest",
        active_salts: [
          { salt: "Paracetamol", strength_mg: 500, unit: "mg" },
          { salt: "Phenylephrine", strength_mg: 10, unit: "mg" },
          { salt: "Chlorpheniramine", strength_mg: 2, unit: "mg" },
        ],
        dosage_form: "Tablet",
        expiry_date: "2027-06",
        confidence_score: 0.96,
        schedule_slots: ["night"],
        food_timing: "after_food",
        source: "demo",
      },
    ],
  },
  {
    id: "elderly-clash",
    badge: "Preset 2 • Elderly Clash",
    title: "High-Risk Elderly Clash",
    subtitle: "Ecosprin 75 (Aspirin) + Brufen 400 (Ibuprofen) + Glycomet 500 SR (Metformin)",
    severityHint: "HIGH",
    medicines: [
      {
        id: "demo-ecosprin",
        brand_name: "Ecosprin 75",
        active_salts: [{ salt: "Aspirin", strength_mg: 75, unit: "mg" }],
        dosage_form: "Tablet",
        expiry_date: "2028-03",
        confidence_score: 0.97,
        schedule_slots: ["morning"],
        food_timing: "after_food",
        source: "demo",
      },
      {
        id: "demo-brufen",
        brand_name: "Brufen 400",
        active_salts: [{ salt: "Ibuprofen", strength_mg: 400, unit: "mg" }],
        dosage_form: "Tablet",
        expiry_date: "2027-02",
        confidence_score: 0.95,
        schedule_slots: ["morning", "night"],
        food_timing: "after_food",
        source: "demo",
      },
      {
        id: "demo-glycomet",
        brand_name: "Glycomet 500 SR",
        active_salts: [{ salt: "Metformin", strength_mg: 500, unit: "mg" }],
        dosage_form: "Tablet",
        expiry_date: "2027-11",
        confidence_score: 0.98,
        schedule_slots: ["morning", "night"],
        food_timing: "after_food",
        source: "demo",
      },
    ],
  },
  {
    id: "safe-routine",
    badge: "Preset 3 • Safe Routine",
    title: "Safe Daily Routine + Generic Savings",
    subtitle: "Pan-D + Shelcal 500 + Neurobion Forte",
    severityHint: "SAFE",
    medicines: [
      {
        id: "demo-pand",
        brand_name: "Pan-D",
        active_salts: [
          { salt: "Pantoprazole", strength_mg: 40, unit: "mg" },
          { salt: "Domperidone", strength_mg: 30, unit: "mg" },
        ],
        dosage_form: "Capsule",
        expiry_date: "2028-01",
        confidence_score: 0.99,
        schedule_slots: ["morning"],
        food_timing: "empty_stomach",
        source: "demo",
      },
      {
        id: "demo-shelcal",
        brand_name: "Shelcal 500",
        active_salts: [
          { salt: "Calcium Carbonate", strength_mg: 500, unit: "mg" },
          { salt: "Vitamin D3", strength_mg: 250, unit: "IU" },
        ],
        dosage_form: "Tablet",
        expiry_date: "2028-04",
        confidence_score: 0.97,
        schedule_slots: ["afternoon"],
        food_timing: "after_food",
        source: "demo",
      },
      {
        id: "demo-neurobion",
        brand_name: "Neurobion Forte",
        active_salts: [{ salt: "Methylcobalamin", strength_mg: 15, unit: "mcg" }],
        dosage_form: "Tablet",
        expiry_date: "2028-07",
        confidence_score: 0.98,
        schedule_slots: ["morning"],
        food_timing: "after_food",
        source: "demo",
      },
    ],
  },
];
