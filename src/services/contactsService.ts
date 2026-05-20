import {PermissionsAndroid, Platform} from 'react-native';
import Contacts from 'react-native-contacts';

export interface ContactCandidate {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

class ContactsService {
  async requestPermission(): Promise<'granted' | 'denied' | 'blocked'> {
    if (Platform.OS === 'android') {
      const current = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
      if (current) {
        return 'granted';
      }

      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
      );
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        return 'granted';
      }

      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        return 'blocked';
      }

      return 'denied';
    }

    const current = await Contacts.checkPermission();
    if (current === 'authorized') {
      return 'granted';
    }
    if (current === 'denied') {
      return 'blocked';
    }

    const result = await Contacts.requestPermission();
    if (result === 'authorized') {
      return 'granted';
    }

    return result === 'denied' ? 'blocked' : 'denied';
  }

  async getInviteCandidates(): Promise<ContactCandidate[]> {
    const permission = await this.requestPermission();
    if (permission !== 'granted') {
      throw new Error(permission === 'blocked' ? 'CONTACT_PERMISSION_BLOCKED' : 'CONTACT_PERMISSION_DENIED');
    }

    const contacts = await Contacts.getAllWithoutPhotos();
    return contacts.reduce<ContactCandidate[]>((acc, contact) => {
        const primaryEmail = contact.emailAddresses?.[0]?.email?.trim();
        const primaryPhone = contact.phoneNumbers?.[0]?.number?.trim();
        const displayName = contact.displayName || `${contact.givenName || ''} ${contact.familyName || ''}`.trim();

        if (!primaryEmail && !primaryPhone) {
          return acc;
        }

        acc.push({
          id: contact.recordID,
          name: displayName || '',
          email: primaryEmail || undefined,
          phone: primaryPhone || undefined,
        });

        return acc;
      }, []);
  }
}

export const contactsService = new ContactsService();
