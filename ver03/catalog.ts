// Compiled allowlist. A URL may not supply a chain, RPC, asset, or wallet provider.
// Add an adapter and a tested pairing before exposing a new game or chain.
export const games = {
  direction15: {
    id: 'btc-direction-15m', engine: 'direction', title: 'BTC Up / Down',
    pair: 'BTC/USDT', symbol: 'BTCUSDT', candle: '15m', seconds: 900,
    source: 'Binance Spot', feed: 'https://data-api.binance.vision/api/v3/klines',
    stream: 'wss://data-stream.binance.vision/ws/btcusdt@aggTrade',
    pools: {up:47500,down:50000,feePercent:5},
  },
} as const;
export const networks = {
  bnb: {id:'eip155:56',chainId:56,name:'BNB Smart Chain',native:'BNB',currency:'USDT',decimals:18,wallet:'bsc'},
} as const;
type Pairing = {game:keyof typeof games;network:keyof typeof networks};
export const offerings = [{game:'direction15',network:'bnb'}] as const satisfies readonly Pairing[];
// The release selects a supported pair. Only a future product release may
// add a picker, and it must select a whole offering rather than mix keys.
const active = offerings[0];
export const game = games[active.game];
export const network = networks[active.network];
export const profile = 'ca.ver03.' + network.id + '.' + game.id;
export const seriesURL = game.feed + '?symbol=' + game.symbol;
export const candlesURL = seriesURL + '&interval=' + game.candle;
export const desktopQuery = '(min-width: 1100px)';
