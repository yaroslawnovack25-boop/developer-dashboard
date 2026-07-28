import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, FONT, SPACING } from '@/src/constants/theme';

type Props = {
  photos?: string[];
  videos?: string[];
  onRemovePhoto?: (index: number) => void;
  onRemoveVideo?: (index: number) => void;
  size?: number;
  emptyText?: string;
  testIDPrefix?: string;
};

/** Displays a horizontal grid of photos + videos with optional remove buttons */
export function MediaGrid({ photos = [], videos = [], onRemovePhoto, onRemoveVideo, size = 84, emptyText, testIDPrefix = 'media' }: Props) {
  const empty = photos.length === 0 && videos.length === 0;
  if (empty && emptyText) return <Text style={styles.empty}>{emptyText}</Text>;
  if (empty) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {photos.map((p, i) => (
        <View key={`p-${i}`} style={{ position: 'relative' }}>
          <Image source={{ uri: p }} style={{ width: size, height: size, borderRadius: RADIUS.md }} contentFit="cover" />
          {onRemovePhoto && (
            <Pressable testID={`${testIDPrefix}-photo-remove-${i}`} onPress={() => onRemovePhoto(i)} style={styles.rm}>
              <Ionicons name="close" size={14} color="#fff" />
            </Pressable>
          )}
        </View>
      ))}
      {videos.map((v, i) => (
        <View key={`v-${i}`} style={{ position: 'relative' }}>
          <View style={[styles.videoBox, { width: size, height: size }]}>
            <Ionicons name="play-circle" size={32} color={COLORS.brand} />
            <Text style={styles.videoLbl}>Видео {i + 1}</Text>
          </View>
          {onRemoveVideo && (
            <Pressable testID={`${testIDPrefix}-video-remove-${i}`} onPress={() => onRemoveVideo(i)} style={styles.rm}>
              <Ionicons name="close" size={14} color="#fff" />
            </Pressable>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

type PickerRowProps = {
  onAddPhoto?: () => void;
  onTakePhoto?: () => void;
  onAddVideo?: () => void;
  testIDPrefix?: string;
  compact?: boolean;
};

export function MediaPickerRow({ onAddPhoto, onTakePhoto, onAddVideo, testIDPrefix = 'media', compact }: PickerRowProps) {
  return (
    <View style={styles.row}>
      {onTakePhoto && (
        <Pressable testID={`${testIDPrefix}-take-photo`} onPress={onTakePhoto} style={[styles.btn, compact && styles.btnCompact]}>
          <Ionicons name="camera" size={compact ? 16 : 18} color="#fff" />
          {!compact && <Text style={styles.btnText}>Камера</Text>}
        </Pressable>
      )}
      {onAddPhoto && (
        <Pressable testID={`${testIDPrefix}-add-photo`} onPress={onAddPhoto} style={[styles.btn, { backgroundColor: COLORS.brandSecondary }, compact && styles.btnCompact]}>
          <Ionicons name="images" size={compact ? 16 : 18} color="#fff" />
          {!compact && <Text style={styles.btnText}>Фото</Text>}
        </Pressable>
      )}
      {onAddVideo && (
        <Pressable testID={`${testIDPrefix}-add-video`} onPress={onAddVideo} style={[styles.btn, { backgroundColor: '#7C3AED' }, compact && styles.btnCompact]}>
          <Ionicons name="videocam" size={compact ? 16 : 18} color="#fff" />
          {!compact && <Text style={styles.btnText}>Видео</Text>}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { fontSize: FONT.sm, color: COLORS.muted },
  videoBox: { backgroundColor: COLORS.surfaceTertiary, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
  videoLbl: { fontSize: 10, color: COLORS.muted, marginTop: 2 },
  rm: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.error, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.brand, paddingHorizontal: SPACING.md, paddingVertical: 10, borderRadius: RADIUS.md },
  btnCompact: { paddingHorizontal: 10, paddingVertical: 8 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: FONT.sm },
});
