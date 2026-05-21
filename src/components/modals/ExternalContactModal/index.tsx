import React, {useEffect, useState} from 'react';
import {View, Text, Modal, TextInput, TouchableOpacity} from 'react-native';
import {MaterialIcons} from '@react-native-vector-icons/material-icons';
import {useTheme} from '../../../contexts/ThemeContext';
import {useBrand} from '../../../contexts/BrandContext';
import {showError} from '../../../utils/flashMessage';
import {styles} from './styles';

export interface ExternalContactInput {
  name: string;
  email?: string;
  phone?: string;
}

interface ExternalContactModalProps {
  visible: boolean;
  initialValues?: ExternalContactInput;
  onSave: (contact: ExternalContactInput) => void;
  onClose: () => void;
}

export function ExternalContactModal({
  visible,
  initialValues,
  onSave,
  onClose,
}: ExternalContactModalProps) {
  const {colors} = useTheme();
  const {brand} = useBrand();
  const primaryColor = brand?.primary_color || colors.primary;
  const cardBackground = colors.surface;
  const textColor = colors.text;
  const secondaryTextColor = colors.textSecondary;
  const inputBackground = colors.background;
  const borderColor = colors.border;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (visible) {
      setName(initialValues?.name || '');
      setEmail(initialValues?.email || '');
      setPhone(initialValues?.phone || '');
    }
  }, [visible, initialValues]);

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      showError('Error', 'Enter contact name');
      return;
    }
    if (!email.trim() && !phone.trim()) {
      showError('Error', 'Enter email or phone');
      return;
    }

    onSave({
      name: trimmedName,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, {backgroundColor: cardBackground}]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, {color: textColor}]}>
              {initialValues ? 'Edit contact' : 'Non-member contact'}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color={textColor} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.hint, {color: secondaryTextColor}]}>
            Add someone who is not on ClevrCash yet. They will receive an invite to join the expense.
          </Text>

          <Text style={[styles.fieldLabel, {color: textColor}]}>Name</Text>
          <TextInput
            style={[styles.input, {color: textColor, borderColor, backgroundColor: inputBackground}]}
            placeholder="Contact name"
            placeholderTextColor={secondaryTextColor}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
          />

          <Text style={[styles.fieldLabel, {color: textColor}]}>Email (optional)</Text>
          <TextInput
            style={[styles.input, {color: textColor, borderColor, backgroundColor: inputBackground}]}
            placeholder="Email address"
            placeholderTextColor={secondaryTextColor}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={[styles.fieldLabel, {color: textColor}]}>Phone (optional)</Text>
          <TextInput
            style={[styles.input, {color: textColor, borderColor, backgroundColor: inputBackground}]}
            placeholder="Phone number"
            placeholderTextColor={secondaryTextColor}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.cancelButton, {borderColor}]}
              onPress={onClose}>
              <Text style={[styles.cancelButtonText, {color: textColor}]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, {backgroundColor: primaryColor}]}
              onPress={handleSave}>
              <Text style={styles.saveButtonText}>{initialValues ? 'Save' : 'Add'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
