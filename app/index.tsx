import { useRouter } from 'expo-router';
import { useEffect } from 'react';

export default function Index() {
    const router = useRouter();

    useEffect(() => {
        // For now, always redirect to welcome screen
        // In a real app, you'd check authentication status here
        router.replace('/welcome');
    }, []);

    return null;
}
