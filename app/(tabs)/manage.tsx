import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Button,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { Colors } from '@/constants/Colors';
import { Config, DRUG_INTERACTIONS, MOCK_MEDICATIONS, MOCK_SUPPLEMENTS, SUGGESTED_MEDICATIONS, SUGGESTED_SUPPLEMENTS } from '@/constants/Config';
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

  const renderSupplementItem = (item: Supplement) => (
    <View key={item.id} style={[styles.supplementItem, { backgroundColor: colors.background }]}>
      <View style={styles.supplementInfo}>
        <Text style={[styles.supplementName, { color: colors.text }]}>{item.name}</Text>
        <Text style={[styles.supplementDetails, { color: colors.icon }]}>
          {item.dosage} • Every {formatFrequency(item.frequency)}
        </Text>
        <Text style={[styles.supplementSupply, { color: colors.icon }]}>
          Supply: {item.supply_amount} units
        </Text>
      </View>
      {isEditMode && (
        <TouchableOpacity 
          style={styles.deleteButton}
          onPress={() => confirmDelete(item)}
        >
          <IconSymbol name="minus.circle" size={24} color={colors.danger} />
        </TouchableOpacity>
      )}
    </View>
  );

  const renderAddButton = (type: 'supplement' | 'medication') => (
    <TouchableOpacity
      style={[styles.addButton, { borderColor: colors.primary }]}
      onPress={() => {
        setAddingType(type);
        setShowAddModal(true);
      }}
    >
      <IconSymbol name="plus.circle" size={20} color={colors.primary} />
      <Text style={[styles.addButtonText, { color: colors.primary }]}>
        Add New {type === 'supplement' ? 'Supplement' : 'Medication'}
      </Text>
    </TouchableOpacity>
  );

  const getSuggestedItems = () => {
    const items = addingType === 'supplement' ? SUGGESTED_SUPPLEMENTS : SUGGESTED_MEDICATIONS;
    if (!searchQuery) return items;
    
    return items.filter(item => 
      item.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <ThemedText type="title" style={[styles.appName, { color: colors.primary }]}>
          {Config.APP_NAME}
        </ThemedText>
        <TouchableOpacity 
          style={styles.editButton}
          onPress={() => setIsEditMode(!isEditMode)}
        >
          <Text style={[styles.editButtonText, { color: colors.primary }]}>
            {isEditMode ? 'Cancel' : 'Edit'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {/* My Supplement Stack Section */}
        <View style={[styles.section, { backgroundColor: colors.cardBackground }]}>
          <View style={styles.sectionHeader}>
            <IconSymbol name="pill" size={24} color={colors.primary} />
            <ThemedText type="subtitle" style={{ color: colors.text }}>
              My Supplement Stack
            </ThemedText>
          </View>
          
          {supplements.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.icon }]}>
              No supplements added yet
            </Text>
          ) : (
            supplements.map(renderSupplementItem)
          )}
          
          {renderAddButton('supplement')}
        </View>

        {/* My Medication Section */}
        <View style={[styles.section, { backgroundColor: colors.cardBackground }]}>
          <View style={styles.sectionHeader}>
            <IconSymbol name="heart.fill" size={24} color={colors.danger} />
            <ThemedText type="subtitle" style={{ color: colors.text }}>
              My Medication
            </ThemedText>
          </View>
          
          {medications.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.icon }]}>
              No medications added yet
            </Text>
          ) : (
            medications.map(renderSupplementItem)
          )}
          
          {renderAddButton('medication')}
        </View>
      </ScrollView>

      {/* Add New Item Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => { setShowAddModal(false); resetForm(); }}>
              <Text style={[styles.cancelButton, { color: colors.primary }]}>Cancel</Text>
            </TouchableOpacity>
            <ThemedText type="defaultSemiBold" style={{ color: colors.text }}>
              Add {addingType === 'supplement' ? 'Supplement' : 'Medication'}
            </ThemedText>
            <TouchableOpacity onPress={addSupplement}>
              <Text style={[styles.addButtonModal, { color: colors.primary }]}>Add</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {/* Search Bar */}
            <TextInput
              style={[styles.input, { 
                backgroundColor: colors.cardBackground, 
                color: colors.text,
                borderColor: colors.primary 
              }]}
              placeholder="Look for a new supplement to add or research"
              placeholderTextColor={colors.icon}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            {/* Suggested Items */}
            <View style={styles.suggestionsContainer}>
              <ThemedText type="defaultSemiBold" style={[styles.sectionTitle, { color: colors.text }]}>
                Suggested {addingType === 'supplement' ? 'Supplements' : 'Medications'}
              </ThemedText>
              
              <View style={styles.suggestionsGrid}>
                {getSuggestedItems().map((item, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[styles.suggestionItem, { 
                      backgroundColor: colors.cardBackground,
                      borderColor: colors.primary 
                    }]}
                    onPress={() => selectSuggestedItem(item)}
                  >
                    <Text style={[styles.suggestionText, { color: colors.text }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.suggestionDosage, { color: colors.icon }]}>
                      {item.defaultDosage}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Form Fields */}
            <View style={styles.formContainer}>
              <TextInput
                style={[styles.input, { 
                  backgroundColor: colors.cardBackground, 
                  color: colors.text,
                  borderColor: colors.primary 
                }]}
                placeholder="Name (e.g., Vitamin D)"
                placeholderTextColor={colors.icon}
                value={name}
                onChangeText={setName}
              />

              <TextInput
                style={[styles.input, { 
                  backgroundColor: colors.cardBackground, 
                  color: colors.text,
                  borderColor: colors.primary 
                }]}
                placeholder="Dosage (e.g., 1000 IU)"
                placeholderTextColor={colors.icon}
                value={dosage}
                onChangeText={setDosage}
              />

              {/* Frequency Picker */}
              <View style={[styles.input, { 
                backgroundColor: colors.cardBackground, 
                borderColor: colors.primary,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between'
              }]}>
                <Text style={{ color: frequency ? colors.text : colors.icon }}>
                  {frequency || 'Select frequency...'}
                </Text>
              </View>
              
              {/* Frequency Options */}
              <View style={styles.frequencyOptions}>
                {['6 hours', '8 hours', '12 hours', '1 day', '2 days', '3 days', '1 week'].map((freq) => (
                  <TouchableOpacity
                    key={freq}
                    style={[
                      styles.frequencyOption,
                      { 
                        backgroundColor: frequency === freq ? colors.primary : colors.cardBackground,
                        borderColor: colors.primary
                      }
                    ]}
                    onPress={() => setFrequency(freq)}
                  >
                    <Text style={{ 
                      color: frequency === freq ? 'white' : colors.text,
                      fontSize: 12
                    }}>
                      {freq}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <ThemedView style={styles.datePickerRow}>
                <ThemedText style={{ color: colors.text }}>First intake time: </ThemedText>
                <Button
                  title={firstTake.toLocaleString()}
                  onPress={() => setShowDatePicker(true)}
                />
              </ThemedView>

              {showDatePicker && (
                <DateTimePicker
                  value={firstTake}
                  mode="datetime"
                  onChange={onDateChange}
                />
              )}

              <TextInput
                style={[styles.input, { 
                  backgroundColor: colors.cardBackground, 
                  color: colors.text,
                  borderColor: colors.primary 
                }]}
                placeholder="Supply amount (number of pills/capsules)"
                placeholderTextColor={colors.icon}
                value={supplyAmount}
                onChangeText={setSupplyAmount}
                keyboardType="numeric"
              />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appName: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  editButton: {
    padding: 8,
  },
  editButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginBottom: 20,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  supplementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  supplementInfo: {
    flex: 1,
  },
  supplementName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  supplementDetails: {
    fontSize: 14,
    marginBottom: 2,
  },
  supplementSupply: {
    fontSize: 12,
  },
  deleteButton: {
    padding: 8,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    marginTop: 8,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    gap: 8,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    fontStyle: 'italic',
    padding: 20,
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  cancelButton: {
    fontSize: 16,
  },
  addButtonModal: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    fontSize: 16,
  },
  suggestionsContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  suggestionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionItem: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
    minWidth: '45%',
  },
  suggestionText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  suggestionDosage: {
    fontSize: 12,
  },
  formContainer: {
    paddingBottom: 40,
  },
  datePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  frequencyOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  frequencyOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
});
