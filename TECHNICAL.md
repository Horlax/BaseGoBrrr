# BaseGoBrrr

A browser launchpad. Use Node 24, npm ci, npm run build and npm run dev for a local preview. The development server uses ephemeral SQLite. The hosted version runs as a Worker with a DB binding managed by Sites. Generate schema migrations with npm run db:generate. Keep the drizzle history under source control. Base is the default. Network changes reload the page with a chain parameter. Local drafts and wallet receipts use separate keys per network. The original Base storage keys still work.

## Clanker V5

Base, BNB Chain, Monad, Robinhood Chain, X Layer, Arc and Elysium use Clanker 5.1.1. Base sends a single factory transaction with an EIP-1193 wallet. On paid EVM networks a standard transaction calls a runtime-checked Multicall3 aggregate3Value with mandatory launch, creator-rights read and treasury payment. The SDK uses the router as factory caller and explicitly names the connected wallet as creator. Review and send simulate the combined transaction and check creator and fee rights. Only an optional paid-chain first buy requires EIP-5792 because the factory sends bought tokens to its caller. The app checks the network, factory, tax, allocation, fee, simulated address and matching event. Native pairs support an optional first buy with a 1% tolerance. Arc uses the USDC token quote. Reward recipients claim from the selected chain's escrow.

The EVM review shows the network balance, estimated total and any shortfall. Confirm in wallet stays disabled until the estimate is covered. While a low-balance review is visible, the page checks every 15 seconds and when returning to the tab. A changed balance triggers a new unsigned review with fresh estimates. An explicit tap is required to request a wallet signature.

Run `node launch-review-check.mjs` for offline checks covering balance changes, cancellation, Solana wallet selection and RPC fallback.

## Creator rewards

My launches checks each configured reward asset separately for the selected network and connected address. A positive balance enables a claim. An unreadable balance offers Retry. EVM claims use Clanker escrow, while the combined SOL balance links to Pump.fun.

## Solana

OKX Wallet, Phantom and Solflare need support for signing versioned transactions. The app checks the mainnet genesis hash, Pump global account owner and Create V2 flag on each node. Only verified nodes can serve launch reads and simulations. Signed submissions never fail over to another provider. The Pump.fun SDK builds Create V2 with SOL, without a first buy or special modes. Only the new mint keypair is created locally. It signs in memory and is never stored. The connected wallet is the payer and creator. Solana review automatically computes the content-addressed metadata URL locally. The publish button saves and verifies the public JSON before the signature request. The file stays public if signing is cancelled. Creators can use a matching HTTPS or IPFS JSON link instead. Keep the image and metadata available. The transaction also contains a SOL transfer to the public BaseGoBrrr treasury, atomic with Pump Create V2. The site estimates cost by simulation, checks the signed message against the review, saves the signature before submission, and checks the confirmed mint. Claims are handled on Pump.fun.

## Checks and limitations

Run node paid-launch-check.mjs for read-only EVM route simulations with a mock wallet. Run node fee-check.mjs for fee math, mocked wallet batch checks, and unsigned Solana transfer checks. Run node multichain-check.mjs and node sol-check.mjs for mainnet read and simulation checks. They send no transactions. The Solana simulation uses a public creator address from a recent launch as a simulated payer with signature checks off. node check.mjs and node buy-check.mjs cover additional Base cases. RPC requests can include draft data. Public endpoints have rate limits and may return empty block windows or fail intermittently. Before opening access, test each supported wallet and signed receipt flow, verify reward claims, and provision production RPC capacity. No security audit or signed end-to-end test is implied.

## Platform fee

New Base launches through BaseGoBrrr pay a $0 platform launch fee. Network gas, factory charges and optional purchases are separate. The Clanker V5 integrator receives 10% of eligible launch-pool trading rewards after Clanker’s protocol cut. Creators divide the other 90%. A 1% tax with a 0.5% protocol cut yields 0.45% for creators and 0.05% for BaseGoBrrr on regular trades. Existing launches retain their previous allocations. Connect the EVM treasury to My launches on Base to check aggregated escrow balances and claim by currency. Claims cost gas. Trading volume and earnings are never guaranteed.

Other chains keep the approximately $0.20 launch fee and no platform trading share. The review obtains a fresh CoinGecko USD rate with a CoinPaprika fallback. Arc uses nominal USDC face value. The UI enforces the launch fee in the transaction construction. Treasury addresses are in src/fees.js.

Run `node base-launch-check.mjs` for fee allocation and wallet routing checks, or add `--simulate` for Base mainnet simulations with a mock signing wallet. No transaction is broadcast.

## Discovery
The homepage queries GeckoTerminal pool data for supported networks. The market chain filter is independent of the wallet network. New sorts pools by creation date. Top volume ranks the returned pools for the current query. Saved snapshots are browser-local. The Launch feed still reads the selected Clanker or Pump protocol directly. Existing storage keys and on-chain integration identifiers remain compatible with the Liftoff version.

## In-app trading

Open any market for five USD candle intervals, recent pool trades, and a same-chain native pair swap. The chart and activity use the selected GeckoTerminal pool. Aggregated execution may use other pools. Arc uses its six-decimal USDC interface. Launch details and feed rows have a Trade action even before market data is indexed. Without a wallet, quotes are estimates. With a wallet, the app sends its public address, the pair and amount to the routing service. It rechecks decimals, rejects stale quotes and simulates before requesting a signature. Default slippage is 1%. Quotes last 30 seconds before a signature request. Check all wallet prompts and independently review routes and contracts before opening to the public.

* LI.FI v1 quote, same-chain only. The UI pins router addresses from the chains endpoint and decodes supported GenericSwapFacetV3 methods. A separate exact allowance approval may be required before refreshing the quote. Network fees are additional. Nested DEX data still depends on the router and route provider.
* Jupiter v2 order and execute, Metis single-signer SOL routes only. The app checks instruction types, simulates SOL and the associated token account, and verifies signed message bytes before submitting. Sponsored, unsupported or multi-signer routes can fail closed. Network providers, available liquidity, public API quotas, browser wallet support and provider eligibility affect availability. No BaseGoBrrr trading fee is requested.
* Run node trade-check.mjs for offline guard tests. No live trades are included in tests. Before wider release, validate wallet approvals, real balances and receipts on each enabled network, assess router dependencies, and arrange dedicated rate limits.

## Token overview

Discover cards, search, saved coins and the ticker open #coin/{marketNetwork}/{address}. The selected launch network is independent of this market. Verified launch pages keep their existing #token/{addressOrReceipt} URLs and enrich the same overview with on-chain details. Trade opens the swap dialog only after selection, and closing it leaves the overview and its current chart intact. Project metadata and holder counts depend on GeckoTerminal coverage. External project links are supplied by third parties.

## Live chart refresh

The visible chart checks the latest available price and recent pool trades on a five-second timer. Historical candles reconcile every 15 seconds. Failed calls back off automatically. The checked time indicates a successful response, not a new trade. The blue guide is an indicative price from supported pools or Jupiter on Solana and falls back to the latest close. The USD conversion for a pool ratio comes from its market snapshot. Actual pool trades drive candles. A temporary session line uses observed prices if historical data is unavailable. The chart never requests wallet actions or refreshes executable swap quotes. Run node chart-check.mjs for offline price and candle tests.

## Rules and community
Open #rules or #rules/games. Games use one pool per token from a limited sample of public new and trending markets, refreshed once per minute while visible. Heat tiers use reported market cap. Race results are descriptive and have no payouts. The calculator reads current Clanker tax settings on the selected EVM network and labels its fallback example. V5 creators can use optional opening protection and up to seven fee slots total. Pump.fun uses its own fee policy.

The board stores public wallet addresses, comments, reports, moderation actions, timestamps and signed request IDs in D1. Signature verification uses EIP-191 for EOAs or Ed25519 for Solana. Smart contract signatures requiring ERC-1271 are unsupported. The server checks balances using public RPCs before requesting a wallet signature and again before saving the post. An unsigned eligibility check never writes a comment. A creator must hold the token to post. It declines posts if verification fails. Spam checks limit repeated content, links and posting frequency. Connect the configured EVM treasury wallet on Base to reveal Moderator tools under Rules. Hide, restore, remove and close actions each require a separate signed message. Hiding a listing has no effect on the underlying contract. Audit provider access, moderation and rate limits before public release.

Run node community-check.mjs after building for isolated signed board and ranking checks. Run node rules-check.mjs --simulate for the seven-wallet Base launch simulation. These commands never broadcast transactions.

## Asset pairs and published media
The Base pair list uses the canonical contract addresses and decimals in the Uniswap token list, checked against V5 quoteConfig. Robinhood Chain supports ETH and USDG for new launches. Stock tokens are retained only to identify previous pools and check legacy rewards. A draft with a retired pair requires a new choice. Brokerage shares cannot settle in these liquidity pools. Use node pair-check.mjs and node pair-check.mjs --rh for catalog tests. Adding --live to the Base checks simulates deployment without sending transactions.

Clanker token pages, launch history and launch feeds read extraMetadata("image") directly from the token, independent of market indexing. Generated and uploaded logos use content-addressed URLs. Run node launch-art-check.mjs --live for a read-only BRRTEST image integrity check.

Public logos are browser-cropped or generated 512 px JPEGs. The generator uses local templates and randomized variants. Solana users can publish metadata to the same host. R2 BUCKET holds content-addressed files, with a D1 hourly upload counter. Keep the original site URL online for existing links. Publishing is explicit and does not require a launch. Local previews use an ephemeral bucket. Run node media-check.mjs after building.

### Meme studio

The create form generates four choices from the token name. A local nearest-neighbor classifier uses character n-grams for fuzzy matching alongside exact token matches. It selects from 32 pre-generated original mascots and composes them with seeded pattern backgrounds. Unknown names get a repeatable mix of mascot options. Remix changes the seed. The results are not exclusive to one creator or a guarantee of trademark clearance.

No model API key, third-party inference call or wallet approval is used to generate artwork. The browser loads only the required WebP assets from this site. Publish logo uses the existing public 512 × 512 JPEG upload. Run node meme-check.mjs after the build.

### Base reserve planner

Open Create → Reserve planner or use the link on a Base token page. After deducting planned bond payouts, the calculator projects a fixed weekly reward or a weekly rebase on a growing stake. It rounds up each weekly payout to a whole token. Negative balances model the shortfall if all scheduled payments were owed. Export the schedule as CSV. A read-only ERC-20 lookup compares a public Base address with the planned budget at a single block, rounding holdings down. A balance alone cannot verify asset availability, ownership, locks or safety. No assets are reserved at launch. This tool contains no staking contract and accepts no deposits. Run `node reserve-check.mjs` for boundary and mocked RPC tests.
