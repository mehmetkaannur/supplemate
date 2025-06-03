// @ts-ignore: allow synthetic default imports
// @ts-ignore: expo-router module resolution
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useRouter } from 'expo-router';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
// @ts-ignore: expo-vector-icons module resolution
const MaterialIcons = require('@expo/vector-icons/MaterialIcons').default;

export default function SignUp() {
    const router = useRouter();
    const colorScheme = useColorScheme();
    const theme = Colors[colorScheme ?? 'light'];

    return (
        <ThemedView style={styles.container} lightColor={theme.background} darkColor={theme.background}>
            <ThemedText type="title" style={styles.title} lightColor={theme.text} darkColor={theme.text}>
                SuppleMate
            </ThemedText>
            <ThemedText style={styles.subtitle} lightColor={theme.text} darkColor={theme.text}>
                Create an account
            </ThemedText>

            <View style={[styles.inputContainer, { backgroundColor: theme.cardBackground }]}>
                <MaterialIcons name="person" size={24} color={theme.icon} />
                <TextInput
                    style={[styles.input, { color: theme.text }]}
                    placeholder="Full Name"
                    placeholderTextColor={theme.icon}
                />
            </View>

            <View style={[styles.inputContainer, { backgroundColor: theme.cardBackground }]}>
                <MaterialIcons name="person" size={24} color={theme.icon} />
                <TextInput
                    style={[styles.input, { color: theme.text }]}
                    placeholder="elon@tesla.com"
                    placeholderTextColor={theme.icon}
                    keyboardType="email-address"
                    autoCapitalize="none"
                />
            </View>

            <View style={[styles.inputContainer, { backgroundColor: theme.cardBackground }]}>
                <MaterialIcons name="lock" size={24} color={theme.icon} />
                <TextInput
                    style={[styles.input, { color: theme.text }]}
                    placeholder="Password"
                    placeholderTextColor={theme.icon}
                    secureTextEntry
                />
            </View>

            <View style={[styles.inputContainer, { backgroundColor: theme.cardBackground }]}>
                <MaterialIcons name="lock" size={24} color={theme.icon} />
                <TextInput
                    style={[styles.input, { color: theme.text }]}
                    placeholder="Confirm Password"
                    placeholderTextColor={theme.icon}
                    secureTextEntry
                />
            </View>

            <TouchableOpacity
                style={[styles.button, { backgroundColor: theme.tint }]}
                onPress={() => { /* TODO: handle signup */ }}
            >
                <ThemedText style={styles.buttonText} lightColor="#fff" darkColor="#fff">
                    SIGN UP
                </ThemedText>
            </TouchableOpacity>

            <View style={styles.footer}>
                <ThemedText style={styles.footerText} lightColor={theme.text} darkColor={theme.text}>
                    Already have an account?
                </ThemedText>
                <TouchableOpacity onPress={() => router.push('/login')}>
                    <ThemedText type="link" lightColor={theme.tint} darkColor={theme.tint}>
                        Login here
                    </ThemedText>
                </TouchableOpacity>
            </View>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
    title: {
        fontSize: 32,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 16,
        marginBottom: 30,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 8,
        paddingHorizontal: 15,
        marginVertical: 8,
        width: '100%',
        height: 50,
    },
    input: {
        flex: 1,
        marginLeft: 10,
        height: '100%',
        fontSize: 16,
    },
    button: {
        marginTop: 20,
        borderRadius: 8,
        width: '100%',
        paddingVertical: 15,
        alignItems: 'center',
    },
    buttonText: {
        fontSize: 16,
        fontWeight: '600',
    },
    footer: {
        flexDirection: 'row',
        marginTop: 30,
    },
    footerText: {
        fontSize: 14,
    },
});