# Airdrop Inbox

Dimas is on the train home when his Seeker buzzes about a token he never asked for, and the alert already says it cannot be sold and its name is an ad. Before Airdrop Inbox that token would have sat in his wallet with dozens of others, waiting for the day he tapped the link in its name.

![Before and after: a wallet full of unknown tokens, then one buzz with a verdict](docs/shots/cover.png)

Airdrop Inbox is an Android app for Seeker owners. It does one job. Every token that lands in your wallet gets a verdict from CoinGecko data: sell it, burn it, or leave it. Then one tap does it, signed with your own wallet.

## The problem, measured

I wanted to know if this is a real problem or just my own wallet. So I took 60 Seeker owners from public chain data. I picked people whose Seeker Genesis Token was minted before 26 Feb 2026, so they have used the phone for 9 months or more. Then I ran every wallet through the app.

- 41 of the 60 wallets hold tokens. 329 tokens in all.
- 83% of those tokens are dead. 273 of 329. CoinGecko has no market for them, Jupiter will not trade them, or they are worth less than the fee to close the account.
- 13 of the 41 wallets have $10 or more they could sell right now. The biggest was $385. The good tokens hide between the junk.
- 26 of the 60 wallets hold at least one token with a warning. The creator can still print more, or can freeze it in your wallet, or 10 wallets hold most of the supply.

I also tried 60 of the newest Seeker owners. Only 5 of them held any token at all. New phones start clean. The pile grows with time, and nobody cleans it.

## What it does

![The summary at the top of the inbox](docs/shots/summary.png)

Open the app and connect your wallet. The top card shows how much you could sell, how many tokens are dead, and how many carry a warning. Below it, one card per token, best first.

Each card says in plain words what you can do. "You can sell it for about $10.58 right now." "Jupiter will not trade it. You cannot sell it anywhere." "CoinGecko has no market for it. Nobody can buy it from you." Under that you see liquidity, 24 hour volume and price impact, so you can check the verdict yourself.

![Cards with a sell price and cards that are dead](docs/shots/cards.png)

Warnings are in red, and they say what the risk is. I do not call a token a scam. A creator who can still print more is a risk, not proof of fraud, so the app says exactly that.

![A token whose name is an ad, with the warning](docs/shots/warning.png)

### The buzz

This is the part that only makes sense on a phone. Turn on "Buzz me when a token lands". A small Android service checks your wallet every 20 seconds, even with the app closed. It turns itself back on after the phone restarts. When a new token shows up it asks CoinGecko what it is and posts a notification with the verdict. I timed 7 test drops on devnet. The buzz came between 5 and 20 seconds after the token landed, and 5 of the 7 came in under 10 seconds. The check runs every 20 seconds, so about 20 seconds is the worst case.

![The notification with the verdict](docs/shots/buzz.png)

Tap the notification and the app opens with that token on top, marked as just landed.

### One tap to act

- Sell. The app gets a swap from Jupiter and your wallet signs it.
- Burn. For dead tokens the app burns the balance and closes the account. You get the account fee back, about 0.002 SOL each. All dead tokens go in one approval, 6 per transaction.
- Keep. Hides the card for now.

![Mobile Wallet Adapter asking to sign the clean-up](docs/shots/sign.png)

NFTs are never touched. Anything with 0 decimals is skipped, and that also keeps your Seeker Genesis Token out of reach.

## Try it in one minute

1. Install the APK from the [release page](https://github.com/cyberhooman/airdrop-inbox/releases/tag/v1.0.0).
2. Tap "Try a sample wallet". No wallet needed. You see a real public wallet judged live.
3. To test the full flow with no money, switch the cluster to Devnet and connect with the Fake Wallet.
4. Turn on the buzz, then tap "Devnet: send me a test airdrop". My backend sends your test wallet a token named like a real phishing airdrop, plus a little devnet SOL for fees.
5. Wait for the buzz. Tap it. Burn the token, tap Authorize in the Fake Wallet, then "Send transaction to cluster". Do it within a minute, or the transaction expires.

## How CoinGecko API is used

Every verdict starts with CoinGecko onchain data. The app never calls CoinGecko directly. It calls my small backend on Vercel, which holds the API key, so no key ships in the APK.

- `/onchain/networks/solana/tokens/multi/{addresses}` gives price, liquidity, 24 hour volume, name and logo for up to 30 tokens per call. A token CoinGecko does not know is a strong sign it is dead.
- `/onchain/networks/solana/tokens/{address}/info` gives mint authority, freeze authority, the honeypot check, the GT score and how much the top 10 holders own. These become the warnings.
- The SOL price, also from CoinGecko, turns the account fee into dollars.

Every screen with data says "Prices, liquidity and token safety data by CoinGecko API", and every buzz says "Data by CoinGecko".

## How Solana is used

- Built from the official Solana Mobile template, Expo and React Native, `@solana/kit`.
- Mobile Wallet Adapter for connect and for every signature. The clean-up sends all burn and close transactions in one wallet request.
- The Token program and Token-2022 for burn and close account. Both programs are read, because some airdrops use Token-2022.
- Jupiter for the sell quote and the swap transaction. If Jupiter cannot route a token, the card says so.
- A native Android foreground service, written in Kotlin as a local Expo module, for the buzz. It reads the wallet over Solana RPC on its own, so it works when the app is closed.
- Devnet for the judge path, mainnet for real wallets.

## What went wrong and what I fixed

- My first summary said "6 look like scams". When I ran the study I saw most warnings were "the creator can still print more". That is a risk, not a scam. I changed the wording everywhere.
- My first study sample was all brand new phones, so the numbers looked tiny. I moved the sample to owners with 9 months of use.
- Without an API key the free endpoint blocked my server after a few calls. Read-only lookups are now cached for 5 minutes. TODO: confirm with the Analyst key.
- In my first full test the buzz came, but tapping it opened the app without the new token on top. The notification opened the app like the home screen icon does, and React Native ignores the link in that case. It now opens it as a link.
- A token I burned and then got again did not buzz the second time, because the watcher remembered every token it had ever seen. Spam senders repeat, so now it only remembers what is in the wallet right now.
- The Android build failed on Windows with path errors. Long paths were already on. The real fix was a newer CMake, whose build tool handles long paths.

## What I cut on day one

Portfolio charts, price alerts on tokens you hold, a home screen widget, and SKR staking. They are all fine ideas. They are not this app's one job.

## Run it yourself

App (Android, Expo):

```
npm install
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```

The app talks to the backend at `EXPO_PUBLIC_API_URL` (default: the hosted one).

Backend (`server/`, Vercel functions):

```
cd server && npm install
node dev.mjs            # local, port 8787
node lib/verdict.test.mjs
```

Environment: `COINGECKO_API_KEY` (Pro or Analyst key; without it the keyless onchain API is used, with tight limits), `RPC_URL` (optional mainnet RPC), `DEVNET_FAUCET_KEY` and `DEVNET_DROP_MINT` for the devnet test airdrop. `server/study/make-test-token.mjs` creates that mint once.

The study scripts are in `server/study/`. The raw per-wallet results are not in this repo, only the totals in `scan-old-summary.json`.

## Links

- APK: https://github.com/cyberhooman/airdrop-inbox/releases/download/v1.0.0/airdrop-inbox-v1.0.0.apk
- Demo video: TODO
