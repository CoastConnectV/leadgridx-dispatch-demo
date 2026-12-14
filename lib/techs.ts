import type { Tech } from "@/lib/types";

export const TECHS: Tech[] = [
  {
    id: "marcus",
    name: "Marcus Hale",
    first: "Marcus",
    trades: ["hvac"],
    zones: ["Gulf Breeze", "Navarre"],
    certifications: ["NATE HVAC", "EPA 608"],
    color: "#0e6e6b",
    phone: "(850) 555-0101",
  },
  {
    id: "denise",
    name: "Denise Okonkwo",
    first: "Denise",
    trades: ["hvac", "electrical"],
    zones: ["Pensacola", "Gulf Breeze"],
    certifications: ["EPA 608", "Electrical journeyman"],
    color: "#1d4e89",
    phone: "(850) 555-0102",
  },
  {
    id: "luis",
    name: "Luis Ortega",
    first: "Luis",
    trades: ["plumbing"],
    zones: ["Pensacola", "Gulf Breeze", "Navarre", "Fort Walton Beach", "Destin"],
    certifications: ["Master plumber"],
    color: "#b8612d",
    phone: "(850) 555-0103",
  },
  {
    id: "priya",
    name: "Priya Shah",
    first: "Priya",
    trades: ["plumbing", "hvac"],
    zones: ["Navarre", "Fort Walton Beach", "Destin"],
    certifications: ["Plumbing journeyman", "EPA 608"],
    color: "#6b4c9a",
    phone: "(850) 555-0104",
  },
  {
    id: "andre",
    name: "Andre Williams",
    first: "Andre",
    trades: ["electrical", "hvac"],
    zones: ["Pensacola"],
    certifications: ["Licensed electrician", "EPA 608"],
    color: "#2f6f4e",
    phone: "(850) 555-0105",
  },
];

export function techById(id: string | null): Tech | undefined {
  if (!id) return undefined;
  return TECHS.find((tech) => tech.id === id);
}
