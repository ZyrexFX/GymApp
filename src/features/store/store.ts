export function offerState(offer: { purchased: boolean; price: number }, balance: number) {
  return offer.purchased ? 'sold' : balance < offer.price ? 'short' : 'buy';
}

export type StoreItem = {
  id: string;
  sku: string;
  kind: 'power_up' | 'decoration';
  rarity: 'common' | 'rare' | 'epic';
  charges: number;
};

export type StoreOffer = StoreItem & { price: number; purchased: boolean };

export type StoreActivation = {
  status: 'boost_active' | 'shield_equipped' | 'spent';
  expires_at: string | null;
};

export type StoreSnapshot = {
  local_date: string;
  expires_at: string;
  refresh_at: string;
  protein_balance: number;
  light_quest: 'light_cardio' | 'light_weigh_in' | null;
  can_reroll: boolean;
  offers: StoreOffer[];
  inventory: StoreItem[];
};
