import { ThemedText } from '@/components/ThemedText';
import { Config } from '@/constants/Config';
import { useThemeColor } from '@/hooks/useThemeColor';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

function handleAlert(error: string, msg: string) {
    if (Platform.OS === 'web') {
        window.alert(`${error}\n\n${msg}`);
    } else {
        Alert.alert(error, msg);
    }
}

function handleSuccessAlert(title: string, message: string, buttonText: string, onPress: () => void): void {
    if (Platform.OS === 'web') {
        window.alert(`${title}\n\n${message}`);
        onPress();
    } else {
        Alert.alert(
            title,
            message,
            [
                {
                    text: buttonText,
                    onPress: onPress,
                }
            ]
        );
    }
}

export default function QuestionnaireScreen() {
    // Get search params to determine if this is an update mode
    const params = useLocalSearchParams();
    const isUpdateMode = params.update === 'true';
    const prefilledAge = params.age as string || '';
    const prefilledHeight = params.height as string || '';
    const prefilledWeight = params.weight as string || '';

    const [age, setAge] = useState(prefilledAge);
    const [height, setHeight] = useState(prefilledHeight);
    const [weight, setWeight] = useState(prefilledWeight);
    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter();

    const backgroundColor = useThemeColor({}, 'background');
    const textColor = useThemeColor({}, 'text');
    const primaryColor = useThemeColor({}, 'primary');

    const handleComplete = async () => {
        if (!age || !height || !weight) {
            handleAlert('Error', 'Please fill in all fields');
            return;
        }

        const ageNum = parseInt(age);
        const heightNum = parseFloat(height);
        const weightNum = parseFloat(weight);

        if (isNaN(ageNum) || ageNum < 1 || ageNum > 150) {
            handleAlert('Error', 'Please enter a valid age (1-150)');
            return;
        }

        if (isNaN(heightNum) || heightNum < 50 || heightNum > 300) {
            handleAlert('Error', 'Please enter a valid height in cm (50-300)');
            return;
        }

        if (isNaN(weightNum) || weightNum < 20 || weightNum > 500) {
            handleAlert('Error', 'Please enter a valid weight in kg (20-500)');
            return;
        }

        setIsLoading(true);

        try {
            // Get the current user data from AsyncStorage
            const userData = await AsyncStorage.getItem('user');
            if (!userData) {
                throw new Error('User data not found');
            }

            const user = JSON.parse(userData);

            // Update user profile with health data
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

            if (isUpdateMode) {
                // If in update mode, show success and go back to profile
                handleSuccessAlert(
                    'Profile Updated',
                    'Your profile information has been updated successfully.',
                    'Back to Profile',
                    () => router.back()
                );
            } else {
                // If in signup mode, navigate to main app
                handleSuccessAlert(
                    'Account Created Successfully',
                    'Welcome to SuppleMate! You can now access all features.',
                    'Get Started',
                    () => router.replace('/(tabs)')
                );
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Profile update failed';
            handleAlert('Update Failed', message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor }]}>
            <StatusBar style="auto" />
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.keyboardAvoidingView}
            >
                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    <View style={styles.headerContainer}>
                        <ThemedText type="title" style={[styles.title, { color: primaryColor }]}>
                            {isUpdateMode ? 'Update Your Profile' : 'Complete Your Profile'}
                        </ThemedText>
                        <ThemedText style={styles.subtitle}>
                            {isUpdateMode ? 'Update your health information' : 'Help us personalize your supplement experience'}
                        </ThemedText>
                    </View>

                    <View style={styles.formContainer}>
                        <View style={styles.inputContainer}>
                            <ThemedText style={[styles.label, { color: textColor }]}>
                                Age
                            </ThemedText>
                            <View style={[styles.inputWrapper, { borderColor: '#E5E5E5' }]}>
                                <ThemedText style={styles.inputIcon}>🎂</ThemedText>
                                <TextInput
                                    style={[styles.input, { color: textColor }]}
                                    placeholder="25"
                                    placeholderTextColor="#999"
                                    value={age}
                                    onChangeText={setAge}
                                    keyboardType="numeric"
                                />
                                <ThemedText style={styles.unit}>years</ThemedText>
                            </View>
                        </View>

                        <View style={styles.inputContainer}>
                            <ThemedText style={[styles.label, { color: textColor }]}>
                                Height
                            </ThemedText>
                            <View style={[styles.inputWrapper, { borderColor: '#E5E5E5' }]}>
                                <ThemedText style={styles.inputIcon}>📏</ThemedText>
                                <TextInput
                                    style={[styles.input, { color: textColor }]}
                                    placeholder="175"
                                    placeholderTextColor="#999"
                                    value={height}
                                    onChangeText={setHeight}
                                    keyboardType="decimal-pad"
                                />
                                <ThemedText style={styles.unit}>cm</ThemedText>
                            </View>
                        </View>

                        <View style={styles.inputContainer}>
                            <ThemedText style={[styles.label, { color: textColor }]}>
                                Weight
                            </ThemedText>
                            <View style={[styles.inputWrapper, { borderColor: '#E5E5E5' }]}>
                                <ThemedText style={styles.inputIcon}>⚖️</ThemedText>
                                <TextInput
                                    style={[styles.input, { color: textColor }]}
                                    placeholder="70"
                                    placeholderTextColor="#999"
                                    value={weight}
                                    onChangeText={setWeight}
                                    keyboardType="decimal-pad"
                                />
                                <ThemedText style={styles.unit}>kg</ThemedText>
                            </View>
                        </View>

                        <TouchableOpacity
                            style={[styles.completeButton, { backgroundColor: primaryColor }]}
                            onPress={handleComplete}
                            disabled={isLoading}
                        >
                            <ThemedText style={styles.completeButtonText}>
                                {isLoading
                                    ? (isUpdateMode ? 'UPDATING...' : 'CREATING ACCOUNT...')
                                    : (isUpdateMode ? 'UPDATE PROFILE' : 'SIGN UP')
                                }
                            </ThemedText>
                        </TouchableOpacity>

                        {isUpdateMode && (
                            <TouchableOpacity
                                style={[styles.cancelButton, { borderColor: primaryColor }]}
                                onPress={() => router.back()}
                                disabled={isLoading}
                            >
                                <ThemedText style={[styles.cancelButtonText, { color: primaryColor }]}>
                                    CANCEL
                                </ThemedText>
                            </TouchableOpacity>
                        )}
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    keyboardAvoidingView: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingHorizontal: 32,
        paddingVertical: 20,
    },
    headerContainer: {
        alignItems: 'center',
        marginBottom: 50,
    },
    title: {
        fontSize: 32,
        fontWeight: '300',
        letterSpacing: 1,
        marginBottom: 12,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        paddingHorizontal: 20,
    },
    formContainer: {
        width: '100%',
    },
    inputContainer: {
        marginBottom: 24,
    },
    label: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 8,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8F9FA',
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 16,
    },
    inputIcon: {
        fontSize: 16,
        marginRight: 12,
    },
    input: {
        flex: 1,
        fontSize: 16,
        fontWeight: '400',
    },
    unit: {
        fontSize: 14,
        color: '#666',
        marginLeft: 8,
    },
    completeButton: {
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        marginTop: 20,
    },
    completeButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
        letterSpacing: 0.5,
    },
    cancelButton: {
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        marginTop: 12,
        borderWidth: 2,
        backgroundColor: 'transparent',
    },
    cancelButtonText: {
        fontSize: 16,
        fontWeight: '600',
        letterSpacing: 0.5,
    },
});
