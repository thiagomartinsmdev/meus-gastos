// Único módulo que conhece o localStorage. As funções são assíncronas de propósito:
// trocar por um banco ou API depois não exige mudar quem as chama.
import { createSampleData } from './sample-data.js';

const STORAGE_KEY = 'meus-gastos:v1';
const UNREADABLE_KEY = `${STORAGE_KEY}:ilegivel`;

export async function loadData(today) {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== null) {
    try {
      return JSON.parse(raw);
    } catch {
      // Guarda o conteúdo ilegível numa chave separada em vez de apagá-lo sem aviso.
      localStorage.setItem(UNREADABLE_KEY, raw);
    }
  }
  const data = createSampleData(today);
  await saveData(data);
  return data;
}

export async function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
