/**
 * Curated, topic-specific editorial insights for the 30 featured answer pages.
 * Every claim is verified against src/data/prompts/<slug>.json (Nov 2025–Oct 2026
 * English Wikipedia / Wiktionary pageviews) to differentiate each featured page
 * beyond shared template copy.
 */

export interface AnswerInsight {
  /** Short, topic-specific section heading (not generic boilerplate). */
  heading: string;
  /** 2–3 sentences explaining why the rarest picks sit at the top and what traps players hit. */
  summary: string;
  /** One concrete playing tip grounded in this prompt's actual accepted list. */
  strategy: string;
}

export const ANSWER_INSIGHTS: Readonly<Record<string, AnswerInsight>> = {
  'great-ape-species': {
    heading: 'Why Tapanuli orangutan leads this 8-species list',
    summary:
      'Only eight living great ape species exist, so the gap between rarest and most common is a relatively tight 23x: Tapanuli orangutan (82,421 views) was formally described as a distinct species in 2017 and draws far fewer readers than Human (1,894,948) or Bonobo (538,268). All three orangutan species and both gorillas sit in the rarer half, while Chimpanzee, Bonobo, and Human anchor the common end.',
    strategy:
      'Skip subspecies names if you are hunting for a separate row: Cross River gorilla and mountain gorilla fold into Western gorilla and Eastern gorilla rather than scoring as independent entries.',
  },
  'ape-species': {
    heading: 'How extinct fossils stretch this broader ape list',
    summary:
      'Unlike the eight living great apes, this 33-entry taxonomic set includes gibbons and extinct fossil hominoids, creating a 13,802x spread from Lufengpithecus hudienensis (39 views) up to Bonobo (538,268). Fossil genera such as Ankarapithecus meteai and Ugandapithecus major dominate the Legendary tier because their Wikipedia articles are read almost exclusively by paleoanthropology students.',
    strategy:
      'If fossil species names are hard to recall under a 25-second clock, lesser-known gibbon species still beat every living great ape on this broader list.',
  },
  'countries-in-africa': {
    heading: 'Small nations and unexpected traffic spikes in Africa',
    summary:
      'Across all 54 African countries, the spread from Togo (602,278 views) to Cape Verde (8,309,346) is only 14x—one of the tightest ranges among continent prompts. Small West and Southern African states such as Togo, São Tomé and Príncipe, and Malawi cluster at the rare end, whereas countries with recent global news or travel surges sit much higher in pageviews than their population alone would suggest.',
    strategy:
      'Avoid mega-economies and major tourist hubs like Morocco, Egypt, South Africa, and Nigeria; smaller island or coastal nations like São Tomé and Príncipe and Togo consistently score higher.',
  },
  'countries-in-north-america': {
    heading: 'Why Caribbean microstates dominate North American rarity',
    summary:
      'All 23 sovereign states in North America are accepted, spanning a 26x pageview range from Antigua and Barbuda (525,148 views) to the United States (13,453,739) and Canada (4,232,345). Eastern Caribbean island states—especially Antigua and Barbuda, Saint Vincent and the Grenadines, and Saint Kitts and Nevis—fill the top rarity tiers while mainland nations stay near the common end.',
    strategy:
      'When a North America prompt appears, think immediately of Lesser Antilles island states rather than Mexico, Canada, or Central American capitals.',
  },
  'countries-in-europe': {
    heading: 'Official constitutional names vs everyday European countries',
    summary:
      'This 49-entry European set spans a 13x range from Danish Realm (500,835 views) and Kingdom of the Netherlands (668,926) to Russia (3,915,588) and the United Kingdom (6,387,803). Because Wikidata records formal sovereign entities alongside microstates like San Marino (1,060,121), constitutional titles and microstates sit at the rarest end.',
    strategy:
      'Microstates such as San Marino, Liechtenstein, and Andorra are reliable high-tier plays when you want to avoid the high-traffic Western European powers.',
  },
  'countries-in-asia': {
    heading: 'Why Asia has the narrowest country pageview spread',
    summary:
      'Among all 48 Asian countries, the gap between the rarest entry—Timor-Leste (998,582 views)—and the most viewed—Iran (8,269,134) and India (5,948,855)—is just 8x. Nearly every Asian nation receives over a million annual English Wikipedia views, so even small differences in international news coverage separate Legendary from Familiar.',
    strategy:
      'Target smaller Southeast and Central Asian states such as Timor-Leste, Tajikistan, and Laos instead of East or South Asian giants.',
  },
  'african-capitals': {
    heading: 'Administrative capitals and dual-capital traps in Africa',
    summary:
      'With 57 accepted capitals (including nations with separate legislative, judicial, or royal seats), views span 19x from Lobamba (38,547 views) to Cape Town (732,901) and Kinshasa (680,048). Eswatini’s legislative seat Lobamba and Burundi’s political capital Gitega (62,491) score far rarer than older or larger commercial hubs.',
    strategy:
      'Countries that moved their capitals or split government seats—such as Gitega (Burundi), Lobamba (Eswatini), and Dodoma (Tanzania)—are classic high-value picks.',
  },
  'asian-capitals': {
    heading: 'Long official names and lesser-known capitals in Asia',
    summary:
      'Across 51 Asian capitals, pageviews stretch 33x from Sri Jayawardenepura Kotte (112,880 views) to Singapore (3,673,202) and Tokyo (1,529,771). Administrative capitals that are overshadowed by a country’s commercial metropolis—like Sri Jayawardenepura Kotte in Sri Lanka—or microstate capitals like Dili and Bandar Seri Begawan sit at the top.',
    strategy:
      'Think of countries where the official capital is not the most famous city: Sri Jayawardenepura Kotte (not Colombo), Naypyidaw (not Yangon), and Astana.',
  },
  'unesco-sites-in-the-us': {
    heading: 'Why formal UNESCO inscriptions beat famous national parks',
    summary:
      'The 29 U.S. World Heritage listings span a huge 3,444x gap because Wikipedia traffic concentrates on iconic landmarks like the Statue of Liberty (1,315,465 views) and Yellowstone National Park (674,160), while multi-property UNESCO inscriptions such as Monticello and the University of Virginia (382) or 20th-Century Architecture of Frank Lloyd Wright (1,066) have niche combined articles.',
    strategy:
      'Skip famous national parks like Grand Canyon and Yellowstone; compound architectural or historic-district UNESCO listings score at the top of the rarity ladder.',
  },
  'chemical-elements': {
    heading: 'Synthetic superheavy elements vs everyday metals',
    summary:
      'All 118 elements of the periodic table are ranked across a 20x spread, from Bohrium (40,220 views), Mendelevium (42,374), and Dubnium (42,389) up to Mercury (590,319) and Gold (823,349). Elements with atomic numbers above 100 that exist only for fractions of a second in particle accelerators sit tightly clustered in the Legendary and Epic tiers.',
    strategy:
      'Reach into row 7 of the periodic table—transactinides like Bohrium, Dubnium, Meitnerium, and Darmstadtium—rather than noble gases or common metals.',
  },
  hormones: {
    heading: 'Niche medical synonyms vs household sleep and growth hormones',
    summary:
      'This 34-entry endocrinology list spans a dramatic 17,031x gap from Luteal Hormone (13 views) and Cannabinoid receptor modulator (77) up to Melatonin (221,398) and Growth hormone (211,161). Everyday supplements and headline hormones attract hundreds of thousands of readers, while specialized pharmacological and biochemical entries sit in the hundreds or tens.',
    strategy:
      'Bypass consumer-wellness hormones like melatonin, cortisol, dopamine, and insulin; aim for specific pituitary, gut, or synthetic hormone names.',
  },
  'mlb-teams': {
    heading: 'Why MLB has the flattest rarity curve in sports',
    summary:
      'All 30 Major League Baseball franchises are widely followed, producing just a 5x spread between the Arizona Diamondbacks (255,082 views), Kansas City Royals (260,525), and Colorado Rockies (275,802) versus the Los Angeles Dodgers (1,318,348) and New York Yankees (984,286). Even the rarest MLB club still logs more than a quarter-million annual views.',
    strategy:
      'Small-market and newer expansion franchises (Diamondbacks, Royals, Rockies, Marlins) consistently outscore coastal big-market clubs like the Dodgers, Yankees, and Red Sox.',
  },
  'champions-league-winners': {
    heading: 'Historic European Cup champions vs modern superclubs',
    summary:
      'Only 24 clubs have ever won the UEFA Champions League or European Cup, with a 15x spread from FCSB (287,463 views), Hamburger SV (421,492), and Red Star Belgrade (449,109) up to Real Madrid CF (4,401,222) and Manchester United F.C. (4,191,352). Single-title winners from the 1970s–1990s sit far above perennial modern contenders.',
    strategy:
      'Name one-time European Cup winners from Eastern Europe or earlier eras—FCSB (Steaua Bucharest), Red Star Belgrade, Hamburger SV, or Nottingham Forest—instead of Spain or England’s biggest clubs.',
  },
  'f1-constructors-champions': {
    heading: 'Defunct 1950s–1960s constructors vs modern F1 giants',
    summary:
      'Just 15 constructors have ever won the Formula 1 World Constructors’ Championship, spanning 34x from Equipe Matra Sports (21,898 views) and Vanwall (24,709) to McLaren (752,402) and Red Bull Racing (710,160). Early British and French title winners that left the grid decades ago hold the entire top half of the rarity scale.',
    strategy:
      'Skip current grid leaders like Ferrari, Mercedes, Red Bull, and McLaren; defunct one-title champions such as Matra, Vanwall, BRM, and Cooper carry the highest points.',
  },
  'disney-animated-films': {
    heading: 'Archival Disney shorts vs modern theatrical blockbusters',
    summary:
      'This 96-title Walt Disney Animation Studios catalog spans a 4,946x gap because it includes classic studio shorts like Contrary Condor (1,385 views), Let’s Stick Together (1,470), and The Flying Squirrel (1,542) alongside recent box-office hits Zootopia 2 (6,850,274) and Zootopia (1,814,392).',
    strategy:
      'If you cannot recall an archival 1940s–1950s Disney short, mid-century package features and lesser-known 2000s theatrical releases still score well above Princess-era blockbusters.',
  },
  'ghibli-films': {
    heading: 'Museum shorts and TV commercials vs Miyazaki classics',
    summary:
      'Studio Ghibli’s 38 accepted titles span 463x from Ghibli Museum shorts such as A Sumo Wrestler’s Tail (2,227 views), Nandarō (2,711), and Koro’s Big Day Out (3,225) up to Spirited Away (1,030,543) and Grave of the Fireflies (927,793). Because museum-exclusive shorts are rarely screened outside Tokyo, their Wikipedia articles get a fraction of the traffic of theatrical features.',
    strategy:
      'Look past Spirited Away, Totoro, and Howl’s Moving Castle—non-Miyazaki features and Ghibli Museum shorts sit at the rarest tiers.',
  },
  'james-bond-films': {
    heading: 'The 1954 TV Casino Royale outlier in the Bond canon',
    summary:
      'Across 28 James Bond screen adaptations, the 1954 CBS television episode Casino Royale (Climax!) draws only 38,254 views—nearly 10x fewer than the rarest theatrical Eon feature, Moonraker (366,339), and 54x below No Time to Die (2,047,299). Among theatrical entries, Roger Moore-era films tend to score rarer than Daniel Craig’s modern run.',
    strategy:
      'For a theatrical pick that is easy to spell under pressure, Roger Moore entries like Moonraker and The Man with the Golden Gun outscore every Craig-era film.',
  },
  'mcu-characters': {
    heading: 'Supporting mentors vs headline Avengers in the MCU',
    summary:
      'This 36-character Marvel Cinematic Universe roster spans 39x from Ho Yinsen (16,502 views)—the doctor who helps Tony Stark build the first Iron Man suit—and Sif (32,780) up to Sentry (646,916) and Captain America (553,649). Characters tied to recent theatrical releases spike in pageviews while Phase 1 supporting roles stay quiet.',
    strategy:
      'Think of memorable Phase 1–2 supporting characters such as Ho Yinsen, Sif, or Maria Rambeau rather than characters currently headlining new films.',
  },
  'stranger-things-characters': {
    heading: 'Why 110 of 122 Stranger Things characters are unranked',
    summary:
      'Only 12 of the 122 accepted Stranger Things characters have standalone English Wikipedia character articles—spanning 50x from Ted Wheeler (31,966 views) to Vecna (1,611,977) and Eleven (759,805). The remaining 110 accepted names redirect to the main character list on Wikipedia, so they count as valid Uncommon answers without a pageview rank.',
    strategy:
      'To hit Legendary on this prompt, pick a character who has a dedicated Wikipedia page but low search volume—Ted Wheeler leads the ranked table—rather than a minor character with no standalone article.',
  },
  'best-actor-winners': {
    heading: 'Early Hollywood Oscar winners vs modern A-list stars',
    summary:
      'Across 87 Academy Award for Best Actor winners, pageviews stretch 112x from early sound-era winners Warner Baxter (49,004 views), George Arliss (57,975), and Paul Lukas (63,586) up to Robert Duvall (5,508,284) and Leonardo DiCaprio (4,745,597). Winners from the 1929–1945 ceremonies sit overwhelmingly in the Legendary and Epic tiers.',
    strategy:
      'Go back to the first two decades of the Oscars (1929–1945)—names like Warner Baxter, George Arliss, Paul Lukas, and Emil Jannings easily beat modern Best Actor winners.',
  },
  'grammy-record-of-the-year': {
    heading: 'Why engineers and producers outscore pop superstars',
    summary:
      'Because Grammy Record of the Year credits mastering engineers, mixers, and producers alongside lead performers, this 49-entry list spans 3,389x from Hans Graf (4,800 views), Mark Rankin (4,940), and Mike Bozzi (9,194) up to Michael Jackson (16,266,768) and Miley Cyrus (3,414,196). Behind-the-scenes studio credits occupy the entire rare end.',
    strategy:
      'Skip household pop headliners; studio engineers, mixers, and classical conductors credited on winning records dominate the high-scoring tiers.',
  },
  'queen-songs': {
    heading: 'Late-era Queen deep cuts vs stadium anthems',
    summary:
      'Across 38 Queen songs, pageviews span 93x from Say It’s Not True (2,267 views), Let Me in Your Heart Again (5,709), and I Can’t Live with You (7,902) up to Another One Bites the Dust (211,675) and The Show Must Go On (109,028). Post-1990 releases, bonus tracks, and Innuendo-era album singles sit far rarer than 1970s–1980s radio staples.',
    strategy:
      'Avoid greatest-hits stadium anthems; late-career singles from Innuendo and posthumous releases like Say It’s Not True deliver top rarity scores.',
  },
  'italian-dishes': {
    heading: 'Regional Italian specialties vs global pasta classics',
    summary:
      'This 64-dish Italian list (63 ranked, 1 unranked) spans 6,772x from regional preparations like Pumpkin flower fritter (70 views), Pizzarello (322), and Ciambella romagnola (862) up to Polenta (474,066) and Carbonara (356,454). Dishes tied to a single province or holiday tradition attract far fewer English Wikipedia readers than international restaurant staples.',
    strategy:
      'Skip menu staples like carbonara, lasagna, risotto, and tiramisu; regional pastries and vegetable fritters sit at the top of the table.',
  },
  'american-dishes': {
    heading: 'Regional American salads and diner curiosities vs fast-food icons',
    summary:
      'Across 51 American dishes, pageviews stretch 411x from Wild rice salad (1,409 views), South American (1,696), and Evil jungle prince (2,042) up to Hamburger (579,612) and Hot dog (474,869). Mid-century regional specialties and local restaurant inventions sit orders of magnitude rarer than nationwide barbecue and fast-food staples.',
    strategy:
      'Steer clear of iconic ballpark and backyard foods like hamburgers and hot dogs; regional Midwest or West Coast dishes score much higher.',
  },
  'english-interjections': {
    heading: 'Archaic English exclamations measured via Wiktionary',
    summary:
      'Unlike Wikipedia-scored prompts, this 346-word set is ranked by English Wiktionary pageviews—spanning 4,986x from archaic exclamations like rockaby (21 views), jiggers (80), and fiddlededee (110) up to everyday conversational words like what (104,701) and hmm (79,805).',
    strategy:
      'Skip modern texting filler like hmm, wow, or oops; old-fashioned literary or dialect exclamations such as fiddlededee, jiggers, and gadzooks score near the top.',
  },
  'holy-roman-emperors': {
    heading: 'Early medieval claimants vs Charlemagne and Charles V',
    summary:
      'Across 40 Holy Roman Emperors, pageviews span 204x from ninth- and tenth-century Italian claimants like Lambert of Italy (8,358 views) and Louis the Blind (34,394) up to Charlemagne (1,702,306) and Charles V (1,039,785). Brief Carolingian-era reigns draw a fraction of the readership of Habsburg and Hohenstaufen monarchs.',
    strategy:
      'Avoid headline emperors like Charlemagne, Frederick Barbarossa, and Charles V; short-reigning 9th- and 10th-century emperors sit in the rarest tiers.',
  },
  'world-wonders': {
    heading: 'New7Wonders of Nature vs ancient and architectural icons',
    summary:
      'This 21-entry wonders set combines architectural monuments with natural wonders, creating a 104x spread from Jeju Volcanic Island and Lava Tubes (13,851 views) and Puerto Princesa Subterranean River National Park (29,665) up to the Taj Mahal (1,437,546) and Great Wall of China (1,296,943).',
    strategy:
      'Natural wonders with full official park names—like Jeju Volcanic Island and Lava Tubes or Puerto Princesa Subterranean River National Park—consistently outscore famous man-made monuments.',
  },
  'australian-prime-ministers': {
    heading: 'Early Federation prime ministers vs modern leaders',
    summary:
      'All 31 Australian Prime Ministers span a 61x range from early 20th-century leaders Joseph Cook (18,402 views), James Scullin (20,455), and George Reid (20,701) up to sitting PM Anthony Albanese (1,127,963) and famously disappeared PM Harold Holt (328,986).',
    strategy:
      'Skip recent officeholders and famous mysteries like Harold Holt; short-term pre-WWII leaders (Joseph Cook, George Reid, James Scullin) lead the rarity table.',
  },
  'canadian-prime-ministers': {
    heading: '1890s Victorian prime ministers vs current Canadian leaders',
    summary:
      'Across 24 Canadian Prime Ministers, pageviews stretch 115x from brief 1890s officeholders Mackenzie Bowell (23,678 views) and John Sparrow David Thompson (26,095) up to Mark Carney (2,725,096) and Justin Trudeau (2,657,290). Four consecutive short-serving Conservative PMs in the 1890s occupy the rarest spots.',
    strategy:
      'Target the rapid-turnover 1890s leaders—Mackenzie Bowell, John Thompson, Charles Tupper, and John Abbott—rather than 21st-century prime ministers.',
  },
  'english-monarchs': {
    heading: 'Short-reigning Anglo-Saxon kings vs Tudor icons',
    summary:
      'Across 47 English monarchs, pageviews span 25x from late Anglo-Saxon rulers Harold Harefoot (144,843 views), Eadwig (186,892), and Eadred (193,422) up to Henry VIII (3,581,758) and Elizabeth I (2,981,249). Pre-1066 monarchs with brief reigns sit consistently at the rare end while Tudors and modern royals dominate the common end.',
    strategy:
      'Look before the Norman Conquest of 1066: short-reigning 10th- and 11th-century kings like Harold Harefoot, Eadwig, and Eadred outscore every Tudor, Stuart, and Hanoverian monarch.',
  },
};
