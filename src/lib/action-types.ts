export const ACTION_TYPES = [
  "community_cleanup",
  "tree_planting",
  "waste_segregation",
  "water_conservation",
  "awareness_drive",
] as const;

export type ActionType = (typeof ACTION_TYPES)[number];

export const ACTION_TYPE_DETAILS: Record<
  ActionType,
  { label: string; description: string; basePoints: number }
> = {
  community_cleanup: {
    label: "Community cleanup",
    description: "Clearing litter from a street, park, ghat or canal",
    basePoints: 50,
  },
  tree_planting: {
    label: "Tree planting",
    description: "Planting saplings or caring for young trees",
    basePoints: 60,
  },
  waste_segregation: {
    label: "Waste segregation",
    description: "Setting up or running wet and dry waste sorting",
    basePoints: 40,
  },
  water_conservation: {
    label: "Water conservation",
    description: "Rainwater harvesting, leak repair or pond restoration",
    basePoints: 45,
  },
  awareness_drive: {
    label: "Awareness drive",
    description: "Teaching a school, ward or housing society",
    basePoints: 30,
  },
};
