// Each prompt has:
// - text: the fill-in-the-blank question (use ___ for the blank)
// - answer: the REAL true answer that gets mixed in with players' fake ones

const PROMPTS = [
  { text: "In Japan, it is illegal to own more than ___ pet raccoons.", answer: "no limit (it's actually legal to own many)" },
  { text: "The world's most expensive pizza costs $___.", answer: "12,000" },
  { text: "A group of flamingos is called a ___.", answer: "flamboyance" },
  { text: "The Eiffel Tower grows about ___ inches taller in summer due to heat expansion.", answer: "6" },
  { text: "Honey never spoils. Archaeologists have found edible honey that is ___ years old.", answer: "3,000" },
  { text: "The inventor of the frisbee was turned into one after he ___.", answer: "died and was cremated into a limited-edition frisbee" },
  { text: "Bananas are naturally ___.", answer: "radioactive" },
  { text: "The shortest war in history lasted only ___ minutes.", answer: "38" },
  { text: "Octopuses have ___ hearts.", answer: "three" },
  { text: "The Great Wall of China is NOT visible from ___.", answer: "space with the naked eye" },
  { text: "A single cloud can weigh over ___ pounds.", answer: "1 million" },
  { text: "The unicorn is the national animal of ___.", answer: "Scotland" },
  { text: "Wombats produce ___ shaped poop.", answer: "cube" },
  { text: "The average person spends ___ years of their life dreaming.", answer: "6" },
  { text: "There are more ___ than words in the English dictionary.", answer: "possible chess games (than atoms in observable universe, actually)" },
  { text: "Sharks existed before ___.", answer: "trees" },
  { text: "The longest recorded flight of a chicken is ___ seconds.", answer: "13" },
  { text: "Scotland's national animal, the unicorn, was chosen because of its association with ___.", answer: "purity and power in medieval mythology" },
  { text: "The Mona Lisa has no ___.", answer: "eyebrows" },
  { text: "A day on Venus is longer than ___.", answer: "a year on Venus" },
];

function getRandomPrompts(count) {
  const shuffled = [...PROMPTS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

module.exports = { PROMPTS, getRandomPrompts };
