import { COIN_ATLAS, COINS } from "../core/coins";

export function CoinIcon({ index }: { index: number }) {
  const coin = COINS[index];
  return (
    <span className="tsg-coin" role="img" aria-label={coin.name} title={coin.name}
      style={{
        backgroundImage: `url(${COIN_ATLAS})`,
        backgroundSize: `${COINS.length * 100}% 100%`,
        backgroundPosition: `${100 * index / (COINS.length - 1)}% center`,
      }}
    />
  );
}

export function CoinCollection({ counts }: { counts: readonly number[] }) {
  return (
    <ul className="tsg-collection" aria-label="Coins collected this run" data-testid="coin-collection">
      {COINS.map((coin, index) => (
        <li key={coin.symbol} title={coin.name} data-found={counts[index] > 0}>
          <CoinIcon index={index} />
          <span>{coin.symbol}</span>
          <strong>{counts[index]}</strong>
        </li>
      ))}
    </ul>
  );
}
