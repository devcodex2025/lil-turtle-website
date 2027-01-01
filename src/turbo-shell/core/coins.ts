/** Sprite order in public/turbo-shell/coins.svg. All six score identically. */
export const COINS = [
  { name: "Lil Turtle", symbol: "LILTURTLE", glow: [0.24, 1, 0.42] },
  { name: "Solana", symbol: "SOL", glow: [0.66, 0.32, 1] },
  { name: "Bitcoin", symbol: "BTC", glow: [1, 0.45, 0.04] },
  { name: "Ethereum", symbol: "ETH", glow: [0.32, 0.57, 1] },
  { name: "Dogecoin", symbol: "DOGE", glow: [1, 0.8, 0.15] },
  { name: "Litecoin", symbol: "LTC", glow: [0.62, 0.91, 1] },
] as const;

export const COIN_ATLAS = "/turbo-shell/coins.svg";
