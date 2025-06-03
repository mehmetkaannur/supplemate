// @ts-ignore: allow synthetic default imports
// @ts-ignore: expo-router module resolution
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useRouter } from 'expo-router';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
const MaterialIcons = require('@expo/vector-icons/MaterialIcons').default;

export default function Login() {
    const router = useRouter();
    const colorScheme = useColorScheme();
    const theme = Colors[colorScheme ?? 'light'];

    return (
        <ThemedView style={styles.container} lightColor={theme.background} darkColor={theme.background}>
            <ThemedText type="title" style={styles.title} lightColor={theme.text} darkColor={theme.text}>
                SuppleMate
            </ThemedText>
            <ThemedText style={styles.subtitle} lightColor={theme.text} darkColor={theme.text}>
                Log in to your account
            </ThemedText>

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
                    placeholder="********"
                    placeholderTextColor={theme.icon}
                    secureTextEntry
                />
            </View>

            <TouchableOpacity style={styles.forgotContainer} onPress={() => { /* TODO: handle forgot password */ }}>
                <ThemedText type="link" lightColor={theme.tint} darkColor={theme.tint}>
                    Forgot Password?
                </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
                style={[styles.button, { backgroundColor: theme.tint }]}
                onPress={() => { /* TODO: handle login */ }}
            >
                <ThemedText style={styles.buttonText} lightColor="#fff" darkColor="#fff">
                    LOG IN
                </ThemedText>
            </TouchableOpacity>

            <View style={styles.footer}>
                <ThemedText style={styles.footerText} lightColor={theme.text} darkColor={theme.text}>
                    Don’t have an account?
                </ThemedText>
                <TouchableOpacity onPress={() => router.push('/signup')}>
                    <ThemedText type="link" lightColor={theme.tint} darkColor={theme.tint}>
                        Sign Up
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
    forgotContainer: {
        alignSelf: 'flex-end',
        marginRight: 10,
        marginTop: 5,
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
