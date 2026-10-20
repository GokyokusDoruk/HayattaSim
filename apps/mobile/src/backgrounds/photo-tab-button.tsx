import type { ReactNode } from "react";
import {
  type GestureResponderEvent,
  Image,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";

import { TAB_PHOTOS, type TabPhotoName } from "./photos";

/** Sekme çubuğunun düğmeye verdiği alanların kullandığımız kısmı. */
interface TabButtonProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityState?: { selected?: boolean };
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
}

/** Fotoğrafı olmayan sekmenin düz rengi. */
export const PLAIN_TAB_COLOR = "#2f3640";

/**
 * Sekme düğmesi: arkasında sekmenin fotoğrafı, üstünde okunsun diye koyu bir tabaka (seçili sekmede
 * daha açık) durur. Yazı ve simge beyazdır (Doruk, T52).
 */
export function photoTabButton(name: TabPhotoName | null) {
  return function PhotoTabButton(props: TabButtonProps) {
    const selected = props.accessibilityState?.selected === true;
    return (
      <Pressable
        testID={props.testID}
        accessibilityRole="button"
        accessibilityLabel={props.accessibilityLabel}
        accessibilityState={props.accessibilityState}
        onPress={props.onPress}
        onLongPress={props.onLongPress}
        style={[props.style, styles.button]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {name ? (
            <Image
              testID={`tab-photo-${name}`}
              source={TAB_PHOTOS[name]}
              resizeMode="cover"
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: PLAIN_TAB_COLOR }]} />
          )}
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: selected ? "rgba(0,0,0,0.18)" : "rgba(0,0,0,0.38)" },
            ]}
          />
          {selected ? <View style={styles.marker} /> : null}
        </View>
        {props.children}
      </Pressable>
    );
  };
}

const styles = StyleSheet.create({
  button: { overflow: "hidden", justifyContent: "center", alignItems: "center" },
  marker: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: "#ffffff",
  },
});
