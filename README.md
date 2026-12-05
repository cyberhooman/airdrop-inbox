# Airdrop Inbox

Dimas is on the train home when his Seeker buzzes about a token he never asked for, and the alert already says it cannot be sold and its name is an ad. Before Airdrop Inbox that token would have sat in his wallet with dozens of others, waiting for the day he tapped the link in its name.

![Before: 60 tokens and no clue which ones matter. After: one buzz, a letter with a verdict, one tap](docs/shots/cover.png)

Airdrop Inbox is an Android app for Seeker owners. It does one job. Every token that lands in your wallet gets a verdict from CoinGecko data: sell it, burn it, or leave it. Then one tap does it, signed with your own wallet.

## The problem, measured

I wanted to know if this is a real problem or just my own wallet. So I took 60 Seeker owners from public chain data. I picked people whose Seeker Genesis Token was minted before 26 Feb 2026, so they have used the phone for 9 months or more. Then I ran every wallet through the app.

- 41 of the 60 wallets hold tokens. 329 tokens in all.
- 83% of those tokens are dead. 273 of 329. CoinGecko has no market for them, Jupiter will not trade them, or they are worth less than the fee to close the account.
- 13 of the 41 wallets have $10 or more they could sell right now. The biggest was $385. The good tokens hide between the junk.
- 26 of the 60 wallets hold at least one token with a warning. The creator can still print more, or can freeze it in your wallet, or 10 wallets hold most of the supply.

I also tried 60 of the newest Seeker owners. Only 5 of them held any token at all. New phones start clean. The pile grows with time, and nobody cleans it.

## What it does

Every token is a letter. Connect your wallet, or try the sample wallet, and the home screen sorts your tokens into three piles.

- To sell. Tokens you can sell right now, with the total in dollars.
- Careful. Tokens with a warning. Read these before you tap anything.
- Dead. Tokens nobody will buy. Burning them gives back the account fee, about 0.002 SOL each.

One blue tile burns every token nobody can buy, in a single wallet approval.

![The home screen: To sell, Careful and Dead, sorted with CoinGecko data](docs/shots/summary.png)

Then open your letters. They come one at a time. A token that just landed comes first, then the careful ones, then the rest. Each letter says in plain words what you can do. "You can sell it for about $654.19 right now." "Jupiter will not trade it. You cannot sell it anywhere." "CoinGecko has no market for it. Nobody can buy it from you."

A stamp on each letter gives the verdict at a glance: SELL with the price, CAREFUL, or DEAD. At the bottom, "What CoinGecko says" lists the numbers behind it. Liquidity, 24 hour volume, how much the price drops if you sell, the GeckoTerminal score and how much the top 10 wallets hold. So you can check the verdict yourself.

![A letter you can sell, with the numbers from CoinGecko](docs/shots/cards.png)

Swipe left to burn or sell, right to keep. The buttons do the same.

Warnings are in red, and they say what the risk is. I do not call a token a scam. A creator who can still print more is a risk, not proof of fraud, so the app says exactly that.

### The buzz

This is the part that only makes sense on a phone. Turn on "Buzz me when a token lands". A small Android service checks your wallet every 20 seconds, even with the app closed. It turns itself back on after the phone restarts. When a new token shows up it asks CoinGecko what it is and posts a notification with the verdict. I timed 7 test drops on devnet. The buzz came between 5 and 20 seconds after the token landed, and 5 of the 7 came in under 10 seconds. The check runs every 20 seconds, so about 20 seconds is the worst case.

![The notification with the verdict](docs/shots/buzz.png)

Tap the notification and that letter opens on top, marked "Landed just now", with the warning and the stamp.

![The letter a buzz opens: its name is an ad, stamped CAREFUL](docs/shots/warning.png)

### One tap to act

- Sell. The app gets a swap from Jupiter and your wallet signs it.
- Burn. For dead tokens the app burns the balance and closes the account. You get the account fee back, about 0.002 SOL each. All dead tokens go in one approval, 6 per transaction.
- Keep. Hides the letter for now.

Every action answers back. The button sinks under your finger and the phone gives a short buzz. When the wallet is done, a note drops in from the top with what happened, the letter flies off the pile, and the little envelope on top cheers. If the wallet says no, the note says nothing was sent.

![The note after one tap: Burned. 0.0020 SOL is back.](docs/shots/done.png)

NFTs are never touched. Anything with 0 decimals is skipped, and that also keeps your Seeker Genesis Token out of reach.

## Try it in one minute

1. Install the APK from the [release page](https://github.com/cyberhooman/airdrop-inbox/releases/latest).
2. Tap "Try a sample wallet". No wallet needed. It opens at once from a saved check of a real public wallet, then live CoinGecko data replaces it.
3. To test the full flow with no money, connect with the Fake Wallet and tap the Mainnet chip at the top to switch to Devnet.
4. Turn on the buzz, then tap "Devnet: send me a test airdrop". My backend sends your test wallet a token named like a real phishing airdrop, plus a little devnet SOL for fees.
5. Wait for the buzz. Tap it. Tap "Burn it", then Authorize in the Fake Wallet, then "Send transaction to cluster". Do it within a minute, or the transaction expires.

## How CoinGecko API is used

Every verdict starts with CoinGecko onchain data. The app never calls CoinGecko directly. It calls my small backend on Vercel, which holds the API key, so no key ships in the APK.

- `/onchain/networks/solana/tokens/multi/{addresses}` gives price, liquidity, 24 hour volume, name and logo for up to 30 tokens per call. A token CoinGecko does not know is a strong sign it is dead.
- `/onchain/networks/solana/tokens/{address}/info` gives mint authority, freeze authority, the honeypot check, the GT score and how much the top 10 holders own. These become the warnings.
- The SOL price, also from CoinGecko, turns the account fee into dollars.

Every screen with data says "Prices, liquidity and token safety data by CoinGecko API", and every buzz says "Data by CoinGecko".

## How Solana Mobile is used

- Built from the official Solana Mobile template, Expo and React Native, `@solana/kit`.
- Mobile Wallet Adapter for connect and for every signature. The clean-up sends all burn and close transactions in one wallet request.
- The Token program and Token-2022 for burn and close account. Both programs are read, because some airdrops use Token-2022.
- Jupiter for the sell quote and the swap transaction. If Jupiter cannot route a token, the card says so.
- A native Android foreground service, written in Kotlin as a local Expo module, for the buzz. It reads the wallet over Solana RPC on its own, so it works when the app is closed.
- Devnet for the judge path, mainnet for real wallets.

## What went wrong and what I fixed

- My first summary said "6 look like scams". When I ran the study I saw most warnings were "the creator can still print more". That is a risk, not a scam. I changed the wording everywhere.
- My first study sample was all brand new phones, so the numbers looked tiny. I moved the sample to owners with 9 months of use.
- Without an API key the free endpoint blocked my server after a few calls. Read-only lookups are now cached for 5 minutes, and with the free Analyst key for builders the server moves to the paid endpoint.
- In my first full test the buzz came, but tapping it opened the app without the new token on top. The notification opened the app like the home screen icon does, and React Native ignores the link in that case. It now opens it as a link.
- A token I burned and then got again did not buzz the second time, because the watcher remembered every token it had ever seen. Spam senders repeat, so now it only remembers what is in the wallet right now.
- My first design was a dark list of cards. It worked, but it read like a spreadsheet. I rebuilt it as letters, with three piles on the home screen and a stamp for each verdict.
- After the rebuild, the note after an action never showed up. On Android, a view that appears at the same moment its animation starts never slid in. The note now waits above the screen the whole time and slides down when it has something to say.
- Tapping a buzz opened the home screen again, not the letter. Android had bundled the buzzes under one summary, and a summary only opens the app. Each buzz now sits in its own group, so a tap always opens its own letter.
- A token I burned and then got again stayed hidden. The app hid burned letters by account address, and the new drop reused the same address. Now it forgets a burned letter once a refresh shows the account is gone.
- The sample wallet took 24 to 63 seconds on a cold check of 60 tokens. A judge would stare at a spinner. It now opens from a saved check and refreshes live in the background.
- After I switched wallets, the buzz kept watching the old one. It now follows the wallet and the network on screen.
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

The app talks to the backend at `EXPO_PUBLIC_API_URL` (default: the hosted one). See `.env.example`.

Backend (`server/`, Vercel functions):

```
cd server && npm install
node dev.mjs            # local, port 8787
node lib/verdict.test.mjs
```

Environment (copy `server/.env.example`, no real keys in the repo): `COINGECKO_API_KEY` (Pro or Analyst key. Without it the app uses the keyless onchain API, which has tight limits), `RPC_URL` (optional mainnet RPC), `DEVNET_FAUCET_KEY` and `DEVNET_DROP_MINT` for the devnet test airdrop. `server/study/make-test-token.mjs` creates that mint once.

The study scripts are in `server/study/`. The raw per-wallet results are not in this repo, only the totals in `scan-old-summary.json`.

## Links

- APK: https://github.com/cyberhooman/airdrop-inbox/releases/latest/download/airdrop-inbox.apk
- Page: https://airdrop-inbox-api.vercel.app
- Demo video (2:48): https://airdrop-inbox-api.vercel.app/demo.mp4
