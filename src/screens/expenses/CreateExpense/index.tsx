import React, {useState, useEffect, useCallback, useRef} from 'react';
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
import {pick, keepLocalCopy, types, isCancel} from '@react-native-documents/picker';
import {useRoute, useNavigation, useFocusEffect} from '@react-navigation/native';
import {MaterialIcons} from '@react-native-vector-icons/material-icons';
import {useTheme} from '../../../contexts/ThemeContext';
import {useBrand} from '../../../contexts/BrandContext';
import {useAuth} from '../../../contexts/AuthContext';
import {apiClient} from '../../../services/apiClient';
import {ScreenWrapper} from '../../../components/ScreenWrapper';
import {CurrencyModal} from '../../../components/modals/CurrencyModal';
import {CategoryModal} from '../../../components/modals/CategoryModal';
import {SplitTypeModal, type SplitType} from '../../../components/modals/SplitTypeModal';
import {DatePickerModal} from '../../../components/modals/DatePickerModal';
import {PaidByModal} from '../../../components/modals/PaidByModal';
import {
  ExternalContactModal,
  type ExternalContactInput,
} from '../../../components/modals/ExternalContactModal';
import type {User, Category, Currency} from '../../../types/api';
import {styles} from './styles';
import { showError, showWarning } from '../../../utils/flashMessage';
import {
  getExternalDisplayName,
  getFriendDisplayName,
  isPendingFriend,
} from '../../../utils/expenseDisplay';
import {
  fetchFriendBalanceSettled,
  fetchGroupBalanceSettled,
  requestSettlementCelebrate,
} from '../../../utils/settlementCelebration';


interface Participant {
  user_id: number;
  amount?: number;
  percentage?: number;
  shares?: number;
}

interface ExpenseItem {
  id: string;
  name: string;
  amount: number;
  quantity: number;
}

export function CreateExpenseScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const {colors, isDark} = useTheme();
  const {brand} = useBrand();
  const {user} = useAuth();
  const {
    groupId,
    friendId,
    externalParticipant,
    settlementCelebrateScope,
    settlementFriendId,
    settlementInvitationId,
    settlementExternalParticipantId,
  } = (route.params as {
    groupId?: string;
    friendId?: number;
    externalParticipant?: {name: string; email?: string; phone?: string};
    settlementCelebrateScope?: 'friend' | 'group';
    settlementFriendId?: number;
    settlementInvitationId?: number;
    settlementExternalParticipantId?: number;
  }) || {};

  const primaryColor = brand?.primary_color || colors.primary;
  const defaultCurrency = user?.default_currency || 'USD';

  // Form state
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [groupCurrency, setGroupCurrency] = useState<string | null>(null);
  const [numericGroupId, setNumericGroupId] = useState<number | undefined>(undefined);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [categoryName, setCategoryName] = useState<string | undefined>();
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [paidBy, setPaidBy] = useState<number>(user?.id || 0);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [externalParticipants, setExternalParticipants] = useState<ExternalContactInput[]>([]);
  const [showExternalContactModal, setShowExternalContactModal] = useState(false);
  const [editingExternalIndex, setEditingExternalIndex] = useState<number | null>(null);
  const [reimbursedUserId, setReimbursedUserId] = useState<number | undefined>();
  const [items, setItems] = useState<ExpenseItem[]>([]);

  // UI state
  const [showNotes, setShowNotes] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showPaidByModal, setShowPaidByModal] = useState(false);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [receiptType, setReceiptType] = useState<'image' | 'document' | null>(null);
  const [receiptName, setReceiptName] = useState<string | null>(null);

  // Data state
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searchInputLayout, setSearchInputLayout] = useState<{x: number; y: number; width: number; height: number} | null>(null);

  // Loading state
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);

  // Debounce and request cancellation refs
  const searchDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRequestIdRef = useRef<number>(0);
  const isSearchCancelledRef = useRef<boolean>(false);

  // Reset form function
  const resetForm = useCallback(() => {
    setDescription('');
    setAmount('');
    setCurrency(defaultCurrency);
    setGroupCurrency(null);
    setDate(new Date().toISOString().split('T')[0]);
    setNotes('');
    setCategoryId(undefined);
    setCategoryName(undefined);
    setSplitType('equal');
    setPaidBy(user?.id || 0);
    setParticipants([]);
    setExternalParticipants([]);
    setShowExternalContactModal(false);
    setEditingExternalIndex(null);
    setReimbursedUserId(undefined);
    setItems([]);
    setSearchQuery('');
    setSearchResults([]);
    setReceiptUri(null);
    setReceiptType(null);
    setReceiptName(null);
    setNumericGroupId(undefined);
  }, [defaultCurrency, user?.id]);

  // Reset form when screen loses focus (user navigates away)
  useFocusEffect(
    React.useCallback(() => {
      // Load data when screen comes into focus
      loadInitialData();
      return () => {
        // Cleanup: Reset form when screen loses focus
        resetForm();
      };
    }, [resetForm, loadInitialData]),
  );

  useEffect(() => {
    if (splitType === 'equal' && participants.length > 0 && amount) {
      const splitAmount = parseFloat(amount) / participants.length;
      setParticipants(prev =>
        prev.map(p => ({...p, amount: splitAmount, percentage: undefined, shares: undefined})),
      );
    } else if (splitType === 'itemized') {
      // Calculate total from items (even if empty, set to 0)
      const total = items.reduce((sum, item) => {
        const itemAmount = parseFloat(String(item.amount || 0)) || 0;
        const itemQuantity = parseFloat(String(item.quantity || 1)) || 1;
        return sum + itemAmount * itemQuantity;
      }, 0);
      setAmount(total.toFixed(2));
    }
  }, [amount, participants.length, splitType, items]);

  useEffect(() => {
    // Clear previous debounce timer
    if (searchDebounceTimerRef.current) {
      clearTimeout(searchDebounceTimerRef.current);
    }

    // Cancel previous search request
    searchRequestIdRef.current += 1;
    isSearchCancelledRef.current = false;

    if (searchQuery.trim()) {
      // Debounce search - wait 300ms after user stops typing
      searchDebounceTimerRef.current = setTimeout(() => {
        searchUsers(searchQuery, searchRequestIdRef.current);
      }, 300);
    } else {
      setSearchResults([]);
    }

    // Cleanup function
    return () => {
      if (searchDebounceTimerRef.current) {
        clearTimeout(searchDebounceTimerRef.current);
      }
      // Mark current request as cancelled
      isSearchCancelledRef.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  const loadInitialData = useCallback(async () => {
    try {
      setLoadingData(true);

      // Load participants based on context
      if (groupId) {
        const group = await apiClient.getGroup(groupId);
        const groupMembers = group.members?.map(m => m.user!).filter(Boolean) || [];
        // Remove duplicates
        const uniqueMembers = groupMembers
          .filter((m, index, self) => index === self.findIndex(mem => mem.id === m.id));
        setAvailableUsers(uniqueMembers.filter(Boolean));
        // Select all group members by default
        setParticipants(uniqueMembers.map(m => ({user_id: m.id})));
        // Store numeric group ID for API call (groupId from route might be hash)
        setNumericGroupId(group.id);
        // Set group currency as default
        if (group.currency) {
          setGroupCurrency(group.currency);
          setCurrency(group.currency);
        }
      } else if (friendId && friendId > 0) {
        const friends = await apiClient.getFriends();
        const friend = friends.find(f => f.id === friendId);
        if (friend) {
          setAvailableUsers([user!, friend].filter(Boolean));
          setParticipants([{user_id: user!.id}, {user_id: friendId}]);
        } else {
          setAvailableUsers([user!].filter(Boolean));
          setParticipants([{user_id: user!.id}]);
        }
      } else {
        // No group or friend context - show friends list for participant selection
        const friends = await apiClient.getFriends();
        setAvailableUsers([user!, ...friends].filter(Boolean));
        // Only select current user by default when no group/friend context
        setParticipants([{user_id: user!.id}]);
        if (externalParticipant?.name) {
          setExternalParticipants([{
            name: externalParticipant.name,
            email: externalParticipant.email || undefined,
            phone: externalParticipant.phone ? String(externalParticipant.phone) : undefined,
          }]);
        }
      }
    } catch (error) {
      console.error('Failed to load initial data:', error);
      showError('Error', 'Failed to load required data');
    } finally {
      setLoadingData(false);
    }
  }, [groupId, friendId, user, externalParticipant]);

  const searchUsers = async (query: string, requestId: number) => {
    try {
      if (groupId) {
        // When in group context, search within group members only
        const queryLower = query.toLowerCase().trim();
        const filtered = availableUsers.filter(
          u =>
            u.id !== user?.id &&
            ((u.name || '').toLowerCase().includes(queryLower) ||
              (u.email || '').toLowerCase().includes(queryLower)),
        );
        // Remove duplicates by ID
        const uniqueFiltered = filtered.filter((u, index, self) => 
          index === self.findIndex(m => m.id === u.id)
        );
        
        // Only update if this is still the latest request
        if (requestId === searchRequestIdRef.current && !isSearchCancelledRef.current) {
          setSearchResults(uniqueFiltered);
        }
      } else {
        // When not in group, search friends only (not all users)
        const results = await apiClient.getFriends({search: query});
        
        // Only update if this is still the latest request
        if (requestId === searchRequestIdRef.current && !isSearchCancelledRef.current) {
          // Filter out current user, remove duplicates, and ensure exact substring match
          const queryLower = query.toLowerCase().trim();
          const uniqueResults = results
            .filter(u => u.id !== user?.id)
            .filter((u, index, self) => index === self.findIndex(m => m.id === u.id))
            .filter(u => {
              // Ensure the search query is actually a substring of name or email
              const nameLower = (u.name || '').toLowerCase();
              const emailLower = (u.email || '').toLowerCase();
              return nameLower.includes(queryLower) || emailLower.includes(queryLower);
            });
          setSearchResults(uniqueResults);
        }
      }
    } catch (error: any) {
      // Only handle error if this is still the latest request
      if (requestId === searchRequestIdRef.current && !isSearchCancelledRef.current) {
        console.error('Failed to search users:', error);
        // Don't clear results on error, keep previous results
        if (error.name !== 'AbortError') {
          setSearchResults([]);
        }
      }
    }
  };

  const addParticipant = (selectedUser: User) => {
    if (isPendingFriend(selectedUser)) {
      const contact = {
        name: getFriendDisplayName(selectedUser),
        email: selectedUser.email,
        phone: selectedUser.phone,
      };
      const duplicate = externalParticipants.some(
        ext =>
          (contact.email && ext.email === contact.email) ||
          (contact.phone && ext.phone === contact.phone) ||
          ext.name.toLowerCase() === contact.name.toLowerCase(),
      );
      if (!duplicate) {
        setExternalParticipants(prev => [...prev, contact]);
      }
      setSearchQuery('');
      setSearchResults([]);
      return;
    }

    if (!participants.find(p => p.user_id === selectedUser.id)) {
      setParticipants(prev => {
        const exists = prev.find(p => p.user_id === selectedUser.id);
        if (exists) return prev;
        return [...prev, {user_id: selectedUser.id}];
      });

      setAvailableUsers(prev => {
        const exists = prev.find(u => u.id === selectedUser.id);
        if (exists) return prev;
        return [...prev, selectedUser];
      });
    }
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleSaveExternalContact = (contact: ExternalContactInput) => {
    if (editingExternalIndex !== null) {
      setExternalParticipants(prev =>
        prev.map((item, index) => (index === editingExternalIndex ? contact : item)),
      );
      setEditingExternalIndex(null);
      return;
    }
    setExternalParticipants(prev => [...prev, contact]);
  };

  const openExternalContactModal = (index: number | null = null) => {
    setEditingExternalIndex(index);
    setShowExternalContactModal(true);
  };

  const removeExternalParticipant = (index: number) => {
    setExternalParticipants(prev => prev.filter((_, i) => i !== index));
  };

  const removeParticipant = (userId: number) => {
    if (userId === user?.id) {
      showError('Error', 'You cannot remove yourself from the expense');
      return;
    }
    setParticipants(prev => prev.filter(p => p.user_id !== userId));
  };

  const updateParticipantSplit = (userId: number, value: number) => {
    setParticipants(prev =>
      prev.map(p => {
        if (p.user_id === userId) {
          if (splitType === 'exact' || splitType === 'adjustment') {
            return {...p, amount: value, percentage: undefined, shares: undefined};
          } else if (splitType === 'percentage') {
            return {...p, percentage: value, amount: undefined, shares: undefined};
          } else if (splitType === 'shares') {
            return {...p, shares: Math.floor(value), amount: undefined, percentage: undefined};
          }
        }
        return p;
      }),
    );
  };

  const addItem = () => {
    setItems(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        name: '',
        amount: 0,
        quantity: 1,
      },
    ]);
  };

  const updateItem = (itemId: string, field: 'name' | 'amount' | 'quantity', value: string | number) => {
    setItems(prev =>
      prev.map(item =>
        item.id === itemId
          ? {
              ...item,
              [field]: field === 'name' ? value : parseFloat(String(value)) || 0,
            }
          : item,
      ),
    );
  };

  const removeItem = (itemId: string) => {
    setItems(prev => prev.filter(item => item.id !== itemId));
  };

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
    launchCamera(
      {
        mediaType: 'photo' as MediaType,
        quality: 0.8,
        maxWidth: 2048,
        maxHeight: 2048,
      },
      (response: ImagePickerResponse) => {
        if (response.didCancel) {
          return;
        }
        if (response.errorMessage) {
          showError('Error', response.errorMessage);
          return;
        }
        if (response.assets && response.assets[0]) {
          const asset = response.assets[0];
          setReceiptUri(asset.uri || null);
          setReceiptType('image');
          setReceiptName(asset.fileName || 'receipt.jpg');
        }
      },
    );
  };

  const handleChooseFromLibrary = () => {
    launchImageLibrary(
      {
        mediaType: 'photo' as MediaType,
        quality: 0.8,
        maxWidth: 2048,
        maxHeight: 2048,
      },
      (response: ImagePickerResponse) => {
        if (response.didCancel) {
          return;
        }
        if (response.errorMessage) {
          showError('Error', response.errorMessage);
          return;
        }
        if (response.assets && response.assets[0]) {
          const asset = response.assets[0];
          setReceiptUri(asset.uri || null);
          setReceiptType('image');
          setReceiptName(asset.fileName || asset.uri?.split('/').pop() || 'receipt.jpg');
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

        setReceiptUri(localCopy.uri);
        setReceiptType('document');
        setReceiptName(localCopy.name || 'document');
      }
    } catch (err) {
      if (isCancel(err)) {
        // User cancelled
        return;
      }
      showError('Error', 'Failed to pick document');
    }
  };

  const removeReceipt = () => {
    setReceiptUri(null);
    setReceiptType(null);
    setReceiptName(null);
  };

  const getSelectedUser = (userId: number): User | undefined => {
    return availableUsers.find(u => u.id === userId) || searchResults.find(u => u.id === userId);
  };

  const getPaidByName = (): string => {
    if (paidBy === user?.id) return 'you';
    const paidByUser = getSelectedUser(paidBy);
    return paidByUser?.name || 'Unknown';
  };

  const getSplitTypeLabel = (): string => {
    const labels: Record<SplitType, string> = {
      equal: 'equally',
      exact: 'exact amounts',
      percentage: 'by percentage',
      shares: 'by shares',
      adjustment: 'by adjustment',
      reimbursement: 'reimbursement',
      itemized: 'itemized',
    };
    return labels[splitType] || 'equally';
  };

  const calculatePerPerson = (): string => {
    const totalCount = participants.length + externalParticipants.length;
    if (!amount || totalCount === 0) return '0.00';
    const total = parseFloat(amount);
    const perPerson = total / totalCount;
    return perPerson.toFixed(2);
  };

  const handleSubmit = async () => {
    // Validations
    if (!description.trim()) {
      showError('Error', 'Please enter a description');
      return;
    }

    if (!amount || parseFloat(amount) <= 0) {
      showError('Error', 'Please enter a valid amount greater than 0');
      return;
    }

    const totalParticipantCount = participants.length + externalParticipants.length;
    if (totalParticipantCount < 2) {
      showError('Error', 'Please add at least one other participant');
      return;
    }

    if (externalParticipants.length > 0 && splitType !== 'equal' && splitType !== 'itemized') {
      showError('Error', 'Custom splits with external participants are currently supported only for equal or itemized split');
      return;
    }

    // Validate splits
    if (splitType === 'exact') {
      const total = participants.reduce((sum, p) => sum + (p.amount || 0), 0);
      if (Math.abs(total - parseFloat(amount)) > 0.01) {
        showError('Error', 'Exact amounts must equal the total amount');
        return;
      }
    } else if (splitType === 'percentage') {
      const total = participants.reduce((sum, p) => sum + (p.percentage || 0), 0);
      if (Math.abs(total - 100) > 0.01) {
        showError('Error', 'Percentages must equal 100%');
        return;
      }
    } else if (splitType === 'reimbursement') {
      if (!reimbursedUserId) {
        showError('Error', 'Please select who is being reimbursed');
        return;
      }
    } else if (splitType === 'itemized') {
      if (items.length === 0) {
        showError('Error', 'Please add at least one item');
        return;
      }
      const hasInvalidItems = items.some(item => !item.name.trim() || item.amount <= 0);
      if (hasInvalidItems) {
        showError('Error', 'Please fill in all item names and amounts');
        return;
      }
    }

    setLoading(true);
    try {
      // Prepare split_data based on split type
      let splitData: Record<string, any> = {};
      if (splitType === 'reimbursement' && reimbursedUserId) {
        splitData = {reimbursed_user_id: reimbursedUserId};
      } else if (splitType === 'adjustment' || splitType === 'exact' || splitType === 'percentage' || splitType === 'shares') {
        participants.forEach(p => {
          const key = p.user_id ? String(p.user_id) : '';
          if (!key) return;
          if (splitType === 'exact' || splitType === 'adjustment') {
            splitData[key] = p.amount || 0;
          } else if (splitType === 'percentage') {
            splitData[key] = p.percentage || 0;
          } else if (splitType === 'shares') {
            splitData[key] = p.shares || 0;
          }
        });
      }

      // Prepare items for itemized expenses
      const expenseItems = splitType === 'itemized' && items.length > 0
        ? items.map(item => ({
            name: item.name,
            amount: item.amount,
            quantity: item.quantity,
          }))
        : undefined;

      const expense = await apiClient.createExpense({
        group_id: numericGroupId,
        description: description.trim(),
        amount: parseFloat(amount),
        currency,
        date,
        notes: notes.trim() || undefined,
        paid_by: paidBy,
        participants,
        split_type: splitType as 'equal' | 'exact' | 'percentage' | 'shares' | 'adjustment' | 'reimbursement' | 'itemized',
        split_data: Object.keys(splitData).length > 0 ? splitData : undefined,
        items: expenseItems,
        category_id: categoryId,
        external_participants: externalParticipants,
      });

      // Upload receipt if available
      if (receiptUri && expense.id) {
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
            } else if (['png', 'jpg', 'jpeg'].includes(extension || '')) {
              mimeType = `image/${extension === 'png' ? 'png' : 'jpeg'}`;
            }
          }

          formData.append('file', {
            uri: fileUri,
            type: mimeType,
            name: receiptName || (receiptType === 'image' ? 'receipt.jpg' : 'receipt.pdf'),
          } as any);
          
          await apiClient.uploadExpenseAttachment(expense.id, formData);
        } catch (error: any) {
          console.error('Failed to upload receipt:', error);
          // Don't block navigation if receipt upload fails
          showWarning('Warning', 'Expense created but receipt upload failed');
        }
      }

      try {
        if (settlementCelebrateScope === 'group' && groupId) {
          if (await fetchGroupBalanceSettled(groupId)) {
            requestSettlementCelebrate({scope: 'group', groupId});
          }
        } else if (settlementCelebrateScope === 'friend') {
          if (
            await fetchFriendBalanceSettled({
              friendId: settlementFriendId ?? (friendId && friendId > 0 ? friendId : undefined),
              invitationId: settlementInvitationId,
              externalParticipantId: settlementExternalParticipantId,
            })
          ) {
            requestSettlementCelebrate({scope: 'friend'});
          }
        }
      } catch (balanceError) {
        console.warn('Could not verify settled balance for celebration', balanceError);
      }

      resetForm();
      navigation.goBack();
    } catch (error: any) {
      showError('Error', error.message || 'Failed to create expense');
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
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
  const pendingColor = '#FF9800';

  return (
    <View style={[styles.container, {backgroundColor}]}>
      <ScreenWrapper>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {/* Page Heading */}
          <View style={styles.pageHeader}>
            <Text style={[styles.pageTitle, {color: textColor}]}>Add Expense</Text>
          </View>

          {/* Participants Section */}
          <View style={[styles.section, styles.participantsSection, {backgroundColor: cardBackground}]}>
            <Text style={[styles.sectionLabel, styles.participantsSectionLabel, {color: secondaryTextColor}]}>
              {groupId ? 'Group Members' : 'With you and:'}
            </Text>
            <View style={styles.searchContainer}>
              <TextInput
                style={[styles.searchInput, {backgroundColor: backgroundColor, color: textColor}]}
                placeholder={groupId ? 'Search group members' : 'Search friends by name or email'}
                placeholderTextColor={secondaryTextColor}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onLayout={(event) => {
                  const {x, y, width, height} = event.nativeEvent.layout;
                  setSearchInputLayout({x, y, width, height});
                }}
              />
              {searchResults.length > 0 && (
                <View style={[styles.searchResults, {backgroundColor: cardBackground}]}>
                  <ScrollView
                    style={styles.searchResultsScroll}
                    nestedScrollEnabled={true}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={true}>
                    {searchResults.map((result, index) => {
                      const isAlreadyAdded = participants.some(p => p.user_id === result.id);
                      const isLastItem = index === searchResults.length - 1;
                      const isPending = isPendingFriend(result);
                      const resultColor = isPending ? pendingColor : textColor;
                      const resultSubColor = isPending ? pendingColor : secondaryTextColor;
                      return (
                        <TouchableOpacity
                          key={`search-result-${result.id}-${index}`}
                          style={[
                            styles.searchResultItem,
                            {backgroundColor: cardBackground},
                            isAlreadyAdded && {opacity: 0.5},
                            isLastItem && {borderBottomWidth: 0},
                          ]}
                          onPress={() => !isAlreadyAdded && addParticipant(result)}
                          disabled={isAlreadyAdded}>
                          <View>
                            <Text style={[styles.searchResultText, {color: resultColor}]}>
                              {getFriendDisplayName(result)}
                            </Text>
                            {(result.email || result.phone) && (
                              <Text style={[styles.searchResultEmail, {color: resultSubColor}]}>
                                {result.email || result.phone}
                              </Text>
                            )}
                          </View>
                          {isAlreadyAdded && (
                            <MaterialIcons name="check-circle" size={20} color={primaryColor} />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
              {!groupId && (
                <TouchableOpacity
                  style={styles.addContactLink}
                  onPress={() => openExternalContactModal(null)}>
                  <MaterialIcons name="person-add" size={16} color={primaryColor} />
                  <Text style={[styles.addContactLinkText, {color: primaryColor}]}>
                    Add non-member contact
                  </Text>
                  <MaterialIcons name="chevron-right" size={18} color={primaryColor} />
                </TouchableOpacity>
              )}
              {!searchQuery && availableUsers.length > 1 && (
                <View style={styles.availableFriendsContainer}>
                  <Text style={[styles.availableFriendsLabel, {color: secondaryTextColor}]}>
                    {groupId ? 'Group members' : 'Your friends'}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.chipsContainer}>
              {participants.map((p, index) => {
                const participantUser = p.user_id ? getSelectedUser(p.user_id) : undefined;
                const isYou = p.user_id === user?.id;
                const isPending = !isYou && isPendingFriend(participantUser);
                return (
                  <View
                    key={`participant-${p.user_id}-${index}`}
                    style={[
                      styles.chip,
                      isPending && styles.chipPending,
                      {
                        backgroundColor: isYou
                          ? primaryColor + '20'
                          : isPending
                            ? pendingColor + '18'
                            : colors.surface + '80',
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        {color: isYou ? primaryColor : isPending ? pendingColor : textColor},
                      ]}>
                      {isYou ? 'You' : getFriendDisplayName(participantUser)}
                    </Text>
                    {!isYou && p.user_id && (
                      <TouchableOpacity onPress={() => removeParticipant(p.user_id!)} style={styles.chipRemove}>
                        <MaterialIcons name="close" size={16} color={textColor} />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
              {externalParticipants.map((external, index) => (
                <View
                  key={`external-${external.name}-${index}`}
                  style={[styles.chip, styles.chipPending, {backgroundColor: pendingColor + '18'}]}>
                  <TouchableOpacity onPress={() => openExternalContactModal(index)}>
                    <Text style={[styles.chipText, {color: pendingColor}]}>
                      {getExternalDisplayName(external)}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => removeExternalParticipant(index)}
                    style={styles.chipRemove}
                    hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                    <MaterialIcons name="close" size={16} color={textColor} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>

          {/* Expense Details */}
          <View style={[styles.section, {backgroundColor: cardBackground}]}>
            <View style={styles.expenseDetailsRow}>
              {/* Receipt Upload */}
              {receiptUri ? (
                <TouchableOpacity
                  style={styles.receiptPreviewContainer}
                  onPress={handleReceiptPicker}
                  activeOpacity={0.8}>
                  {receiptType === 'image' ? (
                    <Image source={{uri: receiptUri}} style={styles.receiptPreview} />
                  ) : (
                    <View style={[styles.receiptPreview, styles.receiptDocumentPreview]}>
                      <MaterialIcons name="description" size={32} color={primaryColor} />
                      <Text style={[styles.receiptDocumentName, {color: textColor}]} numberOfLines={1}>
                        {receiptName}
                      </Text>
                    </View>
                  )}
                  <TouchableOpacity
                    style={[styles.removeReceiptButton, {backgroundColor: '#F44336'}]}
                    onPress={(e) => {
                      e.stopPropagation();
                      removeReceipt();
                    }}>
                    <MaterialIcons name="close" size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.receiptArea, {borderColor: colors.border}]}
                  onPress={handleReceiptPicker}>
                  <MaterialIcons name="receipt" size={32} color={secondaryTextColor} />
                  <Text style={[styles.receiptText, {color: secondaryTextColor}]}>Receipt</Text>
                </TouchableOpacity>
              )}

              {/* Description and Amount */}
              <View style={styles.expenseInputs}>
                <TextInput
                  style={[styles.descriptionInput, {color: textColor, borderBottomColor: secondaryTextColor + '30'}]}
                  placeholder="Enter a description"
                  placeholderTextColor={secondaryTextColor}
                  value={description}
                  onChangeText={setDescription}
                />
                <View>
                  <View style={styles.amountRow}>
                    <TouchableOpacity
                      style={[styles.currencyButton, {backgroundColor: backgroundColor}]}
                      onPress={() => setShowCurrencyModal(true)}>
                      <Text style={[styles.currencyText, {color: textColor}]}>
                        {currency}
                      </Text>
                      <MaterialIcons name="arrow-drop-down" size={20} color={textColor} />
                    </TouchableOpacity>
                    <TextInput
                      style={[
                        styles.amountInput,
                        {color: textColor, borderBottomColor: secondaryTextColor + '30'},
                        splitType === 'itemized' && styles.amountInputDisabled,
                      ]}
                      placeholder="0.00"
                      placeholderTextColor={secondaryTextColor}
                      value={amount}
                      onChangeText={splitType === 'itemized' ? undefined : setAmount}
                      editable={splitType !== 'itemized'}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  {splitType === 'itemized' && (
                    <Text style={[styles.amountNote, {color: secondaryTextColor}]}>
                      Add items to calculate amount
                    </Text>
                  )}
                </View>
              </View>
            </View>
          </View>

          {/* Paid By and Split */}
          <View style={[styles.section, styles.paidBySection, {backgroundColor: cardBackground}]}>
            <View style={styles.paidByRow}>
              <Text style={[styles.paidByText, {color: textColor}]}>Paid by</Text>
              <TouchableOpacity
                style={[styles.paidByButton, {backgroundColor: primaryColor}]}
                onPress={() => setShowPaidByModal(true)}>
                <Text style={styles.paidByButtonText}>{getPaidByName()}</Text>
              </TouchableOpacity>
              <Text style={[styles.paidByText, {color: textColor}]}>and split</Text>
              <TouchableOpacity
                style={[styles.paidByButton, {backgroundColor: primaryColor}]}
                onPress={() => setShowSplitModal(true)}>
                <Text style={styles.paidByButtonText}>{getSplitTypeLabel()}</Text>
              </TouchableOpacity>
            </View>
            <Text style={[styles.splitPerPerson, {color: secondaryTextColor}]}>
              ({currency}{calculatePerPerson()}/person)
            </Text>
          </View>

          {/* Split Inputs (for exact, percentage, shares, adjustment) */}
          {splitType !== 'equal' && splitType !== 'reimbursement' && splitType !== 'itemized' && participants.length > 0 && (
            <View style={[styles.section, {backgroundColor: cardBackground}]}>
              <Text style={[styles.sectionLabel, {color: textColor}]}>Split Details</Text>
              {participants.map((p, index) => {
                const participantUser = getSelectedUser(p.user_id);
                return (
                  <View key={`split-${p.user_id}-${index}`} style={styles.splitRow}>
                    <Text style={[styles.splitRowName, {color: textColor}]}>
                      {p.user_id === user?.id ? 'You' : participantUser?.name || 'Unknown'}
                    </Text>
                    <TextInput
                      style={[styles.splitInput, {backgroundColor: backgroundColor, color: textColor}]}
                      placeholder={
                        splitType === 'exact' || splitType === 'adjustment'
                          ? 'Amount'
                          : splitType === 'percentage'
                          ? '%'
                          : 'Shares'
                      }
                      placeholderTextColor={secondaryTextColor}
                      value={
                        splitType === 'exact' || splitType === 'adjustment'
                          ? p.amount?.toString() || ''
                          : splitType === 'percentage'
                          ? p.percentage?.toString() || ''
                          : p.shares?.toString() || ''
                      }
                      onChangeText={text => updateParticipantSplit(p.user_id, parseFloat(text) || 0)}
                      keyboardType="decimal-pad"
                    />
                  </View>
                );
              })}
            </View>
          )}

          {/* Reimbursement Selection */}
          {splitType === 'reimbursement' && participants.length > 0 && (
            <View style={[styles.section, {backgroundColor: cardBackground}]}>
              <Text style={[styles.sectionLabel, {color: textColor}]}>Who is being reimbursed?</Text>
              <View style={styles.reimbursementSelect}>
                {participants.map((p, index) => {
                  const participantUser = getSelectedUser(p.user_id);
                  const isSelected = reimbursedUserId === p.user_id;
                  return (
                    <TouchableOpacity
                      key={`reimburse-${p.user_id}-${index}`}
                      style={[
                        styles.reimbursementOption,
                        isSelected && {backgroundColor: primaryColor + '20'},
                      ]}
                      onPress={() => setReimbursedUserId(p.user_id)}>
                      <Text style={[styles.reimbursementOptionText, {color: textColor}]}>
                        {p.user_id === user?.id ? 'You' : participantUser?.name || 'Unknown'}
                      </Text>
                      {isSelected && <MaterialIcons name="check" size={20} color={primaryColor} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Itemized Expenses */}
          {splitType === 'itemized' && (
            <View style={[styles.section, {backgroundColor: cardBackground}]}>
              <View style={styles.itemizedHeader}>
                <Text style={[styles.sectionLabel, {color: textColor}]}>Items</Text>
                <TouchableOpacity
                  style={[styles.addItemButton, {backgroundColor: primaryColor}]}
                  onPress={addItem}>
                  <MaterialIcons name="add" size={20} color="#FFFFFF" />
                  <Text style={styles.addItemText}>Add Item</Text>
                </TouchableOpacity>
              </View>
              {items.length === 0 ? (
                <Text style={[styles.emptyText, {color: secondaryTextColor}]}>
                  No items added. Click "Add Item" to start.
                </Text>
              ) : (
                <View style={styles.itemsList}>
                  {items.map((item, index) => (
                    <View key={item.id} style={[styles.itemCard, {backgroundColor: backgroundColor}]}>
                      <View style={styles.itemRow}>
                        <TextInput
                          style={[styles.itemNameInput, {color: textColor}]}
                          placeholder="Item name"
                          placeholderTextColor={secondaryTextColor}
                          value={item.name}
                          onChangeText={text => updateItem(item.id, 'name', text)}
                        />
                      </View>
                      <View style={styles.itemRow}>
                        <TextInput
                          style={[styles.itemQuantityInput, {color: textColor}]}
                          placeholder="Quantity"
                          placeholderTextColor={secondaryTextColor}
                          value={item.quantity.toString()}
                          onChangeText={text => updateItem(item.id, 'quantity', text)}
                          keyboardType="number-pad"
                        />
                        <TextInput
                          style={[styles.itemAmountInput, {color: textColor}]}
                          placeholder="Price per item"
                          placeholderTextColor={secondaryTextColor}
                          value={item.amount.toString()}
                          onChangeText={text => updateItem(item.id, 'amount', text)}
                          keyboardType="decimal-pad"
                        />
                        <TouchableOpacity
                          style={styles.removeItemButton}
                          onPress={() => removeItem(item.id)}>
                          <MaterialIcons name="delete" size={20} color="#F44336" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Date and Category */}
          <View style={[styles.section, {backgroundColor: cardBackground}]}>
            <View style={styles.dateCategoryRow}>
              <TouchableOpacity
                style={styles.dateContainer}
                onPress={() => setShowDatePicker(true)}>
                <Text style={[styles.fieldLabel, {color: secondaryTextColor}]}>Date</Text>
                <View style={[styles.dateInput, {backgroundColor: backgroundColor}]}>
                  <Text style={[styles.dateText, {color: textColor}]}>
                    {date
                      ? (() => {
                          try {
                            const dateObj = new Date(date);
                            if (isNaN(dateObj.getTime())) return date;
                            return dateObj.toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            });
                          } catch {
                            return date;
                          }
                        })()
                      : 'Select date'}
                  </Text>
                  <MaterialIcons name="calendar-today" size={20} color={secondaryTextColor} />
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.categoryContainer}
                onPress={() => setShowCategoryModal(true)}>
                <Text style={[styles.fieldLabel, {color: secondaryTextColor}]}>Category (optional)</Text>
                <View style={[styles.categoryButton, {borderColor: colors.border, backgroundColor: backgroundColor}]}>
                  <MaterialIcons name="folder" size={20} color={secondaryTextColor} />
                  <Text
                    style={[styles.categoryButtonText, {color: categoryId ? textColor : secondaryTextColor}]}
                    numberOfLines={1}>
                    {categoryName || 'Select category'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Notes (Collapsible) */}
          {!showNotes ? (
            <TouchableOpacity
              style={[styles.section, styles.addNotesButton, {backgroundColor: cardBackground, borderColor: colors.border}]}
              onPress={() => setShowNotes(true)}>
              <MaterialIcons name="add" size={20} color={textColor} />
              <Text style={[styles.addNotesText, {color: textColor}]}>Add notes</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.section, {backgroundColor: cardBackground}]}>
              <View style={styles.notesHeader}>
                <Text style={[styles.fieldLabel, {color: textColor}]}>Notes</Text>
                <TouchableOpacity onPress={() => setShowNotes(false)}>
                  <MaterialIcons name="close" size={20} color={secondaryTextColor} />
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.notesInput, {backgroundColor: backgroundColor, color: textColor}]}
                placeholder="Add any additional notes"
                placeholderTextColor={secondaryTextColor}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={3}
              />
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => navigation.goBack()}>
              <Text style={[styles.cancelButtonText, {color: textColor}]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, {backgroundColor: primaryColor}]}
              onPress={handleSubmit}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Modal Components */}
        <PaidByModal
          visible={showPaidByModal}
          participants={participants}
          selectedPaidBy={paidBy}
          currentUserId={user?.id}
          getParticipantName={(userId) => {
            if (userId === user?.id) return 'You';
            const participantUser = getSelectedUser(userId);
            return participantUser?.name || 'Unknown';
          }}
          onSelect={setPaidBy}
          onClose={() => setShowPaidByModal(false)}
        />

        <SplitTypeModal
          visible={showSplitModal}
          selectedSplitType={splitType}
          onSelect={setSplitType}
          onClose={() => setShowSplitModal(false)}
        />

        <CurrencyModal
          visible={showCurrencyModal}
          selectedCurrency={currency}
          onSelect={setCurrency}
          onClose={() => setShowCurrencyModal(false)}
        />

        <DatePickerModal
          visible={showDatePicker}
          selectedDate={date}
          onSelect={setDate}
          onClose={() => setShowDatePicker(false)}
        />

        <CategoryModal
          visible={showCategoryModal}
          selectedCategoryId={categoryId}
          onSelect={(id) => {
            setCategoryId(id);
            if (id) {
              // Fetch category name for display
              apiClient.getCategories().then(categories => {
                const cat = categories.find(c => c.id === id);
                setCategoryName(cat ? `${cat.icon} ${cat.name}` : undefined);
              }).catch(() => {
                setCategoryName(undefined);
              });
            } else {
              setCategoryName(undefined);
            }
          }}
          onClose={() => setShowCategoryModal(false)}
        />

        <ExternalContactModal
          visible={showExternalContactModal}
          initialValues={
            editingExternalIndex !== null ? externalParticipants[editingExternalIndex] : undefined
          }
          onSave={handleSaveExternalContact}
          onClose={() => {
            setShowExternalContactModal(false);
            setEditingExternalIndex(null);
          }}
        />
      </ScreenWrapper>
    </View>
  );
}
