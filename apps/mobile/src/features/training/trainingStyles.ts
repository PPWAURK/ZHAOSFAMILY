import { StyleSheet } from "react-native";
import { scaleStyles } from "@/lib/responsive";
import { trainingCoreStyles } from "./trainingStylesCore";
import { trainingContentStyles } from "./trainingStylesContent";
import { trainingQuizStyles } from "./trainingStylesQuiz";
import { trainingIndexStyles } from "./trainingStylesIndex";
import { trainingMapStyles } from "./trainingStylesMap";

export const trainingStyles = StyleSheet.create(
  scaleStyles({
    ...trainingCoreStyles,
    ...trainingContentStyles,
    ...trainingQuizStyles,
    ...trainingIndexStyles,
    ...trainingMapStyles,
  }),
);
