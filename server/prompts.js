// Each prompt has:
// - text: the fill-in-the-blank question (use ___ for the blank)
// - answer: the REAL true answer that gets mixed in with players' fake ones
// - category: lets the host filter rounds to specific themes

const PROMPTS = [
  // ---- Animals ----
  { category: "animals", text: "A group of flamingos is called a ___.", answer: "flamboyance" },
  { category: "animals", text: "Octopuses have ___ hearts.", answer: "three" },
  { category: "animals", text: "Wombats produce ___ shaped poop.", answer: "cube" },
  { category: "animals", text: "Bananas are naturally ___.", answer: "radioactive" },
  { category: "animals", text: "A shrimp's heart is located in its ___.", answer: "head" },
  { category: "animals", text: "Sharks existed before ___.", answer: "trees" },
  { category: "animals", text: "The tongue of a blue whale weighs as much as a(n) ___.", answer: "elephant" },
  { category: "animals", text: "A group of crows is called a ___.", answer: "murder" },
  { category: "animals", text: "Elephants are the only mammals that can't ___.", answer: "jump" },
  { category: "animals", text: "The longest recorded flight of a chicken is ___ seconds.", answer: "13" },
  { category: "animals", text: "A snail can sleep for up to ___ years.", answer: "3" },
  { category: "animals", text: "Cows have best friends and get stressed when ___.", answer: "separated from them" },
  { category: "animals", text: "The unicorn is the national animal of ___.", answer: "Scotland" },
  { category: "animals", text: "A group of pandas is called a(n) ___.", answer: "embarrassment" },
  { category: "animals", text: "Starfish do not have a ___.", answer: "brain" },
  { category: "animals", text: "A cockroach can live for weeks without its ___.", answer: "head" },
  { category: "animals", text: "Dolphins have names for each other in the form of unique ___.", answer: "whistles" },
  { category: "animals", text: "Koalas have fingerprints almost identical to ___.", answer: "humans" },

  // ---- Science & Nature ----
  { category: "science", text: "The Eiffel Tower grows about ___ inches taller in summer due to heat expansion.", answer: "6" },
  { category: "science", text: "Honey never spoils. Archaeologists have found edible honey that is ___ years old.", answer: "3,000" },
  { category: "science", text: "A single cloud can weigh over ___ pounds.", answer: "1 million" },
  { category: "science", text: "A day on Venus is longer than ___.", answer: "a year on Venus" },
  { category: "science", text: "Hot water can freeze faster than cold water, a phenomenon called the ___ effect.", answer: "Mpemba" },
  { category: "science", text: "There are more possible chess games than ___ in the observable universe.", answer: "atoms" },
  { category: "science", text: "Lightning strikes the Earth about ___ times per second.", answer: "100" },
  { category: "science", text: "Glass is technically a ___, not a solid.", answer: "slow-moving liquid (a common myth — it's actually an amorphous solid)" },
  { category: "science", text: "The human body contains enough carbon to make about ___ pencils.", answer: "9,000" },
  { category: "science", text: "It would take about ___ years for a penny dropped from a plane to reach terminal velocity that could hurt someone (a common myth).", answer: "0 (it's a myth — pennies are too light to be dangerous)" },
  { category: "science", text: "The average person walks the equivalent of ___ times around the world in a lifetime.", answer: "5" },
  { category: "science", text: "A bolt of lightning is about ___ times hotter than the surface of the sun.", answer: "5" },
  { category: "science", text: "Saturn could float in water because it is mostly made of ___.", answer: "gas" },
  { category: "science", text: "The Great Wall of China is NOT visible from ___.", answer: "space with the naked eye" },
  { category: "science", text: "There are more trees on Earth than ___ in the Milky Way.", answer: "stars" },

  // ---- History ----
  { category: "history", text: "The shortest war in history lasted only ___ minutes.", answer: "38" },
  { category: "history", text: "Oxford University is older than the ___.", answer: "Aztec Empire" },
  { category: "history", text: "Cleopatra lived closer in time to the invention of ___ than to the building of the Great Pyramid.", answer: "the iPhone (she lived closer to modern times than to the pyramids)" },
  { category: "history", text: "The inventor of the frisbee was turned into one after he ___.", answer: "died and was cremated into a limited-edition frisbee" },
  { category: "history", text: "Napoleon was, on average, actually ___ compared to other men of his era.", answer: "average height (the 'short Napoleon' myth is false)" },
  { category: "history", text: "The first known video game was created in ___.", answer: "1958" },
  { category: "history", text: "Vikings never actually wore ___ on their helmets.", answer: "horns" },
  { category: "history", text: "Ancient Romans used ___ as a form of currency at times.", answer: "salt" },
  { category: "history", text: "The Statue of Liberty was originally a ___ color.", answer: "reddish-brown copper" },
  { category: "history", text: "World War I officially ended in ___ (not 1918, when fighting stopped).", answer: "1919 (Treaty of Versailles)" },
  { category: "history", text: "The Eiffel Tower was originally intended to be ___.", answer: "temporary (built for a 1889 exhibition, meant to be dismantled)" },
  { category: "history", text: "The first computer 'bug' was an actual ___ found in a machine.", answer: "moth" },

  // ---- Geography ----
  { category: "geography", text: "Russia has ___ time zones.", answer: "11" },
  { category: "geography", text: "The closest country to Africa besides its neighbors, across a narrow strait, is ___.", answer: "Spain" },
  { category: "geography", text: "Canada has more ___ than the rest of the world combined.", answer: "lakes" },
  { category: "geography", text: "It is illegal to die in the parliament buildings of ___.", answer: "the UK (technically, it would be considered high treason - an old, unenforced law)" },
  { category: "geography", text: "The Sahara Desert was once covered in ___.", answer: "lush vegetation and lakes" },
  { category: "geography", text: "There's a town in Norway where the sun doesn't set for ___ months.", answer: "2" },
  { category: "geography", text: "Australia is wider than the ___.", answer: "Moon" },
  { category: "geography", text: "The shortest border in the world, between Spain and Gibraltar's neighbor, is just ___ meters.", answer: "1.2 km (the Spain-Gibraltar border)" },
  { category: "geography", text: "Alaska is the ___ most northern, eastern, AND western state in the US.", answer: "only" },
  { category: "geography", text: "Iceland has no ___.", answer: "mosquitoes" },

  // ---- Pop Culture / Random ----
  { category: "pop-culture", text: "The world's most expensive pizza costs $___.", answer: "12,000" },
  { category: "pop-culture", text: "The Mona Lisa has no ___.", answer: "eyebrows" },
  { category: "pop-culture", text: "The average person spends ___ years of their life dreaming.", answer: "6" },
  { category: "pop-culture", text: "In Japan, it is illegal to own more than a certain number of ___ as pets — actually a myth, there's no such raccoon law.", answer: "raccoons (this specific law is a myth)" },
  { category: "pop-culture", text: "McDonald's once sold a product called the ___.", answer: "McDLT" },
  { category: "pop-culture", text: "The first item ever sold on eBay was a broken ___.", answer: "laser pointer" },
  { category: "pop-culture", text: "Scrabble tiles are worth different points based on ___.", answer: "letter frequency in English" },
  { category: "pop-culture", text: "The longest engineered structure ever built by ants can span ___.", answer: "several miles (giant supercolonies)" },
  { category: "pop-culture", text: "The inventor of the Pringles can is now ___.", answer: "buried in one (his ashes were placed in a Pringles can per his request)" },
  { category: "pop-culture", text: "Monopoly was originally designed to teach people about ___.", answer: "the dangers of wealth concentration" },
  { category: "pop-culture", text: "The dot over a lowercase 'i' or 'j' has a name: the ___.", answer: "tittle" },
  { category: "pop-culture", text: "A jiffy is an actual unit of time equal to ___.", answer: "1/100th of a second" },
  { category: "pop-culture", text: "The Twitter bird's official name is ___.", answer: "Larry" },
  { category: "pop-culture", text: "The 'S' in Harry S. Truman's name officially stood for ___.", answer: "nothing (it was just a letter, not an abbreviation)" },
  { category: "pop-culture", text: "The longest word in English without a vowel is ___.", answer: "rhythms" },

  // ---- Food ----
  { category: "food", text: "Ketchup was once sold as a ___.", answer: "medicine" },
  { category: "food", text: "Carrots were originally ___ before orange ones were bred.", answer: "purple" },
  { category: "food", text: "White chocolate isn't technically ___.", answer: "chocolate (it contains no cocoa solids)" },
  { category: "food", text: "Almonds are technically a member of the ___ family.", answer: "peach (they're a stone fruit seed)" },
  { category: "food", text: "The most stolen food in the world is ___.", answer: "cheese" },
  { category: "food", text: "Peanuts are not actually ___.", answer: "nuts (they're legumes)" },
  { category: "food", text: "A strawberry is not a true ___ botanically.", answer: "berry" },
  { category: "food", text: "Apples float in water because they are ___ percent air.", answer: "25" },
  { category: "food", text: "The world's hottest chili pepper is called the ___.", answer: "Carolina Reaper" },
  { category: "food", text: "Chewing gum was originally made from ___.", answer: "tree sap (chicle)" },

  // ---- Human Body ----
  { category: "body", text: "Your stomach gets an entirely new lining every ___ days because acid would digest it otherwise.", answer: "3-4" },
  { category: "body", text: "Humans are bioluminescent — we glow, but ___ times too dim for the naked eye to see.", answer: "1,000" },
  { category: "body", text: "The human nose can detect over ___ distinct scents.", answer: "1 trillion" },
  { category: "body", text: "Your body sheds about ___ pounds of skin cells per year.", answer: "9" },
  { category: "body", text: "It's impossible to ___ with your eyes open.", answer: "sneeze (a common myth, not fully true but widely believed)" },
  { category: "body", text: "Babies are born with about ___ more bones than adults.", answer: "94" },
  { category: "body", text: "Your heartbeat can actually change to match the ___ of music you're listening to.", answer: "rhythm" },
  { category: "body", text: "Fingernails grow faster than ___.", answer: "toenails" },
];

const CATEGORIES = [...new Set(PROMPTS.map((p) => p.category))];

function getRandomPrompts(count, category) {
  const pool = category && category !== "all" ? PROMPTS.filter((p) => p.category === category) : PROMPTS;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

module.exports = { PROMPTS, CATEGORIES, getRandomPrompts };
