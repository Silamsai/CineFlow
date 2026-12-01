import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type Theme = 'dark' | 'light';

interface UIState {
  isSearchOpen: boolean;
  isMobileMenuOpen: boolean;
  activeModal: string | null;
  theme: Theme;
  selectedCity: string;
  hasSelectedCity: boolean;
  cityPickerOpen: boolean;
  setCityPickerOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  openModal: (modal: string) => void;
  closeModal: () => void;
  toggleTheme: () => void;
  setSelectedCity: (city: string) => void;
}

// UI store (theme and city persist across visits)
export const useUIStore = create<UIState>()(persist(
  (set) => ({
    isSearchOpen: false,
    isMobileMenuOpen: false,
    activeModal: null,
    theme: 'dark',
    selectedCity: 'Mumbai',
    hasSelectedCity: false,
    cityPickerOpen: false,
    setCityPickerOpen: (open) => set({ cityPickerOpen: open }),

    setSearchOpen: (open) => set({ isSearchOpen: open }),
    setMobileMenuOpen: (open) => set({ isMobileMenuOpen: open }),
    openModal: (modal) => set({ activeModal: modal }),
    closeModal: () => set({ activeModal: null }),
    toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
    setSelectedCity: (city) => set({ selectedCity: city, hasSelectedCity: true, cityPickerOpen: false }),
  }),
  {
    name: 'cineflow-ui',
    partialize: (state) => ({ theme: state.theme, selectedCity: state.selectedCity, hasSelectedCity: state.hasSelectedCity }),
  },
));
