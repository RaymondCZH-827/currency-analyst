import { create } from 'zustand';

interface UiState {
  selectedPair: string;
  setSelectedPair: (code: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  selectedPair: 'USDMYR',
  setSelectedPair: (code) => set({ selectedPair: code }),
}));
