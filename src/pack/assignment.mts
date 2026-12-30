import type { SourcePage } from "../import/review.ts";

export type Assignment = {
  id: string;
  title: string;
  instructions: string;
  materials: {
    id: string;
    title: string;
    description: string;
    columns: string[];
    rows: string[][];
  }[];
  questions: {
    id: string;
    prompt: string;
    materialIds: string[];
    sourcePage?: number;
    onlineRequirement?: string;
  }[];
  reconnect: string[];
  pages?: SourcePage[];
  notes?: { title: string; text: string }[];
  reviewNotes?: string[];
};

export const assignment = {
  id: "106710ef-ced4-4bb9-89cf-4bf09b2ccf30",
  title: "The cooling lab",
  instructions: "Three cups started at 75 °C. One was wrapped in cotton, one in foil and one left bare. Use the readings to see which covering retained the most heat.",
  materials: [
    {
      id: "readings",
      title: "Temperature readings",
      description: "Sample observations in degrees Celsius (°C).",
      columns: ["Cup", "0 min", "5 min", "10 min", "15 min"],
      rows: [
        ["Bare", "75", "65", "58", "52"],
        ["Foil", "75", "68", "62", "57"],
        ["Cotton", "75", "70", "66", "62"],
      ],
    },
  ],
  questions: [
    {
      id: "drops",
      prompt: "Calculate the temperature drop for each cup after 15 minutes.",
      materialIds: ["readings"],
    },
    {
      id: "conclusion",
      prompt: "Which covering retained the most heat? Use at least two readings to support your answer.",
      materialIds: ["readings"],
    },
    {
      id: "comparison",
      prompt: "After reconnecting, compare your conclusion with the class results.",
      materialIds: [],
      onlineRequirement: "The class results are on the class site. You can make notes here while you wait.",
    },
  ],
  reconnect: ["Open the class results and finish question 3.", "Turn in your work using the class submission form."],
} satisfies Assignment;
