import { router } from 'expo-router';
import { Screen, Panel, T, Button } from '../../components/common/UI';
export default function PaymentInformation() {
  return (
    <Screen title="Payment information" back>
      <Panel>
        <T variant="heading">Secure checkout</T>
        <T>VELORA never stores your card number, security code, or bank credentials.</T>
        <T muted>
          Select Pay securely, then choose UPI / QR inside Razorpay to display the code.
          You can also choose netbanking, cards or wallets.
        </T>
        <Button title="View orders and transactions" onPress={() => router.push('/orders')} />
      </Panel>
    </Screen>
  );
}
