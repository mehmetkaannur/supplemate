import { ThemedText } from '@/components/ThemedText';
import { Colors } from '@/constants/Colors';
import { Config } from '@/constants/Config';
import { useColorScheme } from '@/hooks/useColorScheme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function ResearchScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <ThemedText type="title" style={[styles.appName, { color: colors.primary }]}>
          {Config.APP_NAME}
        </ThemedText>
        <Text style={[styles.headerSubtitle, { color: colors.icon }]}>relevant research</Text>
      </View>

      <View style={styles.content}>
        <Text style={[styles.comingSoon, { color: colors.icon }]}>
          This feature will be implemented soon...
          {'\n\n'}
          Coming features:
          {'\n'}• Research articles about your supplements
          {'\n'}• Clinical studies and findings  
          {'\n'}• Safety information
          {'\n'}• Latest health recommendations
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    alignItems: 'center',
  },
  appName: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 16,
    marginTop: 5,
    opacity: 0.6,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  comingSoon: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
});
