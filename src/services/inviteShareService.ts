import {Linking, Platform} from 'react-native';

class InviteShareService {
  async openSms(phone: string, message: string): Promise<void> {
    const encodedMessage = encodeURIComponent(message);
    const separator = Platform.OS === 'ios' ? '&' : '?';
    const phoneDigits = phone.replace(/[^\d+]/g, '');
    const url = `sms:${phoneDigits}${separator}body=${encodedMessage}`;
    await Linking.openURL(url);
  }
}

export const inviteShareService = new InviteShareService();
