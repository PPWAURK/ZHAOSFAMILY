import { createGoogleReviewsApi } from "@zhao/api";

import { apiClient } from "@/shared/api/api-client";

export const googleReviewsApi = createGoogleReviewsApi(apiClient);
