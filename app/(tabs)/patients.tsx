import { ThemedText } from '@/components/ThemedText';
import { Colors } from '@/constants/Colors';
import { Config } from '@/constants/Config';
import { useColorScheme } from '@/hooks/useColorScheme';
import { ScrollView, StyleSheet, View } from 'react-native';

export default function PatientsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <ThemedText type="title" style={[styles.appName, { color: colors.primary }]}>
          {Config.APP_NAME}
        </ThemedText>
      </View>

      <View style={styles.content}>
        <ThemedText type="subtitle" style={[styles.title, { color: colors.text }]}>
          My Patients
        </ThemedText>

        <View style={styles.placeholder}>
          <ThemedText style={[styles.placeholderText, { color: colors.icon }]}>
            Patient management features coming soon...
          </ThemedText>
          <ThemedText style={[styles.placeholderSubtext, { color: colors.icon }]}>
            This page will allow you to view and manage your patients' supplement recommendations.
          </ThemedText>
        </View>
      </View>
    </ScrollView>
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 40,
  },
  placeholder: {
    alignItems: 'center',
    marginTop: 60,
    paddingHorizontal: 40,
  },
  placeholderText: {
    fontSize: 18,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 15,
  },
  placeholderSubtext: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});