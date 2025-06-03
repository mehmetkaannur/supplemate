import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { authApi, User } from '../services/api';

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<void>;
    signup: (fullName: string, email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const isAuthenticated = !!user;

    // Check if user is authenticated on app start
    useEffect(() => {
        checkAuthStatus();
    }, []);

    const checkAuthStatus = async () => {
        setIsLoading(true);
        try {
            // Load token from AsyncStorage first
            const token = await authApi.loadToken();
            if (token) {
                // Verify the token with the server
                const response = await authApi.verifyToken();
                if (response.user) {
                    // Get full user profile
                    const profileResponse = await authApi.getProfile();
                    setUser(profileResponse.user);
                }
            }
        } catch (error) {
            // Token is invalid or expired, clear it
            await authApi.clearToken();
            setUser(null);
        } finally {
            setIsLoading(false);
        }
    };

    const login = async (email: string, password: string) => {
        setIsLoading(true);
        try {
            const response = await authApi.login(email, password);
            setUser(response.user);
        } catch (error) {
            throw error; // Re-throw to handle in component
        } finally {
            setIsLoading(false);
        }
    };

    const signup = async (fullName: string, email: string, password: string) => {
        setIsLoading(true);
        try {
            const response = await authApi.signup(fullName, email, password);
            setUser(response.user);
        } catch (error) {
            throw error; // Re-throw to handle in component
        } finally {
            setIsLoading(false);
        }
    };

    const logout = async () => {
        setIsLoading(true);
        try {
            await authApi.logout();
        } catch (error) {
            // Even if logout fails on backend, clear local state
            console.warn('Logout request failed:', error);
        } finally {
            await authApi.clearToken();
            setUser(null);
            setIsLoading(false);
        }
    };

    const refreshUser = async () => {
        if (!isAuthenticated) return;

        try {
            const response = await authApi.getProfile();
            setUser(response.user);
        } catch (error) {
            // If refresh fails, user might need to re-login
            console.error('Failed to refresh user:', error);
            await logout();
        }
    };

    const value: AuthContextType = {
        user,
        isLoading,
        isAuthenticated,
        login,
        signup,
        logout,
        refreshUser,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export default AuthContext;
