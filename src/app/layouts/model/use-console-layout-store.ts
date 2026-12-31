import { create } from "zustand";

const STORAGE_KEY = "forge-console.sidebar-collapsed";

type ConsoleLayoutStore = {
  /** 用户手动收起了侧边栏。窗口较窄时不管这个值，始终收起。 */
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
};

export const useConsoleLayoutStore = create<ConsoleLayoutStore>((set, get) => ({
  isSidebarCollapsed: window.localStorage.getItem(STORAGE_KEY) === "1",
  toggleSidebar: () => {
    const isSidebarCollapsed = !get().isSidebarCollapsed;
    window.localStorage.setItem(STORAGE_KEY, isSidebarCollapsed ? "1" : "0");
    set({ isSidebarCollapsed });
  },
}));
