export const DIFFICULTY_CONFIG = {
    easy: { hp: 65, decisionMin: 0.55, decisionRand: 0.55, moveScale: 0.62, jumpChance: 0.15, jetChance: 0.05, wallKickChance: 0.2, fireChance: 0.42, burstMin: 0.18, burstRand: 0.2, leadFactor: 0.0, aimJitter: 0.28, allowSniper: false },
    medium: { hp: 85, decisionMin: 0.35, decisionRand: 0.4, moveScale: 0.82, jumpChance: 0.42, jetChance: 0.28, wallKickChance: 0.6, fireChance: 0.6, burstMin: 0.25, burstRand: 0.3, leadFactor: 0.06, aimJitter: 0.12, allowSniper: true },
    hard: { hp: 100, decisionMin: 0.25, decisionRand: 0.35, moveScale: 1.0, jumpChance: 0.7, jetChance: 0.65, wallKickChance: 1.0, fireChance: 0.75, burstMin: 0.35, burstRand: 0.45, leadFactor: 0.14, aimJitter: 0.0, allowSniper: true },
  };
  
  export function getDifficultyConfig(id) {
    return DIFFICULTY_CONFIG[id] || DIFFICULTY_CONFIG.medium;
  }