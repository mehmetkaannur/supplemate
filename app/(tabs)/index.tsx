import DateTimePicker from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { Button, FlatList, Platform, StyleSheet, TextInput } from 'react-native';

import ParallaxScrollView from '@/components/ParallaxScrollView';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';

// Updated to match database schema
type Supplement = {
  id: number;
  user_uid: string;
  name: string;
  dosage: string;
  frequency: string;
  first_take: string;
  supply_amount: number;
  created_at: string;
  updated_at: string;
};

// For development, using a hardcoded user ID
const DEMO_USER_UID = "123e4567-e89b-12d3-a456-426614174000"; // Replace with actual UUID
const API_URL = "https://supplemate-api2.impaas.uk";

export default function HomeScreen() {
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('');
  const [firstTake, setFirstTake] = useState(new Date());
  const [supplyAmount, setSupplyAmount] = useState('');
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    fetchSupplements();
  }, []);

  const fetchSupplements = async () => {
    try {
      const response = await fetch(
        `${API_URL}/supplements?user_uid=${DEMO_USER_UID}`
      );

      if (!response.ok) throw new Error('Failed to fetch supplements');

      const data = await response.json();
      setSupplements(data);
    } catch (error) {
      console.error('Error fetching supplements:', error);
    }
  };

  const addSupplement = async () => {
    // Convert frequency to PostgreSQL interval format (e.g., "8 hours", "1 day")
    // This is a simplification - you might want more validation
    const intervalFrequency = frequency;

    const payload = {
      user_uid: DEMO_USER_UID,  // Add user_uid to the payload
      name,
      dosage,
      frequency: intervalFrequency,
      first_take: firstTake.toISOString(),
      supply_amount: parseInt(supplyAmount, 10) || 1
    };

    try {
      const response = await fetch(`${API_URL}/supplements`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) throw new Error('Failed to add supplement');

      const newSupplement = await response.json();
      setSupplements([newSupplement, ...supplements]);

      // Reset form
      setName('');
      setDosage('');
      setFrequency('');
      setFirstTake(new Date());
      setSupplyAmount('');
    } catch (error) {
      console.error('Error adding supplement:', error);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setFirstTake(selectedDate);
    }
  };

  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: '#A1CEDC', dark: '#1D3D47' }}
      headerImage={
        <Image
          source={require('@/assets/images/logo.png')}
          style={styles.logo}
          contentFit="cover"
        />
      }>
      <ThemedView style={styles.formContainer}>
        <ThemedText type="subtitle">Add Supplement</ThemedText>

        <TextInput
          placeholder="Name (e.g., Vitamin D)"
          value={name}
          onChangeText={setName}
          style={styles.input}
        />

        <TextInput
          placeholder="Dosage (e.g., 1000 IU)"
          value={dosage}
          onChangeText={setDosage}
          style={styles.input}
        />

        <TextInput
          placeholder="Frequency (e.g., 12 hours, 1 day)"
          value={frequency}
          onChangeText={setFrequency}
          style={styles.input}
        />

        <ThemedView style={styles.datePickerRow}>
          <ThemedText>First intake time: </ThemedText>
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
          placeholder="Supply amount (number of pills/capsules)"
          value={supplyAmount}
          onChangeText={setSupplyAmount}
          keyboardType="numeric"
          style={styles.input}
        />

        <Button title="Add Supplement" onPress={addSupplement} />
      </ThemedView>

      <FlatList
        data={supplements}
        keyExtractor={item => item.id.toString()}
        renderItem={({ item }) => (
          <ThemedView style={styles.item}>
            <ThemedText type="defaultSemiBold">{item.name}</ThemedText>
            <ThemedText>
              {item.dosage} · Every {formatFrequency(item.frequency)}
            </ThemedText>
            <ThemedText>
              First intake: {new Date(item.first_take).toLocaleString()}
            </ThemedText>
            <ThemedText>
              Supply: {item.supply_amount} units
            </ThemedText>
          </ThemedView>
        )}
      />
    </ParallaxScrollView>
  );
}

const formatFrequency = (frequency: any): string => {
  if (typeof frequency === 'string') return frequency;

  // Handle PostgreSQL interval object
  if (frequency && typeof frequency === 'object') {
    if (frequency.hours) return `${frequency.hours} hours`;
    if (frequency.days) return `${frequency.days} days`;
    if (frequency.months) return `${frequency.months} months`;
    // Add more cases as needed
  }

  return 'unknown frequency';
};

const styles = StyleSheet.create({
  logo: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  formContainer: {
    padding: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 4,
    padding: 8,
    marginVertical: 4,
  },
  datePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
  },
  item: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
});