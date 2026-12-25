# BaseGoBrrr

**Built by [Horlax](https://github.com/Horlax)**

[Open the launchpad](https://liftoff-base-horlax.icylapis16.chatgpt.site) · [Create a coin](https://liftoff-base-horlax.icylapis16.chatgpt.site/#create) · [Try the reserve planner](https://liftoff-base-horlax.icylapis16.chatgpt.site/#create/reserve)

<img src="public/brrr.png" width="160" alt="BaseGoBrrr mascot">

I built BaseGoBrrr so creators can design a token, review launch costs and follow its market in one place. Base is the default network. The launchpad integrates Clanker V5 on supported EVM networks and Pump.fun on Solana.

## Try it without spending money

1. Open Discover, select a token and check the contract address and chart. Market coverage depends on the indexer.
2. Open Create, enter a name and ticker, and try Meme AI. Remix the artwork locally or upload your own image. Publishing media creates a public URL.
3. On Base, open Reserve planner. Compare fixed rewards with weekly rebases, set aside bond payouts and export the schedule. The planner accepts no deposits and offers no yield.

**The site uses mainnet.** Leave your wallet disconnected for a no-spend test. Signed transactions can move real assets. BaseGoBrrr charges no launch fee on Base. Other chains cost about $0.20 per launch. Network gas, protocol fees and optional purchases are separate. No independent audit or end-to-end signed transaction verification is claimed.

## How Base rewards work

Each new Base launch uses one Clanker V5 transaction. After Clanker takes its share of the selected trading tax, 90% of eligible rewards go to creators and 10% go to BaseGoBrrr. This adds no extra tax. At a 1% tax and a 0.5% protocol cut, $10,000 of regular launch-pool volume would generate about $45 for creators and $5 for the platform, before gas and price changes. Recipients claim in the paired asset under My launches. Existing tokens keep their original terms.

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
for suite in base-launch wallet reserve fee trade chart rules community pair asset meme media launch-art base-cost; do
  node "$suite-check.mjs" || exit 1
done
```

Read [technical notes](TECHNICAL.md) for network assumptions, live simulations and hosting requirements. [Token logo sources](TOKEN-LOGOS.md) and bundled font licenses are included. The public copy omits the hosted project identifier, account credentials and runtime data.
