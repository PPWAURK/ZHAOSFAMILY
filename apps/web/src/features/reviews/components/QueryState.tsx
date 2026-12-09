import type { ReactNode } from "react";

import { useReviews } from "../hooks/ReviewsContext";
import StateBlock from "./StateBlock";

type QueryStateProps = {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  children: ReactNode;
};

/** Standard loading / error / empty branches shared by every list. */
export default function QueryState({ isLoading, isError, isEmpty, children }: QueryStateProps) {
  const { t } = useReviews();
  if (isLoading) return <StateBlock>{t.common.loading}</StateBlock>;
  if (isError) return <StateBlock tone="error">{t.common.loadError}</StateBlock>;
  if (isEmpty) return <StateBlock>{t.common.empty}</StateBlock>;
  return <>{children}</>;
}
