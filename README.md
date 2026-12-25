# BaseGoBrrr

**Built by [Horlax](https://github.com/Horlax)**

[Open the launchpad](https://liftoff-base-horlax.icylapis16.chatgpt.site) · [Create a coin](https://liftoff-base-horlax.icylapis16.chatgpt.site/#create) · [Try the reserve planner](https://liftoff-base-horlax.icylapis16.chatgpt.site/#create/reserve)

<img src="public/brrr.png" width="160" alt="BaseGoBrrr mascot">

I built BaseGoBrrr so creators can design a token, review launch costs and follow its market in one place. Base is the default network. The launchpad integrates Clanker V5 on supported EVM networks and Pump.fun on Solana.

## Try it without spending money

1. Open Discover, select a token and check the contract address and chart. Market coverage depends on the indexer.
2. Open Create, enter a name and ticker, and try Meme AI. Remix the artwork locally or upload your own image. Publishing media creates a public URL.
3. On Base, open Reserve planner. Compare fixed rewards with weekly rebases, set aside bond payouts and export the schedule. The planner accepts no deposits and offers no yield.

**The site uses mainnet.** Leave your wallet disconnected for a no-spend test. Signed transactions can move real assets. Launches through the UI charge about $0.20 in the chain currency plus applicable network and protocol fees. No independent audit or end-to-end signed transaction verification is claimed.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run build
npm run dev
```

Visit http://127.0.0.1:8787. Local storage for the server resets on restart. Local runs can still reach mainnet services. Rebuild and restart after source edits.

## Check changes

After building, run the local checks.

```sh
for suite in reserve fee trade chart rules community pair asset meme media; do
  node "$suite-check.mjs" || exit 1
done
```

Read [technical notes](TECHNICAL.md) for network assumptions, live simulations and hosting requirements. [Token logo sources](TOKEN-LOGOS.md) and bundled font licenses are included. The public copy omits the hosted project identifier, account credentials and runtime data.
