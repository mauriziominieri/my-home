import React from 'react';
import { normalizeGroceryText } from '../utils/grocerySmartSearch';

export type GroceryArtKey =
  | 'apple'
  | 'banana'
  | 'orange'
  | 'lemon'
  | 'strawberry'
  | 'cherry'
  | 'grape'
  | 'peach'
  | 'melon'
  | 'kiwi'
  | 'pineapple'
  | 'pear'
  | 'avocado'
  | 'tomato'
  | 'carrot'
  | 'spinach'
  | 'greens'
  | 'zucchini'
  | 'eggplant'
  | 'pepper'
  | 'broccoli'
  | 'pumpkin'
  | 'potato'
  | 'onion'
  | 'garlic'
  | 'mushroom'
  | 'olive'
  | 'legumes'
  | 'milk'
  | 'eggs'
  | 'ricotta'
  | 'mozzarella'
  | 'cream'
  | 'cheese'
  | 'yogurt'
  | 'butter'
  | 'tortelloni'
  | 'gnocchi'
  | 'pasta'
  | 'rice'
  | 'piadina'
  | 'pizza'
  | 'bread'
  | 'chips'
  | 'cracker'
  | 'sugar'
  | 'flour'
  | 'cookie_abbracci'
  | 'cookie_gocciole'
  | 'cookie_pandistelle'
  | 'cookie_macine'
  | 'cookie_ritornelli'
  | 'cookie_oro'
  | 'cookie_sandwich'
  | 'cookie'
  | 'rusk'
  | 'wafer'
  | 'savoiardi'
  | 'croissant'
  | 'cereal'
  | 'chocolate'
  | 'spread'
  | 'jam'
  | 'honey'
  | 'coffee'
  | 'tea'
  | 'poultry'
  | 'cured_meat'
  | 'sausage'
  | 'meat'
  | 'shrimp'
  | 'canned'
  | 'fish'
  | 'salt'
  | 'oil'
  | 'vinegar'
  | 'tomato_sauce'
  | 'sauce'
  | 'nuts'
  | 'water'
  | 'beer'
  | 'wine'
  | 'soda'
  | 'juice'
  | 'ice_cream'
  | 'frozen'
  | 'paper'
  | 'tape'
  | 'glue'
  | 'battery'
  | 'bulb'
  | 'tools'
  | 'spray'
  | 'socks'
  | 'hygiene'
  | 'sponge'
  | 'trash_bag'
  | 'cleaning'
  | 'whole_grain'
  | 'pantry';

interface GroceryProductArtProps {
  name: string;
  category?: string;
  notes?: string;
  className?: string;
  muted?: boolean;
  tempDashed?: boolean;
}

const KEYWORD_TO_ART: Array<{ pattern: RegExp; key: GroceryArtKey }> = [
  // DIY, tape, hardware & household overrides first (e.g. "scotch carta" must match tape before paper)
  {
    pattern: /\bpanna\s+(?:spray|montata|fresca|da\s+cucina)\b/,
    key: 'cream',
  },
  {
    pattern: /\b(calzin[io]?|calz[ae]|collant|fantasmin[io]|intimo|mutand\w*|boxer|canottier\w*|magliett\w*|t-?shirt)\b/,
    key: 'socks',
  },
  {
    pattern: /\b(spray|bombolett[ae]?|wd\s*-?40|svitol|lubrificant\w*|sbloccant\w*|insetticida)\b/,
    key: 'spray',
  },
  {
    pattern: /\b(scotch(?:\s+\w+)*|nastro(?:\s+(?:adesivo|carta|isolante|americano|pacchi|biadesivo))?|biadesivo|carta\s+gommata|mascheratura)\b/,
    key: 'tape',
  },
  {
    pattern: /\b(colla(?:\s+(?:stick|vinilica|a\s+caldo|rapida))?|supercolla|attack|vinavil|silicone|stucco)\b/,
    key: 'glue',
  },
  {
    pattern: /\b(pil[ae]|batteri[ae](?:\s+(?:aa|aaa|stilo|ministilo|bottone|9v))?|stilo|ministilo)\b/,
    key: 'battery',
  },
  {
    pattern: /\b(lampadin\w*|farett[io]|tubo\s+led)\b/,
    key: 'bulb',
  },
  {
    pattern: /\b(vit[ei]|chiod[io]|tassell[io]|cacciavit\w*|martell\w*|forbic[ei]|taglierin\w*|fascett[ae]|lucchett\w*)\b/,
    key: 'tools',
  },
  {
    pattern: /\b(carta\s+(?:igienica|da\s+forno|forno|assorbente|casa)|scottex|rotolon[ie]?|tovagliol[io]?|fazzolett[io]?|pellicol[ae]?|alluminio|stagnola)\b/,
    key: 'paper',
  },
  {
    pattern: /\b(sacch[io]|sacchett[io]|spazzatur[ae]|immondizi[ae]|patum[ei])\b/,
    key: 'trash_bag',
  },
  {
    pattern: /\b(spugn[ae]?|pagliett[ae]?|panno\s+microfibra)\b/,
    key: 'sponge',
  },
  {
    pattern: /\b(detersiv\w*|candeggina|varechina|amuchina|ammorbidente|sgrassatore|lavastoviglie|lavapiatti|brillantante|anticalcare|disinfettante|lysoform|viakal|svelto|finish|pril|dixan|dash|pastigli\w*|capsul\w*\s+(?:lavatrice|lavastoviglie))\b/,
    key: 'cleaning',
  },
  {
    pattern: /\b(sapon\w*|shampoo|balsamo|bagnoschiuma|bagnodoccia|docciaschiuma|dentifricio|spazzolin\w*|collutorio|filo\s+interdentale|deodorante|assorbent\w*|salviette|dischetti|cotone|crema\s+(?:corpo|viso|mani|solare)|latte\s+detergente|acqua\s+(?:micellare|ossigenata|di\s+rose)|rasoi[io]?|lamett\w*)\b/,
    key: 'hygiene',
  },

  // Sweet spreads, jams, honey, frozen & biscuits
  {
    pattern: /\b(nutella|crema\s+spalmabile(?:\s+(?:di\s+)?nocciole|\s+al\s+cacao)?|burro\s+(?:di|d)\s*arachid[ie]|pan\s+di\s+stelle\s+crema)\b/,
    key: 'spread',
  },
  {
    pattern: /\b(marmellat[ae]?|confettur[ae]?)\b/,
    key: 'jam',
  },
  {
    pattern: /\b(miele|sciropp[io]?)\b/,
    key: 'honey',
  },
  {
    pattern: /\b(cornetto(?:\s+(?:algida|gelato))?|gelat[io]?|ghiacciol[io]?|coppett[ae]|magnum|cucciolone)\b/,
    key: 'ice_cream',
  },
  {
    pattern: /\b(surgelat\w*|sofficin[io]?|minestrone|ghiaccio)\b/,
    key: 'frozen',
  },
  { pattern: /\b(abbracc\w*)\b/, key: 'cookie_abbracci' },
  { pattern: /\b(gocciol\w*)\b/, key: 'cookie_gocciole' },
  { pattern: /\b(pan\s+di\s+stelle)\b/, key: 'cookie_pandistelle' },
  { pattern: /\b(macin[ae])\b/, key: 'cookie_macine' },
  { pattern: /\b(ritornell[io])\b/, key: 'cookie_ritornelli' },
  { pattern: /\b(fett[ae]\s+biscottat[ae]|biscottat[ae])\b/, key: 'rusk' },
  { pattern: /\b(wafer\w*|loacker)\b/, key: 'wafer' },
  { pattern: /\b(savoiard[io]|pavesin[io])\b/, key: 'savoiardi' },
  { pattern: /\b(baiocch[io]|ringo|grisb[iì]|oreo|togo)\b/, key: 'cookie_sandwich' },
  {
    pattern: /\b(oro\s+saiwa|petit|novellin[io]|digestive|campagnol[ae]|tarallucc[io]|gallett[io]|misura|spicchi\s+di\s+sole|nascondin[io])\b/,
    key: 'cookie_oro',
  },
  {
    pattern: /\b(biscott\w*|frollin[io]|cookies?)\b/,
    key: 'cookie',
  },
  { pattern: /\b(cioccolat\w*|cacao|giandui\w*|ovett\w*|kinder)\b/, key: 'chocolate' },

  // Condiments & Sauces (before raw fruit/veg so "aceto di mele" or "passata di pomodoro" get bottles/jars)
  {
    pattern: /\b(aceto(?:\s+balsamico|\s+di\s+\w+)?|glassa(?:\s+balsamica)?)\b/,
    key: 'vinegar',
  },
  {
    pattern: /\b(olio(?:\s+(?:di|d|evo)\s*\w+)*)\b/,
    key: 'oil',
  },
  {
    pattern: /\b(passat[ae]|pelat[io]|polpa(?:\s+di\s+pomodoro)?|concentrato|sugo|sughi|ragu|ketchup|salsa\s+di\s+pomodoro|barbecue)\b/,
    key: 'tomato_sauce',
  },

  // Dairy & Eggs (ricotta, mozzarella & cream before milk so "fior di latte" / "fiocchi di latte" never match milk carton)
  { pattern: /\b(uov[ao]|albume)\b/, key: 'eggs' },
  { pattern: /\b(ricott\w*|fiocchi\s+di\s+latte|fior\s+di\s+ricotta)\b/, key: 'ricotta' },
  { pattern: /\b(mozzarell\w*|burrat[ae]|stracciatell[ae]|fiordilatte|fior\s+di\s+latte|primo\s+sale|tomino)\b/, key: 'mozzarella' },
  { pattern: /\b(panna(?:\s+(?:da\s+cucina|fresca|montata|vegetale))?|besciamell[ae])\b/, key: 'cream' },
  { pattern: /\b(yogurt|kefir|budin[io]|dessert)\b/, key: 'yogurt' },
  { pattern: /\b(burro|margarin[ae])\b/, key: 'butter' },
  {
    pattern: /\b(formagg\w*|parmigian\w*|grana|pecorin\w*|provol\w*|scamorz\w*|sottilett\w*|brie|feta|gorgonzol\w*|asiago|emmental|fontin[ae]|mascarpon\w*|philadelphia|stracchino|crescenza|robiol\w*|spalmabile|caciott[ae]|taleggio|cheddar|edamer)\b/,
    key: 'cheese',
  },
  {
    pattern: /\b(latte(?:\s+(?:di|d)\s*\w+)*|bevanda\s+vegetale)\b/,
    key: 'milk',
  },

  // Baking, Coffee, Tea, Canned & Juice
  { pattern: /\b(zuccher\w*|dolcificante|stevia|fruttosio)\b/, key: 'sugar' },
  {
    pattern: /\b(farina(?:\s+(?:di|d)\s*\w+)*|semola|amido|maizena|lievito|polenta|vanillina)\b/,
    key: 'flour',
  },
  {
    pattern: /\b(tonno(?:\s+in\s+scatola)?|sgombro|acciug\w*|alici|sardin\w*|simmenthal|carne\s+in\s+scatola)\b/,
    key: 'canned',
  },
  {
    pattern: /\b(succo|succhi|spremut[ae]|nettare)\b/,
    key: 'juice',
  },
  {
    pattern: /\b(the|te|tea|camomill[ae]|tisan[ae]|infus[io]|matcha)\b/,
    key: 'tea',
  },
  { pattern: /\b(caffe|espresso|cappuccino|decaffeinat\w*|orzo\s+solubile|ciald\w*|capsul\w*)\b/, key: 'coffee' },

  // Specific fruits
  { pattern: /\b(mel[ae]|renett[ae]?|fuji|golden|stark|melinda)\b/, key: 'apple' },
  { pattern: /\b(banan[ae])\b/, key: 'banana' },
  { pattern: /\b(limon[ei]|lime|cedro)\b/, key: 'lemon' },
  { pattern: /\b(aranci[ae]|mandarin[io]|mandaranc\w*|clementin[ae]|pompelm[io])\b/, key: 'orange' },
  { pattern: /\b(ciliegi[ae]|amaren[ae]|visciol[ae])\b/, key: 'cherry' },
  { pattern: /\b(fragol\w*|lampon\w*|mirtill\w*|frutti\s+di\s+bosco|ribes|mor[ae])\b/, key: 'strawberry' },
  { pattern: /\b(uva|uvetta)\b/, key: 'grape' },
  { pattern: /\b(pesc[ae]|pesche|nettarin[ae]|albicocc\w*|susin[ae]|prugn[ae]|mang[ho]|papaya)\b/, key: 'peach' },
  { pattern: /\b(melon[ei]|anguri[ae]|cocomer[io]|cantalupo)\b/, key: 'melon' },
  { pattern: /\b(kiwi)\b/, key: 'kiwi' },
  { pattern: /\b(ananas)\b/, key: 'pineapple' },
  { pattern: /\b(avocado)\b/, key: 'avocado' },
  { pattern: /\b(per[ae]|fic[ohi]+|cachi|melogran[io]|frutta)\b/, key: 'pear' },

  // Specific vegetables, herbs & legumes
  { pattern: /\b(pomodor\w*|datterin\w*|ciliegin\w*|san\s+marzano|pachin\w*)\b/, key: 'tomato' },
  { pattern: /\b(carot[ae])\b/, key: 'carrot' },
  { pattern: /\b(spinac\w*|biet\w*|erbette|cime\s+di\s+rapa|cicori[ae])\b/, key: 'spinach' },
  { pattern: /\b(zucchin\w*|cetriol\w*)\b/, key: 'zucchini' },
  { pattern: /\b(melanzan\w*)\b/, key: 'eggplant' },
  { pattern: /\b(peperon\w*)\b/, key: 'pepper' },
  { pattern: /\b(broccol\w*|cavolfior\w*|cavol\w*|verza)\b/, key: 'broccoli' },
  { pattern: /\b(zucca)\b/, key: 'pumpkin' },
  { pattern: /\b(patat[ae])\b/, key: 'potato' },
  { pattern: /\b(aglio|aglietto)\b/, key: 'garlic' },
  { pattern: /\b(erba\s+cipollina|basilico|prezzemolo|menta|rosmarino|salvia|timo|origano)\b/, key: 'greens' },
  { pattern: /\b(cipoll\w*|scalogn\w*|porr[io])\b/, key: 'onion' },
  { pattern: /\b(fungh\w*|champignon|porcin\w*|finferl\w*)\b/, key: 'mushroom' },
  { pattern: /\b(oliv[ae]|capper[io]|sottacet[io])\b/, key: 'olive' },
  { pattern: /\b(ceci|fagiol\w*|pisell\w*|lenticchi\w*|fav[ae]|edamame|mais|legum[ei])\b/, key: 'legumes' },
  {
    pattern: /\b(insalat\w*|lattug[ae]|rucol[ae]|valerian[ae]|iceberg|radicchi\w*|scarol[ae]|finocch\w*|sedano|asparag\w*|carciof\w*|verdur\w*|ortagg\w*)\b/,
    key: 'greens',
  },

  // Stuffed pasta, Gnocchi, Pasta, Rice, Bakery, Bread & Snackss
  { pattern: /\b(tortell\w*|raviol\w*|cappellett\w*|agnolott\w*|fagottin\w*|cannellon\w*)\b/, key: 'tortelloni' },
  { pattern: /\b(gnocch\w*|chicche)\b/, key: 'gnocchi' },
  {
    pattern: /\b(pasta(?:\s+(?:mista|corta|lunga|integrale|fresca|all\s*uovo|ripiena))?|pastin[ae]|spaghett\w*|penn[ae]\b(?!\s+(?:biro|bic|a\s+sfera|colorat\w*|gel))|pennett\w*|fusill\w*|rigaton\w*|farfall\w*|maccheron\w*|lasagn\w*|tagliatell\w*|tagliolin\w*|fettuccin\w*|pappardell\w*|tonnarell\w*|bucatini|linguin\w*|trofi[ae]|orecchiett\w*|mezze\s+maniche|mezzemaniche|sedani|sedanin\w*|paccher\w*|calamarat\w*|casarecc\w*|strozzapret\w*|malloreddus|dital\w*|conchigl\w*|pipe\s+rigate|pipett\w*|gomit\w*|elich[ae]|tortiglion\w*|cavatapp\w*|tubett\w*|lumach\w*|lumacon\w*|chiocciol\w*|stellin\w*|rison[ei]|tempestin\w*|quadrucc\w*|corallin\w*|chiffer\w*|capellin\w*|capelli\s+d\s*angelo|vermicell\w*|ziti|gramign\w*|maltagliat\w*|pizzoccher\w*|tajarin|bigol[io]|pici|bavett\w*|trenett\w*|mafaldin\w*|reginett\w*|scialatiell\w*|gemell\w*|sfoglia|brise\w*)\b/,
    key: 'pasta',
  },
  { pattern: /\b(riso|risott\w*|carnaroli|basmati|jasmin|venere|farro|orzo|quinoa|cous\s*cous|couscous)\b/, key: 'rice' },
  { pattern: /\b(piadin[ae]|wrap|tortill\w*|tigell[ae]|crepes?)\b/, key: 'piadina' },
  { pattern: /\b(pizz[ae]|margherita|pinsa|calzon[ei])\b/, key: 'pizza' },
  {
    pattern: /\b(pane|panin\w*|pangrattato|pan\s+grattato|pane\s+grattugiato|mollica|saltimbocca|bauletto|pancarr\w*|pan\s+carre|baguette|ciabatt[ae]|rosett[ae]|michett[ae]|filone|pagnott[ae]|focacci[ae]|schiacciat[ae]|tramezzin\w*|frisell\w*|panettone|pandoro|colomba)\b/,
    key: 'bread',
  },
  { pattern: /\b(patatin\w*|chips|nachos|pop\s*corn|popcorn|salatini|pringles|fonzies)\b/, key: 'chips' },
  { pattern: /\b(cracker\w*|grissin[io]|tarall[io]|gallett\w*|crostin[io])\b/, key: 'cracker' },
  { pattern: /\b(cereali|muesli|avena|fiocchi|granola|corn\s*flakes)\b/, key: 'cereal' },
  { pattern: /\b(brioche|cornett\w*|croissant|merendin\w*|plumcake|tort[ae]|muffin|pangoccioli|krapfen|bombolon\w*)\b/, key: 'croissant' },

  // Meat, Deli, Sausage & Fish
  { pattern: /\b(pollo|petto|coscia|tacchino|fesa|alette)\b/, key: 'poultry' },
  {
    pattern: /\b(prosciutt\w*|salam\w*|speck|bresaol\w*|mortadell\w*|pancett\w*|bacon|guanciale|coppa|culatello|affettat\w*|salum[ei])\b/,
    key: 'cured_meat',
  },
  { pattern: /\b(salsicc\w*|wurstel|cotechino|zampone|luganega)\b/, key: 'sausage' },
  { pattern: /\b(gamber\w*|scampi|mazzancoll\w*|calamar\w*|polpo|cozze|vongole|seppie)\b/, key: 'shrimp' },
  { pattern: /\b(pesce|salmon\w*|merluzz\w*|orat[ae]|branzin\w*|spigol[ae]|trot[ae]|bastoncini|surimi|baccala)\b/, key: 'fish' },
  {
    pattern: /\b(carne|manzo|vitello|maiale|suino|bistecc\w*|macinato|hamburger|svizzer\w*|polpett\w*|arrosticin\w*|fettin\w*|costin\w*)\b/,
    key: 'meat',
  },

  // Salt, Spices, Sauces, Nuts & Drinks
  {
    pattern: /\b(sale|salino|salgemma|pepe|spezi[ae]|origano|rosmarino|salvia|timo|paprika|curry|curcuma|cannella|noce\s+moscata|zafferano|bicarbonato)\b/,
    key: 'salt',
  },
  { pattern: /\b(pesto|maionese|senape|sals[ae]|dado|brodo|hummus|guacamole)\b/, key: 'sauce' },
  {
    pattern: /\b(mandorl\w*|nocciol\w*|noc[ei]|pistacch\w*|pinol[io]|arachid\w*|anacard\w*|frutta\s+secca|semi|chia|sesamo|granell\w*)\b/,
    key: 'nuts',
  },
  { pattern: /\b(cola|coca|pepsi|aranciata|fanta|gassosa|sprite|tonica|acqua\s+tonica|limonata|chinotto|ginger|bibit\w*)\b/, key: 'soda' },
  { pattern: /\b(acqua)\b/, key: 'water' },
  { pattern: /\b(birr[ae]|ipa|lager|pils)\b/, key: 'beer' },
  { pattern: /\b(vino|prosecco|spumante|champagne|spritz|aperitiv\w*)\b/, key: 'wine' },
  {
    pattern: /\b(integrale|integrali|segale|kamut|senatore\s+cappelli|cereali\s+antichi)\b/,
    key: 'whole_grain',
  },
];

const GROCERY_ART_KEY_CACHE = new Map<string, GroceryArtKey>();

function computeGroceryArtKey(
  name: string,
  category?: string,
  notes?: string
): GroceryArtKey {
  const normName = normalizeGroceryText(name);
  for (const rule of KEYWORD_TO_ART) {
    if (rule.pattern.test(normName)) {
      // If name alone only matched generic "whole_grain" (e.g. saved just as "Integrale"),
      // inspect notes to see if it specifies pasta/rice/bread/cookies/flour first.
      if (rule.key === 'whole_grain' && notes) {
        break;
      }
      return rule.key;
    }
  }

  const normWithNotes = normalizeGroceryText(`${name} ${notes || ''}`);
  if (normWithNotes && normWithNotes !== normName) {
    for (const rule of KEYWORD_TO_ART) {
      if (rule.pattern.test(normWithNotes)) {
        return rule.key;
      }
    }
  }

  if (/\b(integrale|integrali|segale|kamut)\b/.test(normName)) {
    return 'whole_grain';
  }

  switch (category) {
    case 'Frigo & Surgelati':
    case 'Latticini & Uova':
      return 'cheese';
    case 'Carne & Pesce':
      return 'meat';
    case 'Surgelati':
      return 'frozen';
    case 'Pasta, Riso & Pane':
      return 'pasta';
    case 'Dispensa':
      return 'pantry';
    case 'Condimenti & Dispensa':
      return 'salt';
    case 'Frutta & Verdura':
      return 'greens';
    case 'Colazione & Dolci':
      return 'cookie';
    case 'Bevande':
    case 'Bevande & Acqua':
      return 'juice';
    case 'Casa & Altro':
    default:
      return 'pantry';
  }
}

export function resolveGroceryArtKey(
  name: string,
  category?: string,
  notes?: string
): GroceryArtKey {
  const cacheKey = `${name}\u0000${category || ''}\u0000${notes || ''}`;
  const cached = GROCERY_ART_KEY_CACHE.get(cacheKey);
  if (cached) return cached;
  const computed = computeGroceryArtKey(name, category, notes);
  if (GROCERY_ART_KEY_CACHE.size >= 800) {
    GROCERY_ART_KEY_CACHE.clear();
  }
  GROCERY_ART_KEY_CACHE.set(cacheKey, computed);
  return computed;
}

function renderArtVector(
  artKey: GroceryArtKey,
  isWholeGrain = false,
  productName = ''
): React.ReactNode {
  switch (artKey) {
    case 'apple':
      return (
        <>
          <path d="M20 11 C20 7.5 22.5 5.5 24 5" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M21 9.5 C24.5 6 29.5 6.8 29.5 10.5 C27 12.2 23 11.8 21 9.5 Z" fill="#22c55e" />
          <path d="M20 12.5 C14.5 10 8.5 13.5 8.5 21 C8.5 29 13.5 34.5 18 34.5 C19.2 34.5 19.8 33.8 20 33.8 C20.2 33.8 20.8 34.5 22 34.5 C26.5 34.5 31.5 29 31.5 21 C31.5 13.5 25.5 10 20 12.5 Z" fill="#ef4444" />
          <path d="M12.5 17 C11.5 19.5 11.5 23 12.5 25" stroke="#fca5a5" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'banana':
      return (
        <>
          <path d="M31 8 C32.5 18 25.5 29.5 10.5 31 C8.5 31.2 7.5 29 9 27.6 C18.5 24.5 25.5 17.5 27.5 8.5 C28 6.8 30.8 6.5 31 8 Z" fill="#facc15" />
          <path d="M28.8 11 C26.5 19.5 20.5 26 11.8 28.4" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M29.4 6.5 L31.2 8.2" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="8.8" cy="29.4" r="1.4" fill="#92400e" />
        </>
      );

    case 'orange':
      return (
        <>
          <circle cx="20" cy="22" r="11.5" fill="#f97316" />
          <path d="M13.5 17 C12 19.5 12 22.5 13 24.5" stroke="#fdba74" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M20 10.5 L20.5 7.5" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20.5 9 C24.5 6.5 28.5 7.5 28 11 C25 12 22 11.2 20.5 9 Z" fill="#22c55e" />
          <circle cx="24" cy="26" r="1" fill="#ea580c" />
          <circle cx="26.5" cy="22.5" r="1" fill="#ea580c" />
        </>
      );

    case 'lemon':
      return (
        <>
          <ellipse cx="20" cy="21" rx="12" ry="9.5" transform="rotate(-22 20 21)" fill="#facc15" />
          <circle cx="9.5" cy="25" r="2" fill="#facc15" />
          <circle cx="30.5" cy="17" r="2" fill="#facc15" />
          <path d="M13 18.5 C16 15.5 20 14.5 23.5 15" stroke="#fef9c3" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M26 11.5 C28.5 8 33 8.5 32.5 12 C29.5 13 27.5 12.8 26 11.5 Z" fill="#22c55e" />
        </>
      );

    case 'strawberry':
      return (
        <>
          <path d="M20 34.5 C14.5 34.5 9.5 25 10.5 17.5 C11.2 13 15 11.5 20 11.5 C25 11.5 28.8 13 29.5 17.5 C30.5 25 25.5 34.5 20 34.5 Z" fill="#ef4444" />
          <path d="M13 12 L16.5 8.5 L20 11.5 L23.5 8.5 L27 12 L23.5 14 L20 12.5 L16.5 14 Z" fill="#22c55e" />
          <circle cx="16" cy="18.5" r="1.1" fill="#fde047" />
          <circle cx="24" cy="18.5" r="1.1" fill="#fde047" />
          <circle cx="20" cy="22.5" r="1.1" fill="#fde047" />
          <circle cx="16.5" cy="26.5" r="1.1" fill="#fde047" />
          <circle cx="23.5" cy="26.5" r="1.1" fill="#fde047" />
          <circle cx="20" cy="30" r="1" fill="#fde047" />
        </>
      );

    case 'cherry':
      return (
        <>
          <path d="M13 22 C14.5 14.5 18 10 21.5 7.5 C22 12 24 16 27 22" stroke="#16a34a" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M21.5 7.5 C25 6 29 7 29.5 10.2 C26.5 11.2 23.2 10 21.5 7.5 Z" fill="#22c55e" />
          <circle cx="13" cy="26.5" r="6.3" fill="#dc2626" />
          <circle cx="27" cy="27.5" r="6.3" fill="#ef4444" />
          <path d="M10.2 24.5 C9.8 25.8 10 27 10.8 28" stroke="#fca5a5" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M24.2 25.5 C23.8 26.8 24 28 24.8 29" stroke="#fecaca" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </>
      );

    case 'grape':
      return (
        <>
          <path d="M20 7 L20 11.5" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20.5 9.5 C24 7 27.5 8 27 11 C24.5 12 22 11 20.5 9.5 Z" fill="#22c55e" />
          <circle cx="15" cy="15.5" r="4.3" fill="#7e22ce" />
          <circle cx="21" cy="15" r="4.3" fill="#9333ea" />
          <circle cx="26" cy="16.5" r="4" fill="#a855f7" />
          <circle cx="14" cy="22" r="4.2" fill="#9333ea" />
          <circle cx="20.5" cy="21.5" r="4.4" fill="#a855f7" />
          <circle cx="25.5" cy="23" r="3.9" fill="#7e22ce" />
          <circle cx="17" cy="28" r="4" fill="#7e22ce" />
          <circle cx="22.8" cy="28.5" r="3.9" fill="#9333ea" />
          <circle cx="20" cy="33" r="3.6" fill="#a855f7" />
          <circle cx="19" cy="20" r="1.1" fill="#e9d5ff" />
          <circle cx="13.5" cy="14" r="1" fill="#e9d5ff" />
        </>
      );

    case 'peach':
      return (
        <>
          <path d="M20 10 L20.5 7" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20.5 9.5 C24.5 6.8 28.5 7.5 28 11 C25 12 22 11.2 20.5 9.5 Z" fill="#22c55e" />
          <path d="M20 11.5 C13.5 10.5 9 15 9 22 C9 29 14.5 34 20 34 C25.5 34 31 29 31 22 C31 15 26.5 10.5 20 11.5 Z" fill="#fb923c" />
          <path d="M21 12.5 C26.5 13 29.5 17 29.5 22 C29.5 27.5 25 32.5 20 33 C23 28.5 24 20.5 21 12.5 Z" fill="#f43f5e" opacity="0.55" />
          <path d="M20 13.5 C18.8 18 19 23.5 20.5 28.5" stroke="#ea580c" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M13 17 C12 19.5 12 22 13 24" stroke="#fed7aa" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'melon':
      return (
        <>
          <path d="M6.5 19.5 C7.5 29.5 13.5 34 20.5 34 C27.5 34 33 29 33.5 19.5 Z" fill="#16a34a" />
          <path d="M8.8 19.5 C9.8 27.2 14.8 31 20.5 31 C26.2 31 30.8 27 31.2 19.5 Z" fill="#dcfce7" />
          <path d="M10.5 19.5 C11.5 25.5 15.5 29 20.5 29 C25.5 29 29.2 25.5 29.6 19.5 Z" fill="#ef4444" />
          <circle cx="15.5" cy="22.5" r="1.2" fill="#1e293b" />
          <circle cx="20.5" cy="24.5" r="1.2" fill="#1e293b" />
          <circle cx="25" cy="22.5" r="1.2" fill="#1e293b" />
        </>
      );

    case 'kiwi':
      return (
        <>
          <ellipse cx="20" cy="21" rx="12.5" ry="10.5" transform="rotate(-15 20 21)" fill="#92400e" />
          <ellipse cx="20" cy="21" rx="10.5" ry="8.6" transform="rotate(-15 20 21)" fill="#84cc16" />
          <ellipse cx="20" cy="21" rx="4.5" ry="3.4" transform="rotate(-15 20 21)" fill="#ecfccb" />
          <circle cx="14.5" cy="18" r="0.9" fill="#1e293b" />
          <circle cx="19" cy="15.5" r="0.9" fill="#1e293b" />
          <circle cx="24" cy="17" r="0.9" fill="#1e293b" />
          <circle cx="25.5" cy="22" r="0.9" fill="#1e293b" />
          <circle cx="21" cy="26" r="0.9" fill="#1e293b" />
          <circle cx="15.5" cy="24.5" r="0.9" fill="#1e293b" />
        </>
      );

    case 'pineapple':
      return (
        <>
          <path d="M14.5 14 L13 7.5 L18 11.5 L20 5.5 L22 11.5 L27 7.5 L25.5 14 Z" fill="#16a34a" />
          <ellipse cx="20" cy="24.5" rx="9.5" ry="10.5" fill="#f59e0b" />
          <path d="M13 19.5 L27 29.5 M13 29.5 L27 19.5 M16.5 15.5 L28 24 M12 24 L23.5 33" stroke="#b45309" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />
        </>
      );

    case 'avocado':
      return (
        <>
          <path d="M20 7 C14.5 7 10 16 10 23.5 C10 30.5 14.2 34.5 20 34.5 C25.8 34.5 30 30.5 30 23.5 C30 16 25.5 7 20 7 Z" fill="#15803d" />
          <path d="M20 9.5 C16 9.5 12.5 17 12.5 23.5 C12.5 28.8 15.6 32 20 32 C24.4 32 27.5 28.8 27.5 23.5 C27.5 17 24 9.5 20 9.5 Z" fill="#bef264" />
          <circle cx="20" cy="24.5" r="4.8" fill="#92400e" />
          <circle cx="18.5" cy="23" r="1.3" fill="#b45309" />
        </>
      );

    case 'pear':
      return (
        <>
          <path d="M20 9 L20.8 5.8" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20.5 8.5 C24 6.2 27.5 7.2 27 10.2 C24.5 11.2 22 10.5 20.5 8.5 Z" fill="#16a34a" />
          <path d="M20 10.5 C16.5 10.5 15 14 14.5 17.5 C14 20 10.5 22.5 10.5 26.8 C10.5 31.5 14.5 34.5 20 34.5 C25.5 34.5 29.5 31.5 29.5 26.8 C29.5 22.5 26 20 25.5 17.5 C25 14 23.5 10.5 20 10.5 Z" fill="#a3e635" />
          <path d="M14 24.5 C13.2 26.8 13.5 29 14.8 30.5" stroke="#ecfccb" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'tomato':
      return (
        <>
          <circle cx="20" cy="22" r="11.5" fill="#dc2626" />
          <path d="M13.5 17.5 C12.2 20 12.2 23 13.2 25" stroke="#fca5a5" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M20 13 L15 9.5 L18 13.5 L13.5 15 L18.5 15 L20 18.5 L21.5 15 L26.5 15 L22 13.5 L25 9.5 Z" fill="#16a34a" />
        </>
      );

    case 'carrot':
      return (
        <>
          <path d="M25 12 C27 7 31 6 32.5 8 C30 9.5 29.5 11.5 28 13.5" fill="#22c55e" />
          <path d="M23.5 11 C24 6.5 27.5 5 28.5 7.5" stroke="#16a34a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M26 13 C28 14.5 29 18 26.5 20.5 L12.5 32.5 C10.8 33.8 8.5 31.5 9.8 29.8 L21.5 14.5 C23.2 12 24.5 12 26 13 Z" fill="#f97316" />
          <path d="M19.5 18.5 L22.5 20.8 M15.5 23.5 L18 25.5" stroke="#ea580c" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'spinach':
      return (
        <>
          <path d="M16 29 L14.5 34.5 M21.5 28.5 L21.5 34.5 M25.5 29.5 L27 34" stroke="#166534" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 29.5 C8.5 27 7 18.5 12 12.5 C15 9 18.5 10.5 19.5 15.5 C20.2 21 17.8 28 14 29.5 Z" fill="#15803d" />
          <path d="M26.5 30 C32 27.5 33 19 28.5 13 C25.5 9.5 22 11 21 16 C20.2 21.5 22.8 28.5 26.5 30 Z" fill="#16a34a" />
          <path d="M20 28.5 C14 25.5 13.5 14.5 20 8 C26.5 14.5 26 25.5 20 28.5 Z" fill="#22c55e" />
          <path d="M20 11.5 L20 27.5 M14.2 16 L15.5 25 M26 16.5 L24.5 25.5" stroke="#bbf7d0" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'zucchini':
      return (
        <>
          <rect x="11" y="9" width="8.5" height="23" rx="4.2" transform="rotate(-24 15.2 20.5)" fill="#15803d" />
          <rect x="19" y="10" width="8.5" height="22" rx="4.2" transform="rotate(24 23.2 21)" fill="#16a34a" />
          <path d="M12.5 14 L18 27 M24.5 15 L20 26.5" stroke="#4ade80" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
          <circle cx="10.2" cy="10.5" r="2" fill="#84cc16" />
          <circle cx="27.8" cy="11.2" r="2" fill="#84cc16" />
        </>
      );

    case 'eggplant':
      return (
        <>
          <path d="M20 9.5 L20 6.5" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M14 14.5 C12 20 11.5 27 15.5 31.5 C19.5 35.5 26 34 28.5 29 C30.8 24.5 28 16.5 24 12.5 Z" fill="#7e22ce" />
          <path d="M15.5 19 C14.8 23.5 15.2 27 17.5 29.5" stroke="#d8b4fe" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M14 14.5 L17.5 9.5 L20.5 12 L23.5 9.5 L25.5 14.5 L22 15.5 L19.5 13.5 L17 15.5 Z" fill="#22c55e" />
        </>
      );

    case 'pepper':
      return (
        <>
          <path d="M20 12 C20 8.5 22 6.5 24 6.5" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <ellipse cx="14.5" cy="22.5" rx="5.5" ry="10.5" fill="#dc2626" />
          <ellipse cx="25.5" cy="22.5" rx="5.5" ry="10.5" fill="#ef4444" />
          <ellipse cx="20" cy="22" rx="6" ry="11.5" fill="#f87171" />
          <path d="M13 17.5 C12.2 20 12.2 23 13 25" stroke="#fecaca" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M16 12.5 L20 14.5 L24 12.5" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      );

    case 'broccoli':
      return (
        <>
          <path d="M16.5 21 L18 33.5 C18 34.2 22 34.2 22 33.5 L23.5 21 Z" fill="#84cc16" />
          <circle cx="13.5" cy="18" r="6" fill="#15803d" />
          <circle cx="26.5" cy="18" r="6" fill="#16a34a" />
          <circle cx="20" cy="13.5" r="6.8" fill="#22c55e" />
          <circle cx="17.5" cy="11.5" r="1.4" fill="#86efac" />
          <circle cx="24.5" cy="16" r="1.2" fill="#86efac" />
        </>
      );

    case 'pumpkin':
      return (
        <>
          <path d="M20 11 C20 8 22 6 24 6.5" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <ellipse cx="13.5" cy="22.5" rx="6" ry="9.5" fill="#ea580c" />
          <ellipse cx="26.5" cy="22.5" rx="6" ry="9.5" fill="#ea580c" />
          <ellipse cx="20" cy="22.5" rx="6.5" ry="10.5" fill="#f97316" />
          <path d="M17 17 C16.4 20 16.4 24 17 27" stroke="#fed7aa" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'potato':
      return (
        <>
          <ellipse cx="18" cy="23" rx="10" ry="7.5" transform="rotate(-15 18 23)" fill="#d97706" />
          <ellipse cx="25" cy="18.5" rx="8.5" ry="6.5" transform="rotate(20 25 18.5)" fill="#f59e0b" />
          <circle cx="22.5" cy="17.5" r="1.1" fill="#b45309" />
          <circle cx="27.5" cy="20" r="1" fill="#b45309" />
          <circle cx="15.5" cy="24" r="1.1" fill="#92400e" />
        </>
      );

    case 'onion':
      return (
        <>
          <path d="M20 7 L20 11" stroke="#84cc16" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M20 10.5 C15 13 10 17.5 10 23.5 C10 29.5 14.5 33 20 33 C25.5 33 30 29.5 30 23.5 C30 17.5 25 13 20 10.5 Z" fill="#a855f7" />
          <path d="M20 11.5 C16.5 16 15.5 24 18 32.5" stroke="#d8b4fe" strokeWidth="1.5" fill="none" />
          <path d="M20 11.5 C23.5 16 24.5 24 22 32.5" stroke="#9333ea" strokeWidth="1.5" fill="none" />
          <path d="M17.5 33 L22.5 33 L21 35 L19 35 Z" fill="#78350f" />
        </>
      );

    case 'garlic':
      return (
        <>
          <path d="M20 7 C18.5 11.5 11 16 11 24 C11 30 15 33.5 20 33.5 C25 33.5 29 30 29 24 C29 16 21.5 11.5 20 7 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.4" />
          <path d="M20 8.5 C16.5 15 16 24 17.5 33 M20 8.5 C23.5 15 24 24 22.5 33" stroke="#cbd5e1" strokeWidth="1.3" fill="none" />
          <path d="M17.5 33.5 L22.5 33.5 L21 35.5 L19 35.5 Z" fill="#a8a29e" />
        </>
      );

    case 'mushroom':
      return (
        <>
          <rect x="15.5" y="21" width="9" height="12" rx="4" fill="#fef3c7" />
          <path d="M8 22 C8 13.5 13.5 8.5 20 8.5 C26.5 8.5 32 13.5 32 22 Z" fill="#b45309" />
          <circle cx="15" cy="15.5" r="2" fill="#fde68a" opacity="0.85" />
          <circle cx="24" cy="14" r="1.5" fill="#fde68a" opacity="0.85" />
          <circle cx="25.5" cy="18.5" r="1.2" fill="#fde68a" opacity="0.85" />
        </>
      );

    case 'olive':
      return (
        <>
          <path d="M12 13 L28 9.5" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
          <path d="M16 12 C18 8 22 7.5 24 10 C21.5 12 18.5 12.5 16 12 Z" fill="#84cc16" />
          <ellipse cx="14" cy="23.5" rx="5.5" ry="7.2" transform="rotate(-15 14 23.5)" fill="#65a30d" />
          <circle cx="12.5" cy="18.5" r="1.7" fill="#ef4444" />
          <ellipse cx="25" cy="23" rx="5.5" ry="7.2" transform="rotate(15 25 23)" fill="#334155" />
          <path d="M23.5 18.5 C22.5 20.5 22.5 22.5 23.5 24" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'legumes':
      return (
        <>
          <path d="M7.5 25 C10 13 20 8.5 32.5 11.5 C31.5 23.5 21 31.5 7.5 25 Z" fill="#16a34a" />
          <path d="M9.5 24 C12 15.5 20 12 30 13.5" stroke="#22c55e" strokeWidth="2" fill="none" />
          <circle cx="14" cy="22.5" r="3" fill="#bef264" />
          <circle cx="19.5" cy="19.5" r="3.2" fill="#a3e635" />
          <circle cx="25" cy="16.5" r="3" fill="#bef264" />
          <circle cx="29" cy="13.5" r="2.2" fill="#a3e635" />
        </>
      );

    case 'greens':
      return (
        <>
          <circle cx="15" cy="18" r="7.5" fill="#16a34a" />
          <circle cx="25" cy="18" r="7.5" fill="#22c55e" />
          <circle cx="20" cy="14.5" r="7" fill="#4ade80" />
          <path d="M16 23 L18 33 L22 33 L24 23 Z" fill="#86efac" />
          <path d="M14 14.5 C16 13 18 13 19.5 14" stroke="#dcfce7" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'milk':
      return (
        <>
          <path d="M13 12 L20 6 L27 12 L27 33 C27 34 26.2 34.5 25 34.5 L15 34.5 C13.8 34.5 13 34 13 33 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.4" />
          <path d="M13 12 L27 12 L24 8 L16 8 Z" fill="#38bdf8" />
          <rect x="13.5" y="18.5" width="13" height="9" fill="#0ea5e9" />
          <path d="M20 20.5 C20 20.5 22.3 23.2 22.3 24.5 C22.3 25.8 21.3 26.7 20 26.7 C18.7 26.7 17.7 25.8 17.7 24.5 C17.7 23.2 20 20.5 20 20.5 Z" fill="#ffffff" />
        </>
      );

    case 'eggs':
      return (
        <>
          <ellipse cx="15.5" cy="22" rx="7.5" ry="9.5" transform="rotate(-12 15.5 22)" fill="#fed7aa" />
          <ellipse cx="24.5" cy="21" rx="7.5" ry="9.5" transform="rotate(14 24.5 21)" fill="#fde68a" />
          <path d="M12.5 17.5 C11.8 19.5 11.8 21.5 12.5 23" stroke="#fff7ed" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M22.5 16.5 C22 18 22 20 22.5 21.5" stroke="#fefce8" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'ricotta':
      return (
        <>
          {/* Classic molded Italian ricotta fuscella cone on dairy blue saucer */}
          <ellipse cx="20" cy="31.5" rx="13" ry="3.4" fill="#38bdf8" />
          <path
            d="M10.5 29.8 L12.8 14.5 C13.2 11 16.2 9 20 9 C23.8 9 26.8 11 27.2 14.5 L29.5 29.8 C29.5 31.2 25.2 32.2 20 32.2 C14.8 32.2 10.5 31.2 10.5 29.8 Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="1.2"
          />
          <path
            d="M12.4 18.2 C15.2 19.2 24.8 19.2 27.6 18.2 M11.7 23.2 C15 24.3 25 24.3 28.3 23.2 M11 27.8 C14.8 29 25.2 29 29 27.8"
            stroke="#cbd5e1"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M16.5 11.8 L15.2 29.5 M23.5 11.8 L24.8 29.5"
            stroke="#e2e8f0"
            strokeWidth="1.1"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M15.2 12.2 C17 10.5 21.2 10.3 23.5 11.6" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'mozzarella':
      return (
        <>
          <ellipse cx="23.5" cy="26" rx="9.5" ry="6.5" fill="#ef4444" />
          <path d="M8 21 C8 14.5 12.5 11 18.5 11 C24.5 11 29 14.5 29 21 C29 27.5 24.5 31 18.5 31 C12.5 31 8 27.5 8 21 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.4" />
          <path d="M12 16 C11 18 11 21 12 23" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M24 10 C27.5 7 32.5 8 31.5 12 C28.5 13 25.5 12 24 10 Z" fill="#16a34a" />
        </>
      );

    case 'cream':
      return (
        <>
          <path d="M12 13 L20 7.5 L28 13 L28 32.5 C28 33.6 27 34.2 25.8 34.2 L14.2 34.2 C13 34.2 12 33.6 12 32.5 Z" fill="#fff1f2" stroke="#fda4af" strokeWidth="1.2" />
          <path d="M12 13 L28 13 L24.5 9 L15.5 9 Z" fill="#fb7185" />
          <rect x="12.6" y="18.5" width="14.8" height="9" fill="#f43f5e" />
          <path d="M16 24.8 C16 22.8 18 22 20 20.5 C22 22 24 22.8 24 24.8 Z" fill="#ffffff" />
        </>
      );

    case 'cheese':
      return (
        <>
          <path d="M7.5 22.5 L27 10.5 C29.5 13 31.5 16.5 32.5 20.5 L7.5 22.5 Z" fill="#fde047" />
          <path d="M7.5 22.5 L32.5 20.5 L32.5 31 L7.5 31 Z" fill="#facc15" />
          <circle cx="15" cy="26.5" r="2.1" fill="#ca8a04" opacity="0.55" />
          <circle cx="24" cy="24.5" r="1.6" fill="#ca8a04" opacity="0.55" />
          <circle cx="28" cy="28" r="1.9" fill="#ca8a04" opacity="0.55" />
        </>
      );

    case 'yogurt':
      return (
        <>
          <path d="M10.5 16 L29.5 16 L27 32.5 C26.8 33.6 25.8 34.2 24.5 34.2 L15.5 34.2 C14.2 34.2 13.2 33.6 13 32.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
          <rect x="9" y="12.5" width="22" height="4.2" rx="2.1" fill="#38bdf8" />
          <path d="M12 22 L28 22 L27.3 26.5 L12.7 26.5 Z" fill="#bae6fd" />
          <circle cx="20" cy="24.2" r="2" fill="#0284c7" />
        </>
      );

    case 'butter':
      return (
        <>
          <rect x="6.5" y="25" width="27" height="5" rx="2.5" fill="#94a3b8" />
          <rect x="10.5" y="14.5" width="19" height="11" rx="2.5" fill="#fde047" />
          <path d="M13 17.5 L25 17.5" stroke="#fef9c3" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'tortelloni':
      return (
        <>
          <path d="M9.5 24 C8.5 15.5 14 10 20 10 C26 10 31.5 15.5 30.5 24 C32 26.5 30 29.5 27.5 28.5 C25 26 22.5 25 20 25 C17.5 25 15 26 12.5 28.5 C10 29.5 8 26.5 9.5 24 Z" fill="#f59e0b" />
          <path d="M12 21.5 C12 15.5 15.5 12.5 20 12.5 C24.5 12.5 28 15.5 28 21.5 C25.5 20 22.5 19.5 20 19.5 C17.5 19.5 14.5 20 12 21.5 Z" fill="#fde68a" />
          <path d="M13.5 25.5 C15.5 23 17.8 22.2 20 22.2 C22.2 22.2 24.5 23 26.5 25.5" stroke="#b45309" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M14.5 14 L16 17 M20 13 L20 16.5 M25.5 14 L24 17" stroke="#d97706" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M18.5 9.5 C21 6.5 25.5 7 25 10.5 C22.5 11.2 20 10.8 18.5 9.5 Z" fill="#22c55e" />
          <path d="M10 32.5 C14.5 30.5 25.5 30.5 30 32.5" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'gnocchi':
      return (
        <>
          <ellipse cx="14.5" cy="18" rx="6.5" ry="4.8" transform="rotate(-18 14.5 18)" fill="#fde68a" stroke="#d97706" strokeWidth="1.1" />
          <ellipse cx="25.5" cy="18.5" rx="6.5" ry="4.8" transform="rotate(15 25.5 18.5)" fill="#fcd34d" stroke="#d97706" strokeWidth="1.1" />
          <ellipse cx="20" cy="26.5" rx="7" ry="5" fill="#fde68a" stroke="#d97706" strokeWidth="1.1" />
          <path d="M17.5 23.5 L17.5 29.5 M20 23 L20 30 M22.5 23.5 L22.5 29.5" stroke="#b45309" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M12.5 16 L14 19.8 M15.5 15.5 L17 19.3" stroke="#b45309" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M23.5 12 C26.5 9.5 30 10.5 29 13.5 C26.5 14.2 24.5 13.5 23.5 12 Z" fill="#16a34a" />
        </>
      );

    case 'pasta':
      return (
        <>
          <path
            d="M9.5 21.5 C9.5 14 14 11 20 11 C26 11 30.5 14 30.5 21.5 Z"
            fill={isWholeGrain ? '#b45309' : '#fbbf24'}
            stroke={isWholeGrain ? '#78350f' : '#d97706'}
            strokeWidth="1.2"
          />
          <path
            d="M12.2 19.8 C13.8 15.8 17 14 20.5 14.2 C24 14.4 26.8 16.5 27.8 19.8"
            stroke={isWholeGrain ? '#78350f' : '#d97706'}
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M13 17 C15.2 14.5 17.8 13.2 20.8 13.2"
            stroke={isWholeGrain ? '#fde68a' : '#fef3c7'}
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M15 19.5 C17.5 17.4 21.2 17.2 24.5 18.8"
            stroke={isWholeGrain ? '#fde68a' : '#fef3c7'}
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M15.4 15.6 C16.2 12.6 23.6 12.5 24.6 15.4 C25 16.6 23.4 17.8 22 17.2 C20.6 16.6 19.6 18 18.2 17.6 C16.6 17.2 15 16.7 15.4 15.6 Z"
            fill="#ef4444"
          />
          <circle cx="18.3" cy="14.5" r="0.9" fill="#fca5a5" />
          <path
            d="M20.2 13.3 C21.8 9.6 26.2 9.4 26.2 12.6 C24.2 14 21.8 14 20.2 13.3 Z"
            fill="#16a34a"
          />
          <path
            d="M7.5 21 L32.5 21 C31.8 28.2 27.2 32.5 20 32.5 C12.8 32.5 8.2 28.2 7.5 21 Z"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M9.6 24 C14 25.2 26 25.2 30.4 24"
            stroke="#ef4444"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M15.8 32.5 L24.2 32.5 L23.3 34.2 L16.7 34.2 Z"
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M7 21 L33 21" stroke="#64748b" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'rice':
      return (
        <>
          <path
            d="M10.5 21 C10.5 14.5 14.5 11.5 20 11.5 C25.5 11.5 29.5 14.5 29.5 21 Z"
            fill={isWholeGrain ? '#e7c288' : '#f8fafc'}
            stroke={isWholeGrain ? '#b45309' : '#cbd5e1'}
            strokeWidth="1.2"
          />
          <path d="M8 21 L32 21 C31.5 28.5 26.5 33 20 33 C13.5 33 8.5 28.5 8 21 Z" fill={isWholeGrain ? '#d97706' : '#0ea5e9'} />
          <path d="M14 17.5 L16 16 M20 15.5 L22.2 16.5 M24.5 18 L26 16.5" stroke={isWholeGrain ? '#92400e' : '#94a3b8'} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'piadina':
      return (
        <>
          {/* Folded golden flatbread with fresh greens and tomato peek */}
          <path d="M9.5 24 C10.5 16.5 14.5 12 20 12 C25.5 12 29.5 16.5 30.5 24 Z" fill="#22c55e" />
          <circle cx="15" cy="18.5" r="2.6" fill="#ef4444" />
          <circle cx="24.5" cy="18.5" r="2.6" fill="#ef4444" />
          <path d="M7 22.5 C12.5 18 27.5 18 33 22.5 C31.5 29 26.5 32.5 20 32.5 C13.5 32.5 8.5 29 7 22.5 Z" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" />
          <path d="M12.5 24.5 L15.5 28 M19 23.8 L22 28.5 M25 24.2 L27.5 27.5" stroke="#b45309" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        </>
      );

    case 'pizza':
      return (
        <>
          <path d="M8.5 13 C15.5 9.5 24.5 9.5 31.5 13 L20 34 Z" fill="#fde047" stroke="#f59e0b" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M8 12.5 C15.5 8.5 24.5 8.5 32 12.5 L30.2 16 C23.8 13 16.2 13 9.8 16 Z" fill="#d97706" />
          <circle cx="17" cy="19.5" r="2.3" fill="#dc2626" />
          <circle cx="23.5" cy="21" r="2.2" fill="#dc2626" />
          <circle cx="20" cy="27" r="2" fill="#dc2626" />
          <path d="M19.5 17 C21 15.5 23 16 22.5 17.8 C21 18.2 19.8 18 19.5 17 Z" fill="#16a34a" />
        </>
      );

    case 'bread':
      return (
        <>
          <path d="M7.5 23.5 C7.5 16 12.8 11.5 20 11.5 C27.2 11.5 32.5 16 32.5 23.5 L32.5 27.5 C32.5 29.8 30.8 31 28.5 31 L11.5 31 C9.2 31 7.5 29.8 7.5 27.5 Z" fill="#d97706" />
          <path d="M9.5 23 C9.5 17 14 13.5 20 13.5 C26 13.5 30.5 17 30.5 23 L9.5 23 Z" fill="#f59e0b" />
          <path d="M14.5 14.5 L17 18.5 M20 13.8 L22.5 18 M25.5 15 L27.5 18.8" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'chips':
      return (
        <>
          {/* Bright snack foil bag with wavy golden potato chip */}
          <path d="M10.5 11.5 L29.5 11.5 L28 30.5 L12 30.5 Z" fill="#ef4444" />
          <rect x="9.5" y="8.5" width="21" height="3.5" rx="1.2" fill="#dc2626" />
          <rect x="11" y="29.5" width="18" height="3.5" rx="1.2" fill="#dc2626" />
          <path d="M11.5 14.5 L28.5 14.5" stroke="#facc15" strokeWidth="1.8" />
          <ellipse cx="20" cy="22" rx="6" ry="4.4" transform="rotate(-16 20 22)" fill="#fde047" stroke="#f59e0b" strokeWidth="1.1" />
          <path d="M16.5 22.5 Q18.5 20.5 20 22 T23.5 21.5" stroke="#d97706" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'cracker':
      return (
        <>
          <rect x="9" y="9" width="22" height="22" rx="4" fill="#f59e0b" />
          <rect x="11" y="11" width="18" height="18" rx="2.5" fill="#fbbf24" />
          <circle cx="15" cy="15" r="1.1" fill="#92400e" />
          <circle cx="20" cy="15" r="1.1" fill="#92400e" />
          <circle cx="25" cy="15" r="1.1" fill="#92400e" />
          <circle cx="15" cy="20" r="1.1" fill="#92400e" />
          <circle cx="20" cy="20" r="1.1" fill="#92400e" />
          <circle cx="25" cy="20" r="1.1" fill="#92400e" />
          <circle cx="15" cy="25" r="1.1" fill="#92400e" />
          <circle cx="20" cy="25" r="1.1" fill="#92400e" />
          <circle cx="25" cy="25" r="1.1" fill="#92400e" />
        </>
      );

    case 'sugar':
      return (
        <>
          {/* Crisp stacked sugar cubes on sky-blue saucer */}
          <ellipse cx="20" cy="31" rx="12" ry="3.2" fill="#38bdf8" />
          <rect x="10" y="19" width="10.5" height="10.5" rx="2" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
          <rect x="19.5" y="19" width="10.5" height="10.5" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="14.8" y="10.5" width="10.5" height="10.5" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
          <circle cx="18.5" cy="14" r="0.9" fill="#bae6fd" />
          <circle cx="21.5" cy="16.5" r="0.9" fill="#bae6fd" />
        </>
      );

    case 'flour':
      return (
        <>
          <path d="M13 8 L27 8 L25.5 12 L14.5 12 Z" fill="#d97706" />
          <path d="M13.5 12 L26.5 12 L29 31.5 C29 33 27.8 34 26.2 34 L13.8 34 C12.2 34 11 33 11 31.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
          <rect x="13" y="18.5" width="14" height="9.5" rx="2" fill="#fde68a" />
          <path d="M20 20.5 L20 26.5 M18 22.5 L20 21 M22 22.5 L20 21 M18 25 L20 23.5 M22 25 L20 23.5" stroke="#b45309" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'cereal':
      return (
        <>
          <circle cx="15" cy="18.5" r="3" fill="#f59e0b" />
          <circle cx="20.5" cy="16.5" r="3.2" fill="#fbbf24" />
          <circle cx="25.5" cy="19" r="3" fill="#f59e0b" />
          <circle cx="17.5" cy="20" r="1.5" fill="#ef4444" />
          <circle cx="23" cy="19.5" r="1.4" fill="#ef4444" />
          <path d="M8 21 L32 21 C31.2 28.5 26.2 33 20 33 C13.8 33 8.8 28.5 8 21 Z" fill="#0ea5e9" />
          <rect x="7.5" y="19.5" width="25" height="3" rx="1.5" fill="#38bdf8" />
        </>
      );

    case 'cookie_abbracci':
      return (
        <>
          {/* Abbracci: iconic half golden cream / half dark cocoa ring biscuit */}
          <path
            d="M20 7.5 A12.5 12.5 0 0 0 20 32.5 L20 24.4 A4.4 4.4 0 0 1 20 15.6 Z"
            fill="#fbbf24"
            stroke="#d97706"
            strokeWidth="1.2"
          />
          <path
            d="M20 7.5 A12.5 12.5 0 0 1 20 32.5 L20 24.4 A4.4 4.4 0 0 0 20 15.6 Z"
            fill="#451a03"
            stroke="#291002"
            strokeWidth="1.2"
          />
          <path
            d="M12.5 15.5 C11.5 18 11.5 22 12.5 24.5"
            stroke="#fef3c7"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M27.5 15.5 C28.5 18 28.5 22 27.5 24.5"
            stroke="#78350f"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="20" cy="20" r="4.1" fill="none" stroke="#92400e" strokeWidth="0.9" opacity="0.5" />
        </>
      );

    case 'cookie_gocciole':
      return (
        <>
          {/* Gocciole: classic golden teardrop biscuit studded with dark chocolate drops */}
          <path
            d="M29.5 9.5 C23.5 10.5 15.5 13 11.5 18 C7.8 22.6 9.5 29.8 15.5 32 C21.5 34.2 28.5 30 30 23.5 C31.2 18.2 31.2 13 29.5 9.5 Z"
            fill="#f59e0b"
            stroke="#b45309"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M27.8 11.5 C22.5 12.5 16.2 14.5 13.2 18.6 C10.4 22.4 11.8 28 16.5 29.8 C21.2 31.6 26.8 28.2 28 23 C28.8 18.8 28.8 14.5 27.8 11.5 Z"
            fill="#fbbf24"
          />
          <circle cx="23.5" cy="16" r="1.7" fill="#3f1d0b" />
          <circle cx="17" cy="19.5" r="2" fill="#3f1d0b" />
          <circle cx="24" cy="22.5" r="1.9" fill="#3f1d0b" />
          <circle cx="15" cy="25.5" r="1.7" fill="#3f1d0b" />
          <circle cx="20.5" cy="27.2" r="1.8" fill="#3f1d0b" />
          <circle cx="26.8" cy="19.2" r="1.2" fill="#3f1d0b" />
        </>
      );

    case 'cookie_pandistelle':
      return (
        <>
          {/* Pan di Stelle: dark cocoa round biscuit with white icing stars */}
          <circle cx="20" cy="20" r="12.5" fill="#3f1d0b" stroke="#291002" strokeWidth="1.1" />
          <circle cx="20" cy="20" r="10.4" fill="#5c2c16" />
          <path d="M16 12.2 L16.8 14.2 L18.9 14.3 L17.3 15.6 L17.8 17.6 L16 16.5 L14.2 17.6 L14.7 15.6 L13.1 14.3 L15.2 14.2 Z" fill="#ffffff" />
          <path d="M25.5 14 L26.1 15.5 L27.7 15.6 L26.5 16.6 L26.9 18.2 L25.5 17.3 L24.1 18.2 L24.5 16.6 L23.3 15.6 L24.9 15.5 Z" fill="#ffffff" />
          <path d="M20.5 20 L21.1 21.5 L22.7 21.6 L21.5 22.6 L21.9 24.2 L20.5 23.3 L19.1 24.2 L19.5 22.6 L18.3 21.6 L19.9 21.5 Z" fill="#ffffff" />
          <path d="M14 23 L14.5 24.3 L15.9 24.4 L14.8 25.3 L15.2 26.6 L14 25.8 L12.8 26.6 L13.2 25.3 L12.1 24.4 L13.5 24.3 Z" fill="#ffffff" />
          <path d="M25.5 23.5 L26 24.7 L27.3 24.8 L26.3 25.6 L26.6 26.9 L25.5 26.2 L24.4 26.9 L24.7 25.6 L23.7 24.8 L25 24.7 Z" fill="#ffffff" />
        </>
      );

    case 'cookie_macine':
      return (
        <>
          {/* Macine: classic thick golden shortbread ring with central hole */}
          <path
            d="M20 7.2 A12.8 12.8 0 1 0 20 32.8 A12.8 12.8 0 1 0 20 7.2 Z M20 15.2 A4.8 4.8 0 1 1 20 24.8 A4.8 4.8 0 1 1 20 15.2 Z"
            fill="#d97706"
            fillRule="evenodd"
          />
          <path
            d="M20 8.8 A11.2 11.2 0 1 0 20 31.2 A11.2 11.2 0 1 0 20 8.8 Z M20 15.2 A4.8 4.8 0 1 1 20 24.8 A4.8 4.8 0 1 1 20 15.2 Z"
            fill="#fbbf24"
            fillRule="evenodd"
          />
          <circle cx="20" cy="11.5" r="0.9" fill="#b45309" opacity="0.6" />
          <circle cx="28" cy="17.5" r="0.9" fill="#b45309" opacity="0.6" />
          <circle cx="25" cy="27.2" r="0.9" fill="#b45309" opacity="0.6" />
          <circle cx="13.5" cy="26.5" r="0.9" fill="#b45309" opacity="0.6" />
          <circle cx="12" cy="17" r="0.9" fill="#b45309" opacity="0.6" />
          <path d="M12.5 14 C14.5 11.8 17 11 19.5 11" stroke="#fef3c7" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </>
      );

    case 'cookie_ritornelli':
      return (
        <>
          {/* Ritornelli: rounded square/oval two-tone vanilla & cocoa striped biscuit */}
          <rect x="8.5" y="10" width="23" height="20" rx="6" fill="#d97706" />
          <path d="M14.5 10.8 L20 10.8 L20 29.2 L14.5 29.2 C11.4 29.2 9.4 27 9.4 24 L9.4 16 C9.4 13 11.4 10.8 14.5 10.8 Z" fill="#fcd34d" />
          <path d="M20 10.8 L25.5 10.8 C28.6 10.8 30.6 13 30.6 16 L30.6 24 C30.6 27 28.6 29.2 25.5 29.2 L20 29.2 Z" fill="#451a03" />
          <path d="M12.5 14.5 L12.5 25.5 M16.2 13.8 L16.2 26.2" stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M23.8 13.8 L23.8 26.2 M27.5 14.5 L27.5 25.5" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'cookie_oro':
      return (
        <>
          {/* Oro Saiwa / Petit / Novellini / Galletti rectangular scalloped biscuit */}
          <rect x="7" y="10.5" width="26" height="19" rx="3.5" fill="#d97706" />
          <rect x="8.8" y="12.2" width="22.4" height="15.6" rx="2.5" fill="#fbbf24" />
          <rect x="10.8" y="14" width="18.4" height="12" rx="1.6" fill="none" stroke="#d97706" strokeWidth="1" opacity="0.7" />
          <circle cx="14" cy="17" r="1" fill="#92400e" />
          <circle cx="20" cy="17" r="1" fill="#92400e" />
          <circle cx="26" cy="17" r="1" fill="#92400e" />
          <circle cx="14" cy="23" r="1" fill="#92400e" />
          <circle cx="20" cy="23" r="1" fill="#92400e" />
          <circle cx="26" cy="23" r="1" fill="#92400e" />
          <circle cx="17" cy="20" r="1" fill="#fef3c7" />
          <circle cx="23" cy="20" r="1" fill="#fef3c7" />
        </>
      );

    case 'cookie_sandwich':
      return (
        <>
          {/* Ringo / Baiocchi / Grisbì filled sandwich cookie */}
          <circle cx="19" cy="22" r="10.5" fill="#451a03" />
          <ellipse cx="20.2" cy="19.8" rx="10.2" ry="9.8" fill="#fef3c7" stroke="#e2e8f0" strokeWidth="0.9" />
          <circle cx="21" cy="17.5" r="10.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.1" />
          <circle cx="21" cy="17.5" r="8.2" fill="#fbbf24" />
          <circle cx="17.8" cy="15.5" r="1.2" fill="#92400e" />
          <circle cx="24" cy="16" r="1.2" fill="#92400e" />
          <circle cx="21" cy="20" r="1.3" fill="#92400e" />
        </>
      );

    case 'rusk':
      return (
        <>
          {/* Fette biscottate: two overlapping golden toasted rusk slices */}
          <path
            d="M12.5 11.5 C12.5 8.5 16.5 7 22 7 C27.5 7 31.5 8.5 31.5 11.5 L30.5 25 C30.5 26.5 29.2 27.5 27.5 27.5 L16.5 27.5 C14.8 27.5 13.5 26.5 13.5 25 Z"
            fill="#d97706"
          />
          <path
            d="M8.5 16 C8.5 12.6 12.8 10.8 18.5 10.8 C24.2 10.8 28.5 12.6 28.5 16 L27.5 31 C27.5 32.5 26.2 33.5 24.5 33.5 L12.5 33.5 C10.8 33.5 9.5 32.5 9.5 31 Z"
            fill="#b45309"
          />
          <path
            d="M10.5 16.8 C10.5 14 14 12.6 18.5 12.6 C23 12.6 26.5 14 26.5 16.8 L25.7 30.2 C25.7 31.2 24.8 31.8 23.8 31.8 L13.2 31.8 C12.2 31.8 11.3 31.2 11.3 30.2 Z"
            fill="#fbbf24"
          />
          <circle cx="15" cy="18.5" r="1.1" fill="#b45309" opacity="0.65" />
          <circle cx="21.5" cy="19.5" r="1.2" fill="#b45309" opacity="0.65" />
          <circle cx="17.5" cy="24.5" r="1.1" fill="#b45309" opacity="0.65" />
          <circle cx="22.5" cy="26.5" r="1" fill="#b45309" opacity="0.65" />
          <circle cx="14" cy="28" r="1" fill="#b45309" opacity="0.65" />
        </>
      );

    case 'wafer':
      return (
        <>
          {/* Layered crispy hazelnut/cocoa wafer bars */}
          <rect x="8.5" y="13" width="23" height="17" rx="2.5" transform="rotate(-10 20 21.5)" fill="#d97706" />
          <rect x="9.5" y="15.5" width="21" height="3.2" transform="rotate(-10 20 21.5)" fill="#fbbf24" />
          <rect x="9.5" y="19" width="21" height="2.4" transform="rotate(-10 20 21.5)" fill="#451a03" />
          <rect x="9.5" y="21.6" width="21" height="3.2" transform="rotate(-10 20 21.5)" fill="#f59e0b" />
          <rect x="9.5" y="25" width="21" height="2.4" transform="rotate(-10 20 21.5)" fill="#451a03" />
          <path d="M13 13.5 L16 28.5 M19 12.5 L22 27.5 M25 11.5 L28 26.5" stroke="#92400e" strokeWidth="0.9" opacity="0.45" />
        </>
      );

    case 'savoiardi':
      return (
        <>
          {/* Savoiardi / Pavesini elongated sugar-dusted sponge biscuits */}
          <rect x="9.5" y="16" width="23" height="8" rx="4" transform="rotate(-28 21 20)" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />
          <rect x="8.5" y="18.5" width="23" height="8" rx="4" transform="rotate(14 20 22.5)" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
          <path d="M12 20.5 L27.5 24.3" stroke="#fef3c7" strokeWidth="2.1" strokeLinecap="round" strokeDasharray="2 2.2" />
        </>
      );

    case 'cookie':
      return (
        <>
          <circle cx="20" cy="20" r="12" fill="#d97706" />
          <circle cx="20" cy="20" r="10.2" fill="#f59e0b" />
          <circle cx="15.5" cy="15.5" r="1.9" fill="#451a03" />
          <circle cx="24" cy="15" r="1.6" fill="#451a03" />
          <circle cx="19.5" cy="21" r="2" fill="#451a03" />
          <circle cx="14.5" cy="24.5" r="1.5" fill="#451a03" />
          <circle cx="25" cy="24.5" r="1.8" fill="#451a03" />
        </>
      );

    case 'croissant':
      return (
        <>
          <path d="M8 25.5 C7.5 17 13.5 12 20 12 C26.5 12 32.5 17 32 25.5 C30 27 27.5 26.5 26 24.5 C23.5 22 22 21.5 20 21.5 C18 21.5 16.5 22 14 24.5 C12.5 26.5 10 27 8 25.5 Z" fill="#f59e0b" />
          <path d="M16 13 L15 22.5 M24 13 L25 22.5" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M17.5 15 C19 14.3 21 14.3 22.5 15" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'chocolate':
      return (
        <>
          <rect x="11" y="7" width="18" height="26" rx="2.5" fill="#78350f" />
          <rect x="13" y="9" width="6" height="5" rx="1" fill="#92400e" />
          <rect x="21" y="9" width="6" height="5" rx="1" fill="#92400e" />
          <rect x="13" y="15.5" width="6" height="5" rx="1" fill="#92400e" />
          <rect x="21" y="15.5" width="6" height="5" rx="1" fill="#92400e" />
          <path d="M10 21 L30 24.5 L30 32 C30 33 29 33.8 28 33.8 L12 33.8 C11 33.8 10 33 10 32 Z" fill="#ef4444" />
        </>
      );

    case 'spread':
      return (
        <>
          {/* Nutella / Crema spalmabile / Burro d'arachidi jar */}
          <rect x="12.5" y="7.5" width="15" height="4.5" rx="1.6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" />
          <path d="M11 14 C11 12.5 12.5 12 14 12 L26 12 C27.5 12 29 12.5 29 14 L29.5 31 C29.5 32.8 28 34 26 34 L14 34 C12 34 10.5 32.8 10.5 31 Z" fill="#451a03" />
          <rect x="12" y="19" width="16" height="9.5" rx="1.5" fill="#ffffff" />
          <path d="M14.5 23.8 L25.5 23.8" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="20" cy="23.8" r="1.4" fill="#78350f" />
        </>
      );

    case 'jam':
      return (
        <>
          {/* Marmellata / Confettura berry jar */}
          <rect x="12.5" y="7.5" width="15" height="4.5" rx="1.6" fill="#ef4444" />
          <path d="M11 14 C11 12.5 12.5 12 14 12 L26 12 C27.5 12 29 12.5 29 14 L29.5 31 C29.5 32.8 28 34 26 34 L14 34 C12 34 10.5 32.8 10.5 31 Z" fill="#be123c" />
          <rect x="12.5" y="19" width="15" height="9" rx="1.5" fill="#fff1f2" />
          <circle cx="20" cy="23.5" r="2.4" fill="#e11d48" />
          <path d="M19.5 20.5 L21.5 19.5" stroke="#16a34a" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'honey':
      return (
        <>
          <rect x="12.5" y="7.5" width="15" height="4.5" rx="1.8" fill="#dc2626" />
          <path d="M11 14 C11 12.5 12.5 12 14 12 L26 12 C27.5 12 29 12.5 29 14 L29.5 31 C29.5 32.8 28 34 26 34 L14 34 C12 34 10.5 32.8 10.5 31 Z" fill="#f59e0b" />
          <rect x="12.5" y="19" width="15" height="9" rx="1.5" fill="#fef3c7" />
          <circle cx="20" cy="23.5" r="2.2" fill="#d97706" />
          <path d="M13 15 L27 15" stroke="#fde68a" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'coffee':
      return (
        <>
          <path d="M16 11 C15 9 16.5 7.5 16 6 M22 11 C21 9 22.5 7.5 22 6" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M10 15.5 L27 15.5 L25 28 C24.5 31 22 32.5 18.5 32.5 C15 32.5 12.5 31 12 28 Z" fill="#78350f" />
          <path d="M26.5 17.5 C30 17.5 31.5 19.5 31.5 22 C31.5 24.5 29.5 26 26 26" stroke="#92400e" strokeWidth="2.4" fill="none" />
          <ellipse cx="18.5" cy="15.5" rx="8.5" ry="2.2" fill="#d97706" />
          <rect x="8.5" y="32.5" width="20" height="2.6" rx="1.3" fill="#cbd5e1" />
        </>
      );

    case 'tea':
      return (
        <>
          <path d="M15 11 C14 9 15.5 7.5 15 6 M21 11 C20 9 21.5 7.5 21 6" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M9.5 15.5 L26.5 15.5 L24.5 28.5 C24 31.5 21.5 33 18 33 C14.5 33 12 31.5 11.5 28.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
          <path d="M26 17.5 C29.5 17.5 31 19.5 31 22 C31 24.5 29 26 25.5 26" stroke="#cbd5e1" strokeWidth="2.2" fill="none" />
          <ellipse cx="18" cy="15.5" rx="8.5" ry="2.2" fill="#f59e0b" />
          <path d="M21 15.5 L21 22" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="19" y="21.5" width="4.2" height="5" rx="1" fill="#22c55e" />
        </>
      );

    case 'poultry':
      return (
        <>
          <path d="M23.5 21.5 L29.5 27.5" stroke="#fef3c7" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="30.5" cy="26.5" r="2.2" fill="#fde68a" />
          <circle cx="28.5" cy="29.5" r="2.2" fill="#fde68a" />
          <path d="M11 11.5 C14.5 8 21 9 24.5 13.5 C27 16.5 26.5 21.5 23.5 23.5 C20.5 25.5 15.5 24.5 12 20.5 C8.5 16.5 8 14.5 11 11.5 Z" fill="#ea580c" />
          <path d="M13 13 C15 11.5 17.5 12 19.5 13.5" stroke="#fdba74" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'cured_meat':
      return (
        <>
          <path d="M8.5 24 C8.5 15 15.5 10.5 24 11.5 C29.5 12.2 32 16 31.5 21 C31 26.5 25.5 30.5 17.5 30.5 C11.5 30.5 8.5 27.5 8.5 24 Z" fill="#fb7185" />
          <path d="M11.5 22.5 C13 16 18 13.5 24.5 14 C27.5 14.3 29 17 28.5 20.5 C28 24 23.5 27 17.5 27 C13.5 27 11.5 25 11.5 22.5 Z" fill="#f43f5e" />
          <path d="M14 17.5 C17 16.5 20.5 17 23.5 18.5 M15.5 22.5 C18.5 21.5 22 22 25 23.5" stroke="#ffe4e6" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M8.5 25.5 C10 29 14.5 31.5 21 31" stroke="#fecdd3" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'sausage':
      return (
        <>
          <path d="M9.5 17 C12 10.5 20 9.5 24.5 14 C26.5 16 28 16.5 30.5 15.5" stroke="#dc2626" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M11 16 C13 11.5 19.5 10.8 23.2 14.2" stroke="#fca5a5" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M10.5 26 C14.5 30.5 23 30.5 29.5 24.5" stroke="#ea580c" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M13 26.5 C16.5 29.2 22.5 29 27 25.2" stroke="#fdba74" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="19.5" cy="20.5" r="1.4" fill="#991b1b" />
        </>
      );

    case 'meat':
      return (
        <>
          <path d="M8.5 22 C8.5 14 14.5 9.5 23.5 10.5 C29.5 11.2 32.5 15.5 32.5 21 C32.5 27.5 27.5 31.5 19 31.5 C12 31.5 8.5 27.5 8.5 22 Z" fill="#e11d48" />
          <path d="M11 21.5 C11 15.5 15.8 12.2 23 13 C27.5 13.5 29.8 16.8 29.8 20.8 C29.8 25.5 26 28.5 19 28.5 C13.5 28.5 11 25.5 11 21.5 Z" fill="#fb7185" />
          <circle cx="16.5" cy="19.5" r="2.8" fill="#ffe4e6" />
          <path d="M22.5 20.5 C24.5 19.5 26.5 20.5 27 22.5" stroke="#ffe4e6" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'shrimp':
      return (
        <>
          <path d="M27 13 C31 16 32 23 28 28 C25 31.5 20 32.5 16 30.5 C14 29.5 14.5 26.5 17 26.5 C20 26.5 23 25 24 22 C25 19 23.5 16.5 20 16.5 C16.5 16.5 14 18.5 12 20 L8.5 17 C11 11.5 21.5 9 27 13 Z" fill="#f97316" />
          <path d="M12.5 15.5 C10 13 8 11 7 8.5 M14.5 13.5 C13 10.5 12.5 8.5 13 6.5" stroke="#ea580c" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <circle cx="14.5" cy="15.5" r="1.2" fill="#0f172a" />
          <path d="M25.5 16.5 L29.5 18 M25.5 21.5 L30.5 22" stroke="#fed7aa" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'canned':
      return (
        <>
          <path d="M8.5 15 L31.5 15 L31.5 28.5 C31.5 31.2 26.4 33 20 33 C13.6 33 8.5 31.2 8.5 28.5 Z" fill="#0284c7" />
          <ellipse cx="20" cy="15" rx="11.5" ry="3.8" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.3" />
          <ellipse cx="20" cy="15" rx="7.5" ry="2.2" fill="#cbd5e1" />
          <circle cx="25.5" cy="15" r="1.3" fill="#64748b" />
          <path d="M14 23.5 C16.5 20.5 21 20.5 24.5 23.5 C21 26.5 16.5 26.5 14 23.5 Z" fill="#facc15" />
          <path d="M24 23.5 L27 21.5 L27 25.5 Z" fill="#facc15" />
        </>
      );

    case 'fish':
      return (
        <>
          <path d="M30 20 L35.5 14.5 L34.2 20 L35.5 25.5 Z" fill="#0284c7" />
          <path d="M6.5 20 C10.5 13.5 18 11.5 25 14.5 C28.5 16 30.5 18 31 20 C30.5 22 28.5 24 25 25.5 C18 28.5 10.5 26.5 6.5 20 Z" fill="#38bdf8" />
          <circle cx="12.5" cy="18.5" r="1.7" fill="#0f172a" />
          <circle cx="12" cy="18" r="0.6" fill="#ffffff" />
          <path d="M18.5 16.5 C20 18.5 20 21.5 18.5 23.5" stroke="#bae6fd" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'salt':
      return (
        <>
          <path d="M13 13 C13 9 16 6.5 20 6.5 C24 6.5 27 9 27 13 Z" fill="#94a3b8" />
          <rect x="12" y="12.5" width="16" height="2.8" rx="1.2" fill="#64748b" />
          <circle cx="17.5" cy="9.5" r="0.9" fill="#334155" />
          <circle cx="20" cy="8.5" r="0.9" fill="#334155" />
          <circle cx="22.5" cy="9.5" r="0.9" fill="#334155" />
          <path d="M13 15.5 L27 15.5 L28.5 31.5 C28.5 33 27.3 34 25.8 34 L14.2 34 C12.7 34 11.5 33 11.5 31.5 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.3" />
          <path d="M12.3 24.5 L27.7 24.5 L28 31.5 C28 32.5 27 33.2 25.8 33.2 L14.2 33.2 C13 33.2 12 32.5 12 31.5 Z" fill="#ffffff" />
          <path d="M15.5 17.5 L15 22.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="31.5" cy="12" r="1" fill="#cbd5e1" />
          <circle cx="33" cy="15.5" r="0.9" fill="#94a3b8" />
        </>
      );

    case 'oil':
      return (
        <>
          <rect x="17.5" y="6.5" width="5" height="4" rx="1" fill="#b45309" />
          <path d="M17.5 10.5 L22.5 10.5 L23.5 14.5 L27.5 18.5 L27.5 32.5 C27.5 33.8 26.5 34.5 25 34.5 L15 34.5 C13.5 34.5 12.5 33.8 12.5 32.5 L12.5 18.5 L16.5 14.5 Z" fill="#65a30d" />
          <rect x="14" y="21" width="12" height="8.5" rx="1.5" fill="#fef08a" />
          <circle cx="20" cy="25.2" r="2.2" fill="#4d7c0f" />
        </>
      );

    case 'vinegar':
      return (
        <>
          <rect x="17.5" y="6.5" width="5" height="4" rx="1" fill="#9f1239" />
          <path d="M17.5 10.5 L22.5 10.5 L23.5 14.5 L27 18.5 L27 32.5 C27 33.8 26 34.5 24.5 34.5 L15.5 34.5 C14 34.5 13 33.8 13 32.5 L13 18.5 L16.5 14.5 Z" fill="#4c0519" />
          <rect x="14" y="21" width="12" height="8.5" rx="1.5" fill="#fef3c7" />
          <circle cx="20" cy="25.2" r="2.3" fill="#881337" />
        </>
      );

    case 'tomato_sauce':
      return (
        <>
          <rect x="15.5" y="6.5" width="9" height="4.2" rx="1.4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" />
          <path d="M16 10.7 L24 10.7 L26.5 15 L27.5 32 C27.5 33.5 26.2 34.2 24.5 34.2 L15.5 34.2 C13.8 34.2 12.5 33.5 12.5 32 L13.5 15 Z" fill="#dc2626" />
          <rect x="14" y="19" width="12" height="9.5" rx="1.5" fill="#fff1f2" />
          <circle cx="20" cy="24.2" r="2.6" fill="#ef4444" />
          <path d="M20 21 C21.5 19.8 23 20 22.8 21.5 C21.5 21.8 20.5 21.6 20 21 Z" fill="#16a34a" />
        </>
      );

    case 'sauce':
      return (
        <>
          <rect x="13" y="7.5" width="14" height="4.5" rx="1.5" fill="#16a34a" />
          <path d="M11.5 14 C11.5 12.5 13 12 14.5 12 L25.5 12 C27 12 28.5 12.5 28.5 14 L29 31.5 C29 33 27.5 34 25.5 34 L14.5 34 C12.5 34 11 33 11 31.5 Z" fill="#84cc16" />
          <rect x="13" y="19" width="14" height="9" rx="1.5" fill="#f8fafc" />
          <path d="M16 23.5 L24 23.5" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );

    case 'nuts':
      return (
        <>
          <ellipse cx="14.5" cy="22.5" rx="6" ry="8" transform="rotate(-22 14.5 22.5)" fill="#b45309" />
          <ellipse cx="25.5" cy="21" rx="6" ry="7.5" transform="rotate(18 25.5 21)" fill="#d97706" />
          <circle cx="20" cy="26" r="5.5" fill="#f59e0b" />
          <path d="M13 18.5 C12.5 21 13 23.5 14 25.5 M20 22 L20 30" stroke="#92400e" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'water':
      return (
        <>
          <rect x="17" y="6" width="6" height="3.5" rx="1" fill="#0284c7" />
          <path d="M16.5 9.5 L23.5 9.5 L24.5 13.5 L26.5 16 L26.5 33 C26.5 34 25.6 34.5 24.5 34.5 L15.5 34.5 C14.4 34.5 13.5 34 13.5 33 L13.5 16 L15.5 13.5 Z" fill="#bae6fd" stroke="#38bdf8" strokeWidth="1.3" />
          <rect x="13.8" y="19.5" width="12.4" height="7" fill="#0ea5e9" />
          <path d="M15.5 23 Q17.8 21.5 20 23 T24.5 23" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </>
      );

    case 'beer':
      return (
        <>
          <path d="M26.5 17.5 C30 17.5 31.5 19.5 31.5 22.5 C31.5 25.5 30 27.5 26.5 27.5" stroke="#cbd5e1" strokeWidth="2.4" fill="none" />
          <rect x="11" y="14" width="15.5" height="20" rx="2.5" fill="#f59e0b" />
          <path d="M14.5 19.5 L14.5 30 M18.5 19.5 L18.5 30 M22.5 19.5 L22.5 30" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M9.5 14 C9.5 11.5 11.5 10 14 10 C15.2 8 18 7.5 20 9 C22 7.5 25.5 8.5 26.5 11 C28 11.5 28 14.5 26 15.5 L11.5 15.5 C10 15.5 9.5 14.8 9.5 14 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
        </>
      );

    case 'wine':
      return (
        <>
          <rect x="13" y="6" width="4" height="4" rx="1" fill="#dc2626" />
          <path d="M13 10 L17 10 L17.8 14 L20.5 17.5 L20.5 33 C20.5 34 19.8 34.5 18.8 34.5 L11.2 34.5 C10.2 34.5 9.5 34 9.5 33 L9.5 17.5 L12.2 14 Z" fill="#166534" />
          <rect x="10.8" y="21" width="8.4" height="6.5" rx="1" fill="#fef3c7" />
          <path d="M23 18 L31.5 18 L30.8 22.5 C30.5 24.8 29 26.2 27.2 26.2 C25.5 26.2 24 24.8 23.7 22.5 Z" fill="#be123c" />
          <path d="M27.2 26.2 L27.2 33.5 M24 33.5 L30.5 33.5" stroke="#cbd5e1" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'soda':
      return (
        <>
          <rect x="12.5" y="9" width="15" height="24" rx="3" fill="#ef4444" />
          <rect x="13" y="7.5" width="14" height="3" rx="1.4" fill="#cbd5e1" />
          <rect x="13" y="31.5" width="14" height="2.5" rx="1.2" fill="#cbd5e1" />
          <path d="M12.5 22 L27.5 17.5 L27.5 21 L12.5 25.5 Z" fill="#ffffff" opacity="0.92" />
          <circle cx="17" cy="14" r="1.2" fill="#fca5a5" />
          <circle cx="22.5" cy="27.5" r="1.3" fill="#fca5a5" />
        </>
      );

    case 'juice':
      return (
        <>
          <path d="M22.5 15 L25.5 7 L29.5 7" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M12.5 15 L27.5 15 L25.5 33 C25.3 34 24.5 34.5 23.5 34.5 L16.5 34.5 C15.5 34.5 14.7 34 14.5 33 Z" fill="#fb923c" />
          <ellipse cx="20" cy="15" rx="7.5" ry="2" fill="#fed7aa" />
          <circle cx="20" cy="24.5" r="3.4" fill="#facc15" />
        </>
      );

    case 'ice_cream':
      return (
        <>
          <path d="M12 21 L28 21 L20 35 Z" fill="#f59e0b" />
          <circle cx="16.5" cy="17" r="5" fill="#f472b6" />
          <circle cx="23.5" cy="17" r="5" fill="#60a5fa" />
          <circle cx="20" cy="13" r="5.2" fill="#fef08a" />
        </>
      );

    case 'frozen':
      return (
        <>
          <rect x="9.5" y="10.5" width="21" height="19" rx="4" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.4" />
          <path d="M20 13.5 L20 26.5 M14.4 16.8 L25.6 23.2 M25.6 16.8 L14.4 23.2" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="20" r="2" fill="#38bdf8" />
        </>
      );

    case 'paper':
      return (
        <>
          <path d="M10.5 13 L29.5 13 L29.5 30 C29.5 32 25.2 33.5 20 33.5 C14.8 33.5 10.5 32 10.5 30 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
          <ellipse cx="20" cy="13" rx="9.5" ry="3.6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.3" />
          <ellipse cx="20" cy="13" rx="3.4" ry="1.4" fill="#94a3b8" />
          <path d="M25.5 16.5 L25.5 29" stroke="#e2e8f0" strokeWidth="1.6" strokeDasharray="3 2" />
        </>
      );

    case 'tape':
      return (
        <>
          {/* Scotch / masking / adhesive tape roll with peeled sticky tail */}
          <path d="M18 29.5 L34.5 29.5 L33 25 L22 25 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="18" cy="19.5" r="11.2" fill="#facc15" stroke="#ca8a04" strokeWidth="1.2" />
          <circle cx="18" cy="19.5" r="9.4" fill="#fef08a" />
          <circle cx="18" cy="19.5" r="5" fill="#d97706" />
          <circle cx="18" cy="19.5" r="3.4" fill="#f8fafc" stroke="#b45309" strokeWidth="0.9" />
          <path d="M11.5 15 C13 12.5 15.5 11.5 18.5 11.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" fill="none" />
        </>
      );

    case 'glue':
      return (
        <>
          <path d="M18 6.5 L22 6.5 L23 12 L17 12 Z" fill="#f59e0b" />
          <rect x="15.5" y="11.5" width="9" height="3" rx="1" fill="#d97706" />
          <path d="M13 14.5 L27 14.5 L28 31.5 C28 33 26.8 34 25 34 L15 34 C13.2 34 12 33 12 31.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
          <rect x="13.5" y="19.5" width="13" height="9" rx="1.5" fill="#ef4444" />
          <circle cx="20" cy="24" r="2.1" fill="#fde047" />
        </>
      );

    case 'battery':
      return (
        <>
          <rect x="17" y="6" width="6" height="3" rx="1" fill="#94a3b8" />
          <rect x="13" y="9" width="14" height="25" rx="2.5" fill="#1e293b" />
          <rect x="13" y="9" width="14" height="9" rx="2" fill="#f59e0b" />
          <path d="M20 11.5 L20 15.5 M18 13.5 L22 13.5" stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M17.5 25 L22.5 25" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'bulb':
      return (
        <>
          <path d="M15.5 24 C12 21.5 10.5 18 10.5 14.5 C10.5 9.2 14.8 5.5 20 5.5 C25.2 5.5 29.5 9.2 29.5 14.5 C29.5 18 28 21.5 24.5 24 L23.8 27.5 L16.2 27.5 Z" fill="#fde047" stroke="#eab308" strokeWidth="1.2" />
          <path d="M15.5 12 C14.5 14 14.8 16.5 16 18" stroke="#fef9c3" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <rect x="16" y="27.5" width="8" height="4.5" rx="1" fill="#94a3b8" />
          <path d="M17.5 32 L22.5 32 L21.5 34.5 L18.5 34.5 Z" fill="#64748b" />
        </>
      );

    case 'tools':
      return (
        <>
          <path d="M25.5 8.5 C22.5 8.5 20.2 10.8 20.2 13.8 C20.2 14.5 20.4 15.2 20.6 15.8 L11 25.4 C9.6 26.8 9.6 29 11 30.4 C12.4 31.8 14.6 31.8 16 30.4 L25.6 20.8 C26.2 21 26.9 21.2 27.6 21.2 C30.6 21.2 32.8 18.8 32.8 15.8 C32.8 14.8 32.5 13.8 32 13 L28.5 16.5 L24.8 12.8 L28.3 9.3 C27.5 8.8 26.5 8.5 25.5 8.5 Z" fill="#64748b" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="13.5" cy="27.9" r="1.2" fill="#f8fafc" />
        </>
      );

    case 'spray':
      return (
        <>
          <rect x="13" y="9" width="7.5" height="4.5" rx="1.2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
          <circle cx="18.5" cy="11.2" r="1.1" fill="#0284c7" />
          <path d="M22.5 10 L26.5 8.2 M23 11.5 L28 11.5 M22.5 13 L26.5 14.8" stroke="#38bdf8" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M11 16 C11 14 13.5 13.2 16.8 13.2 C20.1 13.2 22.5 14 22.5 16 L22.5 32 C22.5 33.4 21.4 34.2 19.8 34.2 L13.7 34.2 C12.1 34.2 11 33.4 11 32 Z" fill="#0ea5e9" />
          <rect x="12" y="19" width="9.5" height="9" rx="1.2" fill="#ffffff" opacity="0.92" />
          <circle cx="16.8" cy="23.5" r="2.2" fill="#0284c7" />
        </>
      );

    case 'socks':
      return (
        <>
          <path d="M11 8.5 L18 8.5 L18 22.5 L24.2 26.5 C25.6 27.4 26 29.3 25 30.8 C24 32.3 22 32.6 20.5 31.7 L12.5 26.8 C11.4 26.1 11 25 11 23.6 Z" fill="#64748b" />
          <rect x="11" y="8.5" width="7" height="3.2" rx="0.8" fill="#cbd5e1" />
          <path d="M19 10 L26 10 L26 23.5 L31.8 27.3 C33.2 28.2 33.5 30.1 32.6 31.6 C31.6 33.1 29.6 33.4 28.1 32.5 L20.5 27.8 C19.4 27.1 19 26 19 24.6 Z" fill="#3b82f6" />
          <rect x="19" y="10" width="7" height="3.2" rx="0.8" fill="#93c5fd" />
        </>
      );

    case 'hygiene':
      return (
        <>
          <path d="M16 8 L25 8 M20 8 L20 12.5" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="17" y="11" width="6" height="3.5" rx="1" fill="#0d9488" />
          <path d="M12.5 16.5 C12.5 14.8 14 14 16 14 L24 14 C26 14 27.5 14.8 27.5 16.5 L27.5 32 C27.5 33.5 26.2 34.5 24.5 34.5 L15.5 34.5 C13.8 34.5 12.5 33.5 12.5 32 Z" fill="#14b8a6" />
          <rect x="14.5" y="20" width="11" height="8" rx="1.5" fill="#ffffff" />
          <path d="M20 21.5 C20 21.5 21.8 23.6 21.8 24.8 C21.8 25.8 21 26.5 20 26.5 C19 26.5 18.2 25.8 18.2 24.8 C18.2 23.6 20 21.5 20 21.5 Z" fill="#2dd4bf" />
        </>
      );

    case 'sponge':
      return (
        <>
          <rect x="9" y="13" width="22" height="6" rx="2.5" fill="#16a34a" />
          <rect x="9" y="17.5" width="22" height="12.5" rx="3" fill="#facc15" />
          <circle cx="14.5" cy="22" r="1.2" fill="#ca8a04" opacity="0.55" />
          <circle cx="21" cy="25.5" r="1.4" fill="#ca8a04" opacity="0.55" />
          <circle cx="25.5" cy="22" r="1.1" fill="#ca8a04" opacity="0.55" />
          <circle cx="28" cy="10.5" r="2.2" fill="#bae6fd" />
          <circle cx="13" cy="10" r="1.5" fill="#e0f2fe" />
        </>
      );

    case 'trash_bag':
      return (
        <>
          <path d="M16 12 L14 8 L20 10 L26 8 L24 12 Z" fill="#475569" />
          <rect x="16" y="11" width="8" height="2.8" rx="1.4" fill="#0ea5e9" />
          <path d="M15.5 13.5 L24.5 13.5 C28.5 18 30.5 23.5 29.5 30 C29 32.8 26.5 34.2 20 34.2 C13.5 34.2 11 32.8 10.5 30 C9.5 23.5 11.5 18 15.5 13.5 Z" fill="#334155" />
          <path d="M14.5 19 C13.8 22.5 13.8 26 14.8 29" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'cleaning':
      return (
        <>
          <path d="M16 9 L25 9 L26.5 12 L22 12 L22 14.5 L17.5 14.5 L17.5 11.5 L15 11.5 Z" fill="#0284c7" />
          <path d="M15.5 14.5 L24 14.5 L27 21 L27 32.5 C27 33.8 26 34.5 24.5 34.5 L14.5 34.5 C13 34.5 12 33.8 12 32.5 L12 21 Z" fill="#38bdf8" />
          <rect x="14.5" y="21.5" width="10" height="7.5" rx="1.5" fill="#ffffff" />
          <path d="M29.5 9.5 L30.2 11.5 L32 12.2 L30.2 12.9 L29.5 14.8 L28.8 12.9 L27 12.2 L28.8 11.5 Z" fill="#facc15" />
        </>
      );

    case 'whole_grain':
      return (
        <>
          <path d="M20 34.5 L20 9.5" stroke="#b45309" strokeWidth="2.1" strokeLinecap="round" />
          <ellipse cx="16.2" cy="14" rx="2.6" ry="4.1" transform="rotate(-32 16.2 14)" fill="#f59e0b" />
          <ellipse cx="23.8" cy="14" rx="2.6" ry="4.1" transform="rotate(32 23.8 14)" fill="#d97706" />
          <ellipse cx="15.8" cy="20" rx="2.7" ry="4.3" transform="rotate(-34 15.8 20)" fill="#d97706" />
          <ellipse cx="24.2" cy="20" rx="2.7" ry="4.3" transform="rotate(34 24.2 20)" fill="#f59e0b" />
          <ellipse cx="16.2" cy="26.2" rx="2.7" ry="4.2" transform="rotate(-32 16.2 26.2)" fill="#f59e0b" />
          <ellipse cx="23.8" cy="26.2" rx="2.7" ry="4.2" transform="rotate(32 23.8 26.2)" fill="#b45309" />
          <ellipse cx="20" cy="9.5" rx="2.2" ry="3.8" fill="#fbbf24" />
        </>
      );

    case 'pantry':
    default: {
      const cleanName = productName.trim();
      const firstChar = cleanName.charAt(0).toUpperCase();
      const initial = /[A-Z0-9À-ÖØ-Þ]/.test(firstChar) ? firstChar : '?';
      return (
        <>
          <circle
            cx="20"
            cy="20"
            r="15.5"
            strokeWidth="1.8"
            className="fill-slate-100 stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600"
          />
          <text
            x="20"
            y="20.8"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="17"
            fontWeight="800"
            fontFamily="var(--font-sans)"
            className="fill-slate-600 dark:fill-slate-200"
          >
            {initial}
          </text>
        </>
      );
    }
  }
}

export const GroceryProductArt = React.memo(function GroceryProductArt({
  name,
  category,
  notes,
  className = 'w-9 h-9',
  muted = false,
  tempDashed = false,
}: GroceryProductArtProps) {
  const artKey = resolveGroceryArtKey(name, category, notes);
  const combinedNorm = normalizeGroceryText(`${name} ${notes || ''}`);
  const isWholeGrain = /\b(integrale|integrali|farro|kamut|venere)\b/.test(combinedNorm);

  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={`${className} shrink-0 select-none pointer-events-none transition-all duration-200`}
    >
      {tempDashed && (
        <circle
          cx="20"
          cy="20"
          r="18.25"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="3.5 2.5"
          strokeLinecap="round"
          className="text-emerald-500/75 dark:text-emerald-400/75"
        />
      )}
      <g
        transform={tempDashed ? 'translate(20 20) scale(0.84) translate(-20 -20)' : undefined}
        className={
          muted
            ? 'opacity-65 saturate-[0.55] transition-all duration-200'
            : 'opacity-100 transition-all duration-200'
        }
      >
        {renderArtVector(artKey, isWholeGrain, name)}
      </g>
    </svg>
  );
});
