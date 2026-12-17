import { File } from "expo-file-system";
import { getAccessToken } from "@zhao/api";

import { createUserMediaCacheDirectory } from "@/lib/mediaCache";
import { MOBILE_API_URL } from "@/lib/env";
import { secureTokenStorage } from "@/lib/tokenStorage";

export type RecipeCardPdfFiles = {
  fileUri: string;
  directoryUri: string;
};

/**
 * Downloads one printed card's PDF into the per-user cache (once) and returns
 * its location. The token travels in the Authorization header, not the URL.
 */
export async function downloadRecipeCardPdf(
  cardId: number,
  userId: number | string,
): Promise<RecipeCardPdfFiles> {
  const directory = createUserMediaCacheDirectory(userId, "recipe-cards", `card-${cardId}`);
  directory.create({ idempotent: true, intermediates: true });

  const file = new File(directory, "card.pdf");
  if (file.exists && file.size > 0) {
    return { fileUri: file.uri, directoryUri: directory.uri };
  }

  const accessToken = getAccessToken() || (await secureTokenStorage.getAccessToken());
  if (!accessToken) {
    throw new Error("ACCESS_TOKEN_REQUIRED");
  }

  await File.downloadFileAsync(`${MOBILE_API_URL}/recipes/cards/${cardId}/pdf`, file, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  return { fileUri: file.uri, directoryUri: directory.uri };
}
