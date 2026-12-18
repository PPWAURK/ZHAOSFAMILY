"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// The recipe management page is taken down for now (its code stays in
// features/recipes/pages/RecipeManagementPage). Old links land on the card library.
export default function RecipeManagementRoute() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard/recipes/cards");
  }, [router]);

  return null;
}
