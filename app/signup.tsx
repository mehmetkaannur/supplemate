import { AuthContext } from '@/app/context/AuthContext';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Link, useRouter } from 'expo-router';
import { useContext, useState } from 'react';
import { Button, StyleSheet, TextInput, View } from 'react-native';

const API_URL = 'https://supplemate-api2.impaas.uk';

export default function SignupScreen() {
    const router = useRouter();
    const { login } = useContext(AuthContext);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSignup = async () => {
        setError('');
        try {
            const response = await fetch(`${API_URL}/auth/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password }),
            });
            const data = await response.json();
            if (!response.ok) {
                setError(data.error || 'Signup failed');
                return;
            }
            await login(data.token, data.user);
            router.replace('/questionnaire');
        } catch (err) {
            setError('Network error');
        }
    };

    return (
        <ThemedView style={styles.container}>
            <ThemedText type="title">Create an account</ThemedText>
            {error ? <ThemedText type="error">{error}</ThemedText> : null}
            <TextInput
                style={styles.input}
                placeholder="Name"
                value={name}
                onChangeText={setName}
            />
            <TextInput
                style={styles.input}
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
            />
            <TextInput
                style={styles.input}
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
            />
            <Button title="SIGN UP" onPress={handleSignup} />
            <View style={styles.footer}>
                <ThemedText>Already have an account? </ThemedText>
                <Link href="/login" style={styles.link}>Login here</Link>
            </View>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        padding: 16,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 8,
        padding: 12,
        marginVertical: 8,
    },
    footer: {
        flexDirection: 'row',
        marginTop: 16,
        justifyContent: 'center',
    },
    link: {
        color: '#3ebd93',
        fontWeight: 'bold',
    },
});
