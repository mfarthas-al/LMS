import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

const MOVE_EVERY_MS = 4000;

function clock() {
  return new Date().toLocaleString('en-LK', { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * Viewer identity over the video, so any photo or recording of the screen shows whose account
 * it came from. Jumps to a random spot every few seconds so it can't be cropped out of one area,
 * with a faint repeated pattern behind it. Drawn natively above the WebView, so the page can't hide it.
 */
export function Watermark({ lines }: { lines: string[] }) {
  const [x] = useState(() => new Animated.Value(0.08));
  const [y] = useState(() => new Animated.Value(0.1));
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [time, setTime] = useState(clock);

  useEffect(() => {
    const t = setInterval(() => {
      Animated.parallel([
        Animated.timing(x, { toValue: 0.04 + Math.random() * 0.56, duration: 900, useNativeDriver: false }),
        Animated.timing(y, { toValue: 0.06 + Math.random() * 0.6, duration: 900, useNativeDriver: false }),
      ]).start();
      setTime(clock());
    }, MOVE_EVERY_MS);
    return () => clearInterval(t);
  }, [x, y]);

  const tile = lines.slice(0, 2).join(' · ');
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <View style={styles.pattern}>
        {Array.from({ length: 24 }, (_, i) => (
          <Text key={i} style={styles.patternText} numberOfLines={1}>
            {tile}
          </Text>
        ))}
      </View>
      <Animated.View
        style={[
          styles.block,
          {
            left: x.interpolate({ inputRange: [0, 1], outputRange: [0, size.w] }),
            top: y.interpolate({ inputRange: [0, 1], outputRange: [0, size.h] }),
          },
        ]}
      >
        {lines.map((l) => (
          <Text key={l} style={styles.text} numberOfLines={1}>
            {l}
          </Text>
        ))}
        <Text style={styles.text}>{time}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pattern: {
    position: 'absolute',
    top: '-50%',
    left: '-50%',
    width: '200%',
    height: '200%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 40,
    padding: 20,
    transform: [{ rotate: '-24deg' }],
    opacity: 0.1,
  },
  patternText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  block: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 3 },
  text: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 11,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 2,
    textShadowOffset: { width: 0, height: 1 },
  },
});
