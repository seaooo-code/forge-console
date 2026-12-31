import { create } from "zustand";

export type ToastMessage = {
  id: number;
  /** 可选的跳转，例如「查看构建」。 */
  link?: { href: string; label: string };
  text: string;
};

type ToastState = {
  clear: () => void;
  message: ToastMessage | null;
};

export const useToastStore = create<ToastState>((set) => ({
  clear: () => set({ message: null }),
  message: null,
}));

/** 屏幕下方的一句结果提示，几秒后消失。失败且需要处理的问题不用它，写在表单或页面里。 */
export function showToast(text: string, link?: ToastMessage["link"]) {
  useToastStore.setState((state) => ({
    message: { id: (state.message?.id ?? 0) + 1, link, text },
  }));
}
