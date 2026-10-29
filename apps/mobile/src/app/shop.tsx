import { ShopPanel } from "@/accessories/shop-panel";
import { Screen } from "@/layout/screen";

/** Günlük aksesuar mağazası (profil sayfasından açılır). */
export default function ShopScreen() {
  return (
    <Screen>
      <ShopPanel />
    </Screen>
  );
}
