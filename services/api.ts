import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

// API Configuration
const API_BASE_URL = __DEV__
    ? 'http://localhost:3000'  // Development
    : 'https://supplemate-api2.impaas.uk/'; // Production

// Storage key for the auth token
const TOKEN_STORAGE_KEY = 'auth_token';

// Types for our API responses
export interface User {
    id: string;
    fullName: string;
    email: string;
    createdAt: string;
    lastLogin?: string;
}

export interface AuthResponse {
    message: string;
    user: User;
    token: string;
}

export interface ApiError {
    error: string;
}

// API Service Class
class ApiService {
    private token: string | null = null;

    // Set authentication token
    setToken(token: string | null) {
        this.token = token;

        // Persist token to AsyncStorage
        if (token) {
            AsyncStorage.setItem(TOKEN_STORAGE_KEY, token).catch(error => {
                console.error('Error storing token:', error);
            });
        } else {
            // Remove token from AsyncStorage
            AsyncStorage.removeItem(TOKEN_STORAGE_KEY).catch(error => {
                console.error('Error removing token:', error);
            });
        }
    }

    // Get authentication token
    getToken(): string | null {
        return this.token;
    }

    // Load token from storage on app startup
    async loadToken(): Promise<string | null> {
        try {
            const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
            this.token = token;
            return token;
        } catch (error) {
            console.error('Error loading token:', error);
            return null;
        }
    }

    // Clear token from memory and storage
    async clearToken(): Promise<void> {
        this.token = null;
        try {
            await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
        } catch (error) {
            console.error('Error clearing token:', error);
        }
    }

    // Generic API request method
    private async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const url = `${API_BASE_URL}${endpoint}`;

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...((options.headers as Record<string, string>) || {}),
        };

        // Add authorization header if token exists
        if (this.token) {
            headers.Authorization = `Bearer ${this.token}`;
        }

        try {
            const response = await fetch(url, {
                ...options,
                headers,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || `HTTP error! status: ${response.status}`);
            }

            return data;
        } catch (error) {
            console.error('API Request Error:', error);

            if (error instanceof Error) {
                throw error;
            }

            throw new Error('Network error occurred');
        }
    }

    // Authentication Methods
    async signup(fullName: string, email: string, password: string): Promise<AuthResponse> {
        const response = await this.request<AuthResponse>('/auth/signup', {
            method: 'POST',
            body: JSON.stringify({
                fullName,
                email,
                password,
            }),
        });

        // Store token after successful signup
        if (response.token) {
            this.setToken(response.token);
        }

        return response;
    }

    async login(email: string, password: string): Promise<AuthResponse> {
        const response = await this.request<AuthResponse>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                email,
                password,
            }),
        });

        // Store token after successful login
        if (response.token) {
            this.setToken(response.token);
        }

        return response;
    }

    async logout(): Promise<{ message: string }> {
        try {
            const response = await this.request<{ message: string }>('/auth/logout', {
                method: 'POST',
            });

            // Clear token after logout
            this.setToken(null);

            return response;
        } catch (error) {
            // Even if the request fails, clear the token
            this.setToken(null);
            throw error;
        }
    }

    async verifyToken(): Promise<{ message: string; user: Omit<User, 'createdAt' | 'lastLogin'> }> {
        return this.request('/auth/verify');
    }

    async getProfile(): Promise<{ user: User }> {
        return this.request('/auth/profile');
    }

    // Helper method to handle common API errors
    handleApiError(error: unknown): string {
        if (error instanceof Error) {
            return error.message;
        }
        return 'An unexpected error occurred';
    }

    // Helper method to show error alerts
    showErrorAlert(error: unknown, title: string = 'Error') {
        const message = this.handleApiError(error);
        Alert.alert(title, message);
    }
}

// Create and export a singleton instance
export const apiService = new ApiService();

// Helper functions for easy access
export const authApi = {
    signup: apiService.signup.bind(apiService),
    login: apiService.login.bind(apiService),
    logout: apiService.logout.bind(apiService),
    verifyToken: apiService.verifyToken.bind(apiService),
    getProfile: apiService.getProfile.bind(apiService),
    setToken: apiService.setToken.bind(apiService),
    getToken: apiService.getToken.bind(apiService),
    loadToken: apiService.loadToken.bind(apiService),
    clearToken: apiService.clearToken.bind(apiService),
    handleError: apiService.handleApiError.bind(apiService),
    showErrorAlert: apiService.showErrorAlert.bind(apiService),
};

export default apiService;
