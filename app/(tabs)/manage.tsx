import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import {
    Alert
} from 'react-native';

import { Colors } from '@/constants/Colors';
import { Config, MOCK_MEDICATIONS, MOCK_SUPPLEMENTS } from '@/constants/Config';
import { useColorScheme } from '@/hooks/useColorScheme';

// Updated to match database schema
type Supplement = {
  id: number;
  user_uid: string;
  name: string;
  dosage: string;
  frequency: string | { days?: number; hours?: number }; // Handle both formats
  first_take: string;
  supply_amount: number;
  type: string;
  created_at: string;
  updated_at: string;
};

type SuggestedItem = {
  name: string;
  defaultDosage: string;
  category: string;
};

export default function ManageSupplementsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [medications, setMedications] = useState<Supplement[]>([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addingType, setAddingType] = useState<'supplement' | 'medication'>('supplement');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Form states
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('');
  const [firstTake, setFirstTake] = useState(new Date());
  const [supplyAmount, setSupplyAmount] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    fetchSupplements();
  }, []);

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      fetchSupplements();
    }, [])
  );

  const fetchSupplements = async () => {
    try {
      // Use mock data if API is not available or USE_MOCK_DATA is true
      if (Config.USE_MOCK_DATA) {
        const mockData = [...MOCK_SUPPLEMENTS, ...MOCK_MEDICATIONS];
        const supplementsList = mockData.filter(item => item.type === 'supplement');
        const medicationsList = mockData.filter(item => item.type === 'medication');
        
        setSupplements(supplementsList);
        setMedications(medicationsList);
        return;
      }

      const response = await fetch(
        `${Config.API_URL}/supplements?user_uid=${Config.DEMO_USER_UID}`
      );

      if (!response.ok) throw new Error('Failed to fetch supplements');

      const data: Supplement[] = await response.json();
      
      // Separate supplements from medications
      const supplementsList = data.filter(item => item.type === 'supplement');
      const medicationsList = data.filter(item => item.type === 'medication');
      
      setSupplements(supplementsList);
      setMedications(medicationsList);
    } catch (error) {
      console.error('Error fetching supplements:', error);
      // Fallback to mock data on error
      const mockData = [...MOCK_SUPPLEMENTS, ...MOCK_MEDICATIONS];
      const supplementsList = mockData.filter(item => item.type === 'supplement');
      const medicationsList = mockData.filter(item => item.type === 'medication');
      
      setSupplements(supplementsList);
      setMedications(medicationsList);
    }
  };

  const deleteItem = async (id: number) => {
    console.log('deleteItem called with id:', id);
    
    try {
      // Only try to delete from database if not using mock data
      if (!Config.USE_MOCK_DATA) {
        console.log('Deleting from API...');
        const response = await fetch(`${Config.API_URL}/supplements/${id}`, {
          method: 'DELETE',
        });

        console.log('Delete API response status:', response.status);
        if (!response.ok) throw new Error('Failed to delete supplement');

        const result = await response.json();
        console.log('Delete API response:', result);

        // Refresh the list
        await fetchSupplements();
      } else {
        console.log('Deleting from mock data...');
        // For mock data, remove from local state
        setSupplements(prev => prev.filter(item => item.id !== id));
        setMedications(prev => prev.filter(item => item.id !== id));
      }
      
      // Show success message
      Alert.alert('Success', 'Item deleted successfully!');
      console.log('Delete operation completed successfully');
    } catch (error) {
      console.error('Error deleting supplement:', error);
      Alert.alert('Error', 'Failed to delete item');
    }
  };
}