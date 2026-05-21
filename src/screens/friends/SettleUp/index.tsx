import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Platform,
  ActionSheetIOS,
} from 'react-native';
import {launchCamera, launchImageLibrary, ImagePickerResponse, MediaType} from 'react-native-image-picker';
import {pick, keepLocalCopy, types} from '@react-native-documents/picker';
import {useRoute, useNavigation} from '@react-navigation/native';
import {MaterialIcons} from '@react-native-vector-icons/material-icons';
import {useTheme} from '../../../contexts/ThemeContext';
import {useBrand} from '../../../contexts/BrandContext';
import {useAuth} from '../../../contexts/AuthContext';
import {apiClient} from '../../../services/apiClient';
import {CurrencyModal} from '../../../components/modals/CurrencyModal';
import {PaymentMethodModal} from '../../../components/modals/PaymentMethodModal';
import type {FriendBalance, User} from '../../../types/api';
import {styles} from './styles';
import { showError, showSuccess } from '../../../utils/flashMessage';
import {
  fetchFriendBalanceSettled,
  requestSettlementCelebrate,
} from '../../../utils/settlementCelebration';

/** Sentinel for invited / non-member contact in paid-by toggles (maps to user id 0 on API). */
const CONTACT_PAYER_ID = 0;

export function SettleUpFriendScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const {colors} = useTheme();
  const {brand} = useBrand();
  const {user} = useAuth();
  const {
    friendId,
    invitationId,
    externalParticipantId,
    amount: prefillAmount,
  } = (route.params as {
    friendId?: number;
    invitationId?: number;
    externalParticipantId?: number;
    amount?: number;
  }) || {};

  const isContactSettle = Boolean(invitationId || externalParticipantId);
  const contactPayerId = isContactSettle ? CONTACT_PAYER_ID : friendId;

  const primaryColor = brand?.primary_color || colors.primary;
  const defaultCurrency = user?.default_currency || 'USD';

  // Form state
  const [fromUserId, setFromUserId] = useState<number | null>(null);
  const [toUserId, setToUserId] = useState<number | null>(null);
  const [amount, setAmount] = useState(prefillAmount ? String(prefillAmount) : '');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [method, setMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [receiptType, setReceiptType] = useState<'image' | 'document' | null>(null);
  const [receiptName, setReceiptName] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);

  // UI state
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showMethodModal, setShowMethodModal] = useState(false);

  // Data state
  const [friend, setFriend] = useState<User | null>(null);
  const [_balance, setBalance] = useState<FriendBalance | null>(null);

  // Loading state
  const [loading, setLoading] = useState(true);
  const [settling, setSettling] = useState(false);

  // Reset form function
  const resetForm = useCallback(() => {
    setFromUserId(null);
    setToUserId(null);
    setAmount(prefillAmount ? String(prefillAmount) : '');
    setCurrency(defaultCurrency);
    setMethod('cash');
    setNotes('');
    setShowNotes(false);
    setReceiptUri(null);
    setReceiptType(null);
    setReceiptName(null);
    // Reset tracking flags
    userHasSetCurrency.current = false;
    userHasSetAmount.current = false;
    userHasSetFrom.current = false;
    userHasSetTo.current = false;
    hasLoadedInitialData.current = false;
  }, [defaultCurrency, prefillAmount]);

  const loadFriendData = useCallback(async () => {
    if (!friendId && !invitationId && !externalParticipantId) {
      showError('Error', 'Unable to load contact for settle up.');
      navigation.goBack();
      return;
    }
    try {
      setLoading(true);
      let balanceData: FriendBalance;
      if (externalParticipantId) {
        balanceData = await apiClient.getExternalContactBalance(externalParticipantId);
      } else if (invitationId) {
        balanceData = await apiClient.getInvitedContactBalance(invitationId);
      } else {
        balanceData = await apiClient.getFriendBalance(friendId!);
      }
      setFriend(balanceData.friend ?? null);
      setBalance(balanceData);

      const payerId = contactPayerId ?? friendId ?? CONTACT_PAYER_ID;

      if (!userHasSetFrom.current || !userHasSetTo.current) {
        const balanceValue = balanceData.converted_balance ?? balanceData.balance ?? 0;
        if (balanceValue > 0) {
          if (!userHasSetFrom.current) setFromUserId(payerId);
          if (!userHasSetTo.current) setToUserId(user?.id || null);
        } else if (balanceValue < 0) {
          if (!userHasSetFrom.current) setFromUserId(user?.id || null);
          if (!userHasSetTo.current) setToUserId(payerId);
        }
      }

      if (balanceData.converted_currency && !userHasSetCurrency.current) {
        setCurrency(balanceData.converted_currency);
      }
      if (!userHasSetAmount.current && prefillAmount === undefined) {
        const balanceValue = Math.abs(balanceData.converted_balance ?? balanceData.balance ?? 0);
        if (balanceValue > 0) {
          setAmount(String(balanceValue.toFixed(2)));
        }
      }
    } catch (error) {
      console.error('Failed to load friend data:', error);
      showError('Error', 'Failed to load friend data');
    } finally {
      setLoading(false);
    }
  }, [friendId, invitationId, externalParticipantId, contactPayerId, user?.id, navigation, prefillAmount]);

  // Track if user has manually set currency/amount/from/to (to prevent overwriting)
  const userHasSetCurrency = React.useRef(false);
  const userHasSetAmount = React.useRef(false);
  const userHasSetFrom = React.useRef(false);
  const userHasSetTo = React.useRef(false);
  const hasLoadedInitialData = React.useRef(false);

  useEffect(() => {
    if (!hasLoadedInitialData.current) {
      hasLoadedInitialData.current = true;
      loadFriendData();
    }
  }, [loadFriendData]);

  // Don't reset form on focus changes - user should keep their data until they submit or cancel

  const handleReceiptPicker = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Take Photo', 'Choose from Library', 'Choose Document'],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            handleTakePhoto();
          } else if (buttonIndex === 2) {
            handleChooseFromLibrary();
          } else if (buttonIndex === 3) {
            handleChooseDocument();
          }
        },
      );
    } else {
      Alert.alert(
        'Select Receipt',
        'Choose an option',
        [
          {text: 'Cancel', style: 'cancel'},
          {text: 'Take Photo', onPress: handleTakePhoto},
          {text: 'Choose from Library', onPress: handleChooseFromLibrary},
          {text: 'Choose Document', onPress: handleChooseDocument},
        ],
      );
    }
  };

  const handleTakePhoto = () => {
    setImageLoading(true);
    launchCamera(
      {
        mediaType: 'photo' as MediaType,
        quality: 0.8,
        maxWidth: 2048,
        maxHeight: 2048,
        saveToPhotos: false,
      },
      (response: ImagePickerResponse) => {
        if (response.didCancel) {
          setImageLoading(false);
          return;
        }
        if (response.errorMessage) {
          setImageLoading(false);
          showError('Error', response.errorMessage);
          return;
        }
        if (response.assets && response.assets[0]) {
          const asset = response.assets[0];
          // Ensure proper URI format for Android
          let imageUri = asset.uri || null;
          if (imageUri && Platform.OS === 'android' && !imageUri.startsWith('file://')) {
            imageUri = `file://${imageUri}`;
          }
          setReceiptType('image');
          setReceiptName(asset.fileName || 'receipt.jpg');
          // Set URI last and reset loading after a small delay to allow image to render
          setReceiptUri(imageUri);
          // Reset loading state after a short delay as fallback if onLoadEnd doesn't fire
          setTimeout(() => {
            setImageLoading(false);
          }, 100);
        } else {
          setImageLoading(false);
        }
      },
    );
  };

  const handleChooseFromLibrary = () => {
    setImageLoading(true);
    launchImageLibrary(
      {
        mediaType: 'photo' as MediaType,
        quality: 0.8,
        maxWidth: 2048,
        maxHeight: 2048,
      },
      (response: ImagePickerResponse) => {
        if (response.didCancel) {
          setImageLoading(false);
          return;
        }
        if (response.errorMessage) {
          setImageLoading(false);
          showError('Error', response.errorMessage);
          return;
        }
        if (response.assets && response.assets[0]) {
          const asset = response.assets[0];
          // Ensure proper URI format for Android
          let imageUri = asset.uri || null;
          if (imageUri && Platform.OS === 'android' && !imageUri.startsWith('file://')) {
            imageUri = `file://${imageUri}`;
          }
          setReceiptType('image');
          setReceiptName(asset.fileName || asset.uri?.split('/').pop() || 'receipt.jpg');
          // Set URI last and reset loading after a small delay to allow image to render
          setReceiptUri(imageUri);
          // Reset loading state after a short delay as fallback if onLoadEnd doesn't fire
          setTimeout(() => {
            setImageLoading(false);
          }, 100);
        } else {
          setImageLoading(false);
        }
      },
    );
  };

  const handleChooseDocument = async () => {
    try {
      const [file] = await pick({
        type: [types.pdf, types.images, types.allFiles],
      });

      if (file) {
        // Keep a local copy in caches directory
        const [localCopy] = await keepLocalCopy({
          files: [
            {
              uri: file.uri,
              fileName: file.name ?? 'document',
            },
          ],
          destination: 'cachesDirectory',
        });

        // Handle LocalCopyResponse which can be success or error
        if (localCopy.status === 'success') {
          setReceiptUri(localCopy.localUri);
          setReceiptType('document');
          setReceiptName(file.name || 'document');
        } else {
          // If copy failed, use original file URI
          setReceiptUri(file.uri);
          setReceiptType('document');
          setReceiptName(file.name || 'document');
        }
      }
    } catch (err: any) {
      // Check if user cancelled
      if (err?.message?.includes('cancel') || err?.code === 'DOCUMENT_PICKER_CANCELED') {
        return;
      }
      showError('Error', 'Failed to pick document');
    }
  };

  const removeReceipt = () => {
    setReceiptUri(null);
    setReceiptType(null);
    setReceiptName(null);
    setImageLoading(false);
  };

  const getUserName = (userId: number | null): string => {
    if (userId === null || userId === undefined) return 'Select';
    if (userId === user?.id) return 'You';
    if (isContactSettle && userId === CONTACT_PAYER_ID) return friend?.name || 'Contact';
    if (userId === friendId) return friend?.name || 'Friend';
    return 'Unknown';
  };

  const getMethodLabel = (methodValue: string): string => {
    const methodMap: Record<string, string> = {
      cash: 'Cash',
      bank_transfer: 'Bank Transfer',
      stripe: 'Stripe',
      paypal: 'PayPal',
      manual: 'Manual',
      other: 'Other',
    };
    return methodMap[methodValue] || methodValue;
  };

  const handleSettle = async () => {
    if (fromUserId == null || toUserId == null) {
      showError('Error', 'Please select who paid and who received');
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      showError('Error', 'Please enter a valid amount');
      return;
    }
    if (fromUserId === toUserId) {
      showError('Error', 'From and To users must be different');
      return;
    }

    setSettling(true);
    try {
      const settlePayload = {
        amount: parseFloat(amount),
        currency,
        method,
        notes: notes.trim() || undefined,
        from_user_id: fromUserId,
        to_user_id: toUserId,
      };

      let payment;
      if (externalParticipantId) {
        payment = await apiClient.settleUpWithExternalContact(
          externalParticipantId,
          settlePayload,
        );
      } else if (invitationId) {
        payment = await apiClient.settleUpWithInvitedContact(invitationId, settlePayload);
      } else {
        payment = await apiClient.settleUpWithFriend(friendId!, settlePayload);
      }

      // Upload receipt if available
      if (receiptUri && payment.id) {
        try {
          const formData = new FormData();
          // Handle URI format for both platforms
          const fileUri = Platform.OS === 'android' && !receiptUri.startsWith('file://') 
            ? `file://${receiptUri}` 
            : receiptUri;
          
          // Determine MIME type
          let mimeType = 'image/jpeg';
          if (receiptType === 'document') {
            const extension = receiptName?.split('.').pop()?.toLowerCase();
            if (extension === 'pdf') {
              mimeType = 'application/pdf';
            } else if (extension === 'png') {
              mimeType = 'image/png';
            } else if (extension === 'jpg' || extension === 'jpeg') {
              mimeType = 'image/jpeg';
            }
          } else {
            // For images, try to determine from URI or default to jpeg
            if (receiptUri.toLowerCase().endsWith('.png')) {
              mimeType = 'image/png';
            } else if (receiptUri.toLowerCase().endsWith('.jpg') || receiptUri.toLowerCase().endsWith('.jpeg')) {
              mimeType = 'image/jpeg';
            }
          }

          formData.append('file', {
            uri: fileUri,
            type: mimeType,
            name: receiptName || (receiptType === 'image' ? 'receipt.jpg' : 'receipt.pdf'),
          } as any);

          console.log('Uploading receipt for payment:', payment.id, {fileUri, mimeType, name: receiptName});
          const attachment = await apiClient.uploadPaymentAttachment(payment.id, formData);
          console.log('Receipt uploaded successfully:', attachment);
        } catch (error: any) {
          console.error('Failed to upload receipt:', error);
          // Don't fail the entire operation if receipt upload fails
          showError('Warning', `Payment recorded but receipt upload failed: ${error.message || 'Unknown error'}`);
        }
      }

      const settled = await fetchFriendBalanceSettled({
        friendId: friendId && friendId > 0 ? friendId : undefined,
        invitationId,
        externalParticipantId,
      });
      if (settled) {
        requestSettlementCelebrate({scope: 'friend'});
      }

      resetForm();
      navigation.goBack();
      showSuccess('Success', receiptUri ? 'Payment recorded with receipt successfully' : 'Payment recorded successfully');
    } catch (error: any) {
      showError('Error', error.message || 'Failed to record payment');
    } finally {
      setSettling(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent, {backgroundColor: colors.background}]}>
        <ActivityIndicator size="large" color={primaryColor} />
      </View>
    );
  }

  const backgroundColor = colors.background;
  const cardBackground = colors.surface;
  const textColor = colors.text;
  const secondaryTextColor = colors.textSecondary;

  return (
    <View style={[styles.container, {backgroundColor}]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Page Heading */}
        <View style={styles.pageHeader}>
          <Text style={[styles.pageTitle, {color: textColor}]}>Settle Payment</Text>
        </View>

        {/* Paid By and To Section */}
        <View style={[styles.section, styles.paidBySection, {backgroundColor: cardBackground}]}>
          <View style={styles.paidByRow}>
            <Text style={[styles.paidByText, {color: textColor}]}>Paid by</Text>
            <TouchableOpacity
              style={[styles.paidByButton, {backgroundColor: backgroundColor}]}
              onPress={() => {
                userHasSetFrom.current = true;
                userHasSetTo.current = true;
                // Toggle between user and friend
                const payerId = contactPayerId ?? friendId ?? CONTACT_PAYER_ID;
                if (fromUserId === user?.id) {
                  setFromUserId(payerId);
                  setToUserId(user?.id);
                } else {
                  setFromUserId(user?.id || null);
                  setToUserId(payerId);
                }
              }}>
              <Text style={[styles.paidByButtonText, {color: textColor}]}>{getUserName(fromUserId)}</Text>
              <MaterialIcons name="swap-horiz" size={20} color={textColor} />
            </TouchableOpacity>
            <Text style={[styles.paidByText, {color: textColor}]}>to</Text>
            <TouchableOpacity
              style={[styles.paidByButton, {backgroundColor: backgroundColor}]}
              onPress={() => {
                userHasSetFrom.current = true;
                userHasSetTo.current = true;
                const payerId = contactPayerId ?? friendId ?? CONTACT_PAYER_ID;
                if (toUserId === user?.id) {
                  setToUserId(payerId);
                  setFromUserId(user?.id);
                } else {
                  setToUserId(user?.id || null);
                  setFromUserId(payerId);
                }
              }}>
              <Text style={[styles.paidByButtonText, {color: textColor}]}>{getUserName(toUserId)}</Text>
              <MaterialIcons name="swap-horiz" size={20} color={textColor} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Amount and Currency Section */}
        <View style={[styles.section, {backgroundColor: cardBackground}]}>
          <Text style={[styles.sectionLabel, {color: secondaryTextColor}]}>Amount</Text>
          <View style={styles.amountRow}>
            <TouchableOpacity
              style={[styles.currencyButton, {backgroundColor: backgroundColor}]}
              onPress={() => {
                userHasSetCurrency.current = true;
                setShowCurrencyModal(true);
              }}>
              <Text style={[styles.currencyText, {color: textColor}]}>{currency}</Text>
              <MaterialIcons name="arrow-drop-down" size={20} color={textColor} />
            </TouchableOpacity>
            <TextInput
              style={[styles.amountInput, {color: textColor, borderBottomColor: secondaryTextColor + '30'}]}
              placeholder="0.00"
              placeholderTextColor={secondaryTextColor}
              value={amount}
              onChangeText={(text) => {
                userHasSetAmount.current = true;
                setAmount(text);
              }}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {/* Payment Method Section */}
        <View style={[styles.section, {backgroundColor: cardBackground}]}>
          <Text style={[styles.sectionLabel, {color: secondaryTextColor}]}>Payment Method</Text>
          <TouchableOpacity
            style={[styles.selectButton, {backgroundColor: backgroundColor}]}
            onPress={() => setShowMethodModal(true)}>
            <Text style={[styles.selectButtonText, {color: textColor}]}>{getMethodLabel(method)}</Text>
            <MaterialIcons name="arrow-drop-down" size={20} color={textColor} />
          </TouchableOpacity>
        </View>

        {/* Receipt Section */}
        <View style={[styles.section, {backgroundColor: cardBackground}]}>
          <Text style={[styles.sectionLabel, {color: secondaryTextColor}]}>Receipt/Invoice (Optional)</Text>
          {receiptUri || imageLoading ? (
            <TouchableOpacity
              style={styles.receiptPreviewContainer}
              onPress={handleReceiptPicker}
              activeOpacity={0.8}>
              {imageLoading && !receiptUri ? (
                <View style={[styles.receiptPreview, styles.receiptDocumentPreview, {justifyContent: 'center', alignItems: 'center'}]}>
                  <ActivityIndicator size="large" color={primaryColor} />
                  <Text style={[styles.receiptDocumentName, {color: textColor, marginTop: 8}]}>
                    Loading image...
                  </Text>
                </View>
              ) : receiptUri && receiptType === 'image' ? (
                <View style={styles.receiptPreview}>
                  {imageLoading && (
                    <View style={[styles.receiptPreview, {position: 'absolute', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.1)', zIndex: 1}]}>
                      <ActivityIndicator size="small" color={primaryColor} />
                    </View>
                  )}
                  <Image
                    source={{uri: receiptUri}}
                    style={styles.receiptPreview}
                    resizeMode="contain"
                    onLoadStart={() => setImageLoading(true)}
                    onLoadEnd={() => {
                      setImageLoading(false);
                    }}
                    onError={(error) => {
                      setImageLoading(false);
                      console.error('Image load error:', error);
                      showError('Error', 'Failed to load image');
                    }}
                  />
                </View>
              ) : receiptUri && receiptType === 'document' ? (
                <View style={[styles.receiptPreview, styles.receiptDocumentPreview]}>
                  <MaterialIcons name="description" size={32} color={primaryColor} />
                  <Text style={[styles.receiptDocumentName, {color: textColor}]} numberOfLines={1}>
                    {receiptName}
                  </Text>
                </View>
              ) : null}
              {receiptUri && (
                <TouchableOpacity
                  style={[styles.removeReceiptButton, {backgroundColor: '#F44336'}]}
                  onPress={(e) => {
                    e.stopPropagation();
                    removeReceipt();
                  }}>
                  <MaterialIcons name="close" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.receiptArea, {borderColor: colors.border}]}
              onPress={handleReceiptPicker}>
              <MaterialIcons name="receipt" size={32} color={secondaryTextColor} />
              <Text style={[styles.receiptText, {color: secondaryTextColor}]}>Choose File</Text>
              <Text style={[styles.receiptHint, {color: secondaryTextColor}]}>
                JPG, PNG, or PDF (max 10MB)
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Description Section */}
        <View style={[styles.section, {backgroundColor: cardBackground}]}>
          {!showNotes ? (
            <TouchableOpacity
              style={styles.addNotesButton}
              onPress={() => setShowNotes(true)}>
              <MaterialIcons name="add" size={20} color={primaryColor} />
              <Text style={[styles.addNotesText, {color: primaryColor}]}>Description (Optional)</Text>
            </TouchableOpacity>
          ) : (
            <View>
              <Text style={[styles.sectionLabel, {color: secondaryTextColor}]}>Description (Optional)</Text>
              <TextInput
                style={[styles.notesInput, {color: textColor}]}
                placeholder="Add a note about this payment"
                placeholderTextColor={secondaryTextColor}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.cancelButton, {borderColor: secondaryTextColor}]}
            onPress={() => navigation.goBack()}>
            <Text style={[styles.cancelButtonText, {color: textColor}]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveButton, {backgroundColor: primaryColor}]}
            onPress={handleSettle}
            disabled={settling}>
            {settling ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Record Payment</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal Components */}
      <CurrencyModal
        visible={showCurrencyModal}
        selectedCurrency={currency}
        onSelect={(selectedCurrency) => {
          userHasSetCurrency.current = true;
          setCurrency(selectedCurrency);
        }}
        onClose={() => setShowCurrencyModal(false)}
      />

      <PaymentMethodModal
        visible={showMethodModal}
        selectedMethod={method}
        onSelect={setMethod}
        onClose={() => setShowMethodModal(false)}
      />
    </View>
  );
}
