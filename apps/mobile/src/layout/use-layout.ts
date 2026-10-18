import { useWindowDimensions } from "react-native";

import { breakpointFor, columnsFor, gutterFor, MAX_CONTENT_WIDTH } from "./breakpoints";

/** Pencere boyutu değiştikçe (web'de yeniden boyutlandırma, iPad'de döndürme) güncellenir. */
export function useLayout() {
  const { width } = useWindowDimensions();
  const breakpoint = breakpointFor(width);
  return {
    width,
    breakpoint,
    gutter: gutterFor(breakpoint),
    columns: columnsFor(breakpoint),
    maxContentWidth: MAX_CONTENT_WIDTH,
  };
}
