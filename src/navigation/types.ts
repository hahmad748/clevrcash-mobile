import type { Paths } from '@/navigation/paths';
import type { StackScreenProps } from '@react-navigation/stack';

export type RootScreenProps<
  S extends keyof RootStackParamList = keyof RootStackParamList,
> = StackScreenProps<RootStackParamList, S>;

export type RootStackParamList = {
  [Paths.Dashboard]: undefined;
  [Paths.Example]: undefined;
  [Paths.Login]: undefined;
  [Paths.Register]: undefined;
  [Paths.Startup]: undefined;
};
