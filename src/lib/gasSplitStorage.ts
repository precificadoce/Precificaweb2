import type { GasEquipmentMode } from '../types/models';

export interface StoredGasSplit {
  gasEquipment: GasEquipmentMode;
  ovenMinutes: number;
  stoveMinutes: number;
  stoveGramsPer30Min: number;
  equivalentGasMinutes: number;
}

const STORAGE_PREFIX = 'precificadoce_gas_split_v1';

function buildKey(uid: string, recipeId: string): string {
  return `${STORAGE_PREFIX}:${uid}:${recipeId}`;
}

export function saveGasSplit(
  uid: string,
  recipeId: string,
  split: StoredGasSplit,
): void {
  try {
    localStorage.setItem(buildKey(uid, recipeId), JSON.stringify(split));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGasSplit(
  uid: string,
  recipeId: string,
  firestoreGasMinutes: number,
): StoredGasSplit | null {
  try {
    const raw = localStorage.getItem(buildKey(uid, recipeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredGasSplit>;
    if (
      typeof parsed.equivalentGasMinutes === 'number' &&
      Math.abs(parsed.equivalentGasMinutes - firestoreGasMinutes) > 1
    ) {
      // Android updated gasMinutes remotely; prefer remote value
      return null;
    }
    const mode: GasEquipmentMode =
      parsed.gasEquipment === 'OVEN' ||
      parsed.gasEquipment === 'STOVE' ||
      parsed.gasEquipment === 'BOTH'
        ? parsed.gasEquipment
        : 'OVEN';
    return {
      gasEquipment: mode,
      ovenMinutes: Math.max(0, Math.round(Number(parsed.ovenMinutes) || 0)),
      stoveMinutes: Math.max(0, Math.round(Number(parsed.stoveMinutes) || 0)),
      stoveGramsPer30Min: Math.max(
        30,
        Math.min(400, Number(parsed.stoveGramsPer30Min) || 100),
      ),
      equivalentGasMinutes: Math.max(0, Math.round(firestoreGasMinutes)),
    };
  } catch {
    return null;
  }
}

export function removeGasSplit(uid: string, recipeId: string): void {
  try {
    localStorage.removeItem(buildKey(uid, recipeId));
  } catch {
    // Ignore
  }
}
