/**
 * Original sentence corpus for rule-based Reading and Writing generators.
 *
 * Every sentence here is written for this product. Facts are kept general or
 * well established; where a sentence names a real person or finding, it says
 * only what is widely documented. The grammar of each entry is what the
 * generators rely on, so each entry type has rules, stated on its interface.
 */

/**
 * Two complete independent clauses. `a` has no final punctuation; `b` starts
 * with a lowercase word (never a proper noun) so it can follow a semicolon.
 * `rel` is the logical link from a to b, and must be unmistakable:
 *   contrast: b runs against what a leads you to expect
 *   result:   b follows as a consequence of a
 *   example:  b is a specific instance of a's general claim
 */
export interface ClausePair {
  a: string;
  b: string;
  rel: "contrast" | "result" | "example";
}

export const CLAUSE_PAIRS: ClausePair[] = [
  { a: "Early maps of the region showed a wide inland sea", b: "later surveys found only a chain of shallow salt lakes", rel: "contrast" },
  { a: "The bridge was designed to carry horse-drawn carts", b: "engineers had to reinforce it when trucks began crossing it", rel: "result" },
  { a: "Many desert plants store water in thick tissues", b: "the saguaro cactus can swell noticeably after a single heavy rain", rel: "example" },
  { a: "The novel sold poorly in its first year", b: "it is now taught in schools across the country", rel: "contrast" },
  { a: "Honeybees communicate the location of food through movement", b: "a forager's dance indicates both the direction and the distance of a flower patch", rel: "example" },
  { a: "The town's only factory closed in 1982", b: "hundreds of families moved away within a decade", rel: "result" },
  { a: "Octopuses have no bones", b: "they can squeeze through openings barely larger than their eyes", rel: "result" },
  { a: "The composer wrote mainly for the piano", b: "her most performed work today is a piece for string quartet", rel: "contrast" },
  { a: "Some birds use tools to get food", b: "certain crows bend twigs into hooks to pull insects out of bark", rel: "example" },
  { a: "The library extended its evening hours", b: "visits by working adults nearly doubled the following year", rel: "result" },
  { a: "The theory explained the motion of most planets", b: "it failed to account for small irregularities in Mercury's orbit", rel: "contrast" },
  { a: "Coastal wetlands absorb much of the energy of storm waves", b: "towns behind intact marshes often suffer less flood damage", rel: "result" },
  { a: "Many inventions were discovered by accident", b: "the microwave oven grew out of an engineer's observation that radar equipment had melted a candy bar in his pocket", rel: "example" },
  { a: "The painting was long attributed to a famous master", b: "chemical analysis showed that its pigments were not available until a century after his death", rel: "contrast" },
  { a: "The drought lasted for three consecutive summers", b: "the reservoir dropped to its lowest level on record", rel: "result" },
  { a: "The experiment produced striking results", b: "no other laboratory has been able to reproduce them", rel: "contrast" },
  { a: "The new subway line connected the city's two universities", b: "students began taking classes at both campuses", rel: "result" },
  { a: "Animals in cold climates tend to have compact bodies", b: "arctic foxes have shorter ears and legs than foxes living in deserts", rel: "example" },
  { a: "The poet published only eleven poems during her lifetime", b: "nearly two thousand were found among her papers after she died", rel: "contrast" },
  { a: "The river changed course after the earthquake", b: "the old harbor slowly filled with silt", rel: "result" },
  { a: "Several board games began as teaching tools", b: "one popular property-trading game was first designed to illustrate the effects of land monopolies", rel: "example" },
  { a: "The species was thought to have died out decades ago", b: "a small population was recently discovered on a remote island", rel: "contrast" },
  { a: "The company switched to recycled packaging", b: "its shipping costs fell because the new boxes were lighter", rel: "result" },
  { a: "Many medicines are derived from plants", b: "aspirin is closely related to a compound found in willow bark", rel: "example" },
  { a: "The documentary had a tiny budget", b: "it won awards at several international festivals", rel: "contrast" },
  { a: "Heavy snowfall closed the mountain pass", b: "supplies to the village had to be delivered by helicopter", rel: "result" },
  { a: "Some architects design buildings to imitate natural systems", b: "one office complex in Zimbabwe is cooled by vents modeled on termite mounds", rel: "example" },
  { a: "The candidate led in every early poll", b: "she lost the election by a wide margin", rel: "contrast" },
  { a: "The museum digitized its entire collection", b: "researchers on other continents could study objects without traveling", rel: "result" },
  { a: "Several sports have changed their rules to improve safety", b: "many youth soccer leagues no longer allow young players to head the ball", rel: "example" },
  { a: "Sharks are often portrayed as dangerous to people", b: "attacks on humans are extremely rare", rel: "contrast" },
  { a: "The factory began releasing warm water into the river", b: "fish that prefer cooler water disappeared from that stretch", rel: "result" },
  { a: "Many words in English come from other languages", b: "the word ketchup probably traces back to a term for a fish sauce in southern China", rel: "example" },
  { a: "The early telephone was marketed as a business tool", b: "most of its first customers used it to talk with family and friends", rel: "contrast" },
  { a: "Bees pollinate a large share of the world's crops", b: "a decline in bee populations can raise food prices", rel: "result" },
  { a: "Some fungi form partnerships with trees", b: "certain species wrap around tree roots and trade minerals for sugars", rel: "example" },
  { a: "The recipe calls for only five ingredients", b: "it takes most cooks several hours to prepare", rel: "contrast" },
  { a: "The city planted thousands of trees along its streets", b: "summer temperatures in those neighborhoods dropped slightly", rel: "result" },
  { a: "Several famous scientists began their careers in unrelated fields", b: "one pioneering astronomer first worked as a professional musician", rel: "example" },
  { a: "The ancient road was built more than two thousand years ago", b: "parts of it still carry traffic today", rel: "contrast" },
  { a: "The ship's hull was made of iron rather than wood", b: "it could carry far heavier cargo than earlier vessels", rel: "result" },
  { a: "Some mammals can survive long periods without food", b: "hibernating bears may not eat for several months", rel: "example" },
  { a: "The film's director had never worked with professional actors", b: "critics praised the cast's performances", rel: "contrast" },
  { a: "The region receives very little rainfall", b: "farmers there rely on water piped from distant mountains", rel: "result" },
  { a: "Many folk tales appear in nearly identical forms on different continents", b: "versions of the Cinderella story appear both in ancient Greek writings and in a ninth-century Chinese text", rel: "example" },
  { a: "The vaccine was developed in record time", b: "it went through the same safety trials as earlier vaccines", rel: "contrast" },
  { a: "The island has no native predators", b: "several of its bird species never evolved the ability to fly", rel: "result" },
  { a: "Some artists work with unusual materials", b: "one sculptor builds large figures entirely from discarded bicycle parts", rel: "example" },
  { a: "The treaty was signed by every major power", b: "few of them followed its terms for long", rel: "contrast" },
  { a: "The school replaced its vending machines with water fountains", b: "students bought far fewer sugary drinks during the day", rel: "result" },
  { a: "Several ocean animals produce their own light", b: "the anglerfish uses a glowing lure to attract prey in the deep sea", rel: "example" },
  { a: "The scientist's first paper was rejected by every journal she sent it to", b: "it is now one of the most cited papers in her field", rel: "contrast" },
  { a: "The valley sits directly on a major fault line", b: "its buildings must meet strict earthquake standards", rel: "result" },
  { a: "Some plants respond to touch", b: "the leaves of the sensitive plant fold inward within seconds of being brushed", rel: "example" },
  { a: "The marathon route is almost entirely flat", b: "few runners set personal records there because of the strong coastal winds", rel: "contrast" },
  { a: "Paper was expensive in medieval Europe", b: "scribes often scraped old manuscripts clean and wrote over them", rel: "result" },
  { a: "Many early computers filled entire rooms", b: "one machine built in the 1940s weighed about thirty tons", rel: "example" },
  { a: "The orchestra had performed together for only two months", b: "its first concert was a remarkable success", rel: "contrast" },
  { a: "The lake freezes solid for much of the winter", b: "residents use it as a road between villages", rel: "result" },
  { a: "Some insects disguise themselves as other objects", b: "stick insects look so much like twigs that birds often pass them by", rel: "example" },
  { a: "The architect's design won the competition", b: "the building was never constructed because the city ran out of funds", rel: "contrast" },
  { a: "The country lowered taxes on electric cars", b: "sales of those cars rose sharply over the next two years", rel: "result" },
  { a: "Several cities have turned old railway lines into parks", b: "a disused elevated track in New York now carries a public walkway", rel: "example" },
  { a: "The dinosaur's skeleton was almost complete", b: "paleontologists still disagree about how it moved", rel: "contrast" },
  { a: "The printing press made books much cheaper to produce", b: "literacy spread rapidly among merchants and craftspeople", rel: "result" },
  { a: "Some animals migrate astonishing distances", b: "the arctic tern flies from the Arctic to the Antarctic and back each year", rel: "example" },
  { a: "The restaurant received glowing reviews", b: "it closed within its first year", rel: "contrast" },
  { a: "The farmers planted clover between their rows of corn", b: "the soil gained nitrogen and needed less fertilizer", rel: "result" },
  { a: "Several popular foods were once considered unfit to eat", b: "tomatoes were widely believed to be poisonous in parts of Europe for many years", rel: "example" },
  { a: "The comet was visible for several weeks", b: "cloudy weather hid it from most observers in the north", rel: "contrast" },
  { a: "The hospital introduced a simple handwashing checklist", b: "infection rates on its wards fell noticeably", rel: "result" },
  { a: "Some rivers flow in surprising directions", b: "a stretch of one major river in South America once flowed west before the Andes rose", rel: "example" },
  { a: "The writer is best known for her mystery novels", b: "she considered her poetry her most important work", rel: "contrast" },
  { a: "The team lost its two strongest players to injury", b: "it struggled to score for the rest of the season", rel: "result" },
  { a: "Many animals use the Earth's magnetic field to navigate", b: "sea turtles appear to find the beaches where they hatched partly by sensing magnetic signals", rel: "example" },
  { a: "The ruins had been studied for over a century", b: "a hidden chamber was discovered only last year", rel: "contrast" },
  { a: "The dam blocked salmon from reaching their spawning grounds", b: "the river's salmon population collapsed within a generation", rel: "result" },
  { a: "Some musical instruments are made from natural objects", b: "the didgeridoo is traditionally made from a branch hollowed out by termites", rel: "example" },
  { a: "The policy was meant to reduce traffic downtown", b: "congestion actually increased in the first year", rel: "contrast" },
  { a: "The cave stays at the same temperature all year", b: "winemakers once used it to store their barrels", rel: "result" },
  { a: "Several cities were rebuilt after devastating fires", b: "much of Chicago's downtown was rebuilt within a few years of the fire of 1871", rel: "example" },
  { a: "The tablet was written in a language no one could read", b: "scholars eventually decoded it by comparing it with a bilingual inscription", rel: "contrast" },
  { a: "The coral reef was protected from fishing", b: "fish populations inside the reserve grew larger than those outside it", rel: "result" },
  { a: "Some trees live for thousands of years", b: "a bristlecone pine in California is estimated to be more than four thousand years old", rel: "example" },
  { a: "The mathematician had little formal training", b: "his results transformed the study of numbers", rel: "contrast" },
  { a: "The company moved its servers to a colder climate", b: "it spent much less on cooling equipment", rel: "result" },
];

/**
 * Subject-verb agreement. The sentence contains {V}; the true subject's head
 * noun is {S} and an intervening phrase contains a noun of the other number,
 * which is the trap. Every sentence carries a present-time cue, so only a
 * present-tense form is correct.
 */
export interface AgreementItem {
  /** Sentence with {S} and {V}. */
  text: string;
  sing: string;
  plural: string;
  /** Present singular, present plural, -ing form, infinitive. */
  verb: [string, string, string, string];
}

export const AGREEMENT: AgreementItem[] = [
  { text: "The {S} of rare maps that the archivist cataloged last spring {V} now on display in the library's east wing.", sing: "collection", plural: "collections", verb: ["is", "are", "being", "to be"] },
  { text: "The {S} near the old mill {V} more visitors each summer than any other trail in the park.", sing: "path", plural: "paths", verb: ["attracts", "attract", "attracting", "to attract"] },
  { text: "Today, the {S} of the volunteer fire department {V} almost entirely on donations from local businesses.", sing: "budget", plural: "budgets", verb: ["depends", "depend", "depending", "to depend"] },
  { text: "The {S} for the new stadium, including a retractable roof, {V} currently under review by the city council.", sing: "plan", plural: "plans", verb: ["is", "are", "being", "to be"] },
  { text: "Each year, the {S} of migrating geese {V} over the lake in late October.", sing: "flock", plural: "flocks", verb: ["passes", "pass", "passing", "to pass"] },
  { text: "The {S} in the oldest part of the forest {V} roughly forty meters tall.", sing: "redwood", plural: "redwoods", verb: ["stands", "stand", "standing", "to stand"] },
  { text: "The {S} of the two experiments {V} that the drug works best when taken with food.", sing: "result", plural: "results", verb: ["suggests", "suggest", "suggesting", "to suggest"] },
  { text: "Currently, the {S} on the third floor of the museum {V} pottery from several ancient civilizations.", sing: "gallery", plural: "galleries", verb: ["houses", "house", "housing", "to house"] },
  { text: "The {S} behind the farmhouse, damaged by last winter's storms, {V} still in need of repair.", sing: "fence", plural: "fences", verb: ["is", "are", "being", "to be"] },
  { text: "The {S} written by the expedition's doctor {V} the harsh conditions the crew faced every day.", sing: "diary", plural: "diaries", verb: ["describes", "describe", "describing", "to describe"] },
  { text: "Every spring, the {S} of the neighborhood gardens {V} a seed exchange in the community center.", sing: "organizer", plural: "organizers", verb: ["holds", "hold", "holding", "to hold"] },
  { text: "The {S} carved into the cliffs above the river {V} scenes of hunting and farming.", sing: "panel", plural: "panels", verb: ["shows", "show", "showing", "to show"] },
  { text: "Today the {S} of these small islands {V} heavily on fishing.", sing: "economy", plural: "economies", verb: ["relies", "rely", "relying", "to rely"] },
  { text: "The {S} with the highest scores on the entrance exams {V} invited to a summer workshop each year.", sing: "student", plural: "students", verb: ["is", "are", "being", "to be"] },
  { text: "The {S} between the two mountain villages {V} only during the warmest months.", sing: "road", plural: "roads", verb: ["opens", "open", "opening", "to open"] },
  { text: "The {S} of letters exchanged by the two scientists {V} how their friendship shaped their research.", sing: "archive", plural: "archives", verb: ["reveals", "reveal", "revealing", "to reveal"] },
  { text: "Now, the {S} at the edge of the old harbor {V} as a seafood market on weekends.", sing: "warehouse", plural: "warehouses", verb: ["serves", "serve", "serving", "to serve"] },
  { text: "The {S} in the new phone models {V} much longer than in earlier versions.", sing: "battery", plural: "batteries", verb: ["lasts", "last", "lasting", "to last"] },
  { text: "The {S} from the ice cores drilled in Antarctica {V} a record of temperatures stretching back hundreds of thousands of years.", sing: "sample", plural: "samples", verb: ["provides", "provide", "providing", "to provide"] },
  { text: "Today the {S} along the canal, once used by merchants, {V} small cafés and bookshops.", sing: "building", plural: "buildings", verb: ["contains", "contain", "containing", "to contain"] },
  { text: "The {S} in the city's youth orchestra {V} twice a week in the school auditorium.", sing: "violinist", plural: "violinists", verb: ["rehearses", "rehearse", "rehearsing", "to rehearse"] },
  { text: "The {S} for the community garden plots {V} each January.", sing: "application", plural: "applications", verb: ["opens", "open", "opening", "to open"] },
  { text: "The {S} published by the research team {V} a surprising conclusion about sleep.", sing: "report", plural: "reports", verb: ["reaches", "reach", "reaching", "to reach"] },
  { text: "The {S} of hand-painted tiles in the courtyard {V} visitors from around the world.", sing: "mosaic", plural: "mosaics", verb: ["draws", "draw", "drawing", "to draw"] },
  { text: "These days, the {S} of the city's bus routes {V} fewer complaints than in previous years.", sing: "schedule", plural: "schedules", verb: ["receives", "receive", "receiving", "to receive"] },
  { text: "The {S} in the north wing of the hospital {V} views of the bay.", sing: "room", plural: "rooms", verb: ["offers", "offer", "offering", "to offer"] },
  { text: "The {S} of the ancient temple's columns {V} traces of the bright paint that once covered them.", sing: "base", plural: "bases", verb: ["shows", "show", "showing", "to show"] },
  { text: "The {S} designed by the engineering students {V} more weight than any built in previous years.", sing: "bridge", plural: "bridges", verb: ["supports", "support", "supporting", "to support"] },
  { text: "The {S} with the brightest feathers usually {V} the attention of potential mates.", sing: "bird", plural: "birds", verb: ["attracts", "attract", "attracting", "to attract"] },
  { text: "The {S} by the lake, built in the 1800s, {V} open to the public on Sundays.", sing: "cottage", plural: "cottages", verb: ["is", "are", "being", "to be"] },
  { text: "The {S} on the history of local railways {V} dozens of rare photographs.", sing: "book", plural: "books", verb: ["includes", "include", "including", "to include"] },
  { text: "The {S} of soil samples from the farm {V} high levels of nitrogen.", sing: "analysis", plural: "analyses", verb: ["shows", "show", "showing", "to show"] },
  { text: "Today, the {S} among the rocks at low tide {V} crabs, sea stars and small fish.", sing: "pool", plural: "pools", verb: ["holds", "hold", "holding", "to hold"] },
  { text: "The {S} on the wall of the station {V} the arrival time of every train.", sing: "screen", plural: "screens", verb: ["displays", "display", "displaying", "to display"] },
];

/**
 * Pronoun-antecedent agreement. {N} is the only noun in the sentence that
 * the blank's possessive pronoun can refer to; the blank is {P}.
 */
export interface PronounItem {
  text: string;
  sing: string;
  plural: string;
}

export const PRONOUNS: PronounItem[] = [
  { text: "After months of debate, the {N} finally announced {P} decision on the new park.", sing: "council", plural: "councils" },
  { text: "Last spring, the {N} returned to the same nesting site to raise {P} young.", sing: "heron", plural: "herons" },
  { text: "The {N} improved {P} efficiency by replacing old boilers.", sing: "factory", plural: "factories" },
  { text: "To attract readers, the {N} redesigned {P} front page.", sing: "newspaper", plural: "newspapers" },
  { text: "Because of the drought, the {N} lowered {P} water allowance for every household.", sing: "town", plural: "towns" },
  { text: "The {N} donated {P} entire collection of fossils to the university.", sing: "museum", plural: "museums" },
  { text: "During the storm, the {N} lost {P} power for nearly a day.", sing: "hospital", plural: "hospitals" },
  { text: "The {N} changed {P} recipe after customers complained that it was too sweet.", sing: "bakery", plural: "bakeries" },
  { text: "The {N} published {P} findings in a peer-reviewed journal.", sing: "laboratory", plural: "laboratories" },
  { text: "Last autumn, the {N} by the gate shed {P} leaves earlier than usual.", sing: "maple", plural: "maples" },
  { text: "To save money, the {N} merged {P} two smallest branches.", sing: "library", plural: "libraries" },
  { text: "The {N} trained {P} staff to use the new software.", sing: "company", plural: "companies" },
  { text: "Without warning, the {N} changed {P} course and headed north.", sing: "glacier", plural: "glaciers" },
  { text: "The {N} posted {P} schedule for the season online.", sing: "team", plural: "teams" },
  { text: "Over the decade, the {N} doubled {P} enrollment.", sing: "college", plural: "colleges" },
  { text: "The {N} adjusted {P} prices to match those of a new competitor.", sing: "store", plural: "stores" },
  { text: "During the drought, the {N} dug deep into the riverbed to find water for {P} calves.", sing: "elephant", plural: "elephants" },
  { text: "After the flood, the {N} rebuilt {P} main bridge in less than a year.", sing: "village", plural: "villages" },
  { text: "The {N} released {P} annual report on air quality.", sing: "agency", plural: "agencies" },
  { text: "Last night, the {N} in the greenhouse closed {P} petals.", sing: "flower", plural: "flowers" },
  { text: "The {N} expanded {P} menu to include vegetarian dishes.", sing: "restaurant", plural: "restaurants" },
  { text: "The {N} moved {P} headquarters to a smaller building.", sing: "charity", plural: "charities" },
  { text: "Last winter, the {N} migrated south with {P} calves.", sing: "whale", plural: "whales" },
  { text: "The {N} raised {P} ticket prices for the first time in ten years.", sing: "theater", plural: "theaters" },
];

/**
 * Verb tense. Each sentence has an unambiguous time cue; {V} takes one of
 * four forms, exactly one of which fits the cue.
 */
export interface TenseItem {
  text: string;
  /** [correct for the cue, three forms that conflict with it]. */
  forms: [string, string, string, string];
  cue: "past" | "future" | "present-perfect";
}

export const TENSES: TenseItem[] = [
  { text: "In 1869, workers {V} the final spike that completed the first railroad across the United States.", forms: ["drove", "drive", "will drive", "have driven"], cue: "past" },
  { text: "Next summer, the observatory {V} its new telescope to the public for the first time.", forms: ["will open", "opened", "has opened", "had opened"], cue: "future" },
  { text: "Since 2010, the city {V} more than two hundred kilometers of bike lanes.", forms: ["has built", "built", "will build", "builds"], cue: "present-perfect" },
  { text: "In the twelfth century, scholars in the city {V} dozens of works from Arabic into Latin.", forms: ["translated", "translate", "will translate", "have translated"], cue: "past" },
  { text: "By the end of next year, the team {V} its search for the shipwreck.", forms: ["will have finished", "finished", "has finished", "finishes"], cue: "future" },
  { text: "Since 2015, the number of electric buses in the region {V} sharply.", forms: ["has risen", "rose", "will rise", "rises"], cue: "present-perfect" },
  { text: "Two years ago, the museum {V} a rare manuscript from a private collector.", forms: ["acquired", "acquires", "will acquire", "has acquired"], cue: "past" },
  { text: "Tomorrow morning, the delegates {V} the final version of the agreement.", forms: ["will sign", "signed", "have signed", "had signed"], cue: "future" },
  { text: "Since its founding, the orchestra {V} only music by living composers.", forms: ["has performed", "performed", "will perform", "performs"], cue: "present-perfect" },
  { text: "In 1903, the brothers {V} the first powered airplane flight near Kitty Hawk.", forms: ["made", "make", "will make", "have made"], cue: "past" },
  { text: "Later this month, the council {V} whether to extend the program.", forms: ["will decide", "decided", "has decided", "had decided"], cue: "future" },
  { text: "So far this season, the farm {V} twice as many apples as last year.", forms: ["has harvested", "harvested", "will harvest", "had harvested"], cue: "present-perfect" },
  { text: "During the last ice age, glaciers {V} much of northern Europe.", forms: ["covered", "cover", "will cover", "have covered"], cue: "past" },
  { text: "Next spring, the students {V} their research at a national conference.", forms: ["will present", "presented", "have presented", "had presented"], cue: "future" },
  { text: "Since the bridge opened, traffic on the old ferry route {V} by half.", forms: ["has fallen", "fell", "will fall", "falls"], cue: "present-perfect" },
  { text: "In 1962, the author {V} her first novel under a different name.", forms: ["published", "publishes", "will publish", "has published"], cue: "past" },
  { text: "Within the next five years, engineers {V} the aging tunnel.", forms: ["will replace", "replaced", "have replaced", "had replaced"], cue: "future" },
  { text: "Since 2021, the clinic {V} its waiting times considerably.", forms: ["has reduced", "reduced", "will reduce", "reduces"], cue: "present-perfect" },
  { text: "Last week, a storm {V} several old trees in the park.", forms: ["uprooted", "uproots", "will uproot", "has uprooted"], cue: "past" },
  { text: "Next year, the festival {V} its fiftieth anniversary.", forms: ["will celebrate", "celebrated", "has celebrated", "had celebrated"], cue: "future" },
  { text: "Since the policy began, the number of reported accidents {V} steadily.", forms: ["has declined", "declined", "will decline", "declines"], cue: "present-perfect" },
  { text: "In ancient Rome, engineers {V} aqueducts that carried water over long distances.", forms: ["built", "build", "will build", "have built"], cue: "past" },
  { text: "At its next meeting, the board {V} a new director.", forms: ["will appoint", "appointed", "has appointed", "had appointed"], cue: "future" },
  { text: "Since joining the league, the club {V} every home game.", forms: ["has won", "won", "will win", "wins"], cue: "present-perfect" },
];

/**
 * Possessives. {X} is a noun in possessive position; the determiner before
 * it fixes its number. [singular possessive, plural possessive, plain plural,
 * plural with misplaced apostrophe].
 */
export interface PossessiveItem {
  text: string;
  number: "sing" | "plural";
  forms: [string, string, string, string];
}

export const POSSESSIVES: PossessiveItem[] = [
  { text: "All three {X} findings pointed to the same cause.", number: "plural", forms: ["study's", "studies'", "studies", "studie's"] },
  { text: "The {X} roof was replaced after the storm.", number: "sing", forms: ["church's", "churches'", "churches", "churche's"] },
  { text: "Both {X} coaches praised the referees after the game.", number: "plural", forms: ["team's", "teams'", "teams", "team's'"] },
  { text: "The {X} tail feathers can grow longer than its body.", number: "sing", forms: ["bird's", "birds'", "birds", "birds's"] },
  { text: "Several {X} owners met to discuss rising rents.", number: "plural", forms: ["shop's", "shops'", "shops", "shop'es"] },
  { text: "The {X} final chapter surprised most readers.", number: "sing", forms: ["novel's", "novels'", "novels", "novels's"] },
  { text: "The two {X} populations have grown since the reserve was created.", number: "plural", forms: ["species's", "species'", "specie's", "specieses"] },
  { text: "The {X} main entrance faces the river.", number: "sing", forms: ["museum's", "museums'", "museums", "museum'"] },
  { text: "Many {X} parents attended the awards ceremony.", number: "plural", forms: ["student's", "students'", "students", "students's"] },
  { text: "The {X} wings can beat up to eighty times per second.", number: "sing", forms: ["hummingbird's", "hummingbirds'", "hummingbirds", "hummingbirds's"] },
  { text: "The four {X} votes were counted twice.", number: "plural", forms: ["district's", "districts'", "districts", "district'"] },
  { text: "The {X} youngest member is only fourteen.", number: "sing", forms: ["choir's", "choirs'", "choirs", "choirs's"] },
  { text: "Both {X} engines failed shortly after takeoff.", number: "plural", forms: ["plane's", "planes'", "planes", "plane'es"] },
  { text: "The {X} most famous work hangs in a small gallery in Lisbon.", number: "sing", forms: ["painter's", "painters'", "painters", "painters's"] },
  { text: "Several {X} harvests were damaged by early frost.", number: "plural", forms: ["farm's", "farms'", "farms", "farm'"] },
  { text: "The {X} central claim is supported by decades of data.", number: "sing", forms: ["article's", "articles'", "articles", "articles's"] },
];
