import type { ReactNode } from "react";

export type UiOption = {
  value: string;
  label: ReactNode;
  disabled?: boolean;
};
