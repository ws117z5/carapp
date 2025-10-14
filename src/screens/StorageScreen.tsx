import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
  SafeAreaView,
  BackHandler,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface StorageScreenProps {
  onBack: () => void;
}

interface StorageItem {
  key: string;
  value: string;
}

const StorageScreen: React.FC<StorageScreenProps> = ({ onBack }) => {
  const [storageItems, setStorageItems] = useState<StorageItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const loadStorageItems = async () => {
    try {
      console.log('Loading storage items...');
      const keys = await AsyncStorage.getAllKeys();
      console.log('Found keys:', keys);
      const items = await AsyncStorage.multiGet(keys);
      console.log('Retrieved items:', items);
      const storageData = items.map(([key, value]) => ({
        key,
        value: value || '',
      }));
      console.log('Processed storage data:', storageData);
      setStorageItems(storageData);
    } catch (error) {
      console.error('Error loading storage items:', error);
      Alert.alert('Error', 'Failed to load storage items');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStorageItems();
    setRefreshing(false);
  };

  useEffect(() => {
    loadStorageItems();
    
    // Handle Android back button
    const backAction = () => {
      onBack();
      return true; // Prevent default behavior
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [onBack]);

  const handleEdit = (key: string, value: string) => {
    setEditingKey(key);
    setEditingValue(value);
  };

  const handleSave = async () => {
    if (!editingKey) return;
    
    try {
      await AsyncStorage.setItem(editingKey, editingValue);
      setEditingKey(null);
      setEditingValue('');
      await loadStorageItems();
      Alert.alert('Success', 'Item updated successfully');
    } catch (error) {
      console.error('Error saving item:', error);
      Alert.alert('Error', 'Failed to save item');
    }
  };

  const handleDelete = (key: string) => {
    console.log('Delete requested for key:', key);
    Alert.alert(
      'Delete Item',
      `Are you sure you want to delete "${key}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              console.log('Attempting to delete key:', key);
              await AsyncStorage.removeItem(key);
              console.log('Key deleted successfully, waiting then reloading items...');
              
              // Add a small delay to ensure the deletion is committed
              await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
              
              await loadStorageItems();
              console.log('Items reloaded after deletion');
              Alert.alert('Success', 'Item deleted successfully');
            } catch (error) {
              console.error('Error deleting item:', error);
              Alert.alert('Error', `Failed to delete item: ${error}`);
            }
          },
        },
      ]
    );
  };

  const handleAddNew = async () => {
    if (!newKey.trim()) {
      Alert.alert('Error', 'Key cannot be empty');
      return;
    }

    try {
      await AsyncStorage.setItem(newKey, newValue);
      setNewKey('');
      setNewValue('');
      setShowAddForm(false);
      await loadStorageItems();
      Alert.alert('Success', 'Item added successfully');
    } catch (error) {
      console.error('Error adding item:', error);
      Alert.alert('Error', 'Failed to add item');
    }
  };

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Storage',
      'Are you sure you want to clear all AsyncStorage data? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.clear();
              await loadStorageItems();
              Alert.alert('Success', 'All storage cleared');
            } catch (error) {
              console.error('Error clearing storage:', error);
              Alert.alert('Error', 'Failed to clear storage');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>AsyncStorage Manager</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowAddForm(!showAddForm)}
        >
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {/* Add New Item Form */}
      {showAddForm && (
        <View style={styles.addForm}>
          <Text style={styles.formTitle}>Add New Item</Text>
          <TextInput
            style={styles.input}
            placeholder="Key"
            value={newKey}
            onChangeText={setNewKey}
            placeholderTextColor="#888"
          />
          <TextInput
            style={[styles.input, styles.multilineInput]}
            placeholder="Value"
            value={newValue}
            onChangeText={setNewValue}
            multiline
            placeholderTextColor="#888"
          />
          <View style={styles.formButtons}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={() => {
                setShowAddForm(false);
                setNewKey('');
                setNewValue('');
              }}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.saveButton]}
              onPress={handleAddNew}
            >
              <Text style={styles.saveButtonText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Storage Items List */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {storageItems.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No items in AsyncStorage</Text>
          </View>
        ) : (
          storageItems.map((item) => (
            <View key={item.key} style={styles.itemContainer}>
              <View style={styles.itemHeader}>
                <Text style={styles.keyText}>{item.key}</Text>
                <View style={styles.itemActions}>
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() => handleEdit(item.key, item.value)}
                  >
                    <Text style={styles.editButtonText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDelete(item.key)}
                  >
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
              
              {editingKey === item.key ? (
                <View style={styles.editForm}>
                  <TextInput
                    style={[styles.input, styles.multilineInput]}
                    value={editingValue}
                    onChangeText={setEditingValue}
                    multiline
                    placeholderTextColor="#888"
                  />
                  <View style={styles.formButtons}>
                    <TouchableOpacity
                      style={[styles.button, styles.cancelButton]}
                      onPress={() => {
                        setEditingKey(null);
                        setEditingValue('');
                      }}
                    >
                      <Text style={styles.cancelButtonText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.button, styles.saveButton]}
                      onPress={handleSave}
                    >
                      <Text style={styles.saveButtonText}>Save</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <Text style={styles.valueText} numberOfLines={3}>
                  {item.value}
                </Text>
              )}
            </View>
          ))
        )}
      </ScrollView>

      {/* Footer Actions */}
      {storageItems.length > 0 && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.button, styles.clearAllButton]}
            onPress={handleClearAll}
          >
            <Text style={styles.clearAllButtonText}>Clear All Storage</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fef7ff', // Material 3 surface container lowest (match other screens)
  },
  header: {
    backgroundColor: '#6750a4', // Material 3 primary
    paddingTop: 50, // Add padding from top of screen
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    marginRight: 15,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  backButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 18,
    fontWeight: '500',
    fontFamily: 'System',
  },
  title: {
    fontSize: 22,
    fontWeight: '400',
    color: '#ffffff', // Material 3 on primary
    fontFamily: 'System',
    letterSpacing: 0.25,
    flex: 1,
  },
  addButton: {
    backgroundColor: '#ffffff', // White button on primary background
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  addButtonText: {
    color: '#6750a4', // Primary color text on white background
    fontSize: 14,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#666666',
    textAlign: 'center',
  },
  itemContainer: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  keyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    flex: 1,
  },
  itemActions: {
    flexDirection: 'row',
    gap: 8,
  },
  editButton: {
    backgroundColor: '#FFC107',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4,
  },
  editButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  },
  deleteButton: {
    backgroundColor: '#F44336',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4,
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  },
  valueText: {
    fontSize: 14,
    color: '#666666',
    lineHeight: 20,
  },
  addForm: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  editForm: {
    marginTop: 8,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: '#1A1A1A',
    backgroundColor: '#F9F9F9',
    marginBottom: 12,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  formButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  cancelButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  cancelButtonText: {
    color: '#666666',
    fontSize: 14,
    fontWeight: '500',
  },
  saveButton: {
    backgroundColor: '#4CAF50',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  footer: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  clearAllButton: {
    backgroundColor: '#F44336',
    paddingVertical: 12,
  },
  clearAllButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
});

export default StorageScreen;
