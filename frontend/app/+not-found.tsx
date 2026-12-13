import { router } from 'expo-router';
import { Screen, T, Button } from '../components/common/UI';
export default function NotFound() {
  return (
    <Screen title="Page not found">
      <T>This page is no longer here. Let’s find your next favourite.</T>
      <Button title="Return home" onPress={() => router.replace('/')} />
    </Screen>
  );
}
