import { create } from "zustand";
import type { SessionUser } from "@/types";

type FlashcardMode = "learn" | "review" | "random";

type AppStore = {
  user: SessionUser | null;
  sidebarOpen: boolean;
  flashcardMode: FlashcardMode;
  examCount: 25 | 50 | 100;
  setUser: (user: SessionUser | null) => void;
  setSidebarOpen: (open: boolean) => void;
  setFlashcardMode: (mode: FlashcardMode) => void;
  setExamCount: (count: 25 | 50 | 100) => void;
};

export const useAppStore = create<AppStore>((set) => ({
  user: null,
  sidebarOpen: false,
  flashcardMode: "learn",
  examCount: 25,
  setUser: (user) => set({ user }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setFlashcardMode: (flashcardMode) => set({ flashcardMode }),
  setExamCount: (examCount) => set({ examCount })
}));
