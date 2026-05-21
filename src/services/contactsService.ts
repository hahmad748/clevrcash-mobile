import {PermissionsAndroid, Platform} from 'react-native';
import Contacts from 'react-native-contacts';
import type {Contact} from 'react-native-contacts';

export interface ContactCandidate {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

type ContactsPermissionStatus = 'granted' | 'denied' | 'blocked';

const PERMISSION_TIMEOUT_MS = 45_000;
const FETCH_TIMEOUT_MS = 120_000;

function isContactsAccessGranted(status: string): boolean {
  return status === 'authorized' || status === 'limited';
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutCode: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(timeoutCode));
    }, timeoutMs);

    promise
      .then(value => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch(error => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

function isNativePermissionError(error: unknown): boolean {
  const message = String((error as {message?: string})?.message ?? '').toLowerCase();
  const code = String((error as {code?: string})?.code ?? '').toLowerCase();
  return (
    message.includes('denied') ||
    message.includes('permission') ||
    code.includes('permission') ||
    code === 'error'
  );
}

class ContactsService {
  async requestPermission(): Promise<ContactsPermissionStatus> {
    if (Platform.OS === 'android') {
      const permission = PermissionsAndroid.PERMISSIONS.READ_CONTACTS;
      const alreadyGranted = await PermissionsAndroid.check(permission);
      if (alreadyGranted) {
        return 'granted';
      }

      const result = await PermissionsAndroid.request(permission, {
        title: 'Contacts access',
        message:
          'ClevrCash uses your contacts to help you invite friends to split expenses.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      });

      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        return 'granted';
      }
      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        return 'blocked';
      }
      return 'denied';
    }

    // iOS: avoid checkPermission() first — new-arch RNContacts could hang on iOS 18+.
    const afterRequest = await withTimeout(
      Contacts.requestPermission(),
      PERMISSION_TIMEOUT_MS,
      'CONTACT_PERMISSION_TIMEOUT',
    );

    if (isContactsAccessGranted(afterRequest)) {
      return 'granted';
    }

    return afterRequest === 'denied' ? 'blocked' : 'denied';
  }

  private async fetchDeviceContacts(): Promise<Contact[]> {
    return withTimeout(
      Contacts.getAllWithoutPhotos(),
      FETCH_TIMEOUT_MS,
      'CONTACTS_FETCH_TIMEOUT',
    );
  }

  private mapContactToCandidate(contact: Contact): ContactCandidate | null {
    const emails = (contact.emailAddresses ?? [])
      .map(entry => entry?.email?.trim())
      .filter((value): value is string => Boolean(value));
    const phones = (contact.phoneNumbers ?? [])
      .map(entry => entry?.number?.trim())
      .filter((value): value is string => Boolean(value));

    if (emails.length === 0 && phones.length === 0) {
      return null;
    }

    const displayName =
      contact.displayName?.trim() ||
      `${contact.givenName ?? ''} ${contact.familyName ?? ''}`.trim();

    const id =
      contact.recordID ||
      `${displayName}-${phones[0] ?? ''}-${emails[0] ?? ''}`;

    return {
      id,
      name: displayName || emails[0] || phones[0] || 'Unnamed Contact',
      email: emails[0],
      phone: phones[0],
    };
  }

  async getInviteCandidates(): Promise<ContactCandidate[]> {
    const permission = await this.requestPermission();
    if (permission !== 'granted') {
      throw new Error(
        permission === 'blocked'
          ? 'CONTACT_PERMISSION_BLOCKED'
          : 'CONTACT_PERMISSION_DENIED',
      );
    }

    let contacts: Contact[];
    try {
      contacts = await this.fetchDeviceContacts();
    } catch (error) {
      if (isNativePermissionError(error)) {
        throw new Error('CONTACT_PERMISSION_BLOCKED');
      }
      throw error;
    }

    const seen = new Set<string>();
    const candidates: ContactCandidate[] = [];

    for (const contact of contacts) {
      const candidate = this.mapContactToCandidate(contact);
      if (!candidate || seen.has(candidate.id)) {
        continue;
      }
      seen.add(candidate.id);
      candidates.push(candidate);
    }

    return candidates.sort((a, b) => a.name.localeCompare(b.name));
  }
}

export const contactsService = new ContactsService();
