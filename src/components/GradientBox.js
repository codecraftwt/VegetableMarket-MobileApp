import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

// On iOS (RN New Architecture interop), LinearGradient misapplies padding/borderRadius
// and clips children; rendering it as an absoluteFill background inside a View fixes it.
const GradientBox = ({ colors, start, end, locations, style, children }) => {
  if (Platform.OS === 'ios') {
    return (
      <View style={[style, styles.clip]}>
        <LinearGradient
          colors={colors}
          start={start}
          end={end}
          locations={locations}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    );
  }

  return (
    <LinearGradient
      colors={colors}
      start={start}
      end={end}
      locations={locations}
      style={style}
    >
      {children}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
});

export default GradientBox;
