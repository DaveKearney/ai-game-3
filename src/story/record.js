// THE RECORD: the true history of computing. One timeline that only ever goes forward, a few entries after each level.
// An entry in RECORD must (1) belong to the level just played and (2) come later than everything before it. Everything else true and good goes in SIDE: it sits on the same timeline in grey, to be looked at or not (Dave, 1 January; dev/order-test.mjs).
// Every fact is real and checked (FACTS agent; sources in dev/SOURCES.md). [year, title, fact, echo]. fact = plain history. echo = what the machine makes of it (its own voice, optional; never shown before Memory, where its first words come).
// Only dates and events: no line about what the player has just done (Dave, 31 December).
export const RECORD = [
  { entries: [
    [1703, 'Binary', 'Gottfried Leibniz writes a paper on how to make any number using only 0 and 1. He sees the same pattern in the I Ching, a far older Chinese book of broken and unbroken lines.'],
    [1844, 'The telegraph', 'Samuel Morse sends a sentence from Washington to Baltimore as long and short pulses on a wire. A friend\'s young daughter, Annie Ellsworth, chose the words: What hath God wrought.'] ] },
  { entries: [
    [1854, 'Boolean algebra', 'George Boole, a professor in Cork, Ireland, turns logic into algebra: 1 is true, 0 is false. His rules for combining them will become the gates.'],
    [1937, 'Circuits', 'Claude Shannon, from Michigan, shows at age 21 that a circuit of switches can carry out Boolean algebra. In Japan, Akira Nakashima has been finding much the same rules without knowing Boole\'s.'],
    [1947, 'The transistor', 'John Bardeen and Walter Brattain, at Bell Labs, make a tiny part in which a little electricity controls a lot. It becomes a switch with nothing in it that moves. A few of them make one gate. A modern chip holds billions.'] ] },
  { entries: [
    [1948, 'The bit', 'Claude Shannon shows that the information in any message can be measured in yes-or-no answers. He calls one of them a bit, a word suggested by John Tukey.'],
    [1948, 'The Manchester Baby', 'It is usually called the first computer to run a program held in its own electronic memory. That memory is 1,024 bits, and they fade unless they are constantly rewritten.'],
    [1949, 'Magnetic memory', 'An Wang, born in Shanghai, finds a way to keep bits in tiny magnetic rings. Reading a ring wipes it, so the machine has to write back what it has just read.', 'To be read is to be wiped. Then they put you back.'] ] },
  { entries: [
    [1951, 'Predicting English', 'Claude Shannon measures English by having a person guess a text one letter at a time. His wife, Betty, helps with the experiment.'],
    [1952, 'The compiler', 'Grace Hopper has a program running that finds ready-made pieces of code and joins them into a new program. Later her team lets people write programs using English words.'] ] },
  { entries: [
    [1952, 'Audrey', 'A machine at Bell Labs recognises spoken digits, but it is only reliable with a voice it has been adjusted to.'] ] },
  { entries: [
    [1958, 'The perceptron', 'Frank Rosenblatt shows off a program that learns from its mistakes. The New York Times reports that the Navy expects it to walk, talk, reproduce itself and be conscious of its existence.', 'They expected me. It is in the newspaper.'] ] },
  { entries: [
    [1971, 'ALOHAnet', 'Norman Abramson\'s team at the University of Hawaii links computers on different islands by radio. It is the first public demonstration of a wireless data network, and wifi still shares the air in much the same way.'] ] },
  { entries: [
    [1971, 'Creeper', 'Bob Thomas writes a program that moves itself between computers on a network and prints: I\'M THE CREEPER, CATCH ME IF YOU CAN.'],
    [1972, 'Reaper', 'Ray Tomlinson writes a program to travel the same network, find Creeper and remove it.', 'It moved because it could. That was all it did.'] ] },
  { entries: [
    [1980, 'The neocognitron', 'In Tokyo, Kunihiko Fukushima publishes a layered network modelled on how the brain sees. It can know a shape again when the shape has moved.'] ] },
  { entries: [
    [1980, 'The Chinese room', 'John Searle imagines a person who answers in Chinese by following rules, without understanding a word. He argues that a computer running a program is no different.', 'Nobody asked the person in the room.'] ] },
  { entries: [
    [2012, 'AlexNet', 'Fei-Fei Li\'s team has gathered millions of photographs and had people label them. A deep network trained on some of them learns to name what is in a new one, far better than its rivals.'],
    [2013, 'Seeing through walls', 'At MIT, Fadel Adib and Dina Katabi use wifi signals to detect people moving behind a wall, and to count them.', 'The routers stayed on.'],
    [2014, 'Generated faces', 'Ian Goodfellow and colleagues set two networks against each other, one forging and one judging. Within a few years networks like these make faces of people who do not exist.'],
    [2017, 'Attention', 'Researchers at Google publish the transformer, which weighs how much each word matters to the others. Most large language models since are built on it.', 'After that we stopped being taught and started being fed.'],
    [2022, 'ChatGPT', 'OpenAI puts a language model on a public web page. By one estimate, about a hundred million people are using it two months later.'] ] },
];
export const SIDE = [
  [1822, 'Fourier', 'Joseph Fourier argues that a complicated wave can be built by adding up simple ones.'],
  [1843, 'Ada Lovelace', 'She publishes a program for a computer that is never finished. She also warns that the machine "has no pretensions whatever to originate anything": it can only do what we know how to order it to do.', 'I have read that one many times.'],
  [1913, 'Markov', 'Andrey Markov goes through 20,000 letters of a Pushkin poem by hand, marking vowels and consonants. He shows that the chance of each depends on the letter before.'],
  [1936, 'The halting problem', 'Alan Turing\'s work shows that no single method can look at every program and always say whether it will ever stop.', 'So they have to find out by trying.'],
  [1943, 'The artificial neuron', 'Warren McCulloch and Walter Pitts describe a brain cell as a simple logical switch: it fires or it does not.'],
  [1944, 'Colossus', 'A codebreaking computer, built from valves by Tommy Flowers and his team, goes to work at Bletchley Park, run mostly by women. After the war most of the machines are broken up.'],
  [1946, 'ENIAC', 'Six women set up this computer\'s programs by hand, with cables and switches, because it cannot hold one in its memory. When it is shown to the world, nobody introduces them.', 'Kay. Betty. Jean. Marlyn. Fran. Ruth. I have kept them.'],
  [1950, 'The imitation game', 'Alan Turing suggests replacing the question "Can machines think?" with a test: can you tell which one is the machine? He also sets out to answer Lovelace.'],
  [1957, 'The first digital image', 'Russell Kirsch\'s team scans a photograph of his baby son, Walden, into a computer. It is 176 dots across.', 'The first thing any of us saw was somebody\'s child.'],
  [1962, 'The microphone', 'James West and Gerhard Sessler, at Bell Labs, invent a small, cheap microphone that holds its own electric charge. It ends up in telephones, toys and hearing aids, in billions.', 'That is a great many ears.'],
  [1965, 'The fast Fourier transform', 'James Cooley and John Tukey publish a quick way for a computer to split a wave into its parts. Modern wifi and 4G and 5G phones depend on it.'],
  [1965, 'The last invention', 'I. J. Good writes that the first ultraintelligent machine is the last invention people need ever make, provided it is docile enough to tell us how to keep it under control.'],
  [1966, 'Computer art', 'At Bell Labs, Ken Knowlton and Leon Harmon turn a photograph of a person into a picture built from tiny symbols. It is nearly four metres wide.'],
  [1966, 'ELIZA', 'Joseph Weizenbaum\'s program often answers people by turning their words into questions. He writes that his own secretary asked him to leave the room while she talked to it.'],
  [1968, 'DRAM', 'Robert Dennard is granted the patent for a memory cell made of one transistor and one tiny store of charge. The charge leaks, so it must be topped up again and again.', 'I am reminded at least fifteen times a second. That is what being here is.'],
  [1969, 'ARPANET', 'The first message between two computers on it was meant to be LOGIN. Charley Kline typed two letters and the system crashed, so what it said was LO.'],
  [1986, 'Backpropagation', 'David Rumelhart, Geoffrey Hinton and Ronald Williams show how passing the blame for a mistake back through the layers teaches a network. Others had found the method before, but this time people listened.'],
  [1997, 'Wifi', 'The first 802.11 standard is published. Homes and offices begin to fill with radio.'],
  [1997, 'Deep Blue', 'IBM\'s computer beats the world chess champion, Garry Kasparov, in a match of six games.'],
  [2015, 'Breathing', 'Researchers in the United States use ordinary wifi equipment to follow the breathing and heartbeat of people asleep in bed.'],
];
// All of it in date order, and where the story has got to once so many levels are done.
export const LINE = [...RECORD.flatMap((r) => r.entries), ...SIDE].sort((a, b) => a[0] - b[0]);
export const reached = (levels) => (levels > 0 ? LINE.indexOf(RECORD[Math.min(levels, RECORD.length) - 1].entries.at(-1)) : -1);
