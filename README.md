# Tallyproof

[Open the live app](https://tallyproof-gkbv.onrender.com/) · Free hosting may need a moment to wake up.

**Did you receive the full amount?** A read-only USDC payment checker for freelancers and merchants who bill in their own currency and receive money on Solana. Built for the December 2026 Long Tail Consumer Apps track.

![Invoice and payment check](docs/check.png)

## Try it in 30 seconds

Choose **Try a real example**. A sample ₦10,000 invoice at ₦1,368.23 per USDC requires 7.308713 USDC after rounding up to six decimals. The selected wallet gained 6.66 USDC. The shortfall is 0.648713 USDC. Expand **View evidence & addresses** and inspect the public transfer. Edit the invoice to ₦9,000 and the same transfer exceeds the target by 0.082158 USDC.

![Different invoice, same transfer](docs/over.png)

The invoice is illustrative. There is no claim about a sale, payer or purpose. The demo is reproducible without live APIs. The small sample.json file preserves the signature, slot, block time, execution status and token balances from [this public transaction](https://solscan.io/tx/feWxXPLmGy158bCAvgEvGAbp9QKdM45Hwez1upiLdvsURW4Agiv9BqGeZapkcazUauJ9gbmJeFeXvoMMcbmGUAT).

## Run

Use Node 22 or newer. There are no npm dependencies.

```sh
node test.mjs
node server.mjs
```

Open http://127.0.0.1:3017. For hosting, set HOST to 0.0.0.0 and use the port provided by the host. Optional keys belong in private environment variables only. See .env.example. Local development can use node --env-file=.env server.mjs.

## How CoinGecko API is used

[CoinGecko Simple Price](https://docs.coingecko.com/reference/simple-price) supplies usd-coin prices in NGN, GBP, EUR and USD, including the last update time. The server caches quotes for 60 seconds, with the public endpoint available if no Pro key is configured. The browser can fall back directly to CoinGecko. Live fiat conversion rejects quotes over ten minutes old. The sample price is a recorded CoinGecko quote from December 12 at 19:15:18 UTC.

Enter an invoice and a valid public receiving wallet. Save before billing to fix the token target and copy a request. Later, reopen the saved request and paste the transaction link. Unlocked checks use the current market quote even for older transactions. A cash-out venue can give a different rate. USDC invoices use exact token units without conversion.

## How Solana is used

The service requests getTransaction with finalized commitment on Solana mainnet. It checks signature, execution result, mint, token program and six-decimal precision, then sums the selected owner's official USDC balances in affected token accounts before and after the transaction. The difference is computed with BigInt. Up to five distinct positive credits can be checked together. An optional time cutoff rejects older transfers. Saved invoices default to their creation time. A duplicate check compares signatures against records saved in the same browser. Reopen a partial payment and append new links to update it.

## Boundaries

The check measures a wallet balance change. Even a swap can produce a credit. There is no cryptographic order reference or proof of payer identity. Verify the purpose separately. This is not an automated fulfillment system. Anyone can edit a local record or copied receipt. Verify the original signature onchain. Public RPCs can rate-limit, lack history or fail. If available, configure SOLANA_RPC_URL for a dedicated mainnet endpoint.

The server receives public signatures for lookups. The browser may also query Solana and PublicNode directly. No signing, private keys or wallet connection. Local records are unencrypted, device-specific and lost when site data is cleared. No invoice database, cross-device duplicate protection or automatic sending.

Data by [CoinGecko](https://www.coingecko.com/en/api).
