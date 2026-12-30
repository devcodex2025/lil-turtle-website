/**
 * Boundary for optional Solana sign-in and NFT cosmetics. NOT IMPLEMENTED: no
 * collection address was supplied and none may be invented. Playing never needs
 * a wallet, and nothing here is reachable from the simulation.
 *
 * Intended flow: Wallet Standard connect → server issues nonce → wallet signs →
 * server verifies signature and collection ownership → metadata attributes go
 * through `traitsToLoadout` (render/characters.ts, implemented and tested).
 */
export interface OwnedTurtle {
  mint: string;
  name: string;
  attributes: { trait_type: string; value: string }[];
}

export interface WalletAdapter {
  connect(): Promise<{ address: string }>;
  signIn(nonce: string): Promise<{ signature: Uint8Array }>;
  ownedTurtles(): Promise<OwnedTurtle[]>;
}

/** null = not configured; the UI shows no wallet controls at all. */
export const wallet: WalletAdapter | null = null;
