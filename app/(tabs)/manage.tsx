import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Platform
} from 'react-native';

import { Colors } from '@/constants/Colors';
import { Config, DRUG_INTERACTIONS, MOCK_MEDICATIONS, MOCK_SUPPLEMENTS } from '@/constants/Config';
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

  const confirmDelete = (item: Supplement) => {
      Alert.alert(
        'Delete Item',
        `Are you sure you want to delete ${item.name}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => deleteItem(item.id) }
        ]
      );
    };
  
    const checkDrugInteractions = (newItemName: string): { safe: boolean; interactions: string[] } => {
      const allCurrentItems = [...supplements, ...medications].map(item => item.name);
      const interactions: string[] = [];
  
      // Check if the new item has interactions with existing items
      if (DRUG_INTERACTIONS[newItemName]) {
        const conflictingItems = DRUG_INTERACTIONS[newItemName].filter((drug: string) => 
          allCurrentItems.some(current => current.toLowerCase().includes(drug.toLowerCase()))
        );
        interactions.push(...conflictingItems);
      }
  
      // Check if existing items have interactions with the new item
      for (const existingItem of allCurrentItems) {
        if (DRUG_INTERACTIONS[existingItem] && 
            DRUG_INTERACTIONS[existingItem].some((drug: string) => 
              newItemName.toLowerCase().includes(drug.toLowerCase())
            )) {
          interactions.push(existingItem);
        }
      }
  
      return {
        safe: interactions.length === 0,
        interactions: [...new Set(interactions)] // Remove duplicates
      };
    };
  
    const addSupplement = async () => {
      console.log('addSupplement called with:', { name, dosage, frequency, supplyAmount });
      
      if (!name || !dosage || !frequency) {
        Alert.alert('Error', 'Please fill in all required fields');
        return;
      }
  
      // Check drug interactions
      const interactionCheck = checkDrugInteractions(name);
      
      if (!interactionCheck.safe) {
        Alert.alert(
          'Drug Interaction Warning',
          `⚠️ ${name} may interact with: ${interactionCheck.interactions.join(', ')}.\n\nPlease consult with your doctor before taking these together.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Doctor Approved', 
              onPress: () => proceedWithAdd() 
            }
          ]
        );
        return;
      } else {
        // No interactions, proceed directly without additional alert
        await proceedWithAdd();
      }
    };
  
    const proceedWithAdd = async () => {
      console.log('proceedWithAdd called');
      
      // Convert frequency string to object format expected by database
      let frequencyObj;
      if (frequency.includes('hour')) {
        const hours = parseInt(frequency.match(/\d+/)?.[0] || '24');
        frequencyObj = { hours };
      } else if (frequency.includes('day')) {
        const days = parseInt(frequency.match(/\d+/)?.[0] || '1');
        frequencyObj = { days };
      } else if (frequency.includes('week')) {
        const weeks = parseInt(frequency.match(/\d+/)?.[0] || '1');
        frequencyObj = { days: weeks * 7 }; // Convert weeks to days
      } else {
        // Default to daily if unclear
        frequencyObj = { days: 1 };
      }
  
      const payload = {
        user_uid: Config.DEMO_USER_UID,
        name,
        dosage,
        frequency: frequencyObj,
        first_take: firstTake.toISOString(),
        supply_amount: parseInt(supplyAmount, 10) || 1,
        type: addingType
      };
  
      console.log('Payload to send:', payload);
  
      try {
        // Only try to save to database if not using mock data
        if (!Config.USE_MOCK_DATA) {
          console.log('Sending to API...');
          const response = await fetch(`${Config.API_URL}/supplements`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload),
          });
  
          console.log('API response status:', response.status);
          if (!response.ok) throw new Error('Failed to add supplement');
          
          const result = await response.json();
          console.log('API response data:', result);
        } else {
          console.log('Using mock data mode');
          // For mock data, simulate adding to local state
          const newItem = {
            ...payload,
            id: Math.max(...supplements.map(s => s.id), ...medications.map(m => m.id), 0) + 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
  
          if (addingType === 'supplement') {
            setSupplements(prev => [...prev, newItem]);
          } else {
            setMedications(prev => [...prev, newItem]);
          }
        }
  
        // Reset form and close modal
        resetForm();
        setShowAddModal(false);
        
        // Refresh the list if using real API
        if (!Config.USE_MOCK_DATA) {
          await fetchSupplements();
        }
        
        // Show success message
        Alert.alert('Success', `${name} has been added successfully!`);
        console.log('Add operation completed successfully');
      } catch (error) {
        console.error('Error adding supplement:', error);
        Alert.alert('Error', 'Failed to add supplement');
      }
    };
  
    const resetForm = () => {
      setName('');
      setDosage('');
      setFrequency('');
      setFirstTake(new Date());
      setSupplyAmount('');
      setSearchQuery('');
    };
  
    const selectSuggestedItem = (item: SuggestedItem) => {
      setName(item.name);
      setDosage(item.defaultDosage);
      setFrequency('1 day'); // Default frequency
      setSupplyAmount('30'); // Default supply
    };
  
    const onDateChange = (event: any, selectedDate?: Date) => {
      setShowDatePicker(Platform.OS === 'ios');
      if (selectedDate) {
        setFirstTake(selectedDate);
      }
    };
  
    const formatFrequency = (frequency: string | { days?: number; hours?: number; seconds?: number }): string => {
      if (typeof frequency === 'string') {
        return frequency;
      }
      if (frequency.days) {
        return `${frequency.days} day${frequency.days > 1 ? 's' : ''}`;
      }
      if (frequency.hours) {
        return `${frequency.hours} hour${frequency.hours > 1 ? 's' : ''}`;
      }
      if (frequency.seconds) {
        // Handle the backend bug where hours are stored as seconds
        const value = frequency.seconds;
        if (value <= 168) { // Reasonable range for hours
          return `${value} hour${value > 1 ? 's' : ''}`;
        } else {
          const hours = Math.round(value / 3600);
          return `${hours} hour${hours > 1 ? 's' : ''}`;
        }
      }
      return 'Unknown';
    };
 
}