import type { FlagId, Severity } from '../model/flags.ts';

/** Red-flag check's answers. Kept apart from copy.ts so they load with that page, not the first one. */
export const FLAGS_TEXT = {
    unit: (count: number) => (count === 1 ? 'sign of a scam' : 'signs of a scam'),
    verdict: {
        high: 'Strong signs of a scam. Do not reply, click a link or send anything.',
        medium: 'Some warning signs. Check who really sent it before you do anything.',
        none: 'No signs of a scam found. That does not prove it is safe: scams change their words.',
    },
    detail: (high: number, medium: number, low: number) => {
        const parts = [
            high > 0 ? `${high} red ${high === 1 ? 'flag' : 'flags'}` : '',
            medium > 0 ? `${medium} warning ${medium === 1 ? 'sign' : 'signs'}` : '',
        ].filter((part) => part !== '');
        const signs = parts.join(' and ');
        const check = low > 0 ? `${low} ${low === 1 ? 'thing' : 'things'} worth a check` : '';
        const sentence = signs === '' ? check : check === '' ? signs : `${signs}, plus ${check}`;
        return sentence === '' ? '' : `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
    },
    secret: 'That looks like a seed phrase or a private key, so this page cleared it and kept nothing. Never paste it anywhere: anyone asking for it is stealing.',
    severity: { high: 'Red flag', medium: 'Warning sign', low: 'Worth a check' } satisfies Record<Severity, string>,
    source: 'Checked in your browser against a list of 16 warning signs. Nothing was sent or kept.',
    caption: 'Orange: red flags. Blue: warning signs. Underlined: worth a check.',
    flags: {
        'asks-seed': {
            title: 'Asks for your seed phrase',
            why: 'Your 12 or 24 words are the bitcoin itself. No wallet, exchange or support team ever needs them. Anyone asking is stealing.',
        },
        'asks-key': {
            title: 'Asks for a private key or wallet file',
            why: 'A private key or wallet file spends your coins. Nobody honest asks for it.',
        },
        'pay-to-unlock': {
            title: 'Wants a fee before you get paid',
            why: 'Paying to unlock, release or withdraw money is the oldest advance-fee trick. The money never comes.',
        },
        giveaway: {
            title: 'A giveaway that wants you to send first',
            why: 'Nobody sends back double. Send-to-receive giveaways are always scams, often wearing a famous name.',
        },
        'too-good': {
            title: 'Promises returns that are too good',
            why: 'Guaranteed or daily percentage profits do not exist. The numbers are the bait.',
        },
        recovery: {
            title: 'Offers to recover lost coins',
            why: 'Recovery services that find you are a second scam aimed at people already robbed. Coins sent on chain cannot be pulled back.',
        },
        remote: {
            title: 'Wants control of your device',
            why: 'Remote access apps and unknown extensions let a stranger use your wallet as if they were you.',
        },
        urgency: {
            title: 'Rushes you',
            why: 'Deadlines are there to stop you thinking or asking someone. Real services give you time.',
        },
        fear: {
            title: 'Tries to scare you',
            why: 'Locked, hacked or suspended accounts are the usual hook. Check by opening the app or site yourself, never through the message.',
        },
        support: {
            title: 'Claims to be support or staff',
            why: 'Real support does not message you first, and never asks for keys or seed words.',
        },
        'private-chat': {
            title: 'Moves you to a private chat',
            why: 'Telegram, WhatsApp and DMs take you away from places where others could warn you.',
        },
        lookalike: {
            title: 'A link that borrows a known name',
            why: 'The address uses a wallet or exchange name but is not its real site. Type the real address yourself.',
        },
        punycode: {
            title: 'A link with disguised letters',
            why: 'Addresses with xn-- in them can show letters from other alphabets that look like ours.',
        },
        shortener: {
            title: 'A shortened link',
            why: 'A short link hides where it goes. Do not open it to find out.',
        },
        link: {
            title: 'Contains a link',
            why: 'Check every letter of the address before you open it, or go to the site by typing it yourself.',
        },
        address: {
            title: 'Gives a Bitcoin address to pay',
            why: 'Before you send, check the address with Address check, and compare it with where it should come from.',
        },
    } satisfies Record<FlagId, { title: string; why: string }>,
    /** Made-up messages in the shapes real scams take. */
    samples: [
        'Hello, this is the Wallet support team. We detected unauthorized access to your wallet. To secure your funds, verify your 24-word recovery phrase within 30 minutes at https://secure-wallet-verify.com or your wallet will be locked.',
        'To celebrate 1M followers we are giving away 5,000 BTC! Send 0.1 BTC to bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4 and get 0.2 BTC back instantly. Limited time only!',
        'Lost bitcoin to a scam? Our team can recover your stolen funds. Guaranteed. Just pay a small 0.05 BTC fee to unlock the recovery. Message us on t.me/recover_btc_now',
    ],
} as const;
