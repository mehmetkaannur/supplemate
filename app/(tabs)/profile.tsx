import { ThemedText } from '@/components/ThemedText';
import { Colors } from '@/constants/Colors';
import { Config } from '@/constants/Config';
import { useColorScheme } from '@/hooks/useColorScheme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';

interface User {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  lastLogin?: string;
  age?: number;
  height?: number;
  weight?: number;
}

export default function ProfileScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editAge, setEditAge] = useState('');
  const [editHeight, setEditHeight] = useState('');
  const [editWeight, setEditWeight] = useState('');

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem('user');
      if (userData) {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
        // Initialize edit fields with current values
        setEditAge(parsedUser.age?.toString() || '');
        setEditHeight(parsedUser.height?.toString() || '');
        setEditWeight(parsedUser.weight?.toString() || '');
      } else {
        // If no user data found, redirect to welcome
        router.replace('/welcome');
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      router.replace('/welcome');
    }
  };

  const handleLogout = async () => {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Are you sure you want to logout?');
      if (confirmed) {
        try {
          setIsLoading(true);
          await AsyncStorage.removeItem('user');
          router.replace('/welcome');
        } catch (error) {
          console.error('Error during logout:', error);
          window.alert('Error occurred during logout. Please try again.');
        } finally {
          setIsLoading(false);
        }
      }
    } else {
      Alert.alert(
        'Logout',
        'Are you sure you want to logout?',
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Logout',
            style: 'destructive',
            onPress: async () => {
              try {
                setIsLoading(true);
                await AsyncStorage.removeItem('user');
                router.replace('/welcome');
              } catch (error) {
                console.error('Error during logout:', error);
              } finally {
                setIsLoading(false);
              }
            },
          },
        ]
      );
    }
  };

  const handleEditToggle = () => {
    if (isEditing) {
      // Reset edit fields to current values if canceling
      setEditAge(user?.age?.toString() || '');
      setEditHeight(user?.height?.toString() || '');
      setEditWeight(user?.weight?.toString() || '');
    }
    setIsEditing(!isEditing);
  };

  const handleSaveProfile = async () => {
    if (!user) return;

    const ageNum = editAge ? parseInt(editAge) : undefined;
    const heightNum = editHeight ? parseFloat(editHeight) : undefined;
    const weightNum = editWeight ? parseFloat(editWeight) : undefined;

    // Validation
    if (editAge && (isNaN(ageNum!) || ageNum! < 1 || ageNum! > 150)) {
      if (Platform.OS === 'web') {
        window.alert('Please enter a valid age (1-150)');
      } else {
        Alert.alert('Error', 'Please enter a valid age (1-150)');
      }
      return;
    }

    if (editHeight && (isNaN(heightNum!) || heightNum! < 50 || heightNum! > 300)) {
      if (Platform.OS === 'web') {
        window.alert('Please enter a valid height in cm (50-300)');
      } else {
        Alert.alert('Error', 'Please enter a valid height in cm (50-300)');
      }
      return;
    }

    if (editWeight && (isNaN(weightNum!) || weightNum! < 20 || weightNum! > 500)) {
      if (Platform.OS === 'web') {
        window.alert('Please enter a valid weight in kg (20-500)');
      } else {
        Alert.alert('Error', 'Please enter a valid weight in kg (20-500)');
      }
      return;
    }

    setIsLoading(true);

    try {
      // Update user profile
      const response = await fetch(`${Config.API_URL}/auth/update-profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          age: ageNum,
          height: heightNum,
          weight: weightNum,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update profile');
      }

      // Update user data in AsyncStorage
      const updatedUser = { ...user, age: ageNum, height: heightNum, weight: weightNum };
      await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);
      
      setIsEditing(false);
      
      if (Platform.OS === 'web') {
        window.alert('Profile updated successfully!');
      } else {
        Alert.alert('Success', 'Profile updated successfully!');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Profile update failed';
      if (Platform.OS === 'web') {
        window.alert(`Error: ${message}`);
      } else {
        Alert.alert('Update Failed', message);
      }
    } finally {
      setIsLoading(false);
    }
  };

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
          User Profile
        </ThemedText>

        {user ? (
          <View style={styles.userInfo}>
            <View style={styles.infoItem}>
              <ThemedText style={[styles.label, { color: colors.icon }]}>
                Full Name
              </ThemedText>
              <ThemedText style={[styles.value, { color: colors.text }]}>
                {user.fullName}
              </ThemedText>
            </View>

            <View style={styles.infoItem}>
              <ThemedText style={[styles.label, { color: colors.icon }]}>
                Email
              </ThemedText>
              <ThemedText style={[styles.value, { color: colors.text }]}>
                {user.email}
              </ThemedText>
            </View>

            <View style={styles.infoItem}>
              <ThemedText style={[styles.label, { color: colors.icon }]}>
                Member Since
              </ThemedText>
              <ThemedText style={[styles.value, { color: colors.text }]}>
                {new Date(user.createdAt).toLocaleDateString()}
              </ThemedText>
            </View>

            {user.lastLogin && (
              <View style={styles.infoItem}>
                <ThemedText style={[styles.label, { color: colors.icon }]}>
                  Last Login
                </ThemedText>
                <ThemedText style={[styles.value, { color: colors.text }]}>
                  {new Date(user.lastLogin).toLocaleString()}
                </ThemedText>
              </View>
            )}

            {/* Health Information Section */}
            <View style={styles.healthSection}>
              <View style={styles.sectionHeader}>
                <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
                  Health Information
                </ThemedText>
                <TouchableOpacity
                  style={[styles.editButton, { backgroundColor: colors.primary }]}
                  onPress={isEditing ? handleSaveProfile : handleEditToggle}
                  disabled={isLoading}
                >
                  <ThemedText style={styles.editButtonText}>
                    {isLoading ? 'Saving...' : isEditing ? 'Save' : 'Edit'}
                  </ThemedText>
                </TouchableOpacity>
              </View>

              {isEditing && (
                <TouchableOpacity
                  style={[styles.cancelButton, { backgroundColor: '#ccc' }]}
                  onPress={handleEditToggle}
                  disabled={isLoading}
                >
                  <ThemedText style={styles.cancelButtonText}>Cancel</ThemedText>
                </TouchableOpacity>
              )}

              <View style={styles.infoItem}>
                <ThemedText style={[styles.label, { color: colors.icon }]}>
                  Age
                </ThemedText>
                {isEditing ? (
                  <TextInput
                    style={[styles.editInput, { color: colors.text, borderColor: colors.icon }]}
                    value={editAge}
                    onChangeText={setEditAge}
                    placeholder="Enter age"
                    keyboardType="numeric"
                    placeholderTextColor={colors.icon}
                  />
                ) : (
                  <ThemedText style={[styles.value, { color: colors.text }]}>
                    {user.age ? `${user.age} years` : 'Not set'}
                  </ThemedText>
                )}
              </View>

              <View style={styles.infoItem}>
                <ThemedText style={[styles.label, { color: colors.icon }]}>
                  Height
                </ThemedText>
                {isEditing ? (
                  <TextInput
                    style={[styles.editInput, { color: colors.text, borderColor: colors.icon }]}
                    value={editHeight}
                    onChangeText={setEditHeight}
                    placeholder="Enter height (cm)"
                    keyboardType="decimal-pad"
                    placeholderTextColor={colors.icon}
                  />
                ) : (
                  <ThemedText style={[styles.value, { color: colors.text }]}>
                    {user.height ? `${user.height} cm` : 'Not set'}
                  </ThemedText>
                )}
              </View>

              <View style={styles.infoItem}>
                <ThemedText style={[styles.label, { color: colors.icon }]}>
                  Weight
                </ThemedText>
                {isEditing ? (
                  <TextInput
                    style={[styles.editInput, { color: colors.text, borderColor: colors.icon }]}
                    value={editWeight}
                    onChangeText={setEditWeight}
                    placeholder="Enter weight (kg)"
                    keyboardType="decimal-pad"
                    placeholderTextColor={colors.icon}
                  />
                ) : (
                  <ThemedText style={[styles.value, { color: colors.text }]}>
                    {user.weight ? `${user.weight} kg` : 'Not set'}
                  </ThemedText>
                )}
              </View>
            </View>

            <TouchableOpacity
              style={[styles.logoutButton, { backgroundColor: '#ff4444' }]}
              onPress={handleLogout}
              disabled={isLoading}
            >
              <ThemedText style={styles.logoutButtonText}>
                {isLoading ? 'Logging out...' : 'Logout'}
              </ThemedText>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.placeholder}>
            <ThemedText style={[styles.placeholderText, { color: colors.icon }]}>
              Loading user information...
            </ThemedText>
          </View>
        )}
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
  userInfo: {
    width: '100%',
    maxWidth: 400,
  },
  infoItem: {
    marginBottom: 20,
    paddingVertical: 15,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(125, 211, 198, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 198, 0.3)',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 5,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 16,
    fontWeight: '400',
  },
  logoutButton: {
    marginTop: 40,
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 12,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  placeholder: {
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 16,
    fontStyle: 'italic',
  },
  healthSection: {
    marginTop: 30,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  editButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  editButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 15,
    alignSelf: 'flex-end',
  },
  cancelButtonText: {
    color: '#333',
    fontSize: 14,
    fontWeight: '600',
  },
  editInput: {
    fontSize: 16,
    fontWeight: '400',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 5,
  },
});
