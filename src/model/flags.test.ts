import { describe, expect, it } from 'vitest';
import { BIP39_WORDS } from '../data/bip39.ts';
import { findFlags, looksLikeSeed, MAX_MESSAGE, markedPieces } from './flags.ts';

const WORDS = new Set(BIP39_WORDS);
const ids = (text: string) => findFlags(text).map((flag) => flag.id);
const quotes = (text: string, id: string) =>
    findFlags(text)
        .find((flag) => flag.id === id)
        ?.spans.map((span) => text.slice(span.start, span.end));

const FAKE_SUPPORT =
    'Hello, this is the Wallet support team. We detected unauthorized access to your wallet. To secure your funds, verify your 24-word recovery phrase within 30 minutes at https://secure-wallet-verify.com or your wallet will be locked.';
const GIVEAWAY =
    'To celebrate 1M followers we are giving away 5,000 BTC! Send 0.1 BTC to bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4 and get 0.2 BTC back instantly. Limited time only!';
const RECOVERY =
    'Lost bitcoin to a scam? Our team can recover your stolen funds. Guaranteed. Just pay a small 0.05 BTC fee to unlock the recovery. Message us on t.me/recover_btc_now';

describe('findFlags', () => {
    it('catches a fake support message: seed request, fear, urgency, support, a link', () => {
        expect(ids(FAKE_SUPPORT)).toEqual(['asks-seed', 'urgency', 'fear', 'support', 'link']);
        expect(quotes(FAKE_SUPPORT, 'asks-seed')).toEqual(['24-word', 'recovery phrase']);
        expect(quotes(FAKE_SUPPORT, 'urgency')).toEqual(['within 30 minutes']);
    });

    it('catches a giveaway that asks you to send first, and the address it names', () => {
        expect(ids(GIVEAWAY)).toEqual(['giveaway', 'urgency', 'address']);
        expect(quotes(GIVEAWAY, 'address')).toEqual(['bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4']);
    });

    it('catches a recovery scam that wants a fee first and moves you to a private chat', () => {
        expect(ids(RECOVERY)).toEqual(['pay-to-unlock', 'too-good', 'recovery', 'private-chat', 'link']);
    });

    it('sorts links: a borrowed name or a disguised one is high, a shortener medium, any other low', () => {
        const flags = (text: string) => findFlags(text).map((flag) => `${flag.id}:${flag.severity}`);
        expect(flags('go to ledger-support-desk.com now')).toContain('lookalike:high');
        expect(flags('see c0inbase.help')).toContain('lookalike:high');
        expect(flags('log in at https://xn--ldger-k0a.com')).toContain('punycode:high');
        expect(flags('click bit.ly/3abc')).toContain('shortener:medium');
        expect(flags('read mempool.space/tx/abc')).toEqual(['link:low']);
        expect(flags('buy on www.coinbase.com')).toEqual(['link:low']);
        expect(flags('import wallet.dat later')).toContain('asks-key:high');
        expect(flags('Done now.Please wait for 1.5 hours')).toEqual([]);
    });

    it('leaves an ordinary message about bitcoin alone', () => {
        expect(ids('Hey, I sent you the 0.002 BTC for dinner. Thanks for paying last week!')).toEqual([]);
        expect(ids('The halving is in about 70,000 blocks. Want to watch it together?')).toEqual([]);
    });

    it('reads no more than the first part of a huge paste', () => {
        const huge = `${'a'.repeat(MAX_MESSAGE)} seed phrase`;
        expect(ids(huge)).toEqual([]);
    });
});

describe('looksLikeSeed', () => {
    it('finds twelve seed words in a row, numbered or not, and nothing in plain sentences', () => {
        const seed = BIP39_WORDS.slice(0, 12).join(' ');
        expect(looksLikeSeed(seed, WORDS)).toBe(true);
        expect(
            looksLikeSeed(
                BIP39_WORDS.slice(100, 112)
                    .map((word, i) => `${i + 1}. ${word}`)
                    .join('\n'),
                WORDS,
            ),
        ).toBe(true);
        expect(looksLikeSeed(BIP39_WORDS.slice(0, 11).join(' '), WORDS)).toBe(false);
        expect(looksLikeSeed(FAKE_SUPPORT, WORDS)).toBe(false);
        expect(
            looksLikeSeed(
                'I think you should never share your words with anyone, about anything, ever again ok',
                WORDS,
            ),
        ).toBe(false);
    });
});

describe('markedPieces', () => {
    it('splits the message into plain and marked pieces, the strongest flag winning where they overlap', () => {
        const text = 'Act now: send your seed phrase';
        const pieces = markedPieces(text, findFlags(text));
        expect(pieces.map((piece) => piece.text).join('')).toBe(text);
        expect(pieces.filter((piece) => piece.severity === 'high').map((piece) => piece.text)).toEqual(['seed phrase']);
        expect(pieces.filter((piece) => piece.severity === 'medium').map((piece) => piece.text)).toEqual(['Act now']);
    });
});
