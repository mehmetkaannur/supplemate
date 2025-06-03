import * as SecureStore from 'expo-secure-store';
import * as React from 'react';
import { createContext, useEffect, useState } from 'react';

type AuthContextType = {
    token: string | null;
    user: { id: string; name?: string; email: string } | null;
    login: (token: string, user: { id: string; name?: string; email: string }) => Promise<void>;
    logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextType>({
    token: null,
    user: null,
    login: async () => { },
    logout: async () => { }
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [token, setToken] = useState<string | null>(null);
    const [user, setUser] = useState<{ id: string; name?: string; email: string } | null>(null);

    useEffect(() => {
        const loadAuth = async () => {
            const storedToken = await SecureStore.getItemAsync('authToken');
            const storedUser = await SecureStore.getItemAsync('authUser');
            if (storedToken && storedUser) {
                setToken(storedToken);
                setUser(JSON.parse(storedUser));
            }
        };
        loadAuth();
    }, []);

    const login = async (newToken: string, newUser: { id: string; name?: string; email: string }) => {
        setToken(newToken);
        setUser(newUser);
        await SecureStore.setItemAsync('authToken', newToken);
        await SecureStore.setItemAsync('authUser', JSON.stringify(newUser));
    };

    const logout = async () => {
        setToken(null);
        setUser(null);
        await SecureStore.deleteItemAsync('authToken');
        await SecureStore.deleteItemAsync('authUser');
    };

    return (
        <AuthContext.Provider value={{ token, user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
