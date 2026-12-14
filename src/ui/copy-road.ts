import type { SceneData } from '../gauges/types.ts';
import type { TrailInput } from '../hero/bus.ts';
import { type Distance, dayMs, fractionOn, GENESIS_DAY, periodOf, type Span, type When } from '../model/road.ts';
import type { ToolId } from '../tools/index.ts';

/** Road to Bitcoin's timeline and answers. Kept apart from copy.ts so they load with that page, not the first one. */

export interface RoadEntry {
    /** The step's own address, as in /road#segwit. */
    id: string;
    when: When;
    /** Shown instead of the date when the entry spans years. */
    shown?: string;
    title: string;
    /** How the entry reads inside a sentence: "between DigiCash (1989) and PGP (Jun 1991)". */
    short: string;
    story: string;
    why: string;
    source: string;
    /** In the Bitcoin paper's list of references. */
    cited?: true;
    /** Drawn as a larger stop on the road. */
    big?: true;
    tool?: ToolId;
}

export type RoadEraId = 'ideas' | 'attempts' | 'bitcoin';

export interface RoadEra {
    id: RoadEraId;
    title: string;
    entries: readonly RoadEntry[];
}

const BIPS = 'https://github.com/bitcoin/bips/blob/master/';
const BLOCK = 'https://mempool.space/block/';

export const ROAD_ERAS: readonly RoadEra[] = [
    {
        id: 'ideas',
        title: 'The ideas, 1976 to 1992',
        entries: [
            {
                id: 'public-keys',
                when: '1976-11',
                title: 'Diffie and Hellman publish "New Directions in Cryptography"',
                short: 'public-key cryptography',
                story: 'Whitfield Diffie and Martin Hellman showed how two strangers can agree on a secret over an open line, and proposed signatures that anyone can check.',
                why: 'Public-key cryptography: one key you can show anyone, and one you keep to yourself.',
                source: 'https://ee.stanford.edu/~hellman/publications/24.pdf',
                big: true,
            },
            {
                id: 'rsa',
                when: '1977',
                title: 'Rivest, Shamir and Adleman invent RSA',
                short: 'RSA',
                story: 'Three researchers at MIT found a working public-key system, built on how hard it is to split a large number into its factors.',
                why: 'The first practical digital signature: proof that a message came from whoever holds a key.',
                source: 'https://people.csail.mit.edu/rivest/Rsapaper.pdf',
            },
            {
                id: 'hash-trees',
                when: '1979',
                title: 'Ralph Merkle describes hash trees',
                short: "Merkle's hash trees",
                story: 'In his Stanford thesis, Ralph Merkle hashed data in pairs, then hashed the pairs, until one hash was left at the top.',
                why: 'One short hash stands for a whole set of data. Every Bitcoin block sums up its transactions this way.',
                source: 'https://www.ralphmerkle.com/papers/Thesis1979.pdf',
                cited: true,
            },
            {
                id: 'blind-signatures',
                when: '1982',
                title: 'David Chaum: blind signatures for untraceable payments',
                short: "Chaum's blind signatures",
                story: 'David Chaum showed how a bank can sign a digital coin without seeing it, so the coin can be checked later without showing who spent it.',
                why: 'The first design for digital cash that hides who paid whom.',
                source: 'https://chaum.com/wp-content/uploads/2022/01/Chaum-blind-signatures.pdf',
            },
            {
                id: 'chaum-vaults',
                when: '1982',
                title: "Chaum's dissertation: a record kept by groups that do not trust each other",
                short: "Chaum's dissertation",
                story: 'His Berkeley dissertation designed computer systems that several suspicious groups run together, each able to check the others.',
                why: 'A shared record that many parties keep and can check, much like a blockchain, but without proof of work.',
                source: 'https://chaum.com/wp-content/uploads/2022/02/chaum_dissertation.pdf',
            },
            {
                id: 'byzantine-generals',
                when: '1982-07',
                title: 'Lamport, Shostak and Pease: the Byzantine Generals Problem',
                short: 'the Byzantine Generals Problem',
                story: 'Leslie Lamport, Robert Shostak and Marshall Pease told it as generals who must agree on one plan while some of them are traitors.',
                why: 'How a group agrees on one answer when some of its members lie. Proof of work is one answer to it.',
                source: 'https://lamport.azurewebsites.net/pubs/byz.pdf',
            },
            {
                id: 'elliptic-curves',
                when: '1985',
                title: 'Koblitz and Miller, each on their own: elliptic curve cryptography',
                short: 'elliptic curve cryptography',
                story: 'Neal Koblitz and Victor Miller each proposed building public keys from the points of an elliptic curve.',
                why: 'Strong keys that stay short. Every Bitcoin key is an elliptic curve key.',
                source: 'https://doi.org/10.1007/3-540-39799-X_31',
            },
            {
                id: 'crypto-anarchy',
                when: '1988',
                title: 'Tim May writes "The Crypto Anarchist Manifesto"',
                short: 'the Crypto Anarchist Manifesto',
                story: 'Tim May wrote that cryptography would let people deal with each other without knowing who the other is, and change how trade and secrets work.',
                why: 'The picture of open networks where people talk and trade in private, out of reach of any one authority.',
                source: 'https://groups.csail.mit.edu/mac/classes/6.805/articles/crypto/cypherpunks/may-crypto-manifesto.html',
            },
            {
                id: 'digicash',
                when: '1989',
                title: 'David Chaum founds DigiCash',
                short: 'DigiCash',
                story: 'Chaum started a company in Amsterdam to put his ecash to work with banks.',
                why: 'Digital cash that worked, but ran through one company. When it went bankrupt in 1998, the money went with it.',
                source: 'https://en.wikipedia.org/wiki/DigiCash',
            },
            {
                id: 'time-stamp-chain',
                when: '1991',
                title: 'Haber and Stornetta chain time-stamps together',
                short: "Haber and Stornetta's time-stamp chain",
                story: "Stuart Haber and Scott Stornetta linked each document's time-stamp to the one before it, so changing an old record breaks every link after it.",
                why: 'Each record carries the hash of the one before it, so the past cannot be changed quietly.',
                source: 'https://doi.org/10.1007/BF00196791',
                cited: true,
            },
            {
                id: 'pgp',
                when: '1991-06',
                title: 'Phil Zimmermann releases PGP',
                short: 'PGP',
                story: 'Phil Zimmermann gave away Pretty Good Privacy. The US government investigated him for exporting it, and dropped the case in 1996.',
                why: 'Strong encryption that anyone could download and use.',
                source: 'https://www.philzimmermann.com/EN/essays/PGP_30thAnniversary.html',
            },
            {
                id: 'pricing-via-processing',
                when: '1992',
                title: 'Dwork and Naor: "Pricing via Processing"',
                short: 'the first proof of work',
                story: 'Cynthia Dwork and Moni Naor proposed that every email carry a small puzzle, quick to check but slow to solve.',
                why: 'Sending one email stays cheap and sending millions gets expensive. The first proof of work.',
                source: 'https://www.wisdom.weizmann.ac.il/~naor/PAPERS/pvp.pdf',
            },
            {
                id: 'cypherpunks',
                when: '1992-09',
                title: 'The Cypherpunks mailing list starts',
                short: 'the Cypherpunks list',
                story: 'Eric Hughes, Tim May and John Gilmore started a group and a mailing list for people building privacy with cryptography.',
                why: 'Where much of what follows was argued over, built and shared.',
                source: 'https://en.wikipedia.org/wiki/Cypherpunk',
            },
        ],
    },
    {
        id: 'attempts',
        title: 'The attempts, 1993 to 2008',
        entries: [
            {
                id: 'one-hash-many-stamps',
                when: '1993',
                title: 'Bayer, Haber and Stornetta: many time-stamps under one hash',
                short: 'one hash for many time-stamps',
                story: 'They put many time-stamps into one hash tree, so only the hash at its top needs to be published.',
                why: 'The same trick lets a Bitcoin block header stand for every transaction in the block.',
                source: 'https://www.math.columbia.edu/~bayer/papers/Timestamp_BHS93.pdf',
                cited: true,
            },
            {
                id: 'cypherpunk-manifesto',
                when: '1993-03',
                title: 'Eric Hughes writes "A Cypherpunk\'s Manifesto"',
                short: "A Cypherpunk's Manifesto",
                story: 'Eric Hughes wrote that privacy in an open society needs anonymous transactions, and that nobody will hand it over.',
                why: '"Cypherpunks write code": privacy has to be built, not asked for.',
                source: 'https://www.activism.net/cypherpunk/manifesto.html',
            },
            {
                id: 'smart-contracts',
                when: '1994',
                title: 'Nick Szabo describes smart contracts',
                short: 'smart contracts',
                story: 'Nick Szabo compared them to a vending machine: put the money in and the goods come out, with no clerk to trust.',
                why: 'Agreements written as code that carries itself out.',
                source: 'https://www.fon.hum.uva.nl/rob/Courses/InformationInSpeech/CDROM/Literature/LOTwinterschool2006/szabo.best.vwh.net/smart.contracts.html',
            },
            {
                id: 'bank-ecash',
                when: '1995-10-23',
                title: "A US bank issues Chaum's ecash",
                short: "Mark Twain Bank's ecash",
                story: 'Mark Twain Bank in St. Louis opened ecash accounts in US dollars, the first US bank to do so. It ran until 1998.',
                why: 'Real digital cash, but still issued and taken back by one bank.',
                source: 'https://seclists.org/interesting-people/1995/Oct/62',
            },
            {
                id: 'e-gold',
                when: '1996',
                title: 'e-gold opens: digital money backed by gold',
                short: 'e-gold',
                story: 'Payments were in grams of gold that the company said it held in vaults.',
                why: 'Digital money run by one company. US prosecutors charged it in 2007, and its owners pleaded guilty in 2008.',
                source: 'https://www.justice.gov/archive/opa/pr/2008/July/08-crm-635.html',
            },
            {
                id: 'hashcash',
                when: '1997-03-28',
                title: 'Adam Back announces Hashcash',
                short: 'Hashcash',
                story: 'To send an email, find a hash that starts with a set number of zero bits: slow to find, quick to check.',
                why: 'Proof of work as postage. Bitcoin miners do the same kind of work.',
                source: 'https://en.wikipedia.org/wiki/Hashcash',
                cited: true,
                big: true,
            },
            {
                id: 'bit-gold',
                when: '1998',
                title: 'Nick Szabo designs bit gold',
                short: 'bit gold',
                story: 'Each proof-of-work puzzle is built from the answer to the last one, and a group of servers records who owns each answer.',
                why: 'Scarce digital gold made from chains of proof of work. He wrote it up in public in 2005.',
                source: 'https://unenumerated.blogspot.com/2005/12/bit-gold.html',
            },
            {
                id: 'b-money',
                when: '1998-11',
                title: 'Wei Dai proposes b-money',
                short: 'b-money',
                story: 'Every participant keeps a copy of who owns what, and new money is made by solving computing problems.',
                why: 'It is the first paper the Bitcoin paper cites.',
                source: 'https://www.weidai.com/bmoney.txt',
                cited: true,
                big: true,
            },
            {
                id: 'napster',
                when: '1999-06',
                shown: '1999 to 2001',
                title: 'Napster rises, then is shut down',
                short: 'Napster',
                story: 'Millions shared music through its central servers until a court closed it in 2001. Networks with no centre kept running.',
                why: 'Satoshi later wrote that networks with a centre, like Napster, get cut off, while pure peer-to-peer ones like Gnutella and Tor hold on.',
                source: 'https://satoshi.nakamotoinstitute.org/emails/cryptography/4/',
            },
            {
                id: 'gnutella',
                when: '2000-03-14',
                title: 'Gnutella: file sharing with no central server',
                short: 'Gnutella',
                story: 'Two programmers at Nullsoft released Gnutella, where each computer finds files by asking the computers it is linked to. There was no server to shut down.',
                why: 'Satoshi later named it, with Tor, as the kind of network that holds on when a central one is cut off.',
                source: 'https://en.wikipedia.org/wiki/Gnutella',
            },
            {
                id: 'secp256k1',
                when: '2000-09',
                title: 'The secp256k1 curve is published',
                short: 'the secp256k1 curve',
                story: 'A standards group published a list of curves for elliptic curve cryptography. Few people used this one before Bitcoin.',
                why: 'The exact elliptic curve every Bitcoin key is on.',
                source: 'https://www.secg.org/SEC2-Ver-1.0.pdf',
            },
            {
                id: 'bittorrent',
                when: '2001-07-02',
                title: 'Bram Cohen releases BitTorrent',
                short: 'BitTorrent',
                story: 'BitTorrent splits a file into pieces, and everyone downloading it also shares the pieces they already have.',
                why: 'Strangers carry the load together with no one in charge, as Bitcoin nodes later would.',
                source: 'https://en.wikipedia.org/wiki/BitTorrent',
            },
            {
                id: 'sha-256',
                when: '2002-08',
                title: 'SHA-256 becomes a US standard',
                short: 'SHA-256',
                story: 'NIST, the US standards body, published SHA-256: it turns any data into a fixed 256-bit fingerprint.',
                why: 'The hash Bitcoin uses for mining, block ids and transaction ids.',
                source: 'https://csrc.nist.gov/pubs/fips/180-2/upd1/final',
            },
            {
                id: 'tor',
                when: '2002-09-20',
                title: 'Tor, the onion router, is launched',
                short: 'Tor',
                story: 'An early version of Tor went live. It hides who is talking to whom by passing traffic through several relays, each knowing only the next one.',
                why: 'A Bitcoin node can run over Tor, so others cannot see where it is.',
                source: 'https://en.wikipedia.org/wiki/Tor_(network)',
            },
            {
                id: 'rpow',
                when: '2004-08-15',
                title: 'Hal Finney launches RPOW',
                short: 'RPOW',
                story: 'Hal Finney ran a server that took in a Hashcash token and handed back a new one, so a proof of work could be passed on like a coin.',
                why: 'Reusable proofs of work: close to Bitcoin, but checked by one server.',
                source: 'https://www.metzdowd.com/pipermail/cryptography/2004-August/007362.html',
            },
        ],
    },
    {
        id: 'bitcoin',
        title: 'Bitcoin, 2008 to today',
        entries: [
            {
                id: 'bitcoin-org',
                when: '2008-08-18',
                title: 'bitcoin.org is registered',
                short: 'bitcoin.org',
                story: 'Someone registered the bitcoin.org domain, about ten weeks before the paper appeared.',
                why: "The project's home, registered before anyone had heard of Bitcoin.",
                source: 'https://bitcoin.org/en/posts/ten-year-anniversary',
            },
            {
                id: 'wei-dai-email',
                when: '2008-08-22',
                title: 'Satoshi writes to Wei Dai',
                short: "Satoshi's email to Wei Dai",
                story: 'Satoshi asked Wei Dai how to cite b-money in a paper about to come out. Adam Back had pointed the way.',
                why: 'The ideas before Bitcoin met Bitcoin here, in one email.',
                source: 'https://gwern.net/doc/bitcoin/2008-nakamoto',
            },
            {
                id: 'lehman',
                when: '2008-09-15',
                title: 'Lehman Brothers collapses',
                short: 'the fall of Lehman Brothers',
                story: 'The bank filed the largest bankruptcy in US history, and the financial crisis spread around the world.',
                why: 'Governments rescued banks in the months after. Block 0 carries a headline about a second bailout.',
                source: 'https://www.federalreservehistory.org/essays/lehman-brothers',
            },
            {
                id: 'bitcoin-paper',
                when: '2008-10-31',
                title: 'Satoshi Nakamoto posts the Bitcoin paper',
                short: 'the Bitcoin paper',
                story: 'Satoshi sent 9 pages to a cryptography mailing list: "Bitcoin: A Peer-to-Peer Electronic Cash System".',
                why: 'Electronic cash sent straight from one person to another, with no bank in the middle.',
                source: 'https://www.metzdowd.com/pipermail/cryptography/2008-October/014810.html',
                big: true,
            },
            {
                id: 'block-0',
                when: '2009-01-03',
                title: 'Block 0, the first block, is mined',
                short: 'the first block',
                story: 'Satoshi mined the first block. Its 50 BTC reward can never be spent.',
                why: 'It carries a newspaper headline from that day, about a second bailout for banks.',
                source: `${BLOCK}000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f`,
                big: true,
                tool: 'left',
            },
            {
                id: 'v0-1',
                when: '2009-01-08',
                title: 'Bitcoin v0.1 is released',
                short: 'Bitcoin v0.1',
                story: 'Satoshi announced the first release, for Windows, with its source code open to all.',
                why: 'The first software anyone could run to mine and send bitcoin.',
                source: 'https://www.metzdowd.com/pipermail/cryptography/2009-January/014994.html',
            },
            {
                id: 'running-bitcoin',
                when: '2009-01-10',
                title: 'Hal Finney: "Running bitcoin"',
                short: 'Hal Finney\'s "Running bitcoin"',
                story: 'Hal Finney posted two words after starting the software, one of the first people besides Satoshi to run it.',
                why: 'Bitcoin went from one computer to a network of strangers.',
                source: 'https://x.com/halfin/status/1110302988',
            },
            {
                id: 'first-transaction',
                when: '2009-01-12',
                title: 'Satoshi sends 10 BTC to Hal Finney',
                short: 'the first transaction',
                story: 'The payment went into block 170.',
                why: 'The first time bitcoin moved from one person to another.',
                source: 'https://mempool.space/tx/f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
            },
            {
                id: 'first-price',
                when: '2009-10-05',
                title: 'The first published price: 1,309 BTC for 1 dollar',
                short: 'the first published price',
                story: 'New Liberty Standard posted a rate of 1,309.03 BTC for 1 US dollar, worked out from the cost of the electricity used to mine them.',
                why: 'Until then, a bitcoin had no price at all.',
                source: 'https://bitcoinmagazine.com/culture/bitcoin-is-up-6-5-billion-percent-since-it-was-first-priced-in-usd',
            },
            {
                id: 'pizza',
                when: '2010-05-22',
                title: 'Two pizzas for 10,000 BTC',
                short: 'the pizza purchase',
                story: 'Laszlo Hanyecz paid 10,000 BTC to another forum member, who had two pizzas delivered to his door.',
                why: 'The first known purchase of real goods with bitcoin.',
                source: 'https://bitcointalk.org/index.php?topic=137.0',
            },
            {
                id: 'mt-gox-opens',
                when: '2010-07-18',
                title: 'Mt. Gox opens as a bitcoin exchange',
                short: 'the opening of Mt. Gox',
                story: 'Jed McCaleb started Mt. Gox as a place to trade bitcoin for dollars. It went online on 18 July 2010.',
                why: 'It grew into the biggest exchange of its day, until it failed in 2014.',
                source: 'https://en.bitcoin.it/wiki/Mt._Gox',
            },
            {
                id: 'value-overflow',
                when: '2010-08-15',
                title: 'A bug creates 184 billion BTC',
                short: 'the value overflow bug',
                story: 'A transaction in block 74,638 made over 184 billion BTC by overflowing a number in the code.',
                why: 'A fixed version came out within hours, and the chain without that transaction took over.',
                source: 'https://en.bitcoin.it/wiki/Value_overflow_incident',
            },
            {
                id: 'first-pool',
                when: '2010-11-27',
                title: 'The first mining pool is announced',
                short: 'the first mining pool',
                story: "A miner known as slush announced a server where miners work together and share each block's reward by the work each did.",
                why: 'Most blocks today are found by pools.',
                source: 'https://en.bitcoin.it/wiki/Slush_Pool',
                tool: 'miner',
            },
            {
                id: 'wikileaks',
                when: '2010-12-05',
                title: 'Satoshi asks WikiLeaks not to use Bitcoin',
                short: "Satoshi's WikiLeaks post",
                story: 'Satoshi wrote "I make this appeal to WikiLeaks not to try to use Bitcoin", calling it a small community still in beta.',
                why: 'Satoshi feared the attention could harm the project before it was ready.',
                source: 'https://satoshi.nakamotoinstitute.org/posts/bitcointalk/523/',
            },
            {
                id: 'last-post',
                when: '2010-12-12',
                title: "Satoshi's last forum post",
                short: "Satoshi's last post",
                story: 'Satoshi posted the notes for version 0.3.19 on the Bitcoin forum, and never posted there again.',
                why: 'From then on, Satoshi wrote only to a few developers in private.',
                source: 'https://satoshi.nakamotoinstitute.org/posts/bitcointalk/543/',
            },
            {
                id: 'last-email',
                when: '2011-04-23',
                title: "Satoshi's last known email",
                short: "Satoshi's last known email",
                story: 'Satoshi wrote to developer Mike Hearn of having "moved on to other things", and that Bitcoin was in good hands.',
                why: 'No message from Satoshi has been confirmed since.',
                source: 'https://cointelegraph.com/news/satoshi-nakamoto-final-email-revisited-after-13-years',
            },
            {
                id: 'bip-32',
                when: '2012-02-11',
                title: 'BIP 32: one backup for many keys',
                short: 'BIP 32',
                story: 'Pieter Wuille proposed wallets that grow every key from one starting secret, as a tree.',
                why: 'A single backup covers every address a wallet will ever use.',
                source: `${BIPS}bip-0032.mediawiki`,
            },
            {
                id: 'p2sh',
                when: '2012-04-01',
                title: 'Addresses that start with 3 go live',
                short: 'addresses that start with 3',
                story: 'BIP 16 let coins be locked to the hash of a script, such as "any two of these three keys".',
                why: 'The sender pays to a hash, and the rules are shown only when the coins are spent.',
                source: `${BIPS}bip-0016.mediawiki`,
                tool: 'address',
            },
            {
                id: 'first-halving',
                when: '2012-11-28',
                title: 'The first halving: 50 to 25 BTC a block',
                short: 'the first halving',
                story: 'At block 210,000, the new coins in each block fell from 50 BTC to 25 BTC.',
                why: 'New coins per block halve every 210,000 blocks, about every four years.',
                source: `${BLOCK}210000`,
                big: true,
                tool: 'halving',
            },
            {
                id: 'chain-split-2013',
                when: '2013-03-11',
                title: 'An accidental chain split, fixed in hours',
                short: 'the 2013 chain split',
                story: 'Version 0.8 accepted a large block that older versions turned away, and the chain split in two. Big mining pools went back to the old version, and the chains joined again.',
                why: 'Every node must follow the same rules, down to how it stores the data.',
                source: `${BIPS}bip-0050.mediawiki`,
            },
            {
                id: 'bip-39',
                when: '2013-09-10',
                title: 'BIP 39: the seed words',
                short: 'BIP 39',
                story: "A list of 2,048 words lets a wallet's secret be written down as 12 or 24 of them.",
                why: 'A backup you can write on paper. Never type it into a website.',
                source: `${BIPS}bip-0039.mediawiki`,
            },
            {
                id: 'first-atm',
                when: '2013-10-29',
                title: 'The first bitcoin ATM opens, in Vancouver',
                short: 'the first bitcoin ATM',
                story: 'A Robocoin machine in a coffee shop in Vancouver, Canada let people trade cash for bitcoin.',
                why: 'Bitcoin bought with cash, from a machine in a shop.',
                source: 'https://en.wikipedia.org/wiki/Bitcoin_ATM',
            },
            {
                id: 'mt-gox',
                when: '2014-02',
                title: 'Mt. Gox stops withdrawals and goes bankrupt',
                short: 'the fall of Mt. Gox',
                story: 'The biggest exchange of its day stopped withdrawals on 7 Feb 2014 and filed for bankruptcy on 28 Feb, saying about 850,000 BTC were gone.',
                why: 'Coins left on an exchange are not in your hands.',
                source: 'https://en.wikipedia.org/wiki/Mt._Gox',
            },
            {
                id: 'lightning-paper',
                when: '2015-02',
                title: 'Poon and Dryja: the Lightning Network paper',
                short: 'the Lightning paper',
                story: 'Joseph Poon and Thaddeus Dryja described payment channels: two people lock coins on chain, then pay each other back and forth off it.',
                why: 'Fast, small payments that settle on the chain later.',
                source: 'https://lightning.network/lightning-network-paper.pdf',
            },
            {
                id: 'second-halving',
                when: '2016-07-09',
                title: 'The second halving: 25 to 12.5 BTC a block',
                short: 'the second halving',
                story: 'At block 420,000, the new coins in each block fell from 25 BTC to 12.5 BTC.',
                why: 'The schedule has not changed since block 0.',
                source: `${BLOCK}420000`,
                tool: 'halving',
            },
            {
                id: 'bech32',
                when: '2017-03-20',
                title: 'BIP 173: addresses that start with bc1',
                short: 'bc1 addresses',
                story: 'Pieter Wuille and Greg Maxwell proposed a new address format: lower case only, with a code that catches typing mistakes.',
                why: 'Fewer coins lost to a mistyped address.',
                source: `${BIPS}bip-0173.mediawiki`,
                tool: 'address',
            },
            {
                id: 'uasf',
                when: '2017-08-01',
                title: 'Users set a date for SegWit (BIP 148)',
                short: 'the user-activated soft fork',
                story: 'Nodes running BIP 148 would turn away blocks that did not signal SegWit from 1 Aug 2017. Miners signalled in time, and Bitcoin Cash split off the same day.',
                why: 'The people running nodes, not only miners, decide which rules Bitcoin follows.',
                source: `${BIPS}bip-0148.mediawiki`,
            },
            {
                id: 'segwit',
                when: '2017-08-24',
                title: 'SegWit activates at block 481,824',
                short: 'SegWit',
                story: 'SegWit moved signatures into their own part of each transaction, and raised the block limit to 4 million weight units.',
                why: 'It stopped transaction ids from being changed before confirmation, which Lightning needed.',
                source: `${BIPS}bip-0141.mediawiki`,
                big: true,
            },
            {
                id: 'lightning-mainnet',
                when: '2018-03-15',
                title: 'Lightning runs on the main network, in beta',
                short: 'Lightning on the main network',
                story: 'Lightning Labs released lnd 0.4 beta for real bitcoin.',
                why: 'The first time many people could send real Lightning payments.',
                source: 'https://lightning.engineering/posts/2018-03-15-lnd-beta/',
            },
            {
                id: 'third-halving',
                when: '2020-05-11',
                title: 'The third halving: 12.5 to 6.25 BTC a block',
                short: 'the third halving',
                story: 'At block 630,000, the new coins in each block fell from 12.5 BTC to 6.25 BTC.',
                why: 'More than 18 million of the 21 million coins had been mined by then.',
                source: `${BLOCK}630000`,
                tool: 'halving',
            },
            {
                id: 'miners-leave-china',
                when: '2021-06',
                title: 'Miners leave China',
                short: 'miners leaving China',
                story: "After China's crackdown on mining, the network's computing power fell sharply for some weeks, until miners set up again in other countries.",
                why: 'Blocks kept coming the whole time: the difficulty adjusted, and the network carried on.',
                source: 'https://www.jbs.cam.ac.uk/2021/new-data-reveals-timeline-of-chinas-bitcoin-mining-exodus/',
            },
            {
                id: 'el-salvador',
                when: '2021-09-07',
                title: 'El Salvador makes bitcoin legal tender',
                short: "El Salvador's Bitcoin Law",
                story: 'El Salvador became the first country to make bitcoin legal tender, next to the US dollar. A 2025 change made accepting it voluntary again.',
                why: 'The first test of bitcoin as money set by law.',
                source: 'https://en.wikipedia.org/wiki/Bitcoin_Law',
            },
            {
                id: 'taproot',
                when: '2021-11-14',
                title: 'Taproot activates at block 709,632',
                short: 'Taproot',
                story: 'Taproot brought Schnorr signatures and new spending rules, the first big upgrade since SegWit.',
                why: 'A Taproot address shows its public key on chain.',
                source: `${BIPS}bip-0341.mediawiki`,
                big: true,
                tool: 'quantum',
            },
            {
                id: 'ftx',
                when: '2022-11-11',
                title: 'FTX collapses',
                short: 'the fall of FTX',
                story: 'FTX, one of the biggest exchanges, filed for bankruptcy with more than 100 related companies. Customer money could not be accounted for.',
                why: 'The lesson of Mt. Gox again: an exchange holding your coins can lose them.',
                source: 'https://en.wikipedia.org/wiki/Bankruptcy_of_FTX',
            },
            {
                id: 'ordinals',
                when: '2023-01-21',
                title: 'Ordinals: data inscribed into Bitcoin transactions',
                short: 'Ordinals',
                story: 'Casey Rodarmor launched Ordinals, a way to number single sats and attach images and text to them inside transactions.',
                why: 'It filled blocks and started a long debate about what block space is for.',
                source: 'https://bitcoinmagazine.com/technical/ordinals-launch-nft-on-bitcoin',
            },
            {
                id: 'spot-etfs',
                when: '2024-01-10',
                title: 'US regulators approve spot bitcoin ETFs',
                short: 'the US spot bitcoin ETFs',
                story: 'The US Securities and Exchange Commission approved funds that hold bitcoin and trade on stock exchanges.',
                why: 'A fund share is not bitcoin you hold: the fund holds the keys.',
                source: 'https://www.sec.gov/news/statement/gensler-statement-spot-bitcoin-011023',
            },
            {
                id: 'fourth-halving',
                when: '2024-04-20',
                title: 'The fourth halving: 6.25 to 3.125 BTC a block',
                short: 'the fourth halving',
                story: 'At block 840,000, the new coins in each block fell from 6.25 BTC to 3.125 BTC.',
                why: 'Fees matter more to miners with every halving.',
                source: `${BLOCK}840000`,
                tool: 'halving',
            },
            {
                id: 'bip-360',
                when: '2024-12-18',
                title: 'BIP 360: a draft for outputs that resist quantum computers',
                short: 'BIP 360',
                story: 'A first proposal for a new kind of output that would keep coins safe if a quantum computer ever breaks the keys used today.',
                why: 'Still a draft. Coins whose public key is already on chain are the ones it is about.',
                source: `${BIPS}bip-0360.mediawiki`,
                tool: 'quantum',
            },
            {
                id: 'core-30',
                when: '2025-10-10',
                title: 'Bitcoin Core 30 lifts the default limit on OP_RETURN data',
                short: 'Bitcoin Core 30',
                story: 'Bitcoin Core 30.0 raised its default limit on data in OP_RETURN outputs to 100,000 bytes, which in practice removes it, and allows more than one per transaction.',
                why: 'It followed a long argument over what block space is for. Each node can still set its own limit.',
                source: 'https://bitcoincore.org/en/releases/30.0/',
            },
            {
                id: 'bip-361',
                when: '2026-02-11',
                title: 'BIP 361: a plan to move coins to quantum-safe outputs',
                short: 'BIP 361',
                story: 'A proposed path, in steps, for moving coins off the signatures used today.',
                why: 'Still a draft.',
                source: `${BIPS}bip-0361.mediawiki`,
                tool: 'quantum',
            },
        ],
    },
];

export const ROAD_STEPS: readonly RoadEntry[] = ROAD_ERAS.flatMap((era) => era.entries);

export const STEP_ERAS: readonly RoadEraId[] = ROAD_ERAS.flatMap((era) => era.entries.map(() => era.id));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

/** '1977', 'Nov 1976' or '28 Mar 1997', as precise as the source. */
export function formatWhen(when: When): string {
    const [year = '', month, day] = when.split('-');
    const name = month === undefined ? '' : `${MONTHS[Number(month) - 1] ?? ''} `;
    return `${day === undefined ? '' : `${Number(day)} `}${name}${year}`;
}

export function shownWhen(entry: RoadEntry): string {
    return entry.shown ?? formatWhen(entry.when);
}

/** '14 May', a day without its year. */
export function dayAndMonth(day: string): string {
    return `${Number(day.slice(8, 10))} ${MONTH_NAMES[Number(day.slice(5, 7)) - 1] ?? ''}`;
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** "1 year", "11 months", "9 days". */
export function spanText(span: Span): string {
    return `${span.count} ${plural(span.count, span.unit, `${span.unit}s`)}`;
}

/** The big answer: whole years, or days inside the first year. */
export function ageWords(distance: Distance): { count: number; word: string } {
    if (distance.years >= 1) return { count: distance.years, word: plural(distance.years, 'year', 'years') };
    return { count: distance.days, word: plural(distance.days, 'day', 'days') };
}

const ROAD_START_MS = dayMs(periodOf(ROAD_STEPS[0]?.when ?? '1976').start);

/** Where a moment sits on the road from its first entry to now, 0 to 1. */
export function roadFraction(ms: number, nowMs: number): number {
    return fractionOn(ms, ROAD_START_MS, nowMs);
}

/** The same road as the numbers its 3D scene is drawn from. */
export function roadTrail(data: SceneData): TrailInput {
    if (data.id !== 'road') return { stops: [], big: [], eras: [], genesis: 0, you: null, selected: null };
    return {
        stops: data.dots,
        big: data.big,
        eras: data.eras.map((era) => era.start),
        genesis: data.genesis,
        you: data.you,
        selected: data.selected,
    };
}

/** The picture's data: the eras, a stop per step, the open step, and the typed date when there is one. */
export function roadScene(
    nowMs: number,
    you: { ms: number; label: string; year: string } | null,
    selected: number | null = null,
): SceneData {
    const place = (when: When) => roadFraction(dayMs(periodOf(when).start), nowMs);
    return {
        id: 'road',
        eras: ROAD_ERAS.map((era) => ({
            start: place(era.entries[0]?.when ?? '1976'),
            label: ROAD_TEXT.picture.eras[era.id],
            from: (era.entries[0]?.when ?? '1976').slice(0, 4),
            steps: era.entries.length,
        })),
        dots: ROAD_STEPS.map((entry) => place(entry.when)),
        big: ROAD_STEPS.flatMap((entry, index) => (entry.big ? [index] : [])),
        selected,
        genesis: place(GENESIS_DAY),
        you: you === null ? null : roadFraction(you.ms, nowMs),
        labels: {
            start: ROAD_TEXT.picture.start,
            genesis: ROAD_TEXT.picture.genesis,
            now: ROAD_TEXT.picture.now,
            you: you === null ? '' : you.label,
            youYear: you === null ? '' : you.year,
        },
    };
}

const at = (entry: RoadEntry) => `${entry.short} (${shownWhen(entry)})`;

export const ROAD_TEXT = {
    place: {
        between: (before: RoadEntry, after: RoadEntry) => `between ${at(before)} and ${at(after)}`,
        sameYear: (entries: string) => `in the same year as ${entries}`,
        sameMonth: (entries: string) => `in the same month as ${entries}`,
        sameDay: (entries: string) => `on the day of ${entries}`,
        beforeAll: (first: RoadEntry) => `before ${at(first)}, where this road starts`,
        afterAll: (last: RoadEntry) => `after ${at(last)}, the newest stop on this road`,
    },
    answer: {
        before: (date: string, age: string, place: string) =>
            `${date} was ${age} before Bitcoin's first block was found, on 3 January 2009. It falls ${place}.`,
        after: (date: string, age: string, place: string) =>
            `${date} was ${age} after Bitcoin's first block was found. It falls ${place}.`,
        same: "That is the day Bitcoin's first block was found, 3 January 2009.",
        also: (day: string, entry: RoadEntry) =>
            `${day} is also the day of ${entry.short}, in ${entry.when.slice(0, 4)}.`,
    },
    around: {
        before: 'Just before',
        after: 'Just after',
        day: 'On this day',
        month: 'The same month',
        year: 'The same year',
    },
    gap: {
        before: (span: string) => `${span} before this date`,
        after: (span: string) => `${span} after this date`,
        day: 'On this date',
        month: 'The same month',
        year: 'The same year',
    },
    side: { before: 'before Bitcoin', after: 'after Bitcoin' },
    refused: {
        day: 'A day goes from 1 to 31, so that digit was left out.',
        month: 'A month goes from 1 to 12, so that digit was left out.',
    },
    story: {
        label: 'The road, one step at a time',
        count: (step: number, of: number) => `Step ${step} of ${of}`,
        previous: 'Previous step',
        next: 'Next step',
        jump: 'Jump to an era',
        cited: 'Cited in the Bitcoin paper',
        source: 'Source',
        newTab: '(opens in a new tab)',
        open: (name: string) => `Open ${name}`,
    },
    all: (count: number) => `All ${count} steps`,
    allHint: 'One line each. Pick one to open its story.',
    invalid: 'That date does not exist. Check the day and the month.',
    future: 'That day has not come yet.',
    tooEarly: 'Type a year from 1900 on.',
    next: {
        when: (month: string) => `About ${month}`,
        title: (from: string, to: string) => `The next halving: ${from} to ${to} BTC a block`,
        why: (height: string, block: string) =>
            `An estimate: block ${height} at 10 minutes a block, counted from block ${block}.`,
    },
    block: {
        unit: 'Block',
        finding: 'Asking mempool.space…',
        failed: 'mempool.space did not answer. Try again in a minute.',
        noBlockYet: 'No block has been found on that day yet. Try again after the next one.',
        sameDay: (day: string, clock: string, pool: string | null) =>
            `On ${day}, the first block was found at ${clock} UTC${pool ? ` by ${pool}` : ''}.`,
        nextDay: (day: string, next: string, clock: string) =>
            `No block was found on ${day}. The next one came on ${next} at ${clock} UTC.`,
        genesisDay: (clock: string) => `On 3 January 2009, Bitcoin's very first block was found at ${clock} UTC.`,
        wrote: 'Its miner wrote',
        silent: 'Its miner left no words in it.',
        explorer: 'See this block on mempool.space',
        source: (stamp: string) => `Block and the miner's words: mempool.space, read ${stamp}. Times are in UTC.`,
    },
    picture: {
        start: '1976',
        genesis: '2009',
        now: 'Today',
        date: (year: string) => `Date: ${year}`,
        eras: { ideas: 'Ideas', attempts: 'Attempts', bitcoin: 'Bitcoin' } as Record<RoadEraId, string>,
    },
    caption: 'Tap the road, or use the arrows, to walk it one step at a time. The orange pin is your date.',
    captionEmpty: 'Tap the road, or use the arrows, to walk it one step at a time.',
} as const;
