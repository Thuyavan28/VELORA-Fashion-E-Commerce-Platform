import { router } from 'expo-router';
import { Screen, Panel, T, Button } from '../../components/common/UI';
export default function PaymentInformation() {
  return (
    <Screen title="Payment information" back>
      <Panel>
        <T variant="heading">Secure checkout</T>
        <T>VELORA never stores your card number, security code, or bank credentials.</T>
        <T muted>
          Choose UPI / QR at checkout to display a code for your order. Scan it with a UPI app on
          another device. You can also choose netbanking, cards or a wallet.
        </T>
        <Button title="View orders and transactions" onPress={() => router.push('/orders')} />
      </Panel>
    </Screen>
  );
}
