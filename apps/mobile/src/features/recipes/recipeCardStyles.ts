import { StyleSheet } from "react-native";

import { authControlStyles } from "@/features/auth/AuthFormControls";
import { scaleStyles } from "@/lib/responsive";

const { colors } = authControlStyles;

const monoLabel = {
  fontFamily: "monospace",
  fontSize: 12,
  fontWeight: "700",
  letterSpacing: 1,
} as const;

export const recipeCardStyles = StyleSheet.create(
  scaleStyles({
    content: { gap: 18, paddingBottom: 130, paddingHorizontal: 20, paddingTop: 20 },

    header: { gap: 6 },
    headerRow: { alignItems: "center", flexDirection: "row", gap: 10 },
    kicker: { ...monoLabel, color: colors.red, fontSize: 11, letterSpacing: 2 },
    title: {
      color: colors.ink,
      fontFamily: "serif",
      fontSize: 32,
      fontWeight: "500",
      letterSpacing: -0.8,
    },
    countBadge: { backgroundColor: colors.red, paddingHorizontal: 8, paddingVertical: 2 },
    countBadgeText: {
      color: colors.paper,
      fontFamily: "monospace",
      fontSize: 13,
      fontWeight: "700",
    },
    meta: { color: colors.ink60, fontFamily: "monospace", fontSize: 12, fontWeight: "600" },

    searchBox: {
      alignItems: "center",
      borderColor: colors.ink20,
      borderWidth: 1,
      flexDirection: "row",
      gap: 10,
      minHeight: 48,
      paddingHorizontal: 14,
    },
    searchInput: { color: colors.ink, flex: 1, fontSize: 16, paddingVertical: 10 },
    clearButton: { alignItems: "center", height: 36, justifyContent: "center", width: 36 },

    grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    tile: {
      backgroundColor: colors.paper,
      borderColor: colors.ink20,
      borderTopColor: colors.red,
      borderTopWidth: 3,
      borderWidth: 1,
      flexBasis: "47%",
      flexGrow: 1,
      gap: 14,
      justifyContent: "space-between",
      minHeight: 116,
      padding: 14,
    },
    tileCount: {
      color: colors.red,
      fontFamily: "serif",
      fontSize: 30,
      fontWeight: "500",
      lineHeight: 34,
    },
    tileName: {
      color: colors.ink,
      fontFamily: "serif",
      fontSize: 17,
      fontWeight: "500",
      lineHeight: 22,
    },
    pressed: { backgroundColor: colors.ink05 },

    backButton: {
      alignItems: "center",
      alignSelf: "flex-start",
      flexDirection: "row",
      gap: 4,
      minHeight: 44,
    },
    backText: { ...monoLabel, color: colors.red },
    sectionTitle: { color: colors.ink, fontFamily: "serif", fontSize: 26, fontWeight: "500" },

    list: { borderTopColor: colors.ink10, borderTopWidth: 1 },
    row: {
      alignItems: "center",
      borderBottomColor: colors.ink10,
      borderBottomWidth: 1,
      flexDirection: "row",
      gap: 12,
      minHeight: 68,
      paddingVertical: 12,
    },
    rowBody: { flex: 1, gap: 3 },
    rowTitle: {
      color: colors.ink,
      fontFamily: "serif",
      fontSize: 18,
      fontWeight: "500",
      lineHeight: 24,
    },
    rowSubtitle: { color: colors.ink60, fontSize: 13 },
    rowTag: { color: colors.red, fontFamily: "monospace", fontSize: 11, fontWeight: "700" },
    rowSide: { alignItems: "center", flexDirection: "row", gap: 8 },
    pageChip: {
      borderColor: colors.ink20,
      borderWidth: 1,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    pageChipText: { color: colors.ink60, fontFamily: "monospace", fontSize: 11, fontWeight: "700" },

    state: { alignItems: "center", gap: 14, paddingVertical: 36 },
    stateText: { color: colors.ink60, fontSize: 15, textAlign: "center" },
    retryButton: {
      alignItems: "center",
      borderColor: colors.red,
      borderWidth: 1,
      justifyContent: "center",
      minHeight: 44,
      paddingHorizontal: 22,
    },
    retryText: { ...monoLabel, color: colors.red },

    viewer: { backgroundColor: colors.paper, flex: 1 },
    viewerHeader: {
      alignItems: "center",
      borderBottomColor: colors.ink10,
      borderBottomWidth: 1,
      flexDirection: "row",
      gap: 12,
      paddingBottom: 12,
      paddingHorizontal: 20,
    },
    viewerTitles: { flex: 1, gap: 2 },
    viewerTitle: { color: colors.ink, fontFamily: "serif", fontSize: 20, fontWeight: "500" },
    closeButton: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
    viewerState: { alignItems: "center", flex: 1, gap: 12, justifyContent: "center" },
    viewerBar: {
      alignItems: "center",
      borderTopColor: colors.ink10,
      borderTopWidth: 1,
      flexDirection: "row",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingTop: 6,
    },
    navButton: {
      alignItems: "center",
      flexDirection: "row",
      gap: 2,
      minHeight: 48,
      paddingHorizontal: 8,
    },
    navButtonDisabled: { opacity: 0.25 },
    navText: { ...monoLabel, color: colors.red },
  }),
);
