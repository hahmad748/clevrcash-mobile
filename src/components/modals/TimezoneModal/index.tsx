import React, {useState, useEffect} from 'react';
import {View, Text, Modal, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Pressable} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MaterialIcons} from '@react-native-vector-icons/material-icons';
import {useTheme} from '../../../contexts/ThemeContext';
import {useBrand} from '../../../contexts/BrandContext';
import {apiClient} from '../../../services/apiClient';
import type {Timezone} from '../../../types/api';
import {spacing} from '../../../theme/typography';
import {styles} from './styles';

interface TimezoneModalProps {
  visible: boolean;
  selectedTimezone: string;
  onSelect: (timezone: string) => void;
  onClose: () => void;
}

export function TimezoneModal({visible, selectedTimezone, onSelect, onClose}: TimezoneModalProps) {
  const {colors} = useTheme();
  const {brand} = useBrand();
  const insets = useSafeAreaInsets();
  const primaryColor = brand?.primary_color || colors.primary;
  const cardBackground = colors.surface;
  const textColor = colors.text;
  const secondaryTextColor = colors.textSecondary;
  const searchBackground = colors.surface;

  const [timezones, setTimezones] = useState<Timezone[]>([]);
  const [filteredTimezones, setFilteredTimezones] = useState<Timezone[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (visible) {
      loadTimezones();
    } else {
      setSearchQuery('');
    }
  }, [visible]);

  useEffect(() => {
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const filtered = timezones.filter(
        tz => tz.label.toLowerCase().includes(query) || tz.value.toLowerCase().includes(query),
      );
      setFilteredTimezones(filtered);
    } else {
      setFilteredTimezones(timezones);
    }
  }, [searchQuery, timezones]);

  const loadTimezones = async () => {
    try {
      setLoading(true);
      const data = await apiClient.getTimezones();
      setTimezones(data);
      setFilteredTimezones(data);
    } catch (error) {
      console.error('Failed to load timezones:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.modalOverlay}>
        <Pressable style={styles.modalBackdrop} onPress={onClose} />
        <View
          style={[
            styles.modalContent,
            {backgroundColor: cardBackground, paddingBottom: Math.max(insets.bottom, spacing.lg)},
          ]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, {color: textColor}]}>Select Timezone</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color={textColor} />
            </TouchableOpacity>
          </View>

          <View style={[styles.searchContainer, {backgroundColor: searchBackground}]}>
            <MaterialIcons name="search" size={20} color={secondaryTextColor} style={styles.searchIcon} />
            <TextInput
              style={[styles.searchInput, {color: textColor}]}
              placeholder="Search timezone..."
              placeholderTextColor={secondaryTextColor}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={primaryColor} />
            </View>
          ) : (
            <ScrollView
              style={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}>
              {filteredTimezones.map(tz => {
                const isSelected = selectedTimezone === tz.value;
                return (
                  <TouchableOpacity
                    key={tz.value}
                    style={[styles.modalOption, isSelected && {backgroundColor: primaryColor + '20'}]}
                    onPress={() => {
                      onSelect(tz.value);
                      onClose();
                    }}>
                    <Text style={[styles.modalOptionText, {color: textColor}]}>{tz.label}</Text>
                    {isSelected && <MaterialIcons name="check" size={20} color={primaryColor} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
