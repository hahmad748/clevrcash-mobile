import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Alert,
  Linking,
  Modal,
} from 'react-native';
import {MaterialIcons} from '@react-native-vector-icons/material-icons';
import {useTheme} from '../../../contexts/ThemeContext';
import {useBrand} from '../../../contexts/BrandContext';
import {apiClient} from '../../../services/apiClient';
import type {Friendship} from '../../../types/api';
import {showError, showSuccess} from '../../../utils/flashMessage';
import {contactsService, type ContactCandidate} from '../../../services/contactsService';
import {inviteShareService} from '../../../services/inviteShareService';
import {styles} from '../SearchFriends/styles';
import {spacing} from '../../../theme/typography';

type MainTab = 'contacts' | 'invite' | 'pending';
type PendingTab = 'received' | 'sent';

export function InviteFriendScreen() {
  const {colors, isDark} = useTheme();
  const {brand} = useBrand();
  const [activeMainTab, setActiveMainTab] = useState<MainTab>('contacts');
  const [activePendingTab, setActivePendingTab] = useState<PendingTab>('received');
  const [friendCode, setFriendCode] = useState('');
  const [email, setEmail] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [invitingByCode, setInvitingByCode] = useState(false);
  const [contacts, setContacts] = useState<ContactCandidate[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [invitingContactId, setInvitingContactId] = useState<string | null>(null);
  const [pendingRequests, setPendingRequests] = useState<Friendship[]>([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [namePromptVisible, setNamePromptVisible] = useState(false);
  const [namePromptValue, setNamePromptValue] = useState('');
  const [namePromptContact, setNamePromptContact] = useState<ContactCandidate | null>(null);

  const primaryColor = brand?.primary_color || colors.primary;
  const backgroundColor = colors.background;
  const cardBackground = colors.surface;
  const textColor = colors.text;
  const secondaryTextColor = colors.textSecondary;
  const tabBackground = colors.surface;
  const activeTabBackground = isDark ? colors.surface + 'CC' : colors.border;

  const loadContacts = useCallback(async () => {
    setLoadingContacts(true);
    try {
      const candidates = await contactsService.getInviteCandidates();
      setContacts(candidates);
      if (candidates.length === 0) {
        showError('Contacts', 'No contacts with phone/email found on this device.');
      }
    } catch (error: any) {
      if (error?.message === 'CONTACT_PERMISSION_BLOCKED') {
        Alert.alert(
          'Contacts Permission Needed',
          'Contacts access is blocked. Please enable it from app settings.',
          [
            {text: 'Cancel', style: 'cancel'},
            {text: 'Open Settings', onPress: () => Linking.openSettings()},
          ],
        );
        return;
      }
      if (error?.message === 'CONTACT_PERMISSION_DENIED') {
        showError('Permission denied', 'Please allow contacts permission and try again.');
        return;
      }
      showError('Error', 'Unable to load contacts.');
    } finally {
      setLoadingContacts(false);
    }
  }, []);

  useEffect(() => {
    if (activeMainTab === 'contacts' && contacts.length === 0 && !loadingContacts) {
      loadContacts();
    }
  }, [activeMainTab, contacts.length, loadingContacts, loadContacts]);

  const loadPendingRequests = async () => {
    try {
      setPendingLoading(true);
      const data = await apiClient.getPendingRequests(activePendingTab);
      setPendingRequests(data);
    } catch {
      showError('Error', 'Failed to load pending requests');
      setPendingRequests([]);
    } finally {
      setPendingLoading(false);
    }
  };

  useEffect(() => {
    if (activeMainTab === 'pending') {
      loadPendingRequests();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMainTab, activePendingTab]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadPendingRequests();
    setRefreshing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePendingTab]);

  const handleSendInvitation = async () => {
    if (!email.trim()) {
      showError('Error', 'Please enter an email address');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      showError('Error', 'Please enter a valid email address');
      return;
    }

    setSendingInvite(true);
    try {
      await apiClient.inviteFriendByEmail(email.trim());
      showSuccess('Success', 'Invitation sent successfully');
      setEmail('');
    } catch (error: any) {
      showError('Error', error.message || 'Failed to send invitation');
    } finally {
      setSendingInvite(false);
    }
  };

  const handleAddByCode = async () => {
    if (!friendCode.trim()) {
      showError('Error', 'Please enter friend code');
      return;
    }

    setInvitingByCode(true);
    try {
      await apiClient.requestFriendByCode(friendCode.trim().toUpperCase());
      showSuccess('Success', 'Friend request sent');
      setFriendCode('');
    } catch (error: any) {
      showError('Error', error.message || 'Failed to send request');
    } finally {
      setInvitingByCode(false);
    }
  };

  const sendContactInvite = async (contact: ContactCandidate, inviteeName: string) => {
    setInvitingContactId(contact.id);
    try {
      const response = await apiClient.inviteFriendByContact({
        name: inviteeName,
        email: contact.email,
        phone: contact.phone,
        channel: contact.phone ? 'sms' : 'email',
      });

      if (contact.phone) {
        await inviteShareService.openSms(contact.phone, response.suggested_message);
      }

      showSuccess('Success', `Invitation prepared for ${contact.name}`);
    } catch (error: any) {
      showError('Error', error.message || 'Failed to invite contact');
    } finally {
      setInvitingContactId(null);
    }
  };

  const handleInviteContact = async (contact: ContactCandidate) => {
    const existingName = (contact.name || '').trim();
    if (!existingName) {
      setNamePromptContact(contact);
      setNamePromptValue('');
      setNamePromptVisible(true);
      return;
    }
    await sendContactInvite(contact, existingName);
  };

  const handleConfirmPromptName = async () => {
    const inviteeName = namePromptValue.trim();
    if (!namePromptContact) {
      setNamePromptVisible(false);
      return;
    }
    if (!inviteeName) {
      showError('Name required', 'Please enter invitee name.');
      return;
    }
    setNamePromptVisible(false);
    await sendContactInvite(namePromptContact, inviteeName);
    setNamePromptContact(null);
    setNamePromptValue('');
  };

  const handleAccept = async (friendship: Friendship) => {
    try {
      const friendId = activePendingTab === 'received' ? friendship.user_id : friendship.friend_id;
      await apiClient.acceptFriendRequest(friendId);
      showSuccess('Success', 'Friend request accepted');
      await loadPendingRequests();
    } catch (error: any) {
      showError('Error', error.message || 'Failed to accept request');
    }
  };

  const handleDecline = async (friendship: Friendship) => {
    try {
      const friendId = activePendingTab === 'received' ? friendship.user_id : friendship.friend_id;
      await apiClient.declineFriendRequest(friendId);
      showSuccess('Success', 'Friend request declined');
      await loadPendingRequests();
    } catch (error: any) {
      showError('Error', error.message || 'Failed to decline request');
    }
  };

  const renderPendingRequest = ({item}: {item: Friendship}) => {
    const friend = activePendingTab === 'received' ? item.user : item.friend;
    return (
      <View style={[styles.resultCard, {backgroundColor: cardBackground}]}>
        <View style={styles.resultInfo}>
          <View style={[styles.avatar, {backgroundColor: primaryColor + '30'}]}>
            <Text style={[styles.avatarText, {color: primaryColor}]}>
              {friend?.name?.charAt(0).toUpperCase() || 'U'}
            </Text>
          </View>
          <View style={styles.resultDetails}>
            <Text style={[styles.resultName, {color: textColor}]}>{friend?.name || 'Unknown'}</Text>
            <Text style={[styles.resultEmail, {color: secondaryTextColor}]}>{friend?.email || ''}</Text>
          </View>
        </View>
        {activePendingTab === 'received' ? (
          <View style={styles.pendingActions}>
            <TouchableOpacity
              style={[styles.acceptButton, {backgroundColor: primaryColor}]}
              onPress={() => handleAccept(item)}>
              <Text style={styles.acceptButtonText}>Accept</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.declineButton, {backgroundColor: secondaryTextColor}]}
              onPress={() => handleDecline(item)}>
              <Text style={styles.declineButtonText}>Decline</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={[styles.pendingText, {color: secondaryTextColor}]}>Pending</Text>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, {backgroundColor}]}>
      <View style={[styles.mainTabs, {backgroundColor: tabBackground, paddingTop: 0, paddingVertical: spacing.xs}]}>
        <TouchableOpacity
          style={[styles.mainTab, activeMainTab === 'contacts' && {backgroundColor: activeTabBackground}]}
          onPress={() => setActiveMainTab('contacts')}>
          <MaterialIcons
            name="contacts"
            size={20}
            color={activeMainTab === 'contacts' ? primaryColor : secondaryTextColor}
          />
          <Text style={[styles.mainTabText, {color: activeMainTab === 'contacts' ? primaryColor : secondaryTextColor}]}>
            Contacts
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.mainTab, activeMainTab === 'invite' && {backgroundColor: activeTabBackground}]}
          onPress={() => setActiveMainTab('invite')}>
          <MaterialIcons
            name="email"
            size={20}
            color={activeMainTab === 'invite' ? primaryColor : secondaryTextColor}
          />
          <Text style={[styles.mainTabText, {color: activeMainTab === 'invite' ? primaryColor : secondaryTextColor}]}>
            Invite
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.mainTab, activeMainTab === 'pending' && {backgroundColor: activeTabBackground}]}
          onPress={() => setActiveMainTab('pending')}>
          <MaterialIcons
            name="person-add"
            size={20}
            color={activeMainTab === 'pending' ? primaryColor : secondaryTextColor}
          />
          <Text style={[styles.mainTabText, {color: activeMainTab === 'pending' ? primaryColor : secondaryTextColor}]}>
            Pending
          </Text>
        </TouchableOpacity>
      </View>

      {activeMainTab === 'contacts' && (
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.pageHeader}>
            <Text style={[styles.pageTitle, {color: textColor}]}>Contacts</Text>
          </View>

          <TouchableOpacity
            style={[styles.sendInviteButton, {backgroundColor: primaryColor, marginBottom: spacing.lg}]}
            onPress={loadContacts}
            disabled={loadingContacts}>
            {loadingContacts ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sendInviteButtonText}>Refresh Contacts</Text>}
          </TouchableOpacity>

          {contacts.map(contact => (
            <View key={contact.id} style={[styles.resultCard, {backgroundColor: cardBackground}]}>
              <View style={styles.resultInfo}>
                <View style={[styles.avatar, {backgroundColor: primaryColor + '30'}]}>
                  <Text style={[styles.avatarText, {color: primaryColor}]}>
                    {(contact.name || '?').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.resultDetails}>
                  <Text style={[styles.resultName, {color: textColor}]}>
                    {contact.name || 'Unnamed Contact'}
                  </Text>
                  <Text style={[styles.resultEmail, {color: secondaryTextColor}]}>
                    {contact.phone || contact.email || ''}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.inviteButton, {backgroundColor: primaryColor}]}
                onPress={() => handleInviteContact(contact)}
                disabled={invitingContactId === contact.id}>
                {invitingContactId === contact.id ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.inviteButtonText}>Invite</Text>
                )}
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}

      {activeMainTab === 'invite' && (
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.pageHeader}>
            <Text style={[styles.pageTitle, {color: textColor}]}>Invite</Text>
          </View>

          <View style={[styles.card, {backgroundColor: cardBackground}]}>
            <Text style={[styles.cardTitle, {color: textColor}]}>Invite by Email</Text>
            <TextInput
              style={[styles.emailInput, {color: textColor, borderColor: secondaryTextColor + '30'}]}
              placeholder="Enter email address"
              placeholderTextColor={secondaryTextColor}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.sendInviteButton, {backgroundColor: primaryColor, marginTop: spacing.md}]}
              onPress={handleSendInvitation}
              disabled={sendingInvite || !email.trim()}>
              {sendingInvite ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sendInviteButtonText}>Send Email Invite</Text>}
            </TouchableOpacity>
          </View>

          <View style={[styles.card, {backgroundColor: cardBackground, marginTop: spacing.lg}]}>
            <Text style={[styles.cardTitle, {color: textColor}]}>Add by Friend Code</Text>
            <TextInput
              style={[styles.emailInput, {color: textColor, borderColor: secondaryTextColor + '30'}]}
              placeholder="Enter friend code"
              placeholderTextColor={secondaryTextColor}
              value={friendCode}
              onChangeText={setFriendCode}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={[styles.sendInviteButton, {backgroundColor: primaryColor, marginTop: spacing.md}]}
              onPress={handleAddByCode}
              disabled={invitingByCode || !friendCode.trim()}>
              {invitingByCode ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sendInviteButtonText}>Send Request by Code</Text>}
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {activeMainTab === 'pending' && (
        <View style={styles.pendingContainer}>
          <View style={[styles.pendingTabs, {backgroundColor: tabBackground}]}>
            <TouchableOpacity
              style={[
                styles.pendingTab,
                activePendingTab === 'received' && {borderBottomColor: primaryColor, borderBottomWidth: 2},
              ]}
              onPress={() => setActivePendingTab('received')}>
              <Text style={[styles.pendingTabText, {color: activePendingTab === 'received' ? primaryColor : secondaryTextColor}]}>
                Received
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.pendingTab,
                activePendingTab === 'sent' && {borderBottomColor: primaryColor, borderBottomWidth: 2},
              ]}
              onPress={() => setActivePendingTab('sent')}>
              <Text style={[styles.pendingTabText, {color: activePendingTab === 'sent' ? primaryColor : secondaryTextColor}]}>
                Sent
              </Text>
            </TouchableOpacity>
          </View>
          {pendingLoading ? (
            <View style={[styles.centerContent, {flex: 1}]}>
              <ActivityIndicator size="large" color={primaryColor} />
            </View>
          ) : (
            <FlatList
              data={pendingRequests}
              renderItem={renderPendingRequest}
              keyExtractor={item => String(item.id)}
              contentContainerStyle={pendingRequests.length === 0 ? [styles.pendingListContent, styles.emptyListContent] : styles.pendingListContent}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={primaryColor} />}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={[styles.emptyText, {color: secondaryTextColor}]}>No {activePendingTab} requests</Text>
                </View>
              }
            />
          )}
        </View>
      )}

      <Modal visible={namePromptVisible} transparent animationType="fade" onRequestClose={() => setNamePromptVisible(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.4)',
            justifyContent: 'center',
            paddingHorizontal: spacing.lg,
          }}>
          <View style={[styles.card, {backgroundColor: cardBackground}]}>
            <Text style={[styles.cardTitle, {color: textColor}]}>Enter Invitee Name</Text>
            <TextInput
              style={[styles.emailInput, {color: textColor, borderColor: secondaryTextColor + '30'}]}
              placeholder="Invitee name"
              placeholderTextColor={secondaryTextColor}
              value={namePromptValue}
              onChangeText={setNamePromptValue}
            />
            <View style={{flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md}}>
              <TouchableOpacity
                style={[styles.sendInviteButton, {backgroundColor: secondaryTextColor, flex: 1}]}
                onPress={() => {
                  setNamePromptVisible(false);
                  setNamePromptContact(null);
                  setNamePromptValue('');
                }}>
                <Text style={styles.sendInviteButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sendInviteButton, {backgroundColor: primaryColor, flex: 1}]}
                onPress={handleConfirmPromptName}>
                <Text style={styles.sendInviteButtonText}>Invite</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
