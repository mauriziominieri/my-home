import React from 'react';
import { normalizeGroceryText } from '../utils/grocerySmartSearch';

export type GroceryArtKey =
  | 'apple'
  | 'banana'
  | 'orange'
  | 'lemon'
  | 'lime'
  | 'grapefruit'
  | 'strawberry'
  | 'raspberry'
  | 'blueberry'
  | 'cherry'
  | 'grape'
  | 'peach'
  | 'apricot'
  | 'plum'
  | 'melon'
  | 'watermelon'
  | 'kiwi'
  | 'pineapple'
  | 'avocado'
  | 'mango'
  | 'coconut'
  | 'pomegranate'
  | 'fig'
  | 'pear'
  | 'tomato'
  | 'carrot'
  | 'spinach'
  | 'greens'
  | 'rucola'
  | 'radicchio'
  | 'cabbage'
  | 'herbs_rosemary'
  | 'herbs_sage'
  | 'herbs_basil'
  | 'herbs_parsley'
  | 'herbs_mint'
  | 'herbs_thyme'
  | 'herbs_bay'
  | 'herbs_chives'
  | 'herbs'
  | 'celery'
  | 'fennel'
  | 'artichoke'
  | 'asparagus'
  | 'cucumber'
  | 'zucchini'
  | 'eggplant'
  | 'pepper'
  | 'chili'
  | 'broccoli'
  | 'cauliflower'
  | 'pumpkin'
  | 'corn'
  | 'radish'
  | 'ginger'
  | 'potato'
  | 'onion'
  | 'golden_onion'
  | 'scallion'
  | 'garlic'
  | 'mushroom'
  | 'porcini'
  | 'truffle'
  | 'olive'
  | 'legumes'
  | 'beans'
  | 'green_beans'
  | 'chickpeas'
  | 'lentils'
  | 'milk'
  | 'plant_milk'
  | 'eggs'
  | 'ricotta'
  | 'mozzarella'
  | 'burrata'
  | 'scamorza'
  | 'brie'
  | 'feta'
  | 'cream_cheese'
  | 'sottilette'
  | 'parmesan'
  | 'gorgonzola'
  | 'cream'
  | 'cheese'
  | 'yogurt'
  | 'greek_yogurt'
  | 'fruit_yogurt'
  | 'gourmet_yogurt'
  | 'butter'
  | 'tofu'
  | 'tortellini'
  | 'tortelloni'
  | 'lasagna'
  | 'gnocchi'
  | 'spaghetti'
  | 'penne'
  | 'rigatoni'
  | 'sedani'
  | 'fusilli'
  | 'farfalle'
  | 'orecchiette'
  | 'tagliatelle'
  | 'pasta'
  | 'rice'
  | 'piadina'
  | 'pizza'
  | 'bread'
  | 'breadcrumbs'
  | 'cereal_bread'
  | 'burger_buns'
  | 'saltimbocca_bun'
  | 'bread_sliced'
  | 'baguette'
  | 'panettone'
  | 'muffin'
  | 'donut'
  | 'chips'
  | 'pretzel'
  | 'popcorn'
  | 'cracker'
  | 'grissini'
  | 'taralli'
  | 'rice_cake'
  | 'sugar'
  | 'flour'
  | 'baking_yeast'
  | 'cookie_abbracci'
  | 'cookie_gocciole'
  | 'cookie_pandistelle'
  | 'cookie_macine'
  | 'cookie_ritornelli'
  | 'cookie_oro'
  | 'cookie_digestive'
  | 'cookie_misura'
  | 'cookie_orociok'
  | 'cookie_nascondini'
  | 'cookie_oreo'
  | 'cookie_ringo'
  | 'cookie_pavesini'
  | 'cookie_baiocchi'
  | 'cookie_tarallucci'
  | 'cookie_galletti'
  | 'cookie_cuordimela'
  | 'cookie_scacchieri'
  | 'cookie_batticuori'
  | 'cookie_spicchi'
  | 'cookie_campagnole'
  | 'cookie_sandwich'
  | 'cookie_grisbi'
  | 'cookie_coconut'
  | 'cookie_filipinos'
  | 'cookie_togo'
  | 'biscuit_stick'
  | 'cookie'
  | 'rusk'
  | 'wafer'
  | 'savoiardi'
  | 'plumcake'
  | 'tartlet'
  | 'kinder_milk'
  | 'merendina'
  | 'candy_bar'
  | 'candy'
  | 'croissant'
  | 'cereal'
  | 'chocolate'
  | 'cocoa_powder'
  | 'chocolate_chips'
  | 'dark_chocolate'
  | 'milk_chocolate'
  | 'spread'
  | 'peanut_butter'
  | 'jam'
  | 'honey'
  | 'coffee'
  | 'coffee_pod'
  | 'espresso_pack'
  | 'tea'
  | 'iced_tea'
  | 'poultry'
  | 'mortadella'
  | 'salame'
  | 'prosciutto_cotto'
  | 'prosciutto_crudo'
  | 'speck'
  | 'bresaola'
  | 'pancetta_bacon'
  | 'guanciale'
  | 'nduja'
  | 'cured_meat'
  | 'sausage'
  | 'burger'
  | 'steak'
  | 'ground_meat'
  | 'meatballs'
  | 'skewer'
  | 'roast'
  | 'cutlet'
  | 'meat'
  | 'shrimp'
  | 'mussels'
  | 'octopus'
  | 'swordfish'
  | 'salmon_fillet'
  | 'fish_fillet'
  | 'anchovy'
  | 'canned'
  | 'fish'
  | 'salt'
  | 'spices'
  | 'oil'
  | 'vinegar'
  | 'soy_sauce'
  | 'tomato_sauce'
  | 'mustard'
  | 'pesto'
  | 'sauce'
  | 'soup'
  | 'nuts'
  | 'nuts_pistachio'
  | 'nuts_walnut'
  | 'nuts_hazelnut'
  | 'nuts_almond'
  | 'nuts_pine'
  | 'seeds_chia'
  | 'seeds_flax'
  | 'water'
  | 'energy_drink'
  | 'beer'
  | 'wine'
  | 'white_wine'
  | 'aperitif'
  | 'spirits'
  | 'soda'
  | 'juice'
  | 'ice_cream'
  | 'ice'
  | 'frozen'
  | 'paper'
  | 'masking_tape'
  | 'electrical_tape'
  | 'tape'
  | 'glue'
  | 'pen'
  | 'notebook'
  | 'metronome'
  | 'music'
  | 'watch'
  | 'cookware'
  | 'ladle'
  | 'wooden_spoon'
  | 'kitchen_spatula'
  | 'dustpan'
  | 'fork'
  | 'spoon'
  | 'kitchen_knife'
  | 'cutlery'
  | 'pot'
  | 'moka'
  | 'plate'
  | 'glass_cup'
  | 'mug'
  | 'bottle_flask'
  | 'cutting_board'
  | 'grater'
  | 'colander'
  | 'whisk'
  | 'rolling_pin'
  | 'baking_mat'
  | 'container'
  | 'appliance'
  | 'linen'
  | 'candle'
  | 'plant'
  | 'bag'
  | 'car_part'
  | 'book'
  | 'battery'
  | 'bulb'
  | 'tools'
  | 'scissors'
  | 'cable'
  | 'umbrella'
  | 'lighter'
  | 'spray'
  | 'socks'
  | 'underwear'
  | 'bra'
  | 'undershirt'
  | 'tshirt'
  | 'polo'
  | 'shirt'
  | 'sweater'
  | 'jeans'
  | 'pants'
  | 'skirt'
  | 'dress'
  | 'jacket'
  | 'pajamas'
  | 'swimwear'
  | 'hat'
  | 'scarf'
  | 'gloves'
  | 'belt'
  | 'shoes'
  | 'slippers'
  | 'mentadent'
  | 'toothpaste'
  | 'deodorant'
  | 'perfume'
  | 'wax_strips'
  | 'lycia_pads'
  | 'malizia_bath_foam'
  | 'face_soap'
  | 'heliocare_spray'
  | 'viakal'
  | 'hygiene'
  | 'medicine'
  | 'pet_food'
  | 'sponge'
  | 'trash_bag'
  | 'dishwasher_salt'
  | 'detergent_pod'
  | 'ace_detergent'
  | 'spuma_sciampagna'
  | 'coccolino_softener'
  | 'rio_casamia'
  | 'svelto_refill'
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
  // DIY, tape, hardware, pet, pharmacy & household overrides first
  {
    pattern: /\bpanna\s+(?:spray|montata|fresca|da\s+cucina)\b/,
    key: 'cream',
  },
  {
    pattern: /\b(croccantin\w*|cibo\s+(?:per\s+)?(?:can[ei]|gatt[io])|lettiera|umido\s+(?:can[ei]|gatt[io])|snack\s+(?:can[ei]|gatt[io]))\b/,
    key: 'pet_food',
  },
  {
    pattern: /\b(cerott\w*|tachipirina|ibuprofene|aspirina|paracetamolo|vitamin\w*|integrator\w*\s+(?:alimentar|salin)|termometro|benda|garza|disinfettante\s+ferite|saturimetro|sfigmomanometro)\b/,
    key: 'medicine',
  },
  {
    pattern: /\b(metronom\w*)\b/,
    key: 'metronome',
  },
  {
    pattern: /\b(accordator\w*|leggio|chitarr\w*|pianofort\w*|piano\s+elettrico|tastiera\s+musicale|violin\w*|violoncell\w*|flaut\w*\s+(?:dolce|traverso)|armonica|ukulele|spartit\w*|plettro|plettri|corde\s+(?:chitarra|violino|basso)|bacchette\s+batteria|batteria\s+musicale|piatti\s+batteria|diapason|microfono|cassa\s+(?:bluetooth|audio)|speaker)\b/,
    key: 'music',
  },
  {
    pattern: /\b(orologi\w*|svegli[ae]|cronometro|timer(?:\s+cucina)?|smartwatch)\b/,
    key: 'watch',
  },
  {
    pattern:
      /\b(profumator[ei](?!\s+auto)|profumabiancheria|profuma\s*(?:biancheria|armadi|cassetti|vestiti|bucato)|eau\s+de\s+(?:parfum|toilette)|acqua\s+di\s+colonia|profum[io](?!(?:\s+di)?\s+(?:tartufo|bosco|agrumi|funghi)))\b/,
    key: 'perfume',
  },
  // Clothing, Underwear, Footwear & Wearable Accessories
  {
    pattern: /\b(costum[ei](?:\s+da\s+bagno)?|bikini|boxer\s+mare|slip\s+mare)\b/,
    key: 'swimwear',
  },
  {
    pattern: /\b(pigiam[ai]|camicia\s+da\s+notte)\b/,
    key: 'pajamas',
  },
  {
    pattern: /\b(reggisen[io]|brassiere|bralette)\b/,
    key: 'bra',
  },
  {
    pattern: /\b(canottier\w*|canott[ae])\b/,
    key: 'undershirt',
  },
  {
    pattern: /\b(mutand\w*|slip|boxer|perizoma|culotte|intimo|biancheria\s+intima)\b/,
    key: 'underwear',
  },
  {
    pattern: /\b(calzin[io]?|calz[ae]|collant|fantasmin[io]|calzetton[ei])\b/,
    key: 'socks',
  },
  {
    pattern: /\b(polo|maglietta\s+polo)\b/,
    key: 'polo',
  },
  {
    pattern: /\b(camici[ae]|camicie|camicett[ae]|blus[ae])\b/,
    key: 'shirt',
  },
  {
    pattern: /\b(maglion[ei]|pullover|cardigan|dolcevita|felp[ae])\b/,
    key: 'sweater',
  },
  {
    pattern: /\b(magliett\w*|t[\s-]*shirt|magli[ae](?:\s+\w+)*|lupett[io]|crop\s+top|top\s+(?:donna|sportiv\w*|cotone|intimo))\b/,
    key: 'tshirt',
  },
  {
    pattern: /\b(pantalon[ei]\s+(?:jeans|denim)|jeans|denim)\b/,
    key: 'jeans',
  },
  {
    pattern: /\b(pantaloncin[io]|pantalon[ei]|shorts|leggings|pantacollant|tut[ae]|calzamagli[ae])\b/,
    key: 'pants',
  },
  {
    pattern: /\b(gonn[ae]|minigonn[ae])\b/,
    key: 'skirt',
  },
  {
    pattern: /\b(vestit[io]|abit[io]|prendisole|tubin[io])\b/,
    key: 'dress',
  },
  {
    pattern: /\b(giacc[ae]|giubbott[io]|giubott[io]|cappott[io]|impermeabil[ei]|trench|k[\s-]*way|smanicat[io]|gilet|piumino\s+(?:giubbotto|uomo|donna|bambin\w*|invernale|corto|lungo|smanicato|leggero|con\s+cappuccio))\b/,
    key: 'jacket',
  },
  {
    pattern: /^(?!.*\b(?:senatore|farina|pasta|semola|capelli)\b).*\b(cappell[io]|cappellin[io]|berrett[io]|basco|cuffia(?:\s+(?:da\s+)?(?:lana|invernale|piscina))?)\b/,
    key: 'hat',
  },
  {
    pattern: /\b(sciarp[ae]|scaldacollo|foulard|bandan[ae])\b/,
    key: 'scarf',
  },
  {
    pattern: /^(?!.*\b(?:forno|cucina|lattice|nitrile|pulizie|monouso|usa\s+e\s+getta|gomma|giardinaggio)\b).*\b(guant[io](?:\s+\w+)*)\b/,
    key: 'gloves',
  },
  {
    pattern: /\b(cintur[ae](?:\s+(?:uomo|donna|pelle|cuoio))?)\b/,
    key: 'belt',
  },
  {
    pattern: /^(?!.*\b(?:elettric\w*|presa|pane|artigianale|rustic\w*|integrale|farina|fornaio)\b).*\b(ciabatt[ae]|pantofol[ae])\b/,
    key: 'slippers',
  },
  {
    pattern: /\b(scarp[ae]|sneakers|stival\w*|sandal\w*|infradito|mocassin\w*|anfibi|scarpon\w*|scarpin\w*)\b/,
    key: 'shoes',
  },
  {
    pattern: /\bmentadent\b/,
    key: 'mentadent',
  },
  {
    pattern: /\b(dentifricio|spazzolin\w*|collutorio|filo\s+interdentale)\b/,
    key: 'toothpaste',
  },
  {
    pattern: /\b(deodorante(?!(?:\s+ambiente|\s+auto))|rasoi[io]?|lamett\w*)\b/,
    key: 'deodorant',
  },
  {
    pattern: /\b(tergicristall\w*|spazzole\s+auto|liquido\s+(?:tergicristalli|radiatore|freni)|antigelo|adblue|tappetini\s+auto|profumatore\s+auto|deodorante\s+auto|catene\s+da\s+neve|coprivolante|parasole\s+auto|cavi\s+batteria\s+auto|casco|camera\s+d\s*aria|catena\s+bici)\b/,
    key: 'car_part',
  },
  {
    pattern: /\bheliocare\b/,
    key: 'heliocare_spray',
  },
  {
    pattern: /\bviakal\b/,
    key: 'viakal',
  },
  {
    pattern: /\b(spray|bombolett[ae]?|wd\s*-?40|svitol|lubrificant\w*|sbloccant\w*|insetticida|olio\s+(?:motore|lubrificante|freni|catena))\b/,
    key: 'spray',
  },
  {
    pattern: /\b((?:nastro|scotch)(?:\s+da)?\s+(?:isolante|elettricist\w*)|nastro\s+nero)\b/,
    key: 'electrical_tape',
  },
  {
    pattern: /\b((?:scotch|nastro)(?:\s+di)?\s+carta|carta\s+gommata|(?:nastro\s+(?:da\s+)?)?mascheratura)\b/,
    key: 'masking_tape',
  },
  {
    pattern: /\b(scotch(?:\s+\w+)*|nastro(?:\s+(?:adesivo|carta|isolante|americano|pacchi|biadesivo))?|biadesivo|carta\s+gommata|mascheratura)\b/,
    key: 'tape',
  },
  {
    pattern: /\b(colla(?!\s+di\s+pesce)(?:\s+(?:stick|vinilica|a\s+caldo|rapida))?|supercolla|attack|vinavil|silicone|stucco)\b/,
    key: 'glue',
  },
  {
    pattern: /\b(cavo\s+usb|cav[oi]|penna\s+usb|chiavetta\s+usb|usb|caricabatter\w*|multipres\w*|ciabatta\s+elettrica|adattator\w*|prolung\w*|cuffi[ae]|auricolar\w*|mouse|tastiera|power\s*bank|hard\s+disk|sd\s*card)\b/,
    key: 'cable',
  },
  {
    pattern: /\b(penn[ae]\s+(?:biro|bic|a\s+sfera|gel|stilograf\w*|cancellabil\w*|colorat\w*|touch|da\s+scrivere|nere?|blu|ross[ae]|verd[ei]|ufficio|scuola)|penn[ae]\s+d[ai]\s+scrivere|penna(?!\s+(?:rigate|all\s*arrabbiata|pesto|sugo))|biro|pennarell\w*|evidenziator\w*|matit[ae]|pastell\w*|gessett\w*|bianchett\w*|correttor\w*|temperamatit\w*|gomm[ae]\s+(?:da|per)\s+cancellare|cancelleria)\b/,
    key: 'pen',
  },
  {
    pattern: /\b(quadern[io]|bloc\s*notes|block\s*notes|agenda|diario|post\s*-?\s*it|fogli(?:\s+a[345])?|carta\s+(?:per\s+)?stampant\w*|carta\s+a[345]|risma|righell[io]|buste\s+(?:trasparenti|forate|portadocumenti)|cartellin[ae]|raccoglitor\w*)\b/,
    key: 'notebook',
  },
  {
    pattern: /\b(libr[io]|romanz[io]|fumett[io]|manga|rivist[ae]|settimana\s+enigmistica|cruciverba|puzzle|gioco\s+da\s+tavolo|carte\s+da\s+gioco|mazzo\s+di\s+carte)\b/,
    key: 'book',
  },
  {
    pattern: /\b(pil[ae]|batteri[ae](?:\s+(?:aa|aaa|stilo|ministilo|bottone|9v))?|stilo|ministilo)\b/,
    key: 'battery',
  },
  {
    pattern: /\b(lampadin\w*|farett[io]|tubo\s+led|torci[ae]|pila\s+torcia)\b/,
    key: 'bulb',
  },
  {
    pattern: /\b(forbic[ei]|taglierin\w*)\b/,
    key: 'scissors',
  },
  {
    pattern: /\b(ombrell\w*)\b/,
    key: 'umbrella',
  },
  {
    pattern: /\b(accendin\w*|fiammifer\w*)\b/,
    key: 'lighter',
  },
  {
    pattern: /\b(pinz[ae]\s+(?:da\s+)?(?:cucina|griglia|ghiaccio)|apriscatol\w*|apribottigli\w*|levatapp[io]|schiaccianoc\w*|frust[ae]\s+(?:da\s+)?cucina|frustin[io]|sbattitore\s+manuale)\b/,
    key: 'whisk',
  },
  {
    pattern: /\b(vit[ei]|chiod[io]|tassell[io]|cacciavit\w*|martell\w*|pinz[ae]|chiave\s+inglese|trapano|livella|coltellin[io](?:\s+svizzer\w*)?|metro(?:\s+(?:a\s+nastro|pieghevole))?|fascett[ae]|lucchett\w*|pasta\s+(?:abrasiva|termica|sigillante))\b/,
    key: 'tools',
  },
  {
    pattern: /\b(carta\s+(?:igienica|da\s+forno|forno|assorbente|casa)|scottex|rotolon[ie]?|tovagliol[io]?|fazzolett[io]?|pellicol[ae]?|alluminio|stagnola|piatti\s+di\s+carta|bicchieri\s+di\s+carta|tovagliett\w*)\b/,
    key: 'paper',
  },
  {
    pattern: /\b(sacch[io]|sacchett[io]|spazzatur[ae]|immondizi[ae]|patum[ei])\b/,
    key: 'trash_bag',
  },
  {
    pattern: /^(?!.*\b(?:asciugaman\w*|telo|accappatoio)\b).*\b(spugn[ae]?|pagliett[ae]?|panno\s+microfibra)\b/,
    key: 'sponge',
  },
  {
    pattern: /\b(sale\s+(?:per\s+|da\s+)?lavastovigl\w*|lavastovigl\w*\s+sale|dexal\s+sale)\b/,
    key: 'dishwasher_salt',
  },
  {
    pattern: /\b(pastigli\w*\s+(?:lavastoviglie|lavatrice)|capsul\w*\s+(?:lavatrice|lavastoviglie)|brillantante|finish|fairy)\b/,
    key: 'detergent_pod',
  },
  {
    pattern: /^(?!.*\b(?:succo|succhi|bevanda|nettare|spremuta|drink|bibita|brik|tetra)\b).*\bace\b/,
    key: 'ace_detergent',
  },
  {
    pattern: /\b(spuma(?:\s+di)?\s+sciampagna|sciampagna)\b/,
    key: 'spuma_sciampagna',
  },
  {
    pattern: /\bcoccolin[oi]\b/,
    key: 'coccolino_softener',
  },
  {
    pattern: /\b(rio\s*casa\s*mia|casa\s*mia\s+rio)\b/,
    key: 'rio_casamia',
  },
  {
    pattern: /\b(?:svelto\b.*\b(?:eco\s*)?ricaric\w*|(?:eco\s*)?ricaric\w*\b.*\bsvelto)\b/,
    key: 'svelto_refill',
  },
  {
    pattern: /\b(detersiv\w*|candeggina|varechina|amuchina|ammorbidente|sgrassatore|lavastoviglie|lavapiatti|anticalcare|disinfettante|lysoform|viakal|svelto|pril|dixan|dash|pasta\s+lavamani|acqua\s+(?:distillata|demineralizzata))\b/,
    key: 'cleaning',
  },
  {
    pattern: /\b(macchina\s+(?:del|da|per)\s+caffe|tostapane|frullatore|minipimer|mixer|friggitrice(?:\s+ad\s+aria)?|bollitore|ferro\s+da\s+stiro|aspirapolvere|phon|asciugacapelli|piastra\s+capelli|bilancia(?:\s+(?:cucina|pesapersone))?|ventilatore|stufetta|umidificatore|microonde|spremiagrumi|impastatrice)\b/,
    key: 'appliance',
  },
  {
    pattern: /\b(caffe(?:\s+\w+)*\s+moka|moka\s+caffe|caffe\s+(?:macinato|in\s+grani|solubile)|lavazza|illy)\b/,
    key: 'espresso_pack',
  },
  {
    pattern: /\b(caffettier\w*|moka)\b/,
    key: 'moka',
  },
  {
    pattern: /\b(mestol\w*|schiumarol\w*)\b/,
    key: 'ladle',
  },
  {
    pattern: /\b(cucchiarell\w*|cucchiaio\s+di\s+legno|mescol\w*)\b/,
    key: 'wooden_spoon',
  },
  {
    pattern: /\b(spatol\w*(?:\s+(?:da\s+|per\s+)?(?:cucina|legno|silicone|dolci|torte|pasticceria))?|palett\w*\s+(?:(?:da|per)\s+)?(?:cucina|fritto|dolci|torte|lasagne|pizza|crepes?|torta|pasticceria))\b/,
    key: 'kitchen_spatula',
  },
  {
    pattern: /\b(scopa\s+e\s+palett\w*|palett[ae](?!\s+di\s+(?:maiale|suino))(?:\s+(?:spazzatura|immondizia|polvere|raccogli\w*|lettiera|ghiaccio|farina))?|palettin[ae])\b/,
    key: 'dustpan',
  },
  {
    pattern: /\b(posat\w*|servizio\s+posate)\b/,
    key: 'cutlery',
  },
  {
    pattern: /\b(forchett\w*)\b/,
    key: 'fork',
  },
  {
    pattern: /\b(cucchia[io]+|cucchiain\w*)\b/,
    key: 'spoon',
  },
  {
    pattern: /\b(coltell[io]|mannai[ae]|trinciante)\b/,
    key: 'kitchen_knife',
  },
  {
    pattern: /\b(pentol\w*|casseruol\w*|coperch[io]+|bollilatte)\b/,
    key: 'pot',
  },
  {
    pattern: /\b(taglier[ei])\b/,
    key: 'cutting_board',
  },
  {
    pattern: /\b(grattugi[ae]|pelapatate)\b/,
    key: 'grater',
  },
  {
    pattern: /\b(colapasta|scolapasta|colin[io]|setacci[io]?|imbut[io])\b/,
    key: 'colander',
  },
  {
    pattern: /\b(mattarell\w*|spianatoi[ae])\b/,
    key: 'rolling_pin',
  },
  {
    pattern: /\b(silpat|tappetin[oi]\s+(?:da\s+forno|forno|(?:in\s+)?silicone|microforat\w*|pasticceria|dolci|macarons?|cottura|(?:per\s+(?:fare\s+(?:i\s+)?)?)?(?:bigne|biscotti|impasto))|tappeto\s+(?:da\s+forno|(?:in\s+)?silicone|per\s+bigne))\b/,
    key: 'baking_mat',
  },
  {
    pattern: /\b(schiscett\w*|portapranzo|tupperware|contenitor[ei](?:\s+\w+)*|barattol[io]\s+(?:vetro|ermetic\w*|vuot\w*|cucina))\b/,
    key: 'container',
  },
  {
    pattern: /\b(borracci[ae]|thermos)\b/,
    key: 'bottle_flask',
  },
  {
    pattern: /\b(tazz[ae]|tazzin[ae]|mug)\b/,
    key: 'mug',
  },
  {
    pattern: /\b(bicchier[ei]|calic[ei]|caraff[ae]|brocc[ae])\b/,
    key: 'glass_cup',
  },
  {
    pattern: /\b(piatt[io]|piattin[io]|insalatier[ae]|zuppier[ae]|vasso[io]+)\b/,
    key: 'plate',
  },
  {
    pattern: /^(?!.*\b(?:in\s+padella|in\s+teglia)\b).*\b(padell\w*|tegli\w*|tortier\w*|stampo\s+(?:torte|dolci|muffin|plumcake)|wok|bistecchiera|crepier\w*|batticarne|spremiaglio)\b/,
    key: 'cookware',
  },
  {
    pattern: /\b(candel\w*|lumin[io]|incenso|diffusore(?:\s+(?:ambiente|oli|bastoncini))?|deodorante\s+ambiente|assorbiodori)\b/,
    key: 'candle',
  },
  {
    pattern: /\b(asciugaman\w*|telo\s+(?:mare|bagno|doccia)|accappatoio|lenzuol[ao]|federa|federe|copert[ae]|plaid|piumino|cuscin[io]|tovagli[ae]|strofinacc\w*|canovacc\w*|tappet[io]|tend[ae](?:\s+(?:casa|doccia|sole))?|presine|guant[io]\s+(?:(?:da|in|per)\s+)?(?:forno|cucina|lattice|nitrile|pulizie|monouso|usa\s+e\s+getta|gomma|giardinaggio))\b/,
    key: 'linen',
  },
  {
    pattern: /\b(strisc\w*\s+(?:depilator\w*|cerett\w*)|cerett\w*\s+strisc\w*|cera\s+depilator\w*|cerett[ae])\b/,
    key: 'wax_strips',
  },
  {
    pattern: /\b(fiori\s+di\s+zucca)\b/,
    key: 'pumpkin',
  },
  {
    pattern: /\b(piant[ae]|vas[oi]\s+(?:per\s+)?(?:piante|fiori|terracotta|ceramica)|fiorier\w*|portavaso|sottovaso|fior[ei](?!\s+di\s+(?:zucca|latte))|orchide\w*|geran\w*|cactus|bonsai|terriccio|concime(?:\s+(?:per\s+)?piante)?|innaffiatoio|annaffiatoio)\b/,
    key: 'plant',
  },
  {
    pattern: /\b(zain[io]|zainett[io]|bors[ae](?:\s+(?:frigo|spesa|mare|pelle|sport))?|borson[ei]|valigi[ae]|trolley|marsupio|portafogli[io]?|astucci[io])\b/,
    key: 'bag',
  },
  {
    pattern: /^(?!.*\b(?:deodorant\w*|salviett\w*|struccant\w*|crema|cerett\w*|strisc\w*|detergent\w*|doccia|bagnoschiuma|acqua\s+micellare|dischett\w*)\b).*\blycia\b/,
    key: 'lycia_pads',
  },
  {
    pattern: /^(?!.*\b(?:deodorant\w*|profum\w*|spray|shampoo|balsamo|crema|salviett\w*|sapone\s+mani|detergent\w*\s+intimo)\b).*\bmalizia\b/,
    key: 'malizia_bath_foam',
  },
  {
    pattern: /\b(saponett\w*|sapone\s+viso|olive\s+spa)\b/,
    key: 'face_soap',
  },
  {
    pattern: /\b(sapon\w*|shampoo|balsamo|bagnoschiuma|bagnodoccia|docciaschiuma|assorbent\w*|salviette|dischetti|cotone|cotton\s+fioc|spazzola\s+(?:per\s+)?capelli|pettin[ei]|crema\s+(?:corpo|viso|mani|solare|idratante)|olio\s+(?:corpo|viso|capelli|solare|abbronzante|massaggio)|latte\s+(?:detergente|corpo|solare)|acqua\s+(?:micellare|ossigenata|di\s+rose))\b/,
    key: 'hygiene',
  },

  // Specialized Yogurt variants (matched before chocolate/honey/cookie/fruit rules)
  {
    pattern:
      /^(?!.*\bsalsa\b).*(?:\b(?:yogurt|yougurt|yoghurt|yogurth|skyr|kefir)\b.*\b(?:sfizios\w*|golos\w*|dessert|muller\s*mix|mix|choconut|cioccolat\w*|cacao|nocciol\w*|pistacchi\w*|stracciatell\w*|caramell\w*|vanigli\w*|caff[eè]|biscott\w*|cookie\w*|brownie|cheesecake|tiramis[uù]|crema|panna\s*cotta|miele|cereali|croccant\w*|pallin\w*|smarties|gocc\w*|granell\w*|mousse|deliz\w*|special\w*|particolar\w*|nutella|kinder|oreo|amarett\w*|torrone|giandui\w*|pralin\w*|baci\w*)\b|\b(?:sfizios\w*|golos\w*|muller\s*mix|choconut|stracciatell\w*)\b.*\b(?:yogurt|yougurt|yoghurt|yogurth)\b|\bmuller\s*mix\b|\bchoconut\b)/,
    key: 'gourmet_yogurt',
  },
  {
    pattern:
      /^(?!.*\bsalsa\b).*(?:\b(?:yogurt|yougurt|yoghurt|yogurth|skyr|kefir)\b.*\b(?:frutt[aoie]|fragol\w*|mirtill\w*|lampon\w*|pesc[ae]|albicocc\w*|banana|ananas|cocco|ciliegi\w*|amarena|bosco|mango|agrum\w*|limon\w*|aranci[ae]|pera|mela|kiwi|maracuja|melogran\w*|ribes|mor[ae]|prugn[ae]|uv[ae]|fic[ho]i?)\b|\b(?:frutt[aoie])\b.*\b(?:yogurt|yougurt|yoghurt|yogurth)\b)/,
    key: 'fruit_yogurt',
  },
  {
    pattern:
      /^(?!.*\bsalsa\b).*(?:\b(?:yogurt|yougurt|yoghurt|yogurth|skyr|kefir)\b.*\b(?:grec[oa]|greci|greek|skyr|fage|total\s*0|proteic[oa]|high\s*protein|protein|0%|zero\s+grassi|colat[oa]|strained)\b|\b(?:grec[oa]|greek|fage|skyr)\b.*\b(?:yogurt|yougurt|yoghurt|yogurth)\b|\b(?:skyr|fage)\b)/,
    key: 'greek_yogurt',
  },

  // Sweet spreads, jams, honey, frozen, ice & biscuits
  {
    pattern: /\b(burro\s+(?:di|d)\s*arachid[ie]|crema\s+(?:di|al)\s+pistacchi\w*|tahina)\b/,
    key: 'peanut_butter',
  },
  {
    pattern: /\b(nutella|crema\s+spalmabile(?:\s+(?:di\s+)?nocciole|\s+al\s+cacao)?|pan\s+di\s+stelle\s+crema)\b/,
    key: 'spread',
  },
  {
    pattern: /\b(marmellat[ae]?|confettur[ae]?)\b/,
    key: 'jam',
  },
  {
    pattern: /\b(miele|sciropp[io]?(?:\s+d\s*acero)?)\b/,
    key: 'honey',
  },
  {
    pattern: /\b(cornetto\s+(?:algida|gelato|confezionat\w*|frigo|cuore\s+di\s+panna)|gelat[io]?|ghiacciol[io]?|coppett[ae]|magnum|cucciolone|sorbett[io])\b/,
    key: 'ice_cream',
  },
  {
    pattern: /\b(ghiaccio)\b/,
    key: 'ice',
  },
  {
    pattern: /\b(minestrone|zupp[ae]|vellutat[ae]|brodo)\b/,
    key: 'soup',
  },
  {
    pattern: /\b(surgelat\w*|sofficin[io]?)\b/,
    key: 'frozen',
  },
  {
    pattern:
      /^(?!.*\b(?:gocciol\w*|grisb[iì]|oreo|baiocch[io]|ringo|pavesin[io]|togo|mikado|wafer\w*|loacker|pan\s+di\s+stelle|abbracc\w*|macin[ae]|ritornell[io]|nascondin[io]|tarallucc[io]|galletti|scacchier[ie]|batticuor[ie]|cuor\s+di\s+mel[ae]|settembrin[io]|spicchi\s+di\s+sole|rigol[io]|campagnol[ae]|molinett[io]|cioccograno|tenerezze|gran\s*cereale)\b).*(?:\b(?:biscott\w*|frollin\w*|pralin\w*|cioccolatin\w*|dolcett\w*|pallin\w*|tartufin\w*)\b.*\b(?:cocco|coconut)\b|\b(?:cocco|coconut)\b.*\b(?:biscott\w*|frollin\w*|pralin\w*|cioccolatin\w*|dolcett\w*|pallin\w*)\b|\b(?:happy\s+bianco|flis\s+happy|raffaello)\b)/,
    key: 'cookie_coconut',
  },
  { pattern: /\b(togo)\b/, key: 'cookie_togo' },
  { pattern: /\b(mikado)\b/, key: 'biscuit_stick' },
  { pattern: /\b(ringo)\b/, key: 'cookie_ringo' },
  { pattern: /\b(pavesin[io])\b/, key: 'cookie_pavesini' },
  { pattern: /\b(abbracc\w*)\b/, key: 'cookie_abbracci' },
  { pattern: /\b(gocciol\w*)\b/, key: 'cookie_gocciole' },
  { pattern: /\b(pan\s+di\s+stelle)\b/, key: 'cookie_pandistelle' },
  { pattern: /\b(macin[ae])\b/, key: 'cookie_macine' },
  { pattern: /\b(ritornell[io])\b/, key: 'cookie_ritornelli' },
  { pattern: /\b(baiocch[io])\b/, key: 'cookie_baiocchi' },
  { pattern: /\b(tarallucc[io])\b/, key: 'cookie_tarallucci' },
  { pattern: /^(?!.*\b(?:riso|mais|farro|avena|brace|pollo|arrosto)\b).*\b(galletti)\b/, key: 'cookie_galletti' },
  { pattern: /\b(cuor\s+di\s+mel[ae]|settembrin[io])\b/, key: 'cookie_cuordimela' },
  { pattern: /\b(scacchier[ie])\b/, key: 'cookie_scacchieri' },
  { pattern: /\b(batticuor[ie])\b/, key: 'cookie_batticuori' },
  { pattern: /\b(spicchi\s+di\s+sole|rigol[io])\b/, key: 'cookie_spicchi' },
  { pattern: /\b(campagnol[ae]|molinett[io]|cioccograno|tenerezze|gran\s*cereale|grancereale)\b/, key: 'cookie_campagnole' },
  { pattern: /\b(fett[ae]\s+biscottat[ae]|biscottat[ae])\b/, key: 'rusk' },
  { pattern: /\b(wafer\w*|loacker|kinder\s+bueno|bueno|duplo)\b/, key: 'wafer' },
  { pattern: /\b(savoiard[io])\b/, key: 'savoiardi' },
  { pattern: /\b(plumcake|pan\s+brioche)\b/, key: 'plumcake' },
  { pattern: /\b(crostatin\w*|crostat[ae]|tort[ae]|pan\s+di\s+spagna)\b/, key: 'tartlet' },
  {
    pattern: /\b(kinder\s+(?:fetta\s+al\s+latte|fetta|pingu[iì]|paradiso|delice))\b/,
    key: 'kinder_milk',
  },
  {
    pattern: /\b(merendin\w*|flaut[io]|saccottin\w*|buond[iì]|fiesta|kinder\s+(?:brioss|colazione)|pangoccioli|pan\s+goccioli)\b/,
    key: 'merendina',
  },
  { pattern: /\b(barrett\w*(?:\s+(?:proteic\w*|cereali))?|croccante(?:\s+all?e\s+\w+)?)\b/, key: 'candy_bar' },
  { pattern: /\b(caramell\w*|chewing\s*gum|gomm[ae]\s+da\s+masticare|gomme|liquirizi[ae]|mentin[ae])\b/, key: 'candy' },
  { pattern: /\b(grisb[iì])\b/, key: 'cookie_grisbi' },
  { pattern: /\b(filipinos)\b/, key: 'cookie_filipinos' },
  { pattern: /\b(oreo)\b/, key: 'cookie_oreo' },
  { pattern: /\b(digestive|mcvitie\w*|mc\s+vitie\w*)\b/, key: 'cookie_digestive' },
  { pattern: /^(?!.*\bsu\s+misura\b).*\bmisura\b/, key: 'cookie_misura' },
  { pattern: /\b(oro\s+ciok|orociok)\b/, key: 'cookie_orociok' },
  { pattern: /\b(nascondin[io])\b/, key: 'cookie_nascondini' },
  {
    pattern: /\b(oro\s+saiwa|petit|novellin[io])\b/,
    key: 'cookie_oro',
  },
  {
    pattern: /\b(biscott\w*|frollin[io]|cookies?)\b/,
    key: 'cookie',
  },
  {
    pattern: /\b(gocc[ie]\s+(?:di\s+)?cioccolat\w*|scagli[ae]\s+(?:di\s+)?cioccolat\w*)\b/,
    key: 'chocolate_chips',
  },
  {
    pattern: /\b(cacao(?:\s+(?:amaro|dolce|zuccherato|in\s+polvere|bio))?)\b/,
    key: 'cocoa_powder',
  },
  {
    pattern:
      /\b((?:cioccolat[oa]\s+(?:extra\s+)?fondent\w*)|(?:tavolett\w*\s+(?:di\s+)?(?:cioccolat[oa]\s+)?fondent\w*)|fondente\s+\d+%?)\b/,
    key: 'dark_chocolate',
  },
  {
    pattern: /\b(cioccolat[oa]\s+al\s+latte|tavolett\w*\s+(?:di\s+)?cioccolat[oa]\s+al\s+latte)\b/,
    key: 'milk_chocolate',
  },
  { pattern: /\b(cioccolat\w*|giandui\w*|ovett\w*|pocket\s+coffee|kinder)\b/, key: 'chocolate' },

  // Condiments & Sauces (check canned fish in oil & vegetable soup before generic oil/passata)
  {
    pattern: /\b(tonno\s+(?:in\s+scatola|sott\s*olio|all\s*olio|al\s+naturale)|sgombro\s+(?:in\s+scatola|sott\s*olio|all\s*olio)|simmenthal|carne\s+in\s+scatola|insalatissime)\b/,
    key: 'canned',
  },
  {
    pattern: /\b(passat[ao]\s+di\s+verdur\w*)\b/,
    key: 'soup',
  },
  {
    pattern: /\b(salsa\s+di\s+soia|tamari|shoyu|worcestershire|teriyaki)\b/,
    key: 'soy_sauce',
  },
  {
    pattern: /\b(aceto(?:\s+balsamico|\s+di\s+\w+)?|glassa(?:\s+balsamica)?)\b/,
    key: 'vinegar',
  },
  {
    pattern: /\b(olio(?:\s+(?:di|d|evo)\s*\w+)*)\b/,
    key: 'oil',
  },
  // Filled pasta matched before filling/sauce keywords (e.g. "Tortelloni ricotta e spinaci", "Tortellini al ragù")
  { pattern: /\b(tortellin\w*|cappellett\w*)\b/, key: 'tortellini' },
  { pattern: /\b(tortellon\w*|raviol\w*|agnolott\w*|fagottin\w*|casoncei)\b/, key: 'tortelloni' },
  {
    pattern: /\b(pesto(?:\s+alla\s+genovese)?)\b(?!.*\brosso\b)/,
    key: 'pesto',
  },
  {
    pattern: /\b(passat[ae]|pelat[io]|polpa(?:\s+di\s+pomodoro)?|concentrato|sugo|sughi|ragu|ketchup|salsa\s+di\s+pomodoro|barbecue|pesto\s+rosso)\b/,
    key: 'tomato_sauce',
  },
  {
    pattern: /\b(maionese|senape|salsa\s+(?:rosa|yogurt|burger|tartara))\b/,
    key: 'mustard',
  },

  // Dairy, Plant Milk, Cheese & Soy Proteins
  { pattern: /\b(uov[ao]|albume|tuorl[oi])\b/, key: 'eggs' },
  { pattern: /\b(tofu|tempeh|seitan)\b/, key: 'tofu' },
  { pattern: /\b(ricott\w*|fiocchi\s+di\s+latte|fior\s+di\s+ricotta)\b/, key: 'ricotta' },
  { pattern: /\b(burrat[ae]|stracciatell[ae])\b/, key: 'burrata' },
  { pattern: /\b(mozzarell\w*|fiordilatte|fior\s+di\s+latte|tomino)\b/, key: 'mozzarella' },
  { pattern: /\b(scamorz\w*|provola|caciocavallo)\b/, key: 'scamorza' },
  { pattern: /\b(brie|camembert|taleggio|toma)\b/, key: 'brie' },
  { pattern: /\b(feta|primo\s+sale)\b/, key: 'feta' },
  { pattern: /\b(philadelphia|mascarpon\w*|stracchino|crescenza|robiol\w*|spalmabile|squacquerone)\b/, key: 'cream_cheese' },
  { pattern: /\b(sottilett\w*|cheddar)\b/, key: 'sottilette' },
  { pattern: /\b(gorgonzol\w*|roquefort|erborinat\w*)\b/, key: 'gorgonzola' },
  { pattern: /\b(parmigian\w*|grana|pecorin\w*)\b/, key: 'parmesan' },
  { pattern: /\b(panna(?:\s+(?:da\s+cucina|fresca|montata|vegetale))?|besciamell[ae])\b/, key: 'cream' },
  { pattern: /\b(yogurt|yougurt|yoghurt|yogurth|skyr|kefir|budin[io]|dessert|tiramisu)\b/, key: 'yogurt' },
  { pattern: /\b(burro|margarin[ae])\b/, key: 'butter' },
  {
    pattern: /\b(formagg\w*|provolone|emmental|fontin[ae]|caciott[ae]|asiago|montasio|edamer)\b/,
    key: 'cheese',
  },
  {
    pattern: /\b(latte\s+(?:di\s+soia|d\s*avena|di\s+avena|di\s+mandorla|di\s+riso|di\s+cocco|vegetale)|bevanda\s+vegetale)\b/,
    key: 'plant_milk',
  },
  {
    pattern: /\b(latte(?:\s+(?:fresco|intero|parzialmente|scremato|senza\s+lattosio|alta\s+digeribilita))?)\b/,
    key: 'milk',
  },

  // Baking, Coffee, Tea, Canned & Juice
  { pattern: /\b(zuccher\w*|dolcificante|stevia|fruttosio)\b/, key: 'sugar' },
  { pattern: /\b(lievito|vanillina|colla\s+di\s+pesce|bicarbonato|amido|frumina|fecola|maizena)\b/, key: 'baking_yeast' },
  {
    pattern: /\b(farina(?:\s+(?:di|d)\s*\w+)*|semola|polenta)\b/,
    key: 'flour',
  },
  {
    pattern: /\b(tonno\s+in\s+scatola|simmenthal|carne\s+in\s+scatola|insalatissime)\b/,
    key: 'canned',
  },
  {
    pattern: /\b(succo|succhi|spremut[ae]|nettare)\b/,
    key: 'juice',
  },
  {
    pattern: /\b((?:te|the|tea)\s+freddo|estathe)\b/,
    key: 'iced_tea',
  },
  {
    pattern: /\b(the|te|tea|camomill[ae]|tisan[ae]|infus[io]|matcha)\b/,
    key: 'tea',
  },
  { pattern: /\b(capsul\w*\s*(?:caffe)?|ciald\w*)\b/, key: 'coffee_pod' },
  { pattern: /\b(caffe\s+(?:macinato|in\s+grani|solubile)|moka|lavazza|illy)\b/, key: 'espresso_pack' },
  { pattern: /\b(caffe|espresso|cappuccino|decaffeinat\w*|orzo\s+solubile)\b/, key: 'coffee' },

  // Specific fruits (including exotic & berries)
  { pattern: /\b(mel[ae]|renett[ae]?|fuji|golden|stark|melinda)\b/, key: 'apple' },
  { pattern: /\b(banan[ae])\b/, key: 'banana' },
  { pattern: /\b(lime)\b/, key: 'lime' },
  { pattern: /\b(pompelm[io]|cedro|bergamott[io])\b/, key: 'grapefruit' },
  { pattern: /\b(limon[ei])\b/, key: 'lemon' },
  { pattern: /\b(aranci[ae]|mandarin[io]|mandaranc\w*|clementin[ae])\b/, key: 'orange' },
  { pattern: /\b(ciliegi[ae]|amaren[ae]|visciol[ae])\b/, key: 'cherry' },
  { pattern: /\b(lampon\w*|mor[ae])\b/, key: 'raspberry' },
  { pattern: /\b(mirtill\w*|ribes|bacch[ae]\s+di\s+goji|goji)\b/, key: 'blueberry' },
  { pattern: /\b(fragol\w*|frutti\s+di\s+bosco)\b/, key: 'strawberry' },
  { pattern: /\b(uva|uvetta)\b/, key: 'grape' },
  { pattern: /\b(mango|papaya|maracuja|frutto\s+della\s+passione)\b/, key: 'mango' },
  { pattern: /\b(cocco)\b/, key: 'coconut' },
  { pattern: /\b(melagran[ao]|melograno)\b/, key: 'pomegranate' },
  { pattern: /\b(fic[ohi]+(?:\s+d\s*india)?|datter[io]|cach[io]|kaki|nespol[ae]|litchi)\b/, key: 'fig' },
  { pattern: /\b(susin[ae]|prugn[ae])\b/, key: 'plum' },
  { pattern: /\b(albicocc\w*)\b/, key: 'apricot' },
  { pattern: /\b(pesca|pesche|nettarin[ae])\b/, key: 'peach' },
  { pattern: /\b(anguri[ae]|cocomer[io])\b/, key: 'watermelon' },
  { pattern: /\b(melon[ei]|cantalupo)\b/, key: 'melon' },
  { pattern: /\b(kiwi)\b/, key: 'kiwi' },
  { pattern: /\b(ananas)\b/, key: 'pineapple' },
  { pattern: /\b(avocado)\b/, key: 'avocado' },
  { pattern: /\b(frutta\s+secca)\b/, key: 'nuts' },
  { pattern: /\b(per[ae]|frutta)\b/, key: 'pear' },

  // Specific vegetables, herbs, roots & legumes
  { pattern: /\b(pomodor\w*|datterin\w*|ciliegin\w*|san\s+marzano|pachin\w*|cuore\s+di\s+bue)\b/, key: 'tomato' },
  { pattern: /\b(carot[ae])\b/, key: 'carrot' },
  { pattern: /\b(spinac\w*|biet\w*|erbette|cime\s+di\s+rapa|cicori[ae]|catalogna)\b/, key: 'spinach' },
  { pattern: /\b(cetriol\w*)\b/, key: 'cucumber' },
  { pattern: /\b(zucchin\w*)\b/, key: 'zucchini' },
  { pattern: /\b(melanzan\w*)\b/, key: 'eggplant' },
  { pattern: /\b(peperoncin\w*)\b/, key: 'chili' },
  { pattern: /\b(peperon\w*)\b/, key: 'pepper' },
  { pattern: /\b(cavolo(?:\s+(?:nero|cappuccio|rosso))?|verza|cavolin[io])\b/, key: 'cabbage' },
  { pattern: /\b(cavolfior\w*)\b/, key: 'cauliflower' },
  { pattern: /\b(broccol\w*)\b/, key: 'broccoli' },
  { pattern: /\b(carciof\w*)\b/, key: 'artichoke' },
  { pattern: /\b(asparag\w*)\b/, key: 'asparagus' },
  { pattern: /\b(finocch\w*)\b/, key: 'fennel' },
  { pattern: /\b(sedano(?:\s+rapa)?)\b/, key: 'celery' },
  { pattern: /\b(ravanell\w*|barbabietol\w*|rap[ae])\b/, key: 'radish' },
  { pattern: /\b(zenzero|topinambur)\b/, key: 'ginger' },
  { pattern: /\b(gallett[ae]\s+(?:di\s+)?(?:riso|mais|farro|avena)|gallette)\b/, key: 'rice_cake' },
  { pattern: /\b(mais|pannocchi\w*)\b/, key: 'corn' },
  { pattern: /\b(zucca|fiori\s+di\s+zucca)\b/, key: 'pumpkin' },
  { pattern: /\b(patat[ae])\b/, key: 'potato' },
  { pattern: /\b(aglio|aglietto)\b/, key: 'garlic' },
  { pattern: /\b(rosmarin\w*)\b/, key: 'herbs_rosemary' },
  { pattern: /\b(salvi[ae])\b/, key: 'herbs_sage' },
  { pattern: /\b(basilic\w*)\b/, key: 'herbs_basil' },
  { pattern: /\b(prezzemol\w*|coriandol\w*)\b/, key: 'herbs_parsley' },
  { pattern: /\b(ment[ae]|mentuccia)\b/, key: 'herbs_mint' },
  { pattern: /\b(timo|origan\w*|maggiorana)\b/, key: 'herbs_thyme' },
  { pattern: /\b(allor\w*|lauro)\b/, key: 'herbs_bay' },
  { pattern: /\b(erba\s+cipollina)\b/, key: 'herbs_chives' },
  {
    pattern: /\b(erbe\s+aromatiche|odori)\b/,
    key: 'herbs',
  },
  { pattern: /\b(cipollott\w*|porr[io])\b/, key: 'scallion' },
  { pattern: /\b(cipoll\w*\s+ross\w*|tropea|scalogn\w*)\b/, key: 'onion' },
  { pattern: /\b(cipoll\w*)\b/, key: 'golden_onion' },
  { pattern: /\b(tartuf\w*)\b/, key: 'truffle' },
  { pattern: /\b(porcin\w*|finferl\w*|pleurotus|cardoncell\w*)\b/, key: 'porcini' },
  { pattern: /\b(fungh\w*|champignon)\b/, key: 'mushroom' },
  { pattern: /\b(oliv[ae]|capper[io]|sottacet[io]|giardiniera)\b/, key: 'olive' },
  { pattern: /\b(fagiolin\w*)\b/, key: 'green_beans' },
  { pattern: /\b(fagiol\w*|borlott\w*|cannellin\w*)\b/, key: 'beans' },
  { pattern: /\b(lenticchi\w*)\b/, key: 'lentils' },
  { pattern: /\b(cec[ei]|cicerchi\w*|lupin[io])\b/, key: 'chickpeas' },
  { pattern: /\b(pisell\w*|fav[ae]|edamame|germogli|legum[ei])\b/, key: 'legumes' },
  { pattern: /\b(radicchi\w*|scarol[ae]|indivia)\b/, key: 'radicchio' },
  { pattern: /\b(rucol[ae]|valerian[ae]|songino)\b/, key: 'rucola' },
  {
    pattern: /\b(insalat\w*|lattug[ae]|iceberg|verdur\w*|ortagg\w*)\b/,
    key: 'greens',
  },

  // Stuffed/Baked pasta, Individual Pasta Shapes, Gnocchi, Rice, Bakery & Snacks
  { pattern: /\b(lasagn\w*|cannellon\w*|pasta\s+al\s+forno)\b/, key: 'lasagna' },
  { pattern: /\b(gnocch\w*|chicche)\b/, key: 'gnocchi' },
  {
    pattern: /\b(spaghett\w*|bucatini|linguin\w*|trenett\w*|vermicell\w*|capellin\w*|capelli\s+d\s*angelo|bigol[io]|pici|tajarin|bavett\w*)\b/,
    key: 'spaghetti',
  },
  {
    pattern: /\b(penne|pennett\w*|mezze\s+penne)\b/,
    key: 'penne',
  },
  {
    pattern: /\b(rigaton\w*|tortiglion\w*|mezze\s+maniche|mezzemaniche|paccher\w*|calamarat\w*|ziti|dital\w*|tubett\w*)\b/,
    key: 'rigatoni',
  },
  {
    pattern: /\b(sedani|sedanin\w*|maccheron\w*|chiffer\w*|pipe\s+rigate|pipett\w*|gomit\w*)\b/,
    key: 'sedani',
  },
  {
    pattern: /\b(fusill\w*|cavatapp\w*|trofi[ae]|gemell\w*|elich[ae]|casarecc\w*|strozzapret\w*|gramign\w*|busiat\w*)\b/,
    key: 'fusilli',
  },
  { pattern: /\b(farfall\w*|maltagliat\w*)\b/, key: 'farfalle' },
  {
    pattern: /\b(orecchiett\w*|conchigl\w*|lumach\w*|lumacon\w*|chiocciol\w*|cavatell\w*|malloreddus)\b/,
    key: 'orecchiette',
  },
  {
    pattern: /\b(tagliatell\w*|tagliolin\w*|fettuccin\w*|pappardell\w*|tonnarell\w*|mafaldin\w*|reginett\w*|scialatiell\w*|pizzoccher\w*)\b/,
    key: 'tagliatelle',
  },
  {
    pattern: /\b(pasta(?:\s+(?:mista|corta|lunga|integrale|fresca|all\s*uovo|ripiena|senza\s+glutine|di\s+lenticchie|di\s+ceci))?|pastin[ae]|stellin\w*|rison[ei]|tempestin\w*|quadrucc\w*|corallin\w*|sfoglia|frolla|brise\w*)\b/,
    key: 'pasta',
  },
  { pattern: /\b(riso|risott\w*|carnaroli|arborio|basmati|jasmin|venere|farro|orzo|quinoa|bulgur|miglio|grano\s+saraceno|cous\s*cous|couscous)\b/, key: 'rice' },
  { pattern: /\b(piadin[ae]|wrap|tortill\w*|tigell[ae]|crepes?)\b/, key: 'piadina' },
  { pattern: /\b(pizz[ae]|margherita|pinsa|calzon[ei])\b/, key: 'pizza' },
  { pattern: /\b(grissin[io])\b/, key: 'grissini' },
  { pattern: /\b(tarall[io]|frisell[ae])\b/, key: 'taralli' },
  { pattern: /\b(panettone|pandoro|colomba)\b/, key: 'panettone' },
  { pattern: /\b(muffin|cupcake)\b/, key: 'muffin' },
  { pattern: /\b(krapfen|bombolon\w*|ciambell\w*)\b/, key: 'donut' },
  {
    pattern: /\b(pangrattato|pan\s*grattato|pane\s+grattugiato|mollica)\b/,
    key: 'breadcrumbs',
  },
  {
    pattern: /\b(panin[io]\s+(?:per\s+)?(?:hamburger|burger)|burger\s*buns?|buns?\s+(?:per\s+)?(?:hamburger|burger))\b/,
    key: 'burger_buns',
  },
  {
    pattern: /\b(saltimbocc\w*)\b/,
    key: 'saltimbocca_bun',
  },
  {
    pattern: /\b((?:pane|panin\w*|bauletto|pagnott\w*|filone|ciabatt\w*)\s+(?:a[il]?\s+|con\s+|alle?\s+|di\s+|ai\s+)?(?:\d+\s+)?(?:cereal\w*|semi|multicereal\w*|noci)|pane\s+(?:nero|di\s+segale|ai\s+cereali))\b/,
    key: 'cereal_bread',
  },
  { pattern: /\b(pancarr\w*|pan\s+carre|bauletto|tramezzin\w*)\b/, key: 'bread_sliced' },
  { pattern: /\b(baguette|ciabatt[ae]|filone)\b/, key: 'baguette' },
  {
    pattern: /\b(pane|panin\w*|rosett[ae]|michett[ae]|pagnott[ae]|focacci[ae]|schiacciat[ae])\b/,
    key: 'bread',
  },
  { pattern: /\b(pop\s*corn|popcorn)\b/, key: 'popcorn' },
  { pattern: /\b(salatini|pretzel|bretzel)\b/, key: 'pretzel' },
  { pattern: /\b(patatin\w*|chips|nachos|doritos|pringles|fonzies)\b/, key: 'chips' },
  { pattern: /\b(cracker\w*|ritz|tuc|crostin[io])\b/, key: 'cracker' },
  { pattern: /\b(cereali|muesli|avena|fiocchi|granola|corn\s*flakes)\b/, key: 'cereal' },
  { pattern: /\b(brioche|cornett\w*|croissant)\b/, key: 'croissant' },

  // Meat, Specific Salumi, Sausage & Seafood
  { pattern: /\b(mortadell\w*)\b/, key: 'mortadella' },
  { pattern: /\b(salam\w*|soppressat\w*)\b/, key: 'salame' },
  { pattern: /\b(prosciutto\s+cotto)\b/, key: 'prosciutto_cotto' },
  { pattern: /\b(prosciutt\w*(?:\s+crudo|\s+di\s+parma|\s+san\s+daniele)?)\b/, key: 'prosciutto_crudo' },
  { pattern: /\b(speck)\b/, key: 'speck' },
  { pattern: /\b(bresaol\w*)\b/, key: 'bresaola' },
  { pattern: /\b(pancett\w*|bacon)\b/, key: 'pancetta_bacon' },
  { pattern: /\b(guanciale)\b/, key: 'guanciale' },
  { pattern: /\b(nduja)\b/, key: 'nduja' },
  { pattern: /\b(coppa|culatello|porchett[ae]|lardo|affettat\w*|salum[ei])\b/, key: 'cured_meat' },
  { pattern: /\b(pollo|petto|coscia|cosce|alette|tacchino|fesa)\b/, key: 'poultry' },
  { pattern: /\b(salsicc\w*|wurstel|cotechino|zampone|luganega)\b/, key: 'sausage' },
  { pattern: /\b(hamburger|burger|svizzer\w*)\b/, key: 'burger' },
  { pattern: /\b(bistecc\w*|costat\w*|filetto|tagliata|fiorentina|braciol\w*)\b/, key: 'steak' },
  { pattern: /\b(macinato)\b/, key: 'ground_meat' },
  { pattern: /\b(polpett\w*)\b/, key: 'meatballs' },
  { pattern: /\b(arrosticin\w*|spiedin\w*)\b/, key: 'skewer' },
  { pattern: /\b(arista|lonza|arrosto|spezzatino|costin\w*)\b/, key: 'roast' },
  { pattern: /\b(cotolett\w*|fettin\w*|scaloppin\w*)\b/, key: 'cutlet' },
  { pattern: /\b(cozz[ae]|vongol[ae]|ostric\w*|tellin\w*|frutti\s+di\s+mare|misto\s+scoglio)\b/, key: 'mussels' },
  { pattern: /\b(polpo|calamar\w*|seppi[ae]|totan[io])\b/, key: 'octopus' },
  { pattern: /\b(gamber\w*|scampi|mazzancoll\w*)\b/, key: 'shrimp' },
  { pattern: /\b(pesce\s+spada|pescespada)\b/, key: 'swordfish' },
  { pattern: /\b(salmon\w*)\b/, key: 'salmon_fillet' },
  { pattern: /\b(acciug\w*|alici|sardin\w*|sgombro)\b/, key: 'anchovy' },
  { pattern: /\b(merluzz\w*|platess\w*|sogliol\w*|bastoncini|filetti\s+di\s+pesce|baccala)\b/, key: 'fish_fillet' },
  { pattern: /\b(pesce|tonno|orat[ae]|branzin\w*|spigol[ae]|trot[ae]|surimi)\b/, key: 'fish' },
  {
    pattern: /\b(carne|manzo|vitello|maiale|suino|agnello|coniglio|trippa|fegato)\b/,
    key: 'meat',
  },

  // Salt, Spices, Sauces, Nuts & Drinks
  {
    pattern: /\b(pepe|paprika|curry|curcuma|cannella|noce\s+moscata|zafferano|cumino|chiodi\s+di\s+garofano|anice|cardamomo|vaniglia|spezi[ae])\b/,
    key: 'spices',
  },
  {
    pattern: /\b(sale|salino|salgemma)\b/,
    key: 'salt',
  },
  { pattern: /\b(sals[ae]|dado|hummus|guacamole)\b/, key: 'sauce' },
  { pattern: /\b(pistacch\w*)\b/, key: 'nuts_pistachio' },
  { pattern: /\b(noc[ei]|castagn\w*)\b/, key: 'nuts_walnut' },
  { pattern: /\b(nocciol\w*)\b/, key: 'nuts_hazelnut' },
  { pattern: /\b(mandorl\w*)\b/, key: 'nuts_almond' },
  { pattern: /\b(pinol[io])\b/, key: 'nuts_pine' },
  { pattern: /\b((?:semi\s+(?:di\s+)?)?chia)\b/, key: 'seeds_chia' },
  { pattern: /\b((?:semi\s+(?:di\s+)?)?lino)\b/, key: 'seeds_flax' },
  {
    pattern: /\b(arachid\w*|anacard\w*|frutta\s+secca|semi|sesamo|granell\w*)\b/,
    key: 'nuts',
  },
  { pattern: /\b(energy\s*drink|red\s*bull|monster|gatorade|powerade|bibita\s+energetica)\b/, key: 'energy_drink' },
  { pattern: /\b(cola|coca|pepsi|aranciata|fanta|gassosa|sprite|tonica|acqua\s+tonica|limonata|chinotto|ginger|cedrata|bibit\w*)\b/, key: 'soda' },
  { pattern: /\b(acqua)\b/, key: 'water' },
  { pattern: /\b(birr[ae]|ipa|lager|pils)\b/, key: 'beer' },
  { pattern: /\b(aperitiv\w*|spritz|aperol|campari|crodino)\b/, key: 'aperitif' },
  { pattern: /\b(vino\s+bianco|prosecco|spumante|champagne)\b/, key: 'white_wine' },
  { pattern: /\b(limoncello|grappa|amaro|gin|rum|vodka|whisky|liquor\w*)\b/, key: 'spirits' },
  { pattern: /\b(vino)\b/, key: 'wine' },
  {
    pattern: /\b(integrale|integrali|segale|kamut|senatore\s+cappelli|cereali\s+antichi)\b/,
    key: 'whole_grain',
  },
];

const GROCERY_ART_KEY_CACHE = new Map<string, GroceryArtKey>();

const SPECIFIC_CLEANING_OR_HYGIENE_KEYS = new Set<GroceryArtKey>([
  'detergent_pod',
  'ace_detergent',
  'spuma_sciampagna',
  'coccolino_softener',
  'rio_casamia',
  'svelto_refill',
  'viakal',
  'lycia_pads',
  'malizia_bath_foam',
  'face_soap',
  'mentadent',
  'heliocare_spray',
]);

function computeGroceryArtKey(
  name: string,
  category?: string,
  notes?: string
): GroceryArtKey {
  const normName = normalizeGroceryText(name);
  if (normName === 'penne' && category === 'Casa & Altro') {
    return 'pen';
  }
  if (/\bsaltimbocc\w*\b/.test(normName) && category === 'Carne & Pesce') {
    return 'cutlet';
  }

  for (const rule of KEYWORD_TO_ART) {
    if (rule.pattern.test(normName)) {
      // If name alone only matched generic "whole_grain" or generic "yogurt" (e.g. "Yogurt" with
      // variant "Greco", "Alla frutta", "Sfizioso"), inspect notes to resolve the specific icon first.
      if ((rule.key === 'whole_grain' || rule.key === 'yogurt') && notes) {
        break;
      }
      // If name alone matched generic "cleaning", "hygiene", "toothpaste" or "spray" (e.g. "Ammorbidente"),
      // check notes/brand only against specific cleaning/hygiene brand icons to avoid false overrides like "profumo limone".
      if (
        (rule.key === 'cleaning' ||
          rule.key === 'hygiene' ||
          rule.key === 'toothpaste' ||
          rule.key === 'spray') &&
        notes
      ) {
        const normWithBrandNotes = normalizeGroceryText(`${name} ${notes}`);
        for (const specificRule of KEYWORD_TO_ART) {
          if (
            SPECIFIC_CLEANING_OR_HYGIENE_KEYS.has(specificRule.key) &&
            specificRule.pattern.test(normWithBrandNotes)
          ) {
            return specificRule.key;
          }
        }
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
    case 'Frigo':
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
    case 'Frutta secca':
      return 'nuts';
    case 'Colazione':
    case 'Colazione & Dolci':
      return 'cookie';
    case 'Dolci':
      return 'chocolate';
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
  productName = '',
  combinedNorm = ''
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
          {/* Cantaloupe melon half & sweet orange slice */}
          <circle cx="21" cy="20.5" r="10.5" fill="#d97706" />
          <circle cx="21" cy="20.5" r="9.1" fill="#fde68a" />
          <circle cx="21" cy="20.5" r="6.8" fill="#fb923c" />
          <circle cx="21" cy="20.5" r="3.2" fill="#fed7aa" />
          <path d="M12.5 14 C16 11.5 23 11.5 27.5 14" stroke="#84cc16" strokeWidth="1.2" opacity="0.55" fill="none" />
          <path d="M7 26.5 C10 33.5 20.5 35.5 27.5 30 L21.5 24 C17.5 27 12.5 27 7 26.5 Z" fill="#84cc16" />
          <path d="M8.5 26.5 C11.5 31.8 19.5 33.2 25.5 29 L21 24.8 C17.5 27 13 27 8.5 26.5 Z" fill="#f97316" />
        </>
      );

    case 'watermelon':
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
          {/* Soft drop shadow */}
          <ellipse cx="19.5" cy="32.2" rx="11.5" ry="2.2" fill="#422006" opacity="0.16" />
          {/* Wood twig & serrated olive leaves */}
          <path d="M10.5 14.5 C16 12.2 22.5 10.5 29.5 8.2" stroke="#6b3e1b" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <path
            d="M16.2 12.2 C17.8 7.8 22.8 6.8 25.4 9.2 C22.5 11.4 18.8 12.6 16.2 12.2 Z"
            fill="#65a30d"
            stroke="#365314"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
          <path d="M17.4 11.4 C19.8 9.8 22 9.2 24 9.2" stroke="#bef264" strokeWidth="0.7" strokeLinecap="round" opacity="0.8" />
          <path
            d="M23.5 10.2 C25.2 6.8 29.5 6.8 31.0 9.4 C28.5 10.8 25.8 11.0 23.5 10.2 Z"
            fill="#84cc16"
            stroke="#3f6212"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          {/* Left plump green olive with bright red pimento center */}
          <g transform="rotate(-16 14 23.8)">
            <ellipse cx="14" cy="23.8" rx="6.2" ry="7.8" fill="#4d7c0f" stroke="#2f4f07" strokeWidth="0.95" />
            <ellipse cx="14" cy="23.6" rx="5.3" ry="6.8" fill="#65a30d" />
            <path d="M11.0 19.2 C9.8 21.8 10.0 25.4 11.6 27.8" stroke="#bef264" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.78" />
            <ellipse cx="13.8" cy="17.2" rx="2.6" ry="1.5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.65" />
            <circle cx="13.2" cy="17.0" r="0.65" fill="#fca5a5" opacity="0.85" />
          </g>
          {/* Right glossy black Taggiasca olive */}
          <g transform="rotate(18 25.5 23.5)">
            <ellipse cx="25.5" cy="23.5" rx="6.1" ry="7.7" fill="#1e293b" stroke="#090d16" strokeWidth="0.95" />
            <ellipse cx="25.4" cy="23.3" rx="5.1" ry="6.6" fill="#334155" />
            <path d="M22.5 19.0 C21.4 21.6 21.6 25.0 23.1 27.2" stroke="#cbd5e1" strokeWidth="1.45" strokeLinecap="round" fill="none" opacity="0.72" />
            <circle cx="23.2" cy="18.0" r="0.7" fill="#ffffff" opacity="0.65" />
          </g>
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

    case 'milk': {
      const isLactoseFree = /\b(?:senza\s+lattosio|alta\s+digeribilit\w*|delact\w*|zymil|accadi)\b/.test(
        combinedNorm
      );
      const isWholeMilk = /\binter[oa]\b/.test(combinedNorm);
      const accentMain = isLactoseFree ? '#4f46e5' : isWholeMilk ? '#0369a1' : '#0284c7';
      const accentLight = isLactoseFree ? '#818cf8' : isWholeMilk ? '#0ea5e9' : '#38bdf8';
      const accentDeep = isLactoseFree ? '#3730a3' : isWholeMilk ? '#075985' : '#0369a1';
      return (
        <>
          {/* Soft ground shadow */}
          <ellipse cx="20" cy="34.8" rx="9.8" ry="1.8" fill="#0f172a" opacity="0.16" />
          {/* 3D gable-top carton outer silhouette */}
          <path
            d="M10.5 14.5 L15.5 7.2 L23.5 7.2 L29.5 13.8 L29.5 32.2 C29.5 33.4 28.6 34.2 27.4 34.2 L12.6 34.2 C11.4 34.2 10.5 33.4 10.5 32.2 Z"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* Shaded 3D right side wall */}
          <path
            d="M23.2 14.5 L29.5 13.8 L29.5 32.2 C29.5 33.4 28.6 34.2 27.4 34.2 L23.2 34.2 Z"
            fill="#e2e8f0"
          />
          {/* Bright left/front highlight sheen */}
          <path d="M12 16 L13.8 16 L13.8 32.5 L12 32.5 Z" fill="#ffffff" opacity="0.9" />
          {/* Gable-top dairy roof fold + pinched crest */}
          <path d="M10.8 14.5 L15.6 8.2 L23.2 8.2 L23.2 14.5 Z" fill={accentLight} />
          <path d="M23.2 8.2 L29.2 13.8 L23.2 14.5 Z" fill={accentMain} />
          <rect x="15" y="6.2" width="9" height="2.2" rx="1" fill={accentDeep} />
          {/* Plastic spout screw cap on slope */}
          <ellipse cx="19.6" cy="11.2" rx="2.6" ry="1.4" fill={accentDeep} />
          <rect x="17" y="9.4" width="5.2" height="1.8" rx="0.9" fill={accentMain} stroke={accentDeep} strokeWidth="0.6" />
          <ellipse cx="19.6" cy="9.4" rx="2.4" ry="1.1" fill={accentLight} />
          {/* Main front dairy label band + shaded side wrap */}
          <rect x="11.0" y="18.2" width="12.2" height="11.2" fill={accentMain} />
          <rect x="23.2" y="18.2" width="5.8" height="11.2" fill={accentDeep} opacity="0.88" />
          <path d="M11.2 18.8 L23.0 18.8" stroke={accentLight} strokeWidth="1.0" opacity="0.8" />
          {/* Creamy droplet emblem with glossy highlight */}
          <path
            d="M17.1 20.1 C17.1 20.1 20.2 23.4 20.2 25.3 C20.2 27.0 18.8 28.2 17.1 28.2 C15.4 28.2 14.0 27.0 14.0 25.3 C14.0 23.4 17.1 20.1 17.1 20.1 Z"
            fill="#ffffff"
          />
          <path
            d="M15.8 24.4 C15.5 25.4 15.8 26.4 16.6 26.9"
            stroke={accentLight}
            strokeWidth="1.1"
            strokeLinecap="round"
            fill="none"
          />
          {/* Subtle lower dairy wave stripe */}
          <path d="M11.4 31.2 Q17.1 30.2 22.8 31.2" stroke={accentLight} strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.7" />
        </>
      );
    }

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
          <ellipse cx="20" cy="32.4" rx="12.2" ry="2.0" fill="#78350f" opacity="0.16" />
          {/* Shaded 3D Emmental / Swiss cheese wedge with warm amber rind */}
          <path
            d="M7.5 22.4 L26.5 10.6 C29.4 13.0 31.4 16.6 32.5 20.4 L32.5 30.8 L7.5 30.8 Z"
            fill="#facc15"
            stroke="#b45309"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Top cut creamy plane */}
          <path d="M8.4 22.0 L26.4 11.2 C28.8 13.4 30.5 16.4 31.6 20.0 Z" fill="#fef08a" />
          {/* Warm toasted outer crust arc */}
          <path
            d="M26.5 10.6 C29.4 13.0 31.4 16.6 32.5 20.4 L32.5 30.8 L29.8 30.8 L29.8 20.8 C28.9 17.2 27.3 14.0 25.0 11.6 Z"
            fill="#d97706"
          />
          <path d="M9.6 23.2 L28.4 21.8" stroke="#fef9c3" strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />
          {/* Sculpted shaded eyes/holes */}
          <circle cx="15.0" cy="26.5" r="2.2" fill="#eab308" stroke="#ca8a04" strokeWidth="0.65" />
          <path d="M13.6 26.8 C13.8 25.6 14.8 25.0 15.8 25.2" stroke="#b45309" strokeWidth="0.75" fill="none" opacity="0.6" />
          <circle cx="22.8" cy="24.8" r="1.65" fill="#eab308" stroke="#ca8a04" strokeWidth="0.6" />
          <circle cx="26.8" cy="27.8" r="1.85" fill="#eab308" stroke="#ca8a04" strokeWidth="0.6" />
          <circle cx="19.5" cy="18.2" r="1.25" fill="#eab308" opacity="0.7" />
        </>
      );

    case 'yogurt':
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="8.4" ry="1.6" fill="#0f172a" opacity="0.14" />
          <path
            d="M10.5 16 L29.5 16 L27 32.5 C26.8 33.6 25.8 34.2 24.5 34.2 L15.5 34.2 C14.2 34.2 13.2 33.6 13 32.5 Z"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path d="M23.5 16.6 L28.8 16.6 L26.5 32.6 L23.0 33.4 Z" fill="#e2e8f0" opacity="0.7" />
          {/* Foil peel tab */}
          <path d="M28.5 13.4 L32.2 11.4 L30.8 14.8 Z" fill="#7dd3fc" stroke="#0284c7" strokeWidth="0.7" strokeLinejoin="round" />
          <rect x="9" y="12.5" width="22" height="4.2" rx="2.1" fill="#0ea5e9" />
          <path d="M11 14.0 L28.5 14.0" stroke="#bae6fd" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
          <path d="M11.6 21.5 L28.4 21.5 L27.6 27.6 L12.4 27.6 Z" fill="#e0f2fe" />
          <path
            d="M20 22.2 C20 22.2 22.4 24.6 22.4 25.8 C22.4 27.0 21.3 27.8 20 27.8 C18.7 27.8 17.6 27.0 17.6 25.8 C17.6 24.6 20 22.2 20 22.2 Z"
            fill="#0284c7"
          />
          <circle cx="19.1" cy="25.5" r="0.6" fill="#ffffff" />
        </>
      );

    case 'greek_yogurt':
      return (
        <>
          {/* Rich creamy Greek yogurt whipped peak rising from the tub */}
          <path
            d="M12.5 15.5 C12.5 12.2 15.8 10.6 19.2 10.4 C19.8 8.3 22 7.5 22.8 9.2 C25.8 9.8 27.8 12.2 27.6 15.5 Z"
            fill="#ffffff"
            stroke="#93c5fd"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M16 13.2 C17.8 11.8 21.5 11.8 23.5 13" stroke="#dbeafe" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          {/* Classic wide low-profile Greek yogurt pot */}
          <path
            d="M8.5 17.5 L31.5 17.5 L28.4 33 C28.1 34.1 27.1 34.8 25.8 34.8 L14.2 34.8 C12.9 34.8 11.9 34.1 11.6 33 Z"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.3"
          />
          {/* Deep Aegean blue rim */}
          <rect x="7.5" y="14.2" width="25" height="3.8" rx="1.9" fill="#1d4ed8" />
          <path d="M10.2 15.6 L29.8 15.6" stroke="#60a5fa" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
          {/* Royal blue Greek label band */}
          <path d="M10.2 21.5 L29.8 21.5 L28.8 28.2 L11.2 28.2 Z" fill="#1e40af" />
          {/* Crisp white Greek meander motif across the band */}
          <path
            d="M12.5 26.2 L12.5 23.4 L15.5 23.4 L15.5 25.4 L14.1 25.4 M17.5 26.2 L17.5 23.4 L20.5 23.4 L20.5 25.4 L19.1 25.4 M22.5 26.2 L22.5 23.4 L25.5 23.4 L25.5 25.4 L24.1 25.4"
            stroke="#eff6ff"
            strokeWidth="1.15"
            strokeLinecap="square"
            strokeLinejoin="miter"
            fill="none"
          />
        </>
      );

    case 'fruit_yogurt':
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="8.4" ry="1.6" fill="#0f172a" opacity="0.14" />
          <path
            d="M10.5 16 L29.5 16 L27 32.5 C26.8 33.6 25.8 34.2 24.5 34.2 L15.5 34.2 C14.2 34.2 13.2 33.6 13 32.5 Z"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path d="M23.5 16.6 L28.8 16.6 L26.5 32.6 L23.0 33.4 Z" fill="#e2e8f0" opacity="0.7" />
          <path d="M28.5 13.4 L32.2 11.4 L30.8 14.8 Z" fill="#fda4af" stroke="#e11d48" strokeWidth="0.7" strokeLinejoin="round" />
          <rect x="9" y="12.5" width="22" height="4.2" rx="2.1" fill="#e11d48" />
          <path d="M11 14.0 L28.5 14.0" stroke="#fecdd3" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" />
          <path d="M11.8 21.2 L28.2 21.2 L27.4 27.8 L12.6 27.8 Z" fill="#ffe4e6" />
          <path d="M16.4 23.2 C16.4 21.7 18.2 21.3 20 21.5 C21.8 21.3 23.6 21.7 23.6 23.2 C23.6 25.8 21.5 29.4 20 29.4 C18.5 29.4 16.4 25.8 16.4 23.2 Z" fill="#e11d48" />
          <path d="M17.2 21.4 L20 22.3 L22.8 21.4 C21.8 20.1 20.8 19.7 20 20.5 C19.2 19.7 18.2 20.1 17.2 21.4 Z" fill="#16a34a" />
          <circle cx="18.6" cy="24.2" r="0.55" fill="#fef08a" />
          <circle cx="21.4" cy="24.2" r="0.55" fill="#fef08a" />
          <circle cx="20" cy="26.5" r="0.55" fill="#fef08a" />
        </>
      );

    case 'gourmet_yogurt':
      return (
        <>
          {/* Dark cocoa & orange-striped dessert cup (inspired by indulgent Mix cups) */}
          <path
            d="M9.5 21.5 L30.5 21.5 L28 33.2 C27.7 34.2 26.8 34.8 25.5 34.8 L14.5 34.8 C13.2 34.8 12.3 34.2 12 33.2 Z"
            fill="#3b1d0f"
            stroke="#291208"
            strokeWidth="1.1"
          />
          {/* Warm orange diagonal stripes across the dessert cup */}
          <path d="M12.2 33.4 L16.2 22.4 M17 34.2 L21.4 22.4 M22 34.2 L26.4 22.4" stroke="#ea580c" strokeWidth="2.1" strokeLinecap="round" />
          {/* Warm orange collar band */}
          <rect x="8.8" y="21" width="22.4" height="3.2" rx="1.4" fill="#f97316" />
          {/* Rich golden-caramel / hazelnut cream swirl mound + creamy drip */}
          <path
            d="M10.2 21.2 C9.6 17.6 12.8 14.8 15.8 14.2 C16.4 11.4 18.8 9.2 21.4 8.2 C21.8 10.6 24.4 11.8 26.2 14.2 C28.8 15.2 30.6 18 29.8 21.2 C28.2 22.4 26.5 22.4 24.6 21.8 C22.8 21.2 20.6 21.4 18.6 23.2 C17.6 24.1 16.4 23.6 16.1 22.2 C14.6 21.4 12.2 22.2 10.2 21.2 Z"
            fill="#eab308"
            stroke="#b45309"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Creamy highlight ribbon on swirl */}
          <path
            d="M14.2 18.4 C15.8 15.6 19.2 14.2 22.8 14.8 C24.6 15.1 26.2 16.2 27 17.6"
            stroke="#fef3c7"
            strokeWidth="1.9"
            strokeLinecap="round"
            fill="none"
          />
          {/* Halved roasted hazelnut floating top-left */}
          <circle cx="13.5" cy="9.2" r="3.1" fill="#b45309" />
          <circle cx="13.5" cy="9.2" r="2.1" fill="#fde68a" />
          <path d="M12.2 8.8 Q13.5 9.8 14.8 8.8" stroke="#d97706" strokeWidth="0.9" fill="none" />
          {/* Dark chocolate chunk top-right */}
          <path d="M24.2 6.2 L30.2 5.4 L31.2 9.8 L25.4 10.8 Z" fill="#451a03" stroke="#78350f" strokeWidth="0.8" strokeLinejoin="round" />
          <path d="M25.4 7.8 L29.2 7.2" stroke="#92400e" strokeWidth="0.8" strokeLinecap="round" />
          {/* Crunchy chocolate-hazelnut nuggets nestled in the cream */}
          <circle cx="18.2" cy="15.8" r="1.7" fill="#451a03" />
          <circle cx="22.4" cy="17.2" r="1.9" fill="#5c2408" />
          <circle cx="20.6" cy="13.8" r="1.4" fill="#78350f" />
          <circle cx="15.4" cy="18.2" r="1.1" fill="#451a03" />
        </>
      );

    case 'butter':
      return (
        <>
          {/* Soft shadow under ceramic butter dish */}
          <ellipse cx="20" cy="31.8" rx="13.8" ry="2.2" fill="#0f172a" opacity="0.16" />
          {/* Beveled porcelain butter tray */}
          <path
            d="M6.0 25.2 L34.0 25.2 L31.8 29.8 C31.4 30.6 30.6 31.0 29.6 31.0 L10.4 31.0 C9.4 31.0 8.6 30.6 8.2 29.8 Z"
            fill="#cbd5e1"
            stroke="#64748b"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <rect x="5.4" y="23.4" width="29.2" height="3.2" rx="1.6" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.95" />
          {/* 3D golden butter stick */}
          <path
            d="M11.0 13.8 L24.2 13.8 L26.8 16.4 L26.8 24.4 L11.0 24.4 Z"
            fill="#facc15"
            stroke="#ca8a04"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path d="M11.0 13.8 L24.2 13.8 L26.8 16.4 L13.8 16.4 Z" fill="#fef08a" />
          <path d="M24.2 13.8 L26.8 16.4 L26.8 24.4 L24.2 24.4 Z" fill="#eab308" />
          <path d="M13.8 16.4 L23.5 16.4" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
          {/* Freshly sliced pat resting in front */}
          <path
            d="M22.2 18.8 L28.4 17.6 L30.0 20.0 L30.0 24.6 L23.8 25.8 L22.2 23.4 Z"
            fill="#fde047"
            stroke="#ca8a04"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path d="M22.4 18.8 L28.4 17.6 L30.0 20.0 L24.0 21.2 Z" fill="#fef9c3" />
        </>
      );

    case 'tortellini':
      return (
        <>
          {/* Tortellini: 3 small golden egg-pasta tortellini arranged diagonally like reference photo */}
          {[
            { tx: 24.8, ty: 11.2, rot: -14, scale: 0.94 },
            { tx: 15.2, ty: 19.6, rot: 12, scale: 0.98 },
            { tx: 23.2, ty: 28.4, rot: 18, scale: 1.02 },
          ].map(({ tx, ty, rot, scale }, idx) => (
            <g key={idx} transform={`translate(${tx} ${ty}) rotate(${rot}) scale(${scale})`}>
              {/* Translucent golden upper egg-pasta collar */}
              <path
                d="M-6.8 -1.2 C-6.6 -5.2 -2.2 -6.8 2.8 -6.0 C5.8 -5.4 7.4 -3.2 7.0 0.2 C6.4 3.8 3.2 5.4 -0.4 5.2 C-4.2 5.0 -7.0 2.4 -6.8 -1.2 Z"
                fill="#fde047"
                stroke="#ca8a04"
                strokeWidth="0.7"
              />
              {/* Deeper golden cupped under-bowl */}
              <path
                d="M-6.4 0.2 C-5.4 4.0 -2.4 5.4 1.0 5.1 C4.0 4.8 6.2 3.0 6.8 0.4 C4.2 2.4 1.2 3.0 -1.8 2.8 C-4.0 2.6 -5.6 1.6 -6.4 0.2 Z"
                fill="#d97706"
                opacity="0.72"
              />
              {/* Plump stuffed rounded center dome */}
              <path
                d="M-4.8 -0.8 C-4.2 -3.6 -1.0 -4.8 2.2 -3.8 C4.6 -3.0 5.4 -0.6 4.4 1.6 C3.4 3.2 1.2 3.2 -0.6 2.2 C-2.4 1.4 -4.0 1.4 -4.8 -0.8 Z"
                fill="#fef08a"
                stroke="#eab308"
                strokeWidth="0.55"
              />
              {/* Warm specular highlight on stuffed belly */}
              <path
                d="M-2.8 -2.2 C-1.0 -3.2 1.4 -3.0 2.8 -1.8"
                stroke="#fefce8"
                strokeWidth="0.95"
                strokeLinecap="round"
                fill="none"
                opacity="0.75"
              />
              {/* Characteristic tucked navel dimple & pinched folded tips */}
              <path
                d="M-1.2 0.2 C0.0 1.6 1.8 2.0 3.4 1.4 M-3.6 0.6 C-2.2 2.6 -0.2 3.2 1.8 2.4"
                stroke="#b45309"
                strokeWidth="0.85"
                strokeLinecap="round"
                fill="none"
              />
              <ellipse cx="0.8" cy="1.2" rx="1.25" ry="0.75" fill="#92400e" opacity="0.5" />
            </g>
          ))}
        </>
      );

    case 'tortelloni':
      return (
        <>
          {/* Tortelloni: 2 large plump golden egg-pasta tortelloni + small ricotta basket & spinach garnish */}
          {/* Top-left large tortellone */}
          <g transform="translate(15.2 13.6) rotate(22)">
            {/* Wide flaring translucent egg-pasta collar */}
            <path
              d="M-9.6 -1.0 C-9.4 -6.8 -3.4 -9.4 3.4 -8.4 C7.8 -7.6 9.8 -4.2 9.2 0.8 C8.4 5.8 4.2 7.8 -0.8 7.4 C-6.2 7.0 -9.8 3.8 -9.6 -1.0 Z"
              fill="#facc15"
              stroke="#b45309"
              strokeWidth="0.8"
            />
            {/* Collar translucent ribbing */}
            <path
              d="M-5.5 -6.8 L-4.5 -4.4 M0.0 -8.0 L0.2 -5.4 M5.4 -6.6 L4.2 -4.2"
              stroke="#fef08a"
              strokeWidth="0.8"
              strokeLinecap="round"
              opacity="0.75"
            />
            {/* Cupped under-shadow */}
            <path
              d="M-9.0 1.2 C-7.4 6.0 -3.0 7.6 1.8 7.2 C5.6 6.8 8.2 4.4 9.0 1.0 C5.6 3.8 1.6 4.6 -2.4 4.2 C-5.4 3.8 -7.8 2.8 -9.0 1.2 Z"
              fill="#ca8a04"
              opacity="0.78"
            />
            {/* Large plump stuffed pillow (subtle herb-ricotta tint inside) */}
            <path
              d="M-6.8 -0.8 C-5.8 -4.8 -1.4 -6.4 3.2 -5.2 C6.4 -4.2 7.4 -0.6 5.8 2.6 C4.4 4.6 1.6 4.4 -1.0 3.0 C-3.4 1.8 -5.8 2.0 -6.8 -0.8 Z"
              fill="#fef08a"
              stroke="#d97706"
              strokeWidth="0.65"
            />
            <ellipse cx="-0.4" cy="-1.6" rx="3.2" ry="1.8" fill="#d9f99d" opacity="0.28" />
            {/* Deep tucked fold & crossed pinched ends */}
            <ellipse cx="0.6" cy="1.8" rx="2.0" ry="1.35" fill="#78350f" opacity="0.58" />
            <path
              d="M-4.6 1.6 C-2.4 4.2 0.8 4.8 4.4 3.4 M-1.4 0.8 C0.6 2.6 2.8 3.2 5.4 2.2"
              stroke="#a16207"
              strokeWidth="1.05"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Mid-right large tortellone */}
          <g transform="translate(26.4 21.6) rotate(-18)">
            <path
              d="M-9.4 -1.0 C-9.2 -6.6 -3.2 -9.0 3.4 -8.0 C7.6 -7.2 9.6 -4.0 9.0 0.8 C8.2 5.6 4.0 7.4 -0.8 7.0 C-6.0 6.6 -9.6 3.6 -9.4 -1.0 Z"
              fill="#fde047"
              stroke="#b45309"
              strokeWidth="0.8"
            />
            <path
              d="M-4.8 -6.6 L-4.0 -4.2 M0.6 -7.6 L0.6 -5.0 M5.8 -6.0 L4.6 -3.8"
              stroke="#fef9c3"
              strokeWidth="0.8"
              strokeLinecap="round"
              opacity="0.75"
            />
            <path
              d="M-8.8 1.2 C-7.2 5.8 -2.8 7.2 1.8 6.8 C5.4 6.4 8.0 4.2 8.8 1.0 C5.4 3.6 1.4 4.4 -2.4 4.0 C-5.2 3.6 -7.6 2.6 -8.8 1.2 Z"
              fill="#ca8a04"
              opacity="0.76"
            />
            <path
              d="M-6.6 -0.8 C-5.6 -4.6 -1.2 -6.2 3.0 -5.0 C6.2 -4.0 7.2 -0.6 5.6 2.4 C4.2 4.4 1.6 4.2 -1.0 2.8 C-3.4 1.6 -5.6 1.8 -6.6 -0.8 Z"
              fill="#fef3c7"
              stroke="#d97706"
              strokeWidth="0.65"
            />
            <ellipse cx="0.2" cy="-1.6" rx="3.0" ry="1.7" fill="#d9f99d" opacity="0.26" />
            <ellipse cx="-1.0" cy="1.6" rx="1.85" ry="1.25" fill="#78350f" opacity="0.55" />
            <path
              d="M-5.2 2.2 C-2.6 3.8 0.4 4.2 3.8 2.4 M-4.2 0.8 C-2.0 2.6 0.4 3.0 3.0 1.4"
              stroke="#a16207"
              strokeWidth="1.05"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Bottom-left spinach leaves & mini white ribbed ricotta */}
          <g>
            <ellipse cx="9.2" cy="30.6" rx="3.4" ry="2.0" transform="rotate(-24 9.2 30.6)" fill="#15803d" stroke="#14532d" strokeWidth="0.55" />
            <ellipse cx="12.2" cy="32.2" rx="3.5" ry="2.1" transform="rotate(14 12.2 32.2)" fill="#16a34a" stroke="#14532d" strokeWidth="0.55" />
            <path d="M7.2 31.4 L10.8 29.8 M9.8 31.8 L14.2 32.6" stroke="#86efac" strokeWidth="0.6" strokeLinecap="round" />
            {/* Mini ribbed white ricotta */}
            <path
              d="M15.8 28.0 L22.2 28.0 L23.2 34.0 C23.2 34.6 21.4 35.0 19.0 35.0 C16.6 35.0 14.8 34.6 14.8 34.0 Z"
              fill="#f8fafc"
              stroke="#cbd5e1"
              strokeWidth="0.7"
            />
            <ellipse cx="19.0" cy="28.0" rx="3.2" ry="1.0" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.6" />
            <path d="M15.5 30.2 L22.5 30.2 M15.2 32.2 L22.8 32.2" stroke="#cbd5e1" strokeWidth="0.6" />
          </g>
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

    case 'spaghetti': {
      const dark = isWholeGrain ? '#78350f' : '#b45309';
      const body = isWholeGrain ? '#b45309' : '#f59e0b';
      const hi = isWholeGrain ? '#fcd34d' : '#fef08a';
      return (
        <>
          <ellipse cx="20" cy="33.5" rx="11.5" ry="2.0" fill="#451a03" opacity="0.16" />
          {/* Sheaf of crisp golden strands with dark rim & bright specular core */}
          <path d="M7.2 26.2 L26.5 7.4 M8.8 29.0 L29.8 8.6 M11.2 31.4 L32.2 11.0 M14.2 33.0 L33.6 14.0" stroke={dark} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M7.2 26.2 L26.5 7.4 M8.8 29.0 L29.8 8.6 M11.2 31.4 L32.2 11.0 M14.2 33.0 L33.6 14.0" stroke={body} strokeWidth="2.0" strokeLinecap="round" />
          <path d="M8.8 29.0 L29.8 8.6 M11.2 31.4 L32.2 11.0" stroke={hi} strokeWidth="0.95" strokeLinecap="round" opacity="0.9" />
          {/* Crimson ribbon band wrapping the sheaf */}
          <path d="M15.6 15.8 C18.2 17.8 21.0 20.6 22.8 23.6" stroke="#991b1b" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <path d="M15.8 16.0 C18.2 17.8 20.8 20.4 22.5 23.2" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M16.8 16.8 C18.4 18.0 19.8 19.4 20.8 20.8" stroke="#fca5a5" strokeWidth="0.95" strokeLinecap="round" fill="none" opacity="0.8" />
        </>
      );
    }

    case 'penne': {
      const dark = isWholeGrain ? '#5c2808' : '#92400e';
      const bodyA = isWholeGrain ? '#92400e' : '#eab308';
      const bodyB = isWholeGrain ? '#b45309' : '#f59e0b';
      const ridge = isWholeGrain ? '#fde68a' : '#fef3c7';
      return (
        <>
          <ellipse cx="20" cy="33.8" rx="11.2" ry="2.0" fill="#451a03" opacity="0.16" />
          {/* Back-left beveled penne rigate tube */}
          <path d="M7.8 23.8 L19.2 10.2 L24.6 14.6 L13.2 28.2 Z" fill={bodyA} stroke={dark} strokeWidth="0.95" strokeLinejoin="round" />
          <ellipse cx="21.9" cy="12.4" rx="3.1" ry="1.5" transform="rotate(39 21.9 12.4)" fill={dark} />
          <path d="M10.4 22.6 L18.4 13.0 M12.5 24.4 L20.5 14.8 M14.6 26.2 L22.6 16.6" stroke={ridge} strokeWidth="0.85" strokeLinecap="round" opacity="0.85" />
          {/* Front-right hero penne rigate tube */}
          <path d="M16.0 29.8 L27.4 16.2 L32.8 20.6 L21.4 34.2 Z" fill={bodyB} stroke={dark} strokeWidth="0.95" strokeLinejoin="round" />
          <ellipse cx="30.1" cy="18.4" rx="3.1" ry="1.5" transform="rotate(39 30.1 18.4)" fill={dark} />
          <path d="M18.6 28.6 L26.6 19.0 M20.7 30.4 L28.7 20.8 M22.8 32.2 L30.8 22.6" stroke={ridge} strokeWidth="0.9" strokeLinecap="round" opacity="0.9" />
          {isWholeGrain && (
            <>
              <circle cx="15.5" cy="18.5" r="0.55" fill="#451a03" />
              <circle cx="24.2" cy="26.5" r="0.55" fill="#451a03" />
            </>
          )}
        </>
      );
    }

    case 'rigatoni': {
      const dark = isWholeGrain ? '#5c2808' : '#92400e';
      const bodyA = isWholeGrain ? '#92400e' : '#eab308';
      const bodyB = isWholeGrain ? '#b45309' : '#f59e0b';
      const ridge = isWholeGrain ? '#fde68a' : '#fef3c7';
      return (
        <>
          <ellipse cx="20" cy="33.5" rx="11.5" ry="2.0" fill="#451a03" opacity="0.16" />
          {/* Left sculpted rigatone */}
          <g transform="rotate(-18 14.2 22.0)">
            <rect x="8.2" y="13.2" width="12.0" height="17.6" rx="2.6" fill={bodyA} stroke={dark} strokeWidth="0.95" />
            <ellipse cx="14.2" cy="13.8" rx="5.5" ry="2.2" fill={dark} />
            <path d="M10.8 16.8 L10.8 28.6 M13.4 17.2 L13.4 29.0 M16.0 17.2 L16.0 29.0 M18.4 16.8 L18.4 28.6" stroke={ridge} strokeWidth="0.85" strokeLinecap="round" opacity="0.82" />
          </g>
          {/* Right sculpted rigatone */}
          <g transform="rotate(15 25.8 19.8)">
            <rect x="19.8" y="11.0" width="12.0" height="17.6" rx="2.6" fill={bodyB} stroke={dark} strokeWidth="0.95" />
            <ellipse cx="25.8" cy="11.6" rx="5.5" ry="2.2" fill={dark} />
            <path d="M22.4 14.6 L22.4 26.4 M25.0 15.0 L25.0 26.8 M27.6 15.0 L27.6 26.8 M30.0 14.6 L30.0 26.4" stroke={ridge} strokeWidth="0.85" strokeLinecap="round" opacity="0.88" />
          </g>
        </>
      );
    }

    case 'sedani': {
      const dark = isWholeGrain ? '#5c2808' : '#92400e';
      const bodyA = isWholeGrain ? '#b45309' : '#fbbf24';
      const bodyB = isWholeGrain ? '#92400e' : '#f59e0b';
      const ridge = isWholeGrain ? '#fde68a' : '#fef3c7';
      return (
        <>
          <ellipse cx="20" cy="33.5" rx="11.5" ry="2.0" fill="#451a03" opacity="0.16" />
          {/* Top-left curved elbow sedano */}
          <path d="M10.2 22.0 C10.2 12.6 18.0 9.0 25.8 12.2" stroke={dark} strokeWidth="8.6" strokeLinecap="round" fill="none" />
          <path d="M10.2 22.0 C10.2 12.6 18.0 9.0 25.8 12.2" stroke={bodyA} strokeWidth="6.4" strokeLinecap="round" fill="none" />
          <path d="M13.0 18.0 C14.8 13.8 18.8 12.0 22.8 12.8" stroke={ridge} strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.9" />
          <ellipse cx="10.2" cy="22.4" rx="2.3" ry="1.8" fill={dark} />
          {/* Bottom-right curved elbow sedano */}
          <path d="M15.8 30.6 C19.4 23.6 26.8 21.2 31.8 24.8" stroke={dark} strokeWidth="8.2" strokeLinecap="round" fill="none" />
          <path d="M15.8 30.6 C19.4 23.6 26.8 21.2 31.8 24.8" stroke={bodyB} strokeWidth="6.0" strokeLinecap="round" fill="none" />
          <path d="M18.6 28.0 C21.2 24.6 25.0 23.6 28.4 24.4" stroke={ridge} strokeWidth="1.15" strokeLinecap="round" fill="none" opacity="0.88" />
          <ellipse cx="31.8" cy="25.0" rx="2.1" ry="1.7" fill={dark} />
        </>
      );
    }

    case 'fusilli': {
      const dark = isWholeGrain ? '#5c2808' : '#92400e';
      const bodyA = isWholeGrain ? '#b45309' : '#fbbf24';
      const bodyB = isWholeGrain ? '#92400e' : '#f59e0b';
      const hi = isWholeGrain ? '#fde68a' : '#fef3c7';
      return (
        <>
          <ellipse cx="20" cy="34.2" rx="11.2" ry="1.9" fill="#451a03" opacity="0.16" />
          {/* Sculpted 3D helical ribbons */}
          <path d="M10.2 10.0 C15.0 10.0 11.8 14.6 16.6 14.6 C21.4 14.6 18.2 19.2 23.0 19.2 C27.8 19.2 24.6 23.8 29.4 23.8" stroke={dark} strokeWidth="6.8" strokeLinecap="round" fill="none" />
          <path d="M10.2 10.0 C15.0 10.0 11.8 14.6 16.6 14.6 C21.4 14.6 18.2 19.2 23.0 19.2 C27.8 19.2 24.6 23.8 29.4 23.8" stroke={bodyA} strokeWidth="4.8" strokeLinecap="round" fill="none" />
          <path d="M10.8 9.6 C14.6 9.8 12.6 13.8 16.6 14.2 M18.8 15.8 C20.4 17.4 19.6 18.6 23.0 18.8" stroke={hi} strokeWidth="1.15" strokeLinecap="round" fill="none" opacity="0.88" />
          <path d="M9.6 21.0 C14.4 21.0 11.2 25.6 16.0 25.6 C20.8 25.6 17.6 30.2 22.4 30.2 C27.2 30.2 24.0 34.0 28.2 34.0" stroke={dark} strokeWidth="6.6" strokeLinecap="round" fill="none" />
          <path d="M9.6 21.0 C14.4 21.0 11.2 25.6 16.0 25.6 C20.8 25.6 17.6 30.2 22.4 30.2 C27.2 30.2 24.0 34.0 28.2 34.0" stroke={bodyB} strokeWidth="4.6" strokeLinecap="round" fill="none" />
          <path d="M10.4 20.6 C14.2 20.8 12.0 24.8 16.0 25.2 M18.4 26.8 C20.0 28.4 19.2 29.6 22.4 29.8" stroke={hi} strokeWidth="1.1" strokeLinecap="round" fill="none" opacity="0.85" />
        </>
      );
    }

    case 'farfalle': {
      const dark = isWholeGrain ? '#5c2808' : '#92400e';
      const wingA = isWholeGrain ? '#b45309' : '#fbbf24';
      const wingB = isWholeGrain ? '#92400e' : '#f59e0b';
      const hi = isWholeGrain ? '#fde68a' : '#fef3c7';
      return (
        <>
          <ellipse cx="20" cy="33.8" rx="11.2" ry="1.9" fill="#451a03" opacity="0.16" />
          <g transform="rotate(-14 20 14.8)">
            <path d="M9.6 9.2 L20 13.4 L30.4 9.2 L30.4 20.4 L20 16.2 L9.6 20.4 Z" fill={wingA} stroke={dark} strokeWidth="1.0" strokeLinejoin="round" />
            <path d="M11.0 10.6 L18.5 13.6 L11.0 18.8 Z" fill={hi} opacity="0.52" />
            <path d="M20 13.0 L20 16.6 M12.2 12.2 L16.2 14.4 M27.8 12.2 L23.8 14.4 M12.2 17.4 L16.2 15.2 M27.8 17.4 L23.8 15.2" stroke={dark} strokeWidth="1.05" strokeLinecap="round" opacity="0.72" />
          </g>
          <g transform="rotate(12 20 27.2)">
            <path d="M10.0 21.8 L20 25.6 L30.0 21.8 L30.0 32.8 L20 29.0 L10.0 32.8 Z" fill={wingB} stroke={dark} strokeWidth="1.0" strokeLinejoin="round" />
            <path d="M11.4 23.0 L18.4 25.8 L11.4 31.2 Z" fill={hi} opacity="0.48" />
            <path d="M20 25.4 L20 29.2 M12.6 24.6 L16.4 26.6 M27.4 24.6 L23.6 26.6" stroke={dark} strokeWidth="1.05" strokeLinecap="round" opacity="0.75" />
          </g>
        </>
      );
    }

    case 'orecchiette': {
      const dark = isWholeGrain ? '#5c2808' : '#92400e';
      const rimA = isWholeGrain ? '#92400e' : '#eab308';
      const rimB = isWholeGrain ? '#b45309' : '#fbbf24';
      const dome = isWholeGrain ? '#fde68a' : '#fef3c7';
      return (
        <>
          <ellipse cx="20" cy="32.5" rx="11.5" ry="2.1" fill="#451a03" opacity="0.16" />
          <g transform="rotate(-18 14.2 17.2)">
            <ellipse cx="14.2" cy="17.2" rx="7.2" ry="6.4" fill={rimA} stroke={dark} strokeWidth="1.0" />
            <ellipse cx="14.2" cy="17.2" rx="4.4" ry="3.6" fill={dark} opacity="0.72" />
            <path d="M9.0 15.2 C10.4 13.0 13.2 12.2 16.0 12.8" stroke={dome} strokeWidth="1.1" strokeLinecap="round" fill="none" opacity="0.82" />
          </g>
          <g transform="rotate(20 25.5 23.4)">
            <ellipse cx="25.5" cy="23.4" rx="7.4" ry="6.6" fill={rimB} stroke={dark} strokeWidth="1.0" />
            <ellipse cx="25.5" cy="23.4" rx="4.5" ry="3.7" fill={dark} opacity="0.65" />
            <path d="M20.2 21.4 C21.6 19.2 24.6 18.4 27.4 19.0" stroke={dome} strokeWidth="1.15" strokeLinecap="round" fill="none" opacity="0.85" />
          </g>
        </>
      );
    }

    case 'tagliatelle': {
      const dark = isWholeGrain ? '#5c2808' : '#92400e';
      const body = isWholeGrain ? '#b45309' : '#f59e0b';
      const ribbon = isWholeGrain ? '#fde68a' : '#fef3c7';
      const ribbon2 = isWholeGrain ? '#d97706' : '#fbbf24';
      return (
        <>
          <ellipse cx="20" cy="32.0" rx="12.2" ry="2.4" fill="#451a03" opacity="0.18" />
          {/* Coiled multi-layered golden egg pasta nest */}
          <ellipse cx="20" cy="21.0" rx="12.4" ry="10.0" fill={body} stroke={dark} strokeWidth="1.0" />
          <ellipse cx="20" cy="20.6" rx="10.8" ry="8.4" fill="none" stroke={dark} strokeWidth="0.7" opacity="0.4" />
          <ellipse cx="20" cy="20.4" rx="9.4" ry="7.1" fill="none" stroke={ribbon} strokeWidth="2.2" />
          <ellipse cx="20" cy="20.4" rx="6.2" ry="4.5" fill="none" stroke={ribbon2} strokeWidth="2.2" />
          <ellipse cx="20" cy="20.4" rx="3.1" ry="2.1" fill={dark} opacity="0.82" />
        </>
      );
    }

    case 'pasta':
      return (
        <>
          <ellipse cx="20" cy="34.4" rx="8.5" ry="1.8" fill="#0f172a" opacity="0.16" />
          <path
            d="M9.5 21.5 C9.5 13.8 14.0 10.6 20.0 10.6 C26.0 10.6 30.5 13.8 30.5 21.5 Z"
            fill={isWholeGrain ? '#b45309' : '#fbbf24'}
            stroke={isWholeGrain ? '#5c2808' : '#b45309'}
            strokeWidth="1.0"
          />
          <path
            d="M12.2 19.8 C13.8 15.8 17 14 20.5 14.2 C24 14.4 26.8 16.5 27.8 19.8"
            stroke={isWholeGrain ? '#78350f' : '#d97706'}
            strokeWidth="1.35"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M13 17 C15.2 14.5 17.8 13.2 20.8 13.2 M15 19.5 C17.5 17.4 21.2 17.2 24.5 18.8"
            stroke={isWholeGrain ? '#fde68a' : '#fef3c7'}
            strokeWidth="1.25"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M15.4 15.6 C16.2 12.6 23.6 12.5 24.6 15.4 C25 16.6 23.4 17.8 22 17.2 C20.6 16.6 19.6 18 18.2 17.6 C16.6 17.2 15 16.7 15.4 15.6 Z"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="0.65"
          />
          <circle cx="18.3" cy="14.5" r="0.95" fill="#fca5a5" />
          <path
            d="M20.2 13.3 C21.8 9.6 26.2 9.4 26.2 12.6 C24.2 14 21.8 14 20.2 13.3 Z"
            fill="#16a34a"
            stroke="#14532d"
            strokeWidth="0.6"
          />
          <path
            d="M7.5 21 L32.5 21 C31.8 28.2 27.2 32.5 20 32.5 C12.8 32.5 8.2 28.2 7.5 21 Z"
            fill="#ffffff"
            stroke="#64748b"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path d="M9.2 22 C10.0 27.5 13.6 31.0 18.8 31.6 L15.2 22 Z" fill="#f1f5f9" opacity="0.65" />
          <path d="M9.8 24.2 C14.2 25.4 25.8 25.4 30.2 24.2" stroke="#dc2626" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M15.8 32.5 L24.2 32.5 L23.3 34.2 L16.7 34.2 Z" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.0" strokeLinejoin="round" />
          <path d="M7.0 21.0 L33.0 21.0" stroke="#475569" strokeWidth="1.25" strokeLinecap="round" />
        </>
      );

    case 'rice': {
      const isBlackRice = /\b(?:venere|nero)\b/.test(combinedNorm);
      const isPolenta = /\b(?:polenta|mais)\b/.test(combinedNorm);
      const grainOuter = isBlackRice ? '#1e293b' : isPolenta ? '#eab308' : isWholeGrain ? '#c79b5b' : '#e2e8f0';
      const grainDome = isBlackRice ? '#334155' : isPolenta ? '#fde047' : isWholeGrain ? '#e7c288' : '#ffffff';
      const grainStroke = isBlackRice ? '#090d16' : isPolenta ? '#a16207' : isWholeGrain ? '#92400e' : '#94a3b8';
      const bowlDark = isPolenta ? '#b45309' : isWholeGrain ? '#b45309' : '#0369a1';
      const bowlBright = isPolenta ? '#f59e0b' : isWholeGrain ? '#d97706' : '#0ea5e9';
      return (
        <>
          <ellipse cx="20" cy="33.8" rx="9.8" ry="1.9" fill="#0f172a" opacity="0.18" />
          {/* Sculpted rice mound with visible individual grains */}
          <path
            d="M10.0 21.2 C10.0 14.0 14.4 10.6 20.0 10.6 C25.6 10.6 30.0 14.0 30.0 21.2 Z"
            fill={grainOuter}
            stroke={grainStroke}
            strokeWidth="0.95"
          />
          <path d="M11.6 20.4 C11.8 14.8 15.2 11.8 20.0 11.8 C22.8 11.8 25.0 13.0 26.2 15.2 C22.8 14.8 17.0 16.0 11.6 20.4 Z" fill={grainDome} />
          <ellipse cx="15.0" cy="17.2" rx="1.6" ry="0.9" transform="rotate(-24 15.0 17.2)" fill={grainStroke} opacity="0.38" />
          <ellipse cx="20.6" cy="14.6" rx="1.6" ry="0.9" transform="rotate(14 20.6 14.6)" fill={grainStroke} opacity="0.38" />
          <ellipse cx="24.8" cy="17.6" rx="1.6" ry="0.9" transform="rotate(-18 24.8 17.6)" fill={grainStroke} opacity="0.38" />
          {/* Faceted ceramic rice bowl with foot ring */}
          <path
            d="M7.6 21.0 L32.4 21.0 C31.6 28.6 26.8 32.8 20.0 32.8 C13.2 32.8 8.4 28.6 7.6 21.0 Z"
            fill={bowlDark}
            stroke="#0f172a"
            strokeOpacity="0.25"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M8.6 21.6 L24.2 21.6 C23.6 28.0 21.2 31.8 18.2 32.0 C12.8 31.4 9.2 27.6 8.6 21.6 Z"
            fill={bowlBright}
          />
          <path d="M7.2 21.0 L32.8 21.0" stroke="#ffffff" strokeWidth="1.1" strokeLinecap="round" opacity="0.72" />
          <path d="M15.8 32.8 L24.2 32.8 L23.4 34.2 L16.6 34.2 Z" fill={bowlDark} />
        </>
      );
    }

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
          <ellipse cx="20" cy="31.8" rx="12.5" ry="2.2" fill="#451a03" opacity="0.18" />
          {/* Rustic oven-baked loaf with crispy darker rim, warm amber dome & pale flour-dusted slashes */}
          <path
            d="M7.0 23.4 C7.0 15.4 12.6 10.8 20.0 10.8 C27.4 10.8 33.0 15.4 33.0 23.4 L33.0 27.6 C33.0 30.2 31.2 31.4 28.6 31.4 L11.4 31.4 C8.8 31.4 7.0 30.2 7.0 27.6 Z"
            fill="#b45309"
            stroke="#78350f"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M8.8 23.6 C8.8 16.8 13.6 12.6 20.0 12.6 C26.4 12.6 31.2 16.8 31.2 23.6 L31.2 25.0 L8.8 25.0 Z"
            fill="#d97706"
          />
          <path
            d="M10.4 21.8 C11.2 16.6 15.0 13.6 20.0 13.6 C23.6 13.6 26.8 15.2 28.4 18.4 C23.8 17.4 16.0 18.6 10.4 21.8 Z"
            fill="#f59e0b"
          />
          {/* Crisp artisanal crust slashes */}
          <path d="M13.6 14.8 L16.2 19.2 M19.4 13.8 L22.0 18.4 M25.2 15.0 L27.4 19.2" stroke="#fef3c7" strokeWidth="2.0" strokeLinecap="round" />
          <path d="M14.2 15.6 L16.0 18.6 M20.0 14.6 L21.8 17.8 M25.6 15.8 L27.0 18.6" stroke="#d97706" strokeWidth="0.7" strokeLinecap="round" opacity="0.55" />
        </>
      );

    case 'breadcrumbs':
      return (
        <>
          {/* Pan grattato / Pangrattato: rustic shallow ceramic dish mounded with golden toasted breadcrumbs */}
          <ellipse cx="20" cy="33.4" rx="11.2" ry="2.0" fill="#451a03" opacity="0.16" />
          {/* Golden toasted breadcrumb mound */}
          <path
            d="M8.6 23.2 C10.4 15.4 15.2 12.2 20.0 12.2 C24.8 12.2 29.6 15.4 31.4 23.2 Z"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M10.2 22.8 C11.8 16.8 15.8 13.8 20.0 13.8 C23.8 13.8 27.6 16.2 29.4 21.2 C24.5 19.5 15.6 20.0 10.2 22.8 Z"
            fill="#f59e0b"
          />
          {/* Crisp toasted crumb granules over the mound */}
          <circle cx="15.2" cy="18.6" r="1.05" fill="#fef3c7" />
          <circle cx="20.2" cy="15.6" r="1.0" fill="#fde68a" />
          <circle cx="24.6" cy="18.4" r="1.1" fill="#fef3c7" />
          <circle cx="17.6" cy="20.4" r="0.95" fill="#b45309" />
          <circle cx="22.4" cy="20.2" r="0.95" fill="#92400e" />
          <circle cx="13.2" cy="21.0" r="0.85" fill="#fde68a" />
          <circle cx="26.8" cy="21.0" r="0.85" fill="#b45309" />
          <circle cx="18.5" cy="17.2" r="0.8" fill="#ffffff" opacity="0.75" />
          <circle cx="22.5" cy="17.0" r="0.8" fill="#78350f" opacity="0.65" />
          {/* Warm cream ceramic bowl holding the breadcrumbs */}
          <path
            d="M7.2 22.2 L32.8 22.2 C32.2 28.4 28.2 32.6 20.0 32.6 C11.8 32.6 7.8 28.4 7.2 22.2 Z"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <path d="M23.5 23.0 L31.6 23.0 C30.6 27.8 27.6 31.2 22.2 32.0 Z" fill="#e2e8f0" opacity="0.75" />
          <rect x="6.5" y="21.0" width="27.0" height="2.4" rx="1.2" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.9" />
          {/* Tiny spilled golden crumbs beside bowl */}
          <circle cx="8.2" cy="32.4" r="0.95" fill="#d97706" />
          <circle cx="10.4" cy="33.4" r="0.75" fill="#f59e0b" />
          <circle cx="31.2" cy="32.8" r="0.9" fill="#d97706" />
        </>
      );

    case 'cereal_bread':
      return (
        <>
          <ellipse cx="20" cy="32.2" rx="12.5" ry="2.2" fill="#451a03" opacity="0.22" />
          {/* Pane ai 4 cereali: rich dark multigrain rye/wholewheat loaf studded with oats, flax, chia & sunflower seeds */}
          <path
            d="M7.2 23.4 C7.2 15.2 12.6 10.6 20.0 10.6 C27.4 10.6 32.8 15.2 32.8 23.4 L32.8 27.8 C32.8 30.2 31.0 31.4 28.4 31.4 L11.6 31.4 C9.0 31.4 7.2 30.2 7.2 27.8 Z"
            fill="#6b3410"
            stroke="#451a03"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M9.0 23.6 C9.0 16.6 13.8 12.4 20.0 12.4 C26.2 12.4 31.0 16.6 31.0 23.6 L31.0 25.0 L9.0 25.0 Z"
            fill="#854418"
          />
          <path
            d="M10.8 21.2 C11.6 16.4 15.2 13.6 20.0 13.6 C23.6 13.6 26.6 15.2 28.2 18.2 C23.8 17.2 16.2 18.4 10.8 21.2 Z"
            fill="#a15923"
          />
          {/* Multigrain crust slashes */}
          <path d="M13.8 15.0 L16.2 19.0 M20.0 13.8 L22.2 18.0" stroke="#e7d3a8" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
          {/* Oat flakes (cream ovals) */}
          <ellipse cx="14.4" cy="18.8" rx="1.6" ry="0.85" transform="rotate(-24 14.4 18.8)" fill="#fef3c7" stroke="#92400e" strokeWidth="0.35" />
          <ellipse cx="22.8" cy="15.4" rx="1.6" ry="0.85" transform="rotate(28 22.8 15.4)" fill="#fef3c7" stroke="#92400e" strokeWidth="0.35" />
          <ellipse cx="26.2" cy="21.4" rx="1.55" ry="0.8" transform="rotate(-15 26.2 21.4)" fill="#fde68a" stroke="#92400e" strokeWidth="0.35" />
          {/* Sunflower & pumpkin seeds */}
          <ellipse cx="18.2" cy="15.8" rx="1.35" ry="0.7" transform="rotate(14 18.2 15.8)" fill="#e2e8f0" stroke="#475569" strokeWidth="0.35" />
          <ellipse cx="20.4" cy="22.2" rx="1.35" ry="0.7" transform="rotate(-32 20.4 22.2)" fill="#cbd5e1" stroke="#475569" strokeWidth="0.35" />
          {/* Golden flax & dark chia / poppy seeds */}
          <circle cx="12.2" cy="22.0" r="0.75" fill="#1c1917" />
          <circle cx="16.8" cy="22.6" r="0.75" fill="#facc15" />
          <circle cx="24.2" cy="19.2" r="0.75" fill="#1c1917" />
          <circle cx="28.2" cy="18.0" r="0.72" fill="#facc15" />
          <circle cx="15.6" cy="13.4" r="0.7" fill="#1c1917" />
          <circle cx="26.4" cy="15.0" r="0.7" fill="#fde047" />
          <circle cx="11.4" cy="26.8" r="0.7" fill="#1c1917" />
          <circle cx="28.6" cy="26.8" r="0.7" fill="#fde047" />
        </>
      );

    case 'burger_buns':
      return (
        <>
          {/* Panini hamburger: two soft golden sesame brioche burger buns (no meat patty) */}
          <ellipse cx="20" cy="33.4" rx="12.6" ry="2.0" fill="#78350f" opacity="0.16" />
          {/* Back plump round sesame burger bun */}
          <path
            d="M14.2 16.8 C14.2 10.6 18.8 8.0 24.4 8.0 C30.0 8.0 34.4 10.6 34.4 16.8 L34.4 21.4 C34.4 22.8 33.2 23.8 31.6 23.8 L17.0 23.8 C15.4 23.8 14.2 22.8 14.2 21.4 Z"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M15.4 16.2 C15.4 11.4 19.4 9.2 24.4 9.2 C29.4 9.2 33.2 11.4 33.2 16.2 Z"
            fill="#f59e0b"
          />
          <ellipse cx="21.4" cy="12.2" rx="1.0" ry="0.55" transform="rotate(-18 21.4 12.2)" fill="#fffbeb" />
          <ellipse cx="26.4" cy="11.6" rx="1.0" ry="0.55" transform="rotate(14 26.4 11.6)" fill="#fffbeb" />
          <ellipse cx="29.6" cy="13.8" rx="0.95" ry="0.5" transform="rotate(24 29.6 13.8)" fill="#fffbeb" />
          {/* Front split hamburger bun showing fluffy pale brioche interior cut */}
          {/* Bottom bun heel */}
          <path
            d="M6.4 27.0 L28.4 27.0 L28.4 29.8 C28.4 31.8 26.8 32.8 24.8 32.8 L10.0 32.8 C8.0 32.8 6.4 31.8 6.4 29.8 Z"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Fluffy split pale crumb seam (empty bun) */}
          <rect x="6.8" y="24.2" width="21.2" height="3.2" rx="1.4" fill="#fef3c7" stroke="#d97706" strokeWidth="0.7" />
          {/* Glossy caramel-baked sesame top dome */}
          <path
            d="M5.8 24.2 C5.8 16.6 10.6 13.4 17.4 13.4 C24.2 13.4 29.0 16.6 29.0 24.2 Z"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M7.2 22.8 C7.4 17.0 11.6 14.5 17.4 14.5 C22.8 14.5 26.6 16.8 27.4 21.4 C22.2 20.6 12.8 21.2 7.2 22.8 Z"
            fill="#f59e0b"
          />
          <path d="M10.4 17.2 C12.4 15.6 15.2 15.0 18.2 15.2" stroke="#fde68a" strokeWidth="1.3" strokeLinecap="round" opacity="0.75" fill="none" />
          {/* Toasted sesame seeds */}
          <ellipse cx="13.2" cy="18.2" rx="1.1" ry="0.6" transform="rotate(-22 13.2 18.2)" fill="#fffbeb" />
          <ellipse cx="17.8" cy="16.8" rx="1.1" ry="0.6" transform="rotate(10 17.8 16.8)" fill="#fffbeb" />
          <ellipse cx="22.4" cy="18.4" rx="1.1" ry="0.6" transform="rotate(24 22.4 18.4)" fill="#fffbeb" />
          <ellipse cx="15.4" cy="20.8" rx="1.05" ry="0.58" transform="rotate(14 15.4 20.8)" fill="#fffbeb" />
          <ellipse cx="20.4" cy="21.0" rx="1.05" ry="0.58" transform="rotate(-16 20.4 21.0)" fill="#fffbeb" />
        </>
      );

    case 'saltimbocca_bun':
      return (
        <>
          {/* Saltimbocca napoletani: elongated flat wood-fired artisan pizza-dough panini with flour & char blisters */}
          <ellipse cx="20" cy="33.0" rx="13.2" ry="2.0" fill="#451a03" opacity="0.16" />
          {/* Back artisan flat saltimbocca roll */}
          <g transform="rotate(-16 17 15.5)">
            <rect
              x="5.8"
              y="10.4"
              width="22.8"
              height="9.4"
              rx="4.6"
              fill="#eab308"
              stroke="#92400e"
              strokeWidth="0.9"
            />
            <rect x="7.0" y="11.4" width="20.4" height="5.4" rx="2.7" fill="#fde68a" />
            <ellipse cx="12.2" cy="13.8" rx="1.6" ry="0.9" fill="#78350f" opacity="0.7" />
            <ellipse cx="22.8" cy="13.2" rx="1.3" ry="0.75" fill="#78350f" opacity="0.65" />
          </g>
          {/* Front split wood-fired saltimbocca roll showing crisp open seam & blistered crust */}
          <g transform="rotate(-14 21.5 25)">
            <rect
              x="8.2"
              y="19.6"
              width="25.6"
              height="10.8"
              rx="5.2"
              fill="#d97706"
              stroke="#78350f"
              strokeWidth="0.95"
            />
            <rect x="9.4" y="20.6" width="23.2" height="5.8" rx="2.9" fill="#fcd34d" />
            {/* Horizontal split pocket line with soft floury crumb */}
            <path d="M10.4 25.8 Q21.0 27.0 31.6 25.6" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M10.6 25.9 Q21.0 27.1 31.4 25.7" stroke="#92400e" strokeWidth="0.7" strokeLinecap="round" fill="none" opacity="0.6" />
            {/* Wood-fired oven char blisters ("leopardo") */}
            <ellipse cx="14.2" cy="22.6" rx="1.7" ry="0.95" fill="#451a03" opacity="0.78" />
            <ellipse cx="21.8" cy="21.8" rx="1.3" ry="0.8" fill="#78350f" opacity="0.7" />
            <ellipse cx="28.0" cy="23.0" rx="1.6" ry="0.9" fill="#451a03" opacity="0.75" />
            {/* Pale semolina flour dusting */}
            <circle cx="17.8" cy="23.2" r="0.7" fill="#fffbeb" opacity="0.85" />
            <circle cx="24.6" cy="23.4" r="0.65" fill="#fffbeb" opacity="0.8" />
          </g>
        </>
      );

    case 'chips':
      return (
        <>
          <ellipse cx="20" cy="33.8" rx="9.6" ry="1.9" fill="#7f1d1d" opacity="0.2" />
          {/* Foil snack bag with crimped top/bottom seals & golden sunburst band */}
          <path
            d="M10.2 11.4 L29.8 11.4 L28.4 30.8 L11.6 30.8 Z"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path d="M11.0 12.0 L18.2 12.0 L17.6 30.0 L12.2 30.0 Z" fill="#ef4444" />
          {/* Crimped foil headers */}
          <rect x="9.2" y="8.0" width="21.6" height="3.6" rx="1.1" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="0.85" />
          <rect x="10.6" y="29.8" width="18.8" height="3.6" rx="1.1" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="0.85" />
          <path d="M12.2 8.8 L12.2 10.8 M16 8.8 L16 10.8 M20 8.8 L20 10.8 M24 8.8 L24 10.8 M27.8 8.8 L27.8 10.8" stroke="#fca5a5" strokeWidth="0.7" opacity="0.55" />
          <path d="M11.2 14.4 L28.8 14.4" stroke="#facc15" strokeWidth="1.9" />
          {/* Glossy ruffled golden potato chip */}
          <ellipse cx="20" cy="22.4" rx="6.4" ry="4.6" transform="rotate(-16 20 22.4)" fill="#facc15" stroke="#b45309" strokeWidth="0.95" />
          <ellipse cx="19.6" cy="21.6" rx="4.4" ry="2.6" transform="rotate(-16 19.6 21.6)" fill="#fef08a" opacity="0.78" />
          <path d="M16.2 23.0 Q18.4 20.6 20.2 22.4 T24.0 21.8" stroke="#b45309" strokeWidth="1.1" strokeLinecap="round" fill="none" />
        </>
      );

    case 'cracker':
      return (
        <>
          <ellipse cx="20" cy="32.4" rx="11.2" ry="2.0" fill="#78350f" opacity="0.18" />
          {/* Baked square salty cracker with toasted edge crust & 3D beveled face */}
          <rect x="8.8" y="8.8" width="22.4" height="22.4" rx="3.8" fill="#d97706" stroke="#92400e" strokeWidth="0.95" />
          <rect x="10.4" y="10.4" width="19.2" height="19.2" rx="2.6" fill="#fbbf24" />
          <path d="M11.6 26.8 L11.6 12.6 C11.6 11.8 12.2 11.2 13.0 11.2 L26.4 11.2" stroke="#fef3c7" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.82" />
          {/* Traditional 3x3 docking pinholes */}
          {[14.8, 20, 25.2].flatMap((x) =>
            [14.8, 20, 25.2].map((y) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="1.05" fill="#78350f" />
            ))
          )}
          {/* Subtle coarse sea-salt crystals */}
          <circle cx="17.4" cy="12.6" r="0.65" fill="#ffffff" stroke="#d97706" strokeWidth="0.25" />
          <circle cx="22.6" cy="17.2" r="0.7" fill="#ffffff" stroke="#d97706" strokeWidth="0.25" />
          <circle cx="17.2" cy="22.8" r="0.65" fill="#ffffff" stroke="#d97706" strokeWidth="0.25" />
        </>
      );

    case 'sugar': {
      const isCane = /\b(?:canna|grezzo|muscovado|integrale|bruno)\b/.test(combinedNorm);
      const baseEdge = isCane ? '#b45309' : '#cbd5e1';
      const faceLight = isCane ? '#fcd34d' : '#ffffff';
      const faceMid = isCane ? '#d97706' : '#e2e8f0';
      const strokeCol = isCane ? '#78350f' : '#94a3b8';
      return (
        <>
          {/* Sky-blue ceramic saucer with rim highlight */}
          <ellipse cx="20" cy="31.4" rx="13.2" ry="3.8" fill="#0284c7" stroke="#0369a1" strokeWidth="0.9" />
          <ellipse cx="20" cy="30.8" rx="12.2" ry="3.1" fill="#38bdf8" />
          <ellipse cx="20" cy="30.5" rx="8.6" ry="1.9" fill="#7dd3fc" opacity="0.65" />
          {/* Left isometric sugar cube */}
          <path d="M9.2 21.8 L14.5 19.2 L19.8 21.8 L19.8 29.2 L14.5 31.6 L9.2 29.2 Z" fill={faceMid} stroke={strokeCol} strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M9.2 21.8 L14.5 19.2 L19.8 21.8 L14.5 24.4 Z" fill={faceLight} />
          <path d="M9.2 21.8 L14.5 24.4 L14.5 31.6 L9.2 29.2 Z" fill={baseEdge} opacity="0.45" />
          {/* Right isometric sugar cube */}
          <path d="M20.2 21.8 L25.5 19.2 L30.8 21.8 L30.8 29.2 L25.5 31.6 L20.2 29.2 Z" fill={faceMid} stroke={strokeCol} strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M20.2 21.8 L25.5 19.2 L30.8 21.8 L25.5 24.4 Z" fill={faceLight} />
          <path d="M25.5 24.4 L30.8 21.8 L30.8 29.2 L25.5 31.6 Z" fill={baseEdge} opacity="0.55" />
          {/* Top hero sugar cube */}
          <path d="M14.2 12.6 L20 9.6 L25.8 12.6 L25.8 20.4 L20 23.2 L14.2 20.4 Z" fill={faceLight} stroke={strokeCol} strokeWidth="0.95" strokeLinejoin="round" />
          <path d="M14.2 12.6 L20 9.6 L25.8 12.6 L20 15.6 Z" fill={faceLight} />
          <path d="M20 15.6 L25.8 12.6 L25.8 20.4 L20 23.2 Z" fill={faceMid} opacity="0.72" />
          {/* Crystalline sparkle flecks */}
          <circle cx="17.8" cy="12.4" r="0.65" fill={isCane ? '#92400e' : '#38bdf8'} opacity="0.75" />
          <circle cx="21.8" cy="17.6" r="0.6" fill={isCane ? '#78350f' : '#38bdf8'} opacity="0.7" />
          <circle cx="12.2" cy="26.2" r="0.6" fill={isCane ? '#78350f' : '#38bdf8'} opacity="0.6" />
          <circle cx="28.0" cy="25.8" r="0.6" fill={isCane ? '#78350f' : '#38bdf8'} opacity="0.6" />
        </>
      );
    }

    case 'flour': {
      const isChickpeaFlour = /\bcec[ei]\b/.test(combinedNorm);
      const isOatFlour = /\bavena\b/.test(combinedNorm);
      const sackFill = isWholeGrain
        ? '#d6a874'
        : isChickpeaFlour
          ? '#fde68a'
          : isOatFlour
            ? '#efe6d5'
            : '#f1f5f9';
      const sackStroke = isWholeGrain
        ? '#78350f'
        : isChickpeaFlour
          ? '#b45309'
          : isOatFlour
            ? '#a8a29e'
            : '#94a3b8';
      const sackHighlight = isWholeGrain
        ? '#edd2ae'
        : isChickpeaFlour
          ? '#fef3c7'
          : isOatFlour
            ? '#faf6ee'
            : '#ffffff';
      return (
        <>
          {/* Soft shadow under paper sack */}
          <ellipse cx="20" cy="33.8" rx="10.2" ry="2.2" fill="#451a03" opacity="0.18" />
          {/* Rolled kraft/cream paper flour sack top */}
          <path d="M13.5 8.5 C15.5 7.2 24.5 7.2 26.5 8.5 L25.4 12.4 L14.6 12.4 Z" fill="#d97706" stroke="#92400e" strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M14.2 10.6 C16.8 9.8 23.2 9.8 25.8 10.6" stroke="#fef3c7" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
          {/* Sculpted sack body with warm shading */}
          <path
            d="M13.5 12.2 L26.5 12.2 C28.2 18.5 29.6 25.5 29.2 31.4 C29.0 33.0 27.6 34.0 25.8 34.0 L14.2 34.0 C12.4 34.0 11.0 33.0 10.8 31.4 C10.4 25.5 11.8 18.5 13.5 12.2 Z"
            fill={sackFill}
            stroke={sackStroke}
            strokeWidth="1.0"
            strokeLinejoin="round"
          />
          <path
            d="M14.2 13.0 L21.0 13.0 L19.8 33.0 L14.2 33.0 C12.9 33.0 11.9 32.2 11.7 31.0 C11.4 25.4 12.6 18.8 14.2 13.0 Z"
            fill={sackHighlight}
            opacity="0.85"
          />
          {/* Kraft ribbon badge + detailed golden wheat ear */}
          <rect x="12.8" y="18.2" width="14.4" height="10.2" rx="2.0" fill="#fde68a" stroke="#d97706" strokeWidth="0.85" />
          <path d="M20 26.8 L20 20.2" stroke="#92400e" strokeWidth="1.15" strokeLinecap="round" />
          <ellipse cx="18.2" cy="21.5" rx="1.2" ry="1.8" transform="rotate(-28 18.2 21.5)" fill="#d97706" />
          <ellipse cx="21.8" cy="21.5" rx="1.2" ry="1.8" transform="rotate(28 21.8 21.5)" fill="#b45309" />
          <ellipse cx="18.2" cy="24.2" rx="1.2" ry="1.8" transform="rotate(-28 18.2 24.2)" fill="#b45309" />
          <ellipse cx="21.8" cy="24.2" rx="1.2" ry="1.8" transform="rotate(28 21.8 24.2)" fill="#d97706" />
          {/* Little spilled flour puff at bottom-left */}
          <ellipse cx="11.2" cy="33.6" rx="3.2" ry="1.3" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.65" />
        </>
      );
    }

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
          {/* Abbracci Mulino Bianco: sculpted half golden panna cream / half dark cocoa ring */}
          <g transform="rotate(-12 20 20)">
            {/* Subtle 3D thickness edge underneath */}
            <ellipse cx="20.4" cy="21.2" rx="13.0" ry="12.6" fill="#7c3e18" opacity="0.24" />
            {/* Left golden panna cream half */}
            <path
              d="M20.2 6.8 A13.2 13.2 0 0 0 20.2 33.2 L20.2 24.4 A4.4 4.4 0 0 1 20.2 15.6 Z"
              fill="#d39242"
              stroke="#9a601f"
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            <path
              d="M20.0 8.0 A12.0 12.0 0 0 0 20.0 32.0 L20.0 24.6 A4.6 4.6 0 0 1 20.0 15.4 Z"
              fill="#f3c573"
            />
            <path
              d="M19.5 9.2 A10.8 10.8 0 0 0 10.8 22.8 C12.4 20.4 13.8 17.5 16.5 14.8 C17.8 13.5 18.8 11.4 19.5 9.2 Z"
              fill="#fbe4ae"
              opacity="0.78"
            />

            {/* Right dark cocoa half */}
            <path
              d="M19.8 6.8 A13.2 13.2 0 0 1 19.8 33.2 L19.8 24.4 A4.4 4.4 0 0 0 19.8 15.6 Z"
              fill="#2e1307"
              stroke="#1b0a03"
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            <path
              d="M20.0 8.0 A12.0 12.0 0 0 1 20.0 32.0 L20.0 24.6 A4.6 4.6 0 0 0 20.0 15.4 Z"
              fill="#4e2412"
            />
            <path
              d="M20.4 9.2 A10.8 10.8 0 0 1 29.4 16.6 C27.2 15.2 24.6 14.2 22.6 14.6 C21.2 13.2 20.6 11.2 20.4 9.2 Z"
              fill="#6f3920"
              opacity="0.74"
            />

            {/* Embrace overlap seams top & bottom */}
            <path
              d="M19.4 7.8 C20.4 10.0 20.6 13.0 19.6 15.2 M19.4 24.8 C20.4 27.0 20.6 30.0 19.6 32.2"
              stroke="#6c3917"
              strokeWidth="0.8"
              strokeLinecap="round"
              opacity="0.55"
              fill="none"
            />
            {/* Inner hole recessed bevel & subtle pinholes */}
            <circle cx="20" cy="20" r="4.5" fill="none" stroke="#854d1d" strokeWidth="1.05" opacity="0.65" />
            <circle cx="13.2" cy="15.0" r="0.52" fill="#a86a24" opacity="0.55" />
            <circle cx="12.6" cy="25.0" r="0.52" fill="#a86a24" opacity="0.55" />
            <circle cx="26.8" cy="15.0" r="0.52" fill="#220d04" opacity="0.65" />
            <circle cx="27.2" cy="25.0" r="0.52" fill="#220d04" opacity="0.65" />
          </g>
        </>
      );

    case 'cookie_gocciole': {
      const isCoconut = /\b(?:cocco|coconut)\b/.test(combinedNorm);
      const isExtraDark = /\b(?:extra\s*dark|dark|fondent\w*|cacao|nero)\b/.test(combinedNorm);
      const isCaramel = /\b(?:caramell\w*|caramel|mou|toffee|salat\w*)\b/.test(combinedNorm);
      const isCrisp = /\b(?:crisp\w*|cereali|riso|soffi\w*|croccant\w*)\b/.test(combinedNorm);
      const isIntegral = /\b(?:integral\w*|avena|crusca|fibr[ae])\b/.test(combinedNorm);
      const isPistachio = /\b(?:pistacch\w*)\b/.test(combinedNorm);
      const isOrange = /\b(?:aranci\w*|orange)\b/.test(combinedNorm);
      const isLemon = /\b(?:limon\w*|lemon|agrum\w*)\b/.test(combinedNorm);
      const isBerry = /\b(?:wild|fragol\w*|lampon\w*|mirtill\w*|ciliegi\w*|amaren\w*|frutti\s*di\s*bosco)\b/.test(
        combinedNorm
      );
      const isHazelnut = /\b(?:nocciol\w*|giandui\w*)\b/.test(combinedNorm);
      const isWhite = /\b(?:bianc[oa]|white|vanigli\w*|latte)\b/.test(combinedNorm);

      const rimFill = isExtraDark
        ? '#3f2014'
        : isCoconut
          ? '#c59c66'
          : isCaramel
            ? '#b4621c'
            : isIntegral
              ? '#8d5b32'
              : isHazelnut
                ? '#a36837'
                : isCrisp
                  ? '#b87735'
                  : '#bd8244';
      const rimStroke = isExtraDark
        ? '#241009'
        : isCoconut
          ? '#966d39'
          : isCaramel
            ? '#7c3d0c'
            : isIntegral
              ? '#5f3a1c'
              : '#925824';
      const faceFill = isExtraDark
        ? '#5b2f1f'
        : isCoconut
          ? '#ead2a7'
          : isCaramel
            ? '#dc8933'
            : isIntegral
              ? '#ad7647'
              : isHazelnut
                ? '#c78a52'
                : isCrisp
                  ? '#dea35b'
                  : '#dfaa6c';
      const domeFill = isExtraDark
        ? '#733f2b'
        : isCoconut
          ? '#f8e9ca'
          : isCaramel
            ? '#f0aa54'
            : isIntegral
              ? '#c59060'
              : isHazelnut
                ? '#dba36d'
                : isCrisp
                  ? '#f0c482'
                  : '#ecc189';
      const detailColor = isExtraDark ? '#2a120a' : isIntegral ? '#5e3819' : '#a86d32';
      const dropMain = isExtraDark
        ? '#160905'
        : isWhite
          ? '#fffdf5'
          : isHazelnut
            ? '#522611'
            : '#2d160d';
      const dropAccent = isCaramel
        ? '#f59e0b'
        : isPistachio
          ? '#65a30d'
          : isOrange
            ? '#f97316'
            : isLemon
              ? '#eab308'
              : isBerry
                ? '#e11d48'
                : dropMain;
      const dropRing = isExtraDark
        ? '#3b1c11'
        : isWhite
          ? '#b8864b'
          : isCaramel
            ? '#9a3412'
            : '#8f5623';
      const dropGloss = isWhite ? '#ffffff' : '#f8ead8';

      return (
        <>
          {/* Gocciole Pavesi: upright tilted teardrop shortbread styled per flavor */}
          <path
            d="M8.8 22.8 C8.9 18.5 11.8 15.8 15.2 13.6 C18.2 11.7 19.5 8.5 21.8 6.4 C23.3 5.0 26.2 5.0 27.9 6.5 C30.8 9.2 31.6 15.6 30.4 22.2 C28.8 30.2 23.2 34.6 16.8 34.3 C11.4 34.0 8.6 29.2 8.8 22.8 Z"
            fill={rimFill}
            stroke={rimStroke}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <path
            d="M9.9 22.7 C10.0 18.9 12.6 16.5 15.8 14.5 C18.6 12.7 19.9 9.7 22.1 7.6 C23.3 6.4 25.8 6.4 27.2 7.7 C29.7 10.1 30.4 16.0 29.3 22.0 C27.8 29.3 22.7 33.3 16.9 33.0 C12.2 32.7 9.7 28.5 9.9 22.7 Z"
            fill={faceFill}
          />
          <path
            d="M11.6 21.8 C11.8 18.7 14.1 16.8 16.9 15.0 C19.3 13.5 20.6 10.8 22.5 8.9 C23.5 7.9 25.4 7.9 26.3 8.9 C27.2 12.4 26.1 17.6 22.8 21.4 C19.5 25.1 14.2 26.2 11.6 21.8 Z"
            fill={domeFill}
            opacity="0.76"
          />
          <path
            d="M16.2 21.4 L19.4 22.6 M22.4 16.4 L24.2 15.6"
            stroke={detailColor}
            strokeWidth="0.65"
            strokeLinecap="round"
            opacity="0.55"
          />
          <circle cx="17.8" cy="14.2" r={isIntegral ? 0.62 : 0.45} fill={detailColor} opacity={isIntegral ? 0.78 : 0.52} />
          <circle cx="26.2" cy="18.6" r={isIntegral ? 0.62 : 0.45} fill={detailColor} opacity={isIntegral ? 0.78 : 0.52} />
          <circle cx="14.6" cy="29.4" r={isIntegral ? 0.6 : 0.45} fill={detailColor} opacity={isIntegral ? 0.76 : 0.5} />
          <circle cx="24.8" cy="24.2" r={isIntegral ? 0.6 : 0.45} fill={detailColor} opacity={isIntegral ? 0.76 : 0.5} />
          {isIntegral && (
            <>
              <circle cx="22.8" cy="9.4" r="0.55" fill="#4f2d14" opacity="0.72" />
              <circle cx="18.6" cy="24.8" r="0.52" fill="#4f2d14" opacity="0.7" />
              <circle cx="26.8" cy="22.0" r="0.5" fill="#4f2d14" opacity="0.68" />
            </>
          )}

          {/* Crisp white coconut shavings for Gocciole Coconut */}
          {isCoconut && (
            <g>
              <rect x="20.4" y="8.2" width="3.0" height="1.15" rx="0.55" transform="rotate(-24 21.9 8.8)" fill="#ffffff" stroke="#bae6fd" strokeWidth="0.28" />
              <rect x="17.2" y="19.6" width="3.3" height="1.2" rx="0.6" transform="rotate(18 18.8 20.2)" fill="#ffffff" stroke="#bae6fd" strokeWidth="0.28" />
              <rect x="24.5" y="17.0" width="2.9" height="1.15" rx="0.55" transform="rotate(-35 26 17.6)" fill="#ffffff" stroke="#bae6fd" strokeWidth="0.28" />
              <rect x="13.8" y="29.0" width="3.1" height="1.15" rx="0.55" transform="rotate(-14 15.3 29.6)" fill="#ffffff" stroke="#bae6fd" strokeWidth="0.28" />
              <rect x="23.4" y="23.2" width="2.7" height="1.05" rx="0.52" transform="rotate(28 24.7 23.7)" fill="#f8fafc" stroke="#bae6fd" strokeWidth="0.25" />
              <circle cx="29.6" cy="28.6" r="4.1" fill="#5c3317" stroke="#3d200d" strokeWidth="0.65" />
              <circle cx="29.6" cy="28.6" r="2.9" fill="#ffffff" />
              <circle cx="29.6" cy="28.6" r="1.5" fill="#e0f2fe" />
            </g>
          )}

          {/* Puffed crispy cereal pearls for Gocciole Crisp */}
          {isCrisp && (
            <g>
              <ellipse cx="22.0" cy="9.2" rx="1.35" ry="0.95" transform="rotate(-20 22 9.2)" fill="#fef3c7" stroke="#b45309" strokeWidth="0.4" />
              <ellipse cx="18.6" cy="20.6" rx="1.45" ry="1.0" transform="rotate(16 18.6 20.6)" fill="#fef3c7" stroke="#b45309" strokeWidth="0.4" />
              <ellipse cx="26.0" cy="18.2" rx="1.3" ry="0.95" transform="rotate(-28 26 18.2)" fill="#fef3c7" stroke="#b45309" strokeWidth="0.4" />
              <ellipse cx="15.8" cy="29.2" rx="1.35" ry="0.9" transform="rotate(12 15.8 29.2)" fill="#fef3c7" stroke="#b45309" strokeWidth="0.4" />
              <ellipse cx="24.8" cy="23.8" rx="1.2" ry="0.85" transform="rotate(-12 24.8 23.8)" fill="#fde68a" stroke="#b45309" strokeWidth="0.38" />
            </g>
          )}

          {/* Embedded glossy chocolate / flavor drops */}
          <g>
            <circle cx="25.8" cy="12.2" r="2.35" fill={dropMain} stroke={dropRing} strokeWidth="0.45" />
            <circle cx="25.1" cy="11.4" r="0.72" fill={dropGloss} opacity="0.85" />

            <circle cx="14.8" cy="18.0" r="2.2" fill={dropAccent} stroke={dropRing} strokeWidth="0.45" />
            <circle cx="14.1" cy="17.2" r="0.68" fill={dropGloss} opacity="0.85" />

            <circle cx="12.4" cy="25.6" r="1.75" fill={dropMain} stroke={dropRing} strokeWidth="0.4" />
            <circle cx="11.8" cy="25.0" r="0.54" fill={dropGloss} opacity="0.8" />

            <circle cx="21.4" cy="26.6" r="2.2" fill={dropAccent} stroke={dropRing} strokeWidth="0.45" />
            <circle cx="20.7" cy="25.8" r="0.68" fill={dropGloss} opacity="0.85" />

            <circle cx="18.8" cy="11.0" r="0.85" fill={dropAccent} stroke={dropRing} strokeWidth="0.3" />
            <circle cx="21.2" cy="20.4" r="0.8" fill={dropMain} />
            <circle cx="17.4" cy="31.2" r="0.9" fill={dropMain} stroke={dropRing} strokeWidth="0.3" />
          </g>
        </>
      );
    }

    case 'cookie_pandistelle':
      return (
        <>
          {/* Pan di Stelle: stacked 3D dark cocoa-hazelnut biscuits studded with white icing stars */}
          {/* Secondary biscuit peeking behind-right */}
          <circle cx="24.2" cy="22.0" r="10.4" fill="#2b1207" stroke="#180802" strokeWidth="0.9" />
          <circle cx="24.2" cy="22.0" r="9.0" fill="#46200f" />
          <path d="M28.6 15.2 L29.0 16.4 L30.2 16.5 L29.3 17.3 L29.5 18.5 L28.6 17.8 L27.7 18.5 L27.9 17.3 L27.0 16.5 L28.2 16.4 Z" fill="#f8fafc" opacity="0.9" />

          {/* Hero front Pan di Stelle disc */}
          <circle cx="17.8" cy="18.6" r="11.8" fill="#32160a" stroke="#1b0903" strokeWidth="1.0" />
          <circle cx="17.8" cy="18.6" r="10.4" fill="#522613" />
          {/* Baked cocoa dome sheen & toasted hazelnut specks */}
          <path
            d="M8.8 17.4 C9.0 12.2 13.0 9.0 18.2 9.2 C22.0 9.4 24.8 11.8 25.8 15.2 C23.6 17.8 19.6 19.4 14.8 19.2 C12.0 19.1 10.0 18.4 8.8 17.4 Z"
            fill="#69341d"
            opacity="0.7"
          />
          <circle cx="13.0" cy="15.6" r="0.45" fill="#7c4527" opacity="0.7" />
          <circle cx="22.8" cy="19.8" r="0.48" fill="#7c4527" opacity="0.7" />
          <circle cx="16.4" cy="24.2" r="0.42" fill="#7c4527" opacity="0.65" />

          {/* Crisp icing sugar stars */}
          <path d="M14.2 10.8 L14.9 12.6 L16.8 12.7 L15.4 13.9 L15.8 15.8 L14.2 14.8 L12.6 15.8 L13.0 13.9 L11.6 12.7 L13.5 12.6 Z" fill="#ffffff" />
          <path d="M22.6 12.4 L23.1 13.8 L24.6 13.9 L23.5 14.8 L23.8 16.3 L22.6 15.5 L21.4 16.3 L21.7 14.8 L20.6 13.9 L22.1 13.8 Z" fill="#ffffff" />
          <path d="M18.2 17.4 L18.8 19.0 L20.5 19.1 L19.2 20.2 L19.6 21.8 L18.2 20.9 L16.8 21.8 L17.2 20.2 L15.9 19.1 L17.6 19.0 Z" fill="#ffffff" />
          <path d="M11.6 20.2 L12.1 21.5 L13.5 21.6 L12.4 22.5 L12.8 23.8 L11.6 23.0 L10.4 23.8 L10.8 22.5 L9.7 21.6 L11.1 21.5 Z" fill="#ffffff" />
          <path d="M23.4 20.8 L23.8 22.0 L25.1 22.1 L24.1 22.9 L24.4 24.1 L23.4 23.4 L22.4 24.1 L22.7 22.9 L21.7 22.1 L23.0 22.0 Z" fill="#ffffff" />
          <path d="M16.8 24.6 L17.2 25.6 L18.3 25.7 L17.5 26.4 L17.7 27.5 L16.8 26.9 L15.9 27.5 L16.1 26.4 L15.3 25.7 L16.4 25.6 Z" fill="#ffffff" />
        </>
      );

    case 'cookie_macine':
      return (
        <>
          {/* Macine Mulino Bianco: thick creamy panna shortbread millstone ring */}
          {/* Subtle back rim shadow for plump thickness */}
          <path
            d="M20.6 7.8 A12.8 12.8 0 1 0 20.6 33.4 A12.8 12.8 0 1 0 20.6 7.8 Z M20.6 15.8 A4.8 4.8 0 1 1 20.6 25.4 A4.8 4.8 0 1 1 20.6 15.8 Z"
            fill="#a1621d"
            fillRule="evenodd"
            opacity="0.32"
          />
          {/* Outer toasted crust */}
          <path
            d="M19.8 6.8 A12.8 12.8 0 1 0 19.8 32.4 A12.8 12.8 0 1 0 19.8 6.8 Z M19.8 15.0 A4.6 4.6 0 1 1 19.8 24.2 A4.6 4.6 0 1 1 19.8 15.0 Z"
            fill="#c58230"
            stroke="#945a16"
            strokeWidth="0.95"
            fillRule="evenodd"
          />
          {/* Creamy golden panna shortbread face */}
          <path
            d="M19.8 8.3 A11.3 11.3 0 1 0 19.8 30.9 A11.3 11.3 0 1 0 19.8 8.3 Z M19.8 15.0 A4.6 4.6 0 1 1 19.8 24.2 A4.6 4.6 0 1 1 19.8 15.0 Z"
            fill="#f1c36e"
            fillRule="evenodd"
          />
          {/* Top-left luminous dough dome sheen */}
          <path
            d="M10.4 18.8 C10.4 13.0 14.8 9.2 20.4 9.3 C23.6 9.4 26.2 10.9 27.8 13.4 C25.8 14.2 23.6 14.4 21.8 14.4 C17.6 13.8 14.6 16.0 13.8 19.6 C12.4 19.5 11.2 19.2 10.4 18.8 Z"
            fill="#fae3a9"
            opacity="0.8"
          />
          {/* Subtle embossed millstone pinholes & spoke ticks */}
          <circle cx="19.8" cy="15.0" r="5.0" fill="none" stroke="#9e621c" strokeWidth="0.7" opacity="0.55" transform="translate(0 4.6) scale(1 0.92)" />
          <circle cx="19.8" cy="11.2" r="0.65" fill="#9c5d19" opacity="0.65" />
          <circle cx="27.4" cy="16.8" r="0.65" fill="#9c5d19" opacity="0.65" />
          <circle cx="24.6" cy="26.6" r="0.65" fill="#9c5d19" opacity="0.65" />
          <circle cx="14.2" cy="26.4" r="0.65" fill="#9c5d19" opacity="0.65" />
          <circle cx="11.8" cy="16.8" r="0.65" fill="#9c5d19" opacity="0.65" />
        </>
      );

    case 'cookie_ritornelli':
      return (
        <>
          {/* Ritornelli Mulino Bianco: sculpted two-tone almond shortbread & cocoa ribbed pillow */}
          <g transform="rotate(-11 20 20)">
            {/* Subtle thickness shadow */}
            <rect x="8.2" y="10.4" width="24.4" height="20.4" rx="6.2" fill="#7c3e18" opacity="0.22" />
            {/* Outer crust frame */}
            <rect x="7.6" y="9.4" width="24.4" height="20.4" rx="6.2" fill="#b77225" stroke="#854c11" strokeWidth="0.95" />
            {/* Left almond-vanilla shortbread half */}
            <path
              d="M14.0 10.4 L19.8 10.4 L19.8 28.8 L14.0 28.8 C10.8 28.8 8.7 26.7 8.7 23.6 L8.7 15.6 C8.7 12.5 10.8 10.4 14.0 10.4 Z"
              fill="#f3c66e"
            />
            <path
              d="M14.2 11.4 L19.2 11.4 L19.2 18.8 C15.8 19.5 12.4 19.2 9.8 17.8 L9.8 15.8 C9.8 13.1 11.6 11.4 14.2 11.4 Z"
              fill="#fbe4a7"
              opacity="0.72"
            />
            {/* Right cocoa half */}
            <path
              d="M19.8 10.4 L25.6 10.4 C28.8 10.4 30.9 12.5 30.9 15.6 L30.9 23.6 C30.9 26.7 28.8 28.8 25.6 28.8 L19.8 28.8 Z"
              fill="#4b2210"
            />
            <path
              d="M20.4 11.4 L25.4 11.4 C27.8 11.4 29.4 12.9 29.8 15.2 C27.0 16.6 23.5 17.0 20.4 16.6 Z"
              fill="#6a351e"
              opacity="0.74"
            />
            {/* Crisp embossed vertical pastry ridges */}
            <path d="M12.2 13.8 L12.2 25.4 M16.0 13.2 L16.0 26.0" stroke="#c88128" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M12.6 14.2 L12.6 25.0 M16.4 13.6 L16.4 25.6" stroke="#fde8b0" strokeWidth="0.5" strokeLinecap="round" opacity="0.65" />
            <path d="M23.6 13.2 L23.6 26.0 M27.4 13.8 L27.4 25.4" stroke="#2c1207" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M24.0 13.6 L24.0 25.6 M27.8 14.2 L27.8 25.0" stroke="#7d4327" strokeWidth="0.5" strokeLinecap="round" opacity="0.65" />
            {/* Almond flecks on vanilla half */}
            <circle cx="14.2" cy="18.2" r="0.48" fill="#a1621d" opacity="0.6" />
            <circle cx="17.8" cy="23.2" r="0.48" fill="#a1621d" opacity="0.6" />
          </g>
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

    case 'cookie_digestive':
      return (
        <>
          {/* McVitie's Digestive: iconic vivid red box with navy+gold ribbon crest + golden round wheatmeal biscuits */}
          {/* Top 3D box lid */}
          <path d="M5.2 7.4 L8.4 5.0 L30.2 5.0 L28.8 7.4 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="0.65" strokeLinejoin="round" />
          {/* Main crimson-red McVitie's carton */}
          <rect x="4.5" y="7.2" width="24.5" height="18.8" rx="2.0" fill="#dc2626" stroke="#991b1b" strokeWidth="0.8" />
          {/* Subtle Union Jack corner detail on top-right of carton */}
          <path d="M23.2 7.4 L28.7 7.4 L28.7 12.2 L23.2 7.4 Z" fill="#1e3a8a" />
          <path d="M24.2 7.4 L28.7 11.4 M26.8 7.4 L28.7 9.1" stroke="#ffffff" strokeWidth="1.0" />
          <path d="M24.6 7.4 L28.7 11.0" stroke="#ef4444" strokeWidth="0.55" />
          {/* Signature yellow-rimmed royal-navy McVitie's crest ribbon */}
          <path
            d="M7.2 13.8 C11.5 11.8 18.8 11.2 22.8 12.4 L22.0 16.8 C17.8 17.8 10.6 18.0 6.5 17.2 Z"
            fill="#1e3a8a"
            stroke="#facc15"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <text
            x="14.6"
            y="14.9"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="3.35"
            fontWeight="900"
            letterSpacing="0.1"
            fontFamily="var(--font-sans)"
            fill="#ffffff"
          >
            McVitie&apos;s
          </text>
          {/* Crisp white Digestive title below banner */}
          <text
            x="14.0"
            y="21.0"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="3.45"
            fontWeight="800"
            fontFamily="var(--font-sans)"
            fill="#ffffff"
          >
            Digestive
          </text>
          {/* Golden wheat stalk accent */}
          <path d="M29.2 31.2 L35.2 26.8" stroke="#ca8a04" strokeWidth="1.0" strokeLinecap="round" />
          <ellipse cx="32.2" cy="29.0" rx="1.4" ry="0.7" transform="rotate(-35 32.2 29.0)" fill="#facc15" />
          <ellipse cx="34.2" cy="27.5" rx="1.4" ry="0.7" transform="rotate(-35 34.2 27.5)" fill="#facc15" />
          {/* Back wheatmeal biscuit */}
          <circle cx="29.2" cy="25.0" r="7.4" fill="#b45309" stroke="#78350f" strokeWidth="0.75" />
          <circle cx="29.2" cy="25.0" r="6.3" fill="#d98a3c" />
          {/* Front iconic round golden wheatmeal Digestive biscuit */}
          <circle cx="24.2" cy="27.0" r="8.6" fill="#c27429" stroke="#78350f" strokeWidth="0.85" />
          <circle cx="24.2" cy="27.0" r="7.4" fill="#e6a252" />
          <circle cx="24.2" cy="27.0" r="6.1" fill="none" stroke="#b45309" strokeWidth="0.6" strokeDasharray="1.1 1.2" opacity="0.65" />
          {/* Characteristic Digestive docking holes & toasted bran speckles */}
          <circle cx="24.2" cy="22.8" r="0.65" fill="#78350f" />
          <circle cx="21.2" cy="24.2" r="0.65" fill="#78350f" />
          <circle cx="27.2" cy="24.2" r="0.65" fill="#78350f" />
          <circle cx="20.4" cy="27.2" r="0.65" fill="#78350f" />
          <circle cx="28.0" cy="27.2" r="0.65" fill="#78350f" />
          <circle cx="21.6" cy="30.0" r="0.65" fill="#78350f" />
          <circle cx="26.8" cy="30.0" r="0.65" fill="#78350f" />
          <circle cx="24.2" cy="31.2" r="0.65" fill="#78350f" />
          <circle cx="24.2" cy="27.0" r="0.7" fill="#78350f" />
          {/* Specular baked highlight */}
          <path d="M18.6 23.0 A6.8 6.8 0 0 1 26.8 20.8" fill="none" stroke="#fde68a" strokeWidth="1.0" strokeLinecap="round" opacity="0.7" />
        </>
      );

    case 'cookie_misura':
      return (
        <>
          {/* Misura Biscotti Integrali: kraft-brown stand-up pouch + cream circle medallion + navy MiSURA + wholemeal biscuits */}
          {/* Golden wheat ears peeking behind upper-right and lower-left of pouch */}
          <path d="M27.8 14.5 L33.4 9.0 M11.5 23.5 L6.4 20.2" stroke="#d97706" strokeWidth="1.15" strokeLinecap="round" />
          <ellipse cx="31.6" cy="10.7" rx="1.6" ry="0.8" transform="rotate(-45 31.6 10.7)" fill="#fbbf24" />
          <ellipse cx="29.8" cy="12.5" rx="1.6" ry="0.8" transform="rotate(-45 29.8 12.5)" fill="#f59e0b" />
          <ellipse cx="7.8" cy="21.1" rx="1.5" ry="0.75" transform="rotate(32 7.8 21.1)" fill="#fbbf24" />
          {/* Kraft-brown stand-up pouch silhouette */}
          <path
            d="M8.8 5.2 L29.2 5.2 L31.2 33.4 C31.3 34.4 30.4 35.2 29.3 35.2 L8.7 35.2 C7.6 35.2 6.7 34.4 6.8 33.4 Z"
            fill="#b6865c"
            stroke="#7c5331"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          {/* Right gusset side shadow */}
          <path d="M28.2 7.4 L30.8 34.6 L28.8 34.8 L27.0 7.4 Z" fill="#8f623d" opacity="0.7" />
          {/* Top crimp seal band */}
          <rect x="8.6" y="4.8" width="20.8" height="2.6" rx="0.7" fill="#c99c72" stroke="#7c5331" strokeWidth="0.65" />
          {/* Subtle green nature arc at top of medallion */}
          <path d="M10.8 15.0 A8.9 8.9 0 0 1 26.8 15.0" fill="none" stroke="#2d7a64" strokeWidth="1.5" strokeLinecap="round" />
          {/* Cream-white circular Misura medallion */}
          <circle cx="18.8" cy="18.6" r="8.6" fill="#fcfaf2" stroke="#e5dcc8" strokeWidth="0.75" />
          {/* Terracotta INTEGRALI accent bar */}
          <text
            x="18.8"
            y="13.8"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="2.35"
            fontWeight="800"
            letterSpacing="0.15"
            fontFamily="var(--font-sans)"
            fill="#c25e42"
          >
            INTEGRALI
          </text>
          {/* Deep navy MiSURA wordmark */}
          <text
            x="18.8"
            y="18.3"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="4.25"
            fontWeight="900"
            letterSpacing="0.15"
            fontFamily="var(--font-sans)"
            fill="#1b3668"
          >
            MiSURA
          </text>
          <text
            x="18.8"
            y="22.4"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="2.2"
            fontWeight="800"
            fontFamily="var(--font-sans)"
            fill="#334155"
          >
            FIBRE
          </text>
          {/* Back-right round wholegrain Misura biscuit */}
          <circle cx="29.4" cy="25.2" r="5.3" fill="#9a6432" stroke="#6b401b" strokeWidth="0.7" />
          <circle cx="29.4" cy="25.2" r="4.4" fill="#bd864b" />
          {/* Front round bran-speckled Misura wholegrain biscuit */}
          <circle cx="22.4" cy="29.4" r="6.3" fill="#8f5b2c" stroke="#5c3616" strokeWidth="0.8" />
          <circle cx="22.4" cy="29.4" r="5.3" fill="#c79256" />
          {/* Bran fiber specks & docking pinholes */}
          <circle cx="20.2" cy="26.8" r="0.55" fill="#5c3616" />
          <circle cx="24.6" cy="26.8" r="0.55" fill="#5c3616" />
          <circle cx="19.6" cy="31.2" r="0.55" fill="#5c3616" />
          <circle cx="25.2" cy="31.2" r="0.55" fill="#5c3616" />
          <circle cx="22.4" cy="25.6" r="0.45" fill="#78350f" />
          <circle cx="22.4" cy="33.0" r="0.45" fill="#78350f" />
          {/* Embossed center bar */}
          <rect x="19.3" y="28.6" width="6.2" height="1.6" rx="0.6" fill="#a87038" opacity="0.85" />
        </>
      );

    case 'cookie_orociok':
      return (
        <>
          {/* Oro Ciok: golden scalloped biscuit base topped with glossy 3-square chocolate tablet */}
          <rect x="6.5" y="13.5" width="27" height="17" rx="3.2" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
          <rect x="8.2" y="15.0" width="23.6" height="14.0" rx="2.2" fill="#fbbf24" />
          {/* Top chocolate tablet bar */}
          <rect x="8.8" y="9.8" width="22.4" height="13.6" rx="2.2" fill="#451a03" stroke="#291002" strokeWidth="0.85" />
          <rect x="10.2" y="11.2" width="5.8" height="10.6" rx="1.1" fill="#6b2f12" />
          <rect x="17.1" y="11.2" width="5.8" height="10.6" rx="1.1" fill="#6b2f12" />
          <rect x="24.0" y="11.2" width="5.8" height="10.6" rx="1.1" fill="#6b2f12" />
          <path d="M11.2 12.6 L14.5 12.6 M18.1 12.6 L21.4 12.6 M25.0 12.6 L28.3 12.6" stroke="#9a502c" strokeWidth="0.9" strokeLinecap="round" />
        </>
      );

    case 'cookie_nascondini':
      return (
        <>
          {/* Nascondini Mulino Bianco: sculpted ribbed golden shortbread pocket cradling glossy dark chocolate */}
          <g transform="rotate(-9 20 20)">
            <rect x="7.4" y="11.0" width="25.8" height="19.6" rx="4.8" fill="#854d12" opacity="0.22" />
            <rect x="7.0" y="10.2" width="25.8" height="19.4" rx="4.6" fill="#c78029" stroke="#8d5012" strokeWidth="0.95" />
            <rect x="8.3" y="11.5" width="23.2" height="16.8" rx="3.6" fill="#f0bb5e" />
            {/* Top shortbread sheen */}
            <path d="M9.6 12.5 H30.2 C30.6 14.4 29.4 16.0 27.6 16.4 H12.2 C10.4 16.0 9.2 14.4 9.6 12.5 Z" fill="#fbe09d" opacity="0.68" />
            {/* Ribbed pastry ridges on left & right wings */}
            <path d="M10.4 14.2 L10.4 25.6 M12.2 13.8 L12.2 26.0" stroke="#bd7622" strokeWidth="1.05" strokeLinecap="round" />
            <path d="M27.8 13.8 L27.8 26.0 M29.6 14.2 L29.6 25.6" stroke="#bd7622" strokeWidth="1.05" strokeLinecap="round" />
            {/* Exposed glossy 3D dark chocolate bar inside pocket */}
            <path
              d="M14.6 10.2 L26.2 10.2 L25.2 29.6 L13.6 29.6 Z"
              fill="#351709"
              stroke="#1f0b03"
              strokeWidth="0.75"
              strokeLinejoin="round"
            />
            <rect x="15.8" y="11.8" width="8.0" height="7.4" rx="1.1" transform="skewX(-3)" fill="#582914" />
            <rect x="15.3" y="20.4" width="8.0" height="7.4" rx="1.1" transform="skewX(-3)" fill="#522512" />
            <path d="M16.8 13.2 L21.6 13.2 M16.4 21.8 L21.2 21.8" stroke="#8c4c2a" strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
          </g>
        </>
      );

    case 'cookie_baiocchi': {
      const isPistachio = /\b(?:pistacch\w*)\b/.test(combinedNorm);
      const isMilkCream = /\b(?:latte|bianc[oa]|vanigli\w*|white)\b/.test(combinedNorm);
      const creamFill = isPistachio ? '#a3e635' : isMilkCream ? '#fefce8' : '#6b3318';
      const creamStroke = isPistachio ? '#65a30d' : isMilkCream ? '#cbd5e1' : '#3a1708';
      const creamGloss = isPistachio ? '#ecfccb' : isMilkCream ? '#ffffff' : '#9a542f';

      return (
        <>
          {/* Baiocchi Mulino Bianco: stacked rounded-square shortbread sandwich with hazelnut cream */}
          <g transform="translate(22.2 21.4) rotate(12)">
            <rect x="-10.2" y="-9.6" width="20.4" height="19.2" rx="4.2" fill="#b97828" stroke="#854d12" strokeWidth="0.9" />
            <rect x="-9.0" y="-8.4" width="18.0" height="16.8" rx="3.4" fill="#e6aa52" />
          </g>
          {/* Creamy hazelnut-cocoa (or pistachio/milk) center peeking out */}
          <g transform="translate(19.8 20.4) rotate(4)">
            <rect x="-9.8" y="-9.0" width="19.6" height="18.0" rx="4.4" fill={creamFill} stroke={creamStroke} strokeWidth="0.8" />
            <path d="M-6.2 -7.4 H6.4" stroke={creamGloss} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
          </g>
          {/* Hero front Mulino Bianco rounded-square Baiocchi biscuit */}
          <g transform="translate(17.2 18.6) rotate(-10)">
            <rect x="-10.4" y="-9.8" width="20.8" height="19.6" rx="4.4" fill="#c68432" stroke="#8b5216" strokeWidth="0.95" />
            <rect x="-9.2" y="-8.6" width="18.4" height="17.2" rx="3.5" fill="#f1bf69" />
            <path
              d="M-7.8 -7.4 H7.8 C8.4 -4.5 7.4 -1.4 4.8 0.2 C1.4 2.2 -4.2 1.8 -7.8 -1.2 Z"
              fill="#fbe2a2"
              opacity="0.75"
            />
            {/* Signature dotted scalloped inner border */}
            <rect
              x="-7.4"
              y="-6.8"
              width="14.8"
              height="13.6"
              rx="2.6"
              fill="none"
              stroke="#b87324"
              strokeWidth="0.95"
              strokeDasharray="1.1 1.45"
              strokeLinecap="round"
            />
            {/* Center delicate Mulino dock ring & pinholes */}
            <circle cx="0" cy="0" r="2.6" fill="none" stroke="#b87324" strokeWidth="0.65" opacity="0.65" />
            <circle cx="0" cy="0" r="0.65" fill="#9c5a18" opacity="0.7" />
            <circle cx="-3.6" cy="-3.2" r="0.48" fill="#9c5a18" opacity="0.58" />
            <circle cx="3.6" cy="-3.2" r="0.48" fill="#9c5a18" opacity="0.58" />
            <circle cx="-3.6" cy="3.2" r="0.48" fill="#9c5a18" opacity="0.58" />
            <circle cx="3.6" cy="3.2" r="0.48" fill="#9c5a18" opacity="0.58" />
          </g>
        </>
      );
    }

    case 'cookie_tarallucci':
      return (
        <>
          {/* Tarallucci Mulino Bianco: two overlapping plump egg-glazed golden rings */}
          {/* Back-right plump ring */}
          <g transform="translate(24.0 17.6)">
            <path
              d="M0 -9.4 A9.4 9.4 0 1 0 0 9.4 A9.4 9.4 0 1 0 0 -9.4 Z M0 -2.6 A2.6 2.6 0 1 1 0 2.6 A2.6 2.6 0 1 1 0 -2.6 Z"
              fill="#c7791f"
              stroke="#8d4d0d"
              strokeWidth="0.9"
              fillRule="evenodd"
            />
            <path
              d="M0 -8.2 A8.2 8.2 0 1 0 0 8.2 A8.2 8.2 0 1 0 0 -8.2 Z M0 -2.6 A2.6 2.6 0 1 1 0 2.6 A2.6 2.6 0 1 1 0 -2.6 Z"
              fill="#eb9f36"
              fillRule="evenodd"
            />
            <path
              d="M-6.4 -2.2 C-6.0 -5.6 -2.8 -7.4 0.8 -7.2 C3.4 -7.0 5.4 -5.4 6.2 -3.2 C4.6 -2.8 3.2 -2.8 2.2 -3.2 C0.2 -3.8 -2.8 -3.0 -4.2 -1.2 Z"
              fill="#fbd576"
              opacity="0.82"
            />
          </g>

          {/* Front-left hero plump egg-glazed Taralluccio */}
          <g transform="translate(15.6 22.4)">
            <circle cx="0.6" cy="0.9" r="10.2" fill="#7c3e12" opacity="0.22" />
            <path
              d="M0 -10.2 A10.2 10.2 0 1 0 0 10.2 A10.2 10.2 0 1 0 0 -10.2 Z M0 -2.6 A2.6 2.6 0 1 1 0 2.6 A2.6 2.6 0 1 1 0 -2.6 Z"
              fill="#cb7c1d"
              stroke="#8d4d0d"
              strokeWidth="0.95"
              fillRule="evenodd"
            />
            <path
              d="M0 -8.9 A8.9 8.9 0 1 0 0 8.9 A8.9 8.9 0 1 0 0 -8.9 Z M0 -2.6 A2.6 2.6 0 1 1 0 2.6 A2.6 2.6 0 1 1 0 -2.6 Z"
              fill="#f1a93c"
              fillRule="evenodd"
            />
            {/* Egg-wash glossy highlight arc */}
            <path
              d="M-7.2 -2.2 C-6.8 -6.0 -3.2 -8.0 1.0 -7.8 C3.8 -7.6 6.0 -5.8 7.0 -3.4 C5.0 -2.8 3.6 -3.0 2.4 -3.4 C0.2 -4.2 -3.2 -3.2 -4.8 -1.0 Z"
              fill="#fde088"
              opacity="0.86"
            />
            <path
              d="M-5.0 -5.2 A6.8 6.8 0 0 1 1.6 -6.8"
              fill="none"
              stroke="#fffbeb"
              strokeWidth="1.05"
              strokeLinecap="round"
              opacity="0.72"
            />
            <circle cx="-4.8" cy="3.6" r="0.48" fill="#a15912" opacity="0.55" />
            <circle cx="4.8" cy="3.8" r="0.48" fill="#a15912" opacity="0.55" />
          </g>
        </>
      );

    case 'cookie_galletti':
      return (
        <>
          {/* Galletti Mulino Bianco: scalloped golden butter shortbread topped with sparkling sugar crystals */}
          <g transform="rotate(-12 20 20)">
            <rect x="6.6" y="10.8" width="27.2" height="19.2" rx="4.2" fill="#7c4212" opacity="0.2" />
            {/* Scalloped golden outer border */}
            <rect x="6.2" y="10.0" width="27.2" height="19.2" rx="4.2" fill="#cc882f" stroke="#8f5414" strokeWidth="0.95" />
            <rect
              x="7.0"
              y="10.8"
              width="25.6"
              height="17.6"
              rx="3.6"
              fill="none"
              stroke="#f6cb75"
              strokeWidth="1.25"
              strokeDasharray="1.35 1.3"
              opacity="0.8"
            />
            <rect x="8.0" y="11.8" width="23.6" height="15.6" rx="2.8" fill="#efb65a" />
            <path
              d="M9.4 12.8 H29.8 C30.4 15.6 28.0 18.8 22.8 19.8 C17.0 21.0 11.4 19.6 9.0 16.6 Z"
              fill="#fbe29c"
              opacity="0.78"
            />
            {/* Center crisp fold seam & docking holes */}
            <line x1="10.2" y1="19.6" x2="29.4" y2="19.6" stroke="#c37d26" strokeWidth="0.85" strokeLinecap="round" opacity="0.65" />
            <circle cx="12.5" cy="15.5" r="0.55" fill="#9c5a18" opacity="0.6" />
            <circle cx="20.0" cy="15.5" r="0.55" fill="#9c5a18" opacity="0.6" />
            <circle cx="27.2" cy="15.5" r="0.55" fill="#9c5a18" opacity="0.6" />
            <circle cx="12.5" cy="23.8" r="0.55" fill="#9c5a18" opacity="0.6" />
            <circle cx="20.0" cy="23.8" r="0.55" fill="#9c5a18" opacity="0.6" />
            <circle cx="27.2" cy="23.8" r="0.55" fill="#9c5a18" opacity="0.6" />
            {/* Sparkling coarse white sugar crystals */}
            <rect x="14.2" y="13.6" width="1.9" height="1.5" rx="0.4" transform="rotate(18 15.1 14.3)" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.25" />
            <rect x="22.8" y="13.8" width="1.8" height="1.4" rx="0.4" transform="rotate(-22 23.7 14.5)" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.25" />
            <rect x="16.4" y="21.0" width="1.9" height="1.4" rx="0.4" transform="rotate(-15 17.3 21.7)" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.25" />
            <rect x="24.2" y="21.6" width="1.8" height="1.5" rx="0.4" transform="rotate(28 25.1 22.3)" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.25" />
            <rect x="11.4" y="18.8" width="1.6" height="1.3" rx="0.35" transform="rotate(10 12.2 19.4)" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.25" />
            <rect x="26.8" y="18.2" width="1.6" height="1.3" rx="0.35" transform="rotate(-14 27.6 18.8)" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.25" />
          </g>
        </>
      );

    case 'cookie_cuordimela': {
      const isSettembrini = /\b(?:settembrin\w*|fich[io])\b/.test(combinedNorm);
      const jamFill = isSettembrini ? '#7c1d3e' : '#c2410c';
      const jamInner = isSettembrini ? '#a22c55' : '#ea580c';
      const jamHighlight = isSettembrini ? '#f9a8d4' : '#fdba74';

      return (
        <>
          {/* Cuor di Mela / Settembrini: golden pillow shortbread filled with glossy apple or fig jam */}
          <g transform="rotate(-10 20 20)">
            {/* Back right pillow half */}
            <rect x="7.4" y="10.4" width="25.6" height="19.2" rx="5.8" fill="#8f5116" opacity="0.22" />
            <rect x="7.0" y="9.8" width="25.6" height="19.2" rx="5.8" fill="#cf8934" stroke="#925416" strokeWidth="0.95" />
            <rect x="8.3" y="11.0" width="23.0" height="16.8" rx="4.8" fill="#f0bc62" />
            <path
              d="M9.6 12.2 H29.8 C30.0 15.0 27.2 17.0 22.0 17.6 C16.6 18.2 11.4 17.0 9.2 14.4 Z"
              fill="#fbe3a4"
              opacity="0.78"
            />
            {/* Central oval jam window peeking through soft pastry */}
            <ellipse cx="19.8" cy="19.4" rx="6.6" ry="5.0" fill="#a86420" opacity="0.55" />
            <ellipse cx="19.8" cy="19.4" rx="5.8" ry="4.3" fill={jamFill} stroke="#6b280e" strokeWidth="0.7" />
            <ellipse cx="19.4" cy="19.0" rx="4.2" ry="3.0" fill={jamInner} />
            {isSettembrini ? (
              <>
                <circle cx="17.8" cy="18.8" r="0.45" fill="#fde68a" opacity="0.85" />
                <circle cx="20.6" cy="19.8" r="0.45" fill="#fde68a" opacity="0.85" />
                <circle cx="21.4" cy="18.0" r="0.4" fill="#fde68a" opacity="0.8" />
              </>
            ) : (
              <>
                {/* Diced baked apple cubes inside compote */}
                <rect x="17.2" y="17.8" width="2.1" height="1.8" rx="0.5" transform="rotate(-14 18.2 18.7)" fill="#fbbf24" />
                <rect x="20.2" y="18.8" width="2.0" height="1.7" rx="0.5" transform="rotate(18 21.2 19.6)" fill="#fde047" />
              </>
            )}
            <path d="M16.2 17.2 C17.6 16.3 19.8 16.2 21.4 16.8" stroke={jamHighlight} strokeWidth="0.95" strokeLinecap="round" fill="none" opacity="0.8" />
          </g>
          {/* Crisp little fruit badge corner accent */}
          {isSettembrini ? (
            <g transform="translate(29.8 28.4)">
              <circle cx="0" cy="0" r="4.0" fill="#6b2152" stroke="#450a33" strokeWidth="0.7" />
              <circle cx="0" cy="0.3" r="2.7" fill="#be185d" />
              <circle cx="-0.7" cy="-0.4" r="0.35" fill="#fef08a" />
              <circle cx="0.8" cy="0.6" r="0.35" fill="#fef08a" />
            </g>
          ) : (
            <g transform="translate(29.8 28.2)">
              <circle cx="0" cy="0.4" r="3.9" fill="#dc2626" stroke="#991b1b" strokeWidth="0.7" />
              <path d="M-1.2 -1.2 C-0.5 -2.2 0.8 -2.2 1.6 -1.4" stroke="#fca5a5" strokeWidth="0.9" strokeLinecap="round" fill="none" />
              <path d="M0 -3.2 C0.6 -4.6 2.0 -5.0 2.8 -4.4 C2.2 -3.4 1.0 -3.0 0 -3.2 Z" fill="#16a34a" />
            </g>
          )}
        </>
      );
    }

    case 'cookie_scacchieri':
      return (
        <>
          {/* Scacchieri Mulino Bianco: tilted rounded-square vanilla & cocoa checkerboard biscuit */}
          <g transform="rotate(-11 20 20)">
            <rect x="8.6" y="8.8" width="23.2" height="23.2" rx="4.4" fill="#7c4212" opacity="0.22" />
            <rect x="8.2" y="8.2" width="23.2" height="23.2" rx="4.4" fill="#c6822f" stroke="#8b5216" strokeWidth="0.95" />
            {/* 3x3 alternating vanilla & cocoa checkerboard */}
            <rect x="9.8" y="9.8" width="6.4" height="6.4" rx="1.2" fill="#f3c56d" />
            <rect x="16.6" y="9.8" width="6.4" height="6.4" rx="0.8" fill="#4b2210" />
            <rect x="23.4" y="9.8" width="6.4" height="6.4" rx="1.2" fill="#f3c56d" />

            <rect x="9.8" y="16.6" width="6.4" height="6.4" rx="0.8" fill="#4b2210" />
            <rect x="16.6" y="16.6" width="6.4" height="6.4" rx="0.8" fill="#f3c56d" />
            <rect x="23.4" y="16.6" width="6.4" height="6.4" rx="0.8" fill="#4b2210" />

            <rect x="9.8" y="23.4" width="6.4" height="6.4" rx="1.2" fill="#f3c56d" />
            <rect x="16.6" y="23.4" width="6.4" height="6.4" rx="0.8" fill="#4b2210" />
            <rect x="23.4" y="23.4" width="6.4" height="6.4" rx="1.2" fill="#f3c56d" />

            {/* Subtle top bevel highlights on upper checkerboard tiles */}
            <path d="M10.8 11.0 H15.0 M24.4 11.0 H28.6 M17.6 17.8 H21.8" stroke="#fde8ad" strokeWidth="0.85" strokeLinecap="round" opacity="0.8" />
            <path d="M17.6 11.0 H21.8 M10.8 17.8 H15.0 M24.4 17.8 H28.6" stroke="#783e22" strokeWidth="0.85" strokeLinecap="round" opacity="0.8" />
          </g>
        </>
      );

    case 'cookie_batticuori':
      return (
        <>
          {/* Batticuori Mulino Bianco: sculpted dark cocoa heart-shaped shortbread */}
          {/* Subtle second cocoa heart peeking behind-right */}
          <g transform="translate(24.0 21.8) rotate(12) scale(0.76)">
            <path
              d="M0 -4.8 C-2.8 -9.4 -10.8 -8.8 -11.4 -2.2 C-12.0 4.0 -5.2 9.4 0 13.0 C5.2 9.4 12.0 4.0 11.4 -2.2 C10.8 -8.8 2.8 -9.4 0 -4.8 Z"
              fill="#2f1408"
              stroke="#1b0903"
              strokeWidth="1.0"
            />
            <path
              d="M0 -3.6 C-2.4 -7.6 -9.0 -7.0 -9.6 -1.6 C-10.0 3.4 -4.4 8.0 0 11.0 C4.4 8.0 10.0 3.4 9.6 -1.6 C9.0 -7.0 2.4 -7.6 0 -3.6 Z"
              fill="#4b2210"
            />
          </g>
          {/* Hero front tilted cocoa heart */}
          <g transform="translate(17.6 19.2) rotate(-12)">
            <path
              d="M0 -5.4 C-3.2 -10.4 -12.0 -9.6 -12.6 -2.4 C-13.2 4.6 -5.8 10.4 0 14.4 C5.8 10.4 13.2 4.6 12.6 -2.4 C12.0 -9.6 3.2 -10.4 0 -5.4 Z"
              fill="#35170a"
              stroke="#1c0a04"
              strokeWidth="1.0"
              strokeLinejoin="round"
            />
            <path
              d="M0 -4.0 C-2.8 -8.4 -10.2 -7.8 -10.8 -1.8 C-11.2 3.8 -5.0 8.8 0 12.4 C5.0 8.8 11.2 3.8 10.8 -1.8 C10.2 -7.8 2.8 -8.4 0 -4.0 Z"
              fill="#552814"
            />
            {/* Luminous baked cocoa dome highlight */}
            <path
              d="M-5.2 -6.4 C-8.2 -6.0 -9.8 -3.4 -9.4 0.2 C-7.2 -0.6 -4.6 -1.4 -2.6 -3.2 C-1.8 -4.8 -2.8 -6.6 -5.2 -6.4 Z"
              fill="#723b21"
              opacity="0.72"
            />
            {/* Embossed concentric inner heart groove */}
            <path
              d="M0 -1.6 C-1.8 -4.8 -6.8 -4.4 -7.2 -0.6 C-7.6 3.0 -3.4 6.4 0 8.8 C3.4 6.4 7.6 3.0 7.2 -0.6 C6.8 -4.4 1.8 -4.8 0 -1.6 Z"
              fill="none"
              stroke="#331509"
              strokeWidth="0.9"
              opacity="0.72"
            />
            <circle cx="-4.6" cy="-2.2" r="0.45" fill="#7c4427" opacity="0.7" />
            <circle cx="4.6" cy="-2.2" r="0.45" fill="#7c4427" opacity="0.7" />
            <circle cx="0" cy="4.8" r="0.45" fill="#7c4427" opacity="0.7" />
          </g>
        </>
      );

    case 'cookie_spicchi':
      return (
        <>
          {/* Spicchi di Sole / Rigoli Mulino Bianco: golden sun-ray round shortbread */}
          {/* Subtle back biscuit edge */}
          <circle cx="22.8" cy="22.0" r="10.4" fill="#a8661d" stroke="#7d480e" strokeWidth="0.85" />
          {/* Front hero golden Spicchi di Sole biscuit */}
          <circle cx="18.6" cy="18.6" r="11.6" fill="#c7822c" stroke="#8b5214" strokeWidth="1.0" />
          <circle cx="18.6" cy="18.6" r="10.2" fill="#f0b757" />
          {/* Luminous sun-baked dome highlight */}
          <path
            d="M9.8 17.8 C10.0 12.6 14.0 9.4 19.0 9.6 C22.6 9.8 25.4 12.0 26.4 15.2 C24.0 17.8 20.0 19.4 15.4 19.2 C12.8 19.1 10.8 18.6 9.8 17.8 Z"
            fill="#fbe198"
            opacity="0.78"
          />
          {/* Classic radiating sun-wedge grooves */}
          <g stroke="#b8721f" strokeWidth="0.8" strokeLinecap="round" opacity="0.72">
            <line x1="18.6" y1="10.2" x2="18.6" y2="15.0" />
            <line x1="18.6" y1="22.2" x2="18.6" y2="27.0" />
            <line x1="10.2" y1="18.6" x2="15.0" y2="18.6" />
            <line x1="22.2" y1="18.6" x2="27.0" y2="18.6" />
            <line x1="12.7" y1="12.7" x2="16.1" y2="16.1" />
            <line x1="21.1" y1="21.1" x2="24.5" y2="24.5" />
            <line x1="24.5" y1="12.7" x2="21.1" y2="16.1" />
            <line x1="16.1" y1="21.1" x2="12.7" y2="24.5" />
          </g>
          {/* Central sun ring */}
          <circle cx="18.6" cy="18.6" r="3.4" fill="#eab04e" stroke="#b8721f" strokeWidth="0.8" />
          <circle cx="18.6" cy="18.6" r="1.2" fill="#fae29c" opacity="0.85" />
        </>
      );

    case 'cookie_campagnole': {
      const isChocBase = /\b(?:cioccograno|cioccolat\w*|cacao|dark|fondent\w*)\b/.test(combinedNorm);
      return (
        <>
          {/* Campagnole / Molinetti / Cioccograno / GranCereale: rustic wholegrain oat & buckwheat shortbread */}
          {/* Subtle back biscuit or chocolate base for Cioccograno */}
          <g transform="rotate(-12 20 20)">
            {isChocBase ? (
              <ellipse cx="20.4" cy="21.4" rx="13.2" ry="11.0" fill="#3a180a" stroke="#1e0b04" strokeWidth="1.0" />
            ) : (
              <ellipse cx="22.4" cy="22.0" rx="11.4" ry="9.4" fill="#8f5826" stroke="#613914" strokeWidth="0.9" />
            )}
            <ellipse
              cx={isChocBase ? 19.6 : 18.6}
              cy={isChocBase ? 19.0 : 18.6}
              rx="12.4"
              ry="10.4"
              fill="#a36c35"
              stroke="#6c421a"
              strokeWidth="1.0"
            />
            <ellipse cx={isChocBase ? 19.6 : 18.6} cy={isChocBase ? 19.0 : 18.6} rx="11.0" ry="9.0" fill="#cc924d" />
            {/* Warm top wholemeal dome sheen */}
            <path
              d="M9.6 17.8 C10.4 13.0 14.8 10.6 19.8 10.8 C23.6 11.0 26.8 12.8 27.8 15.6 C25.0 17.6 20.6 18.8 15.6 18.6 C12.8 18.5 10.8 18.2 9.6 17.8 Z"
              fill="#e4b674"
              opacity="0.72"
            />
            {/* Rolled oat flakes & roasted buckwheat flecks */}
            <ellipse cx="14.6" cy="14.8" rx="1.35" ry="0.75" transform="rotate(-24 14.6 14.8)" fill="#f3d299" stroke="#8d5524" strokeWidth="0.35" />
            <ellipse cx="22.4" cy="14.6" rx="1.4" ry="0.8" transform="rotate(20 22.4 14.6)" fill="#f3d299" stroke="#8d5524" strokeWidth="0.35" />
            <ellipse cx="18.2" cy="19.6" rx="1.45" ry="0.8" transform="rotate(-12 18.2 19.6)" fill="#f3d299" stroke="#8d5524" strokeWidth="0.35" />
            <ellipse cx="24.2" cy="21.0" rx="1.3" ry="0.75" transform="rotate(30 24.2 21.0)" fill="#f3d299" stroke="#8d5524" strokeWidth="0.35" />
            <ellipse cx="13.8" cy="22.4" rx="1.25" ry="0.72" transform="rotate(14 13.8 22.4)" fill="#f3d299" stroke="#8d5524" strokeWidth="0.35" />
            {/* Dark bran/buckwheat specks */}
            <circle cx="18.4" cy="14.2" r="0.58" fill="#5b3414" opacity="0.8" />
            <circle cx="13.4" cy="18.2" r="0.55" fill="#5b3414" opacity="0.8" />
            <circle cx="21.4" cy="23.4" r="0.58" fill="#5b3414" opacity="0.8" />
            <circle cx="26.0" cy="17.2" r="0.52" fill="#5b3414" opacity="0.76" />
            <circle cx="17.2" cy="24.2" r="0.52" fill="#5b3414" opacity="0.76" />
            {isChocBase && (
              <>
                <circle cx="16.2" cy="17.0" r="0.85" fill="#3a180a" />
                <circle cx="22.8" cy="18.2" r="0.9" fill="#3a180a" />
              </>
            )}
          </g>
        </>
      );
    }

    case 'cookie_oreo': {
      const isGolden = /\b(?:golden|dorat[oa]|vaniglia\s+dorat\w*)\b/.test(combinedNorm);
      const isBerry = /\b(?:fragol\w*|strawberry|lampon\w*|mirtill\w*|frutti\s*di\s*bosco)\b/.test(combinedNorm);
      const isMint = /\b(?:menta|mint)\b/.test(combinedNorm);
      const isLemon = /\b(?:limon\w*|lemon)\b/.test(combinedNorm);
      const isPistachio = /\b(?:pistacch\w*)\b/.test(combinedNorm);
      const isCaramel = /\b(?:caramell\w*|caramel|arachid\w*|peanut|nocciol\w*)\b/.test(combinedNorm);
      const isChocCream = /\b(?:cioccolat\w*|cacao|dark|fondent\w*|brownie)\b/.test(combinedNorm);

      const shellBase = isGolden ? '#d9a45b' : '#241915';
      const shellFront = isGolden ? '#e4b36d' : '#2b1e1a';
      const shellStroke = isGolden ? '#9a6827' : '#140d0b';
      const shellRidge = isGolden ? '#f3cf95' : '#4d3932';
      const shellEmboss = isGolden ? '#a77431' : '#6d544b';
      const shellText = isGolden ? '#8c5c1f' : '#8c7166';
      const cremeFill = isBerry
        ? '#fda4af'
        : isMint
          ? '#6ee7b7'
          : isLemon
            ? '#fef08a'
            : isPistachio
              ? '#bef264'
              : isCaramel
                ? '#f59e0b'
                : isChocCream
                  ? '#6b341a'
                  : '#f8fafc';
      const cremeStroke = isBerry
        ? '#f43f5e'
        : isMint
          ? '#10b981'
          : isLemon
            ? '#eab308'
            : isPistachio
              ? '#65a30d'
              : isCaramel
                ? '#b45309'
                : isChocCream
                  ? '#451a03'
                  : '#cbd5e1';

      return (
        <>
          <circle cx="23.6" cy="21.0" r="10.8" fill={shellBase} stroke={shellStroke} strokeWidth="0.9" />
          <circle
            cx="23.6"
            cy="21.0"
            r="10.1"
            fill="none"
            stroke={shellRidge}
            strokeWidth="1.2"
            strokeDasharray="1.25 1.15"
          />
          <circle cx="22.8" cy="20.6" r="9.6" fill={cremeFill} stroke={cremeStroke} strokeWidth="0.7" />
          <path
            d="M27.4 13.4 A8.8 8.8 0 0 1 25.0 29.0"
            fill="none"
            stroke={cremeStroke}
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.55"
          />
          <circle cx="16.2" cy="19.2" r="10.9" fill={shellFront} stroke={shellStroke} strokeWidth="0.95" />
          <circle
            cx="16.2"
            cy="19.2"
            r="10.1"
            fill="none"
            stroke={shellRidge}
            strokeWidth="1.3"
            strokeDasharray="1.3 1.1"
          />
          <circle cx="16.2" cy="19.2" r="8.8" fill={shellBase} stroke={shellRidge} strokeWidth="0.65" />
          <circle
            cx="16.2"
            cy="19.2"
            r="6.7"
            fill="none"
            stroke={shellEmboss}
            strokeWidth="1.25"
            strokeDasharray="0.95 1.7"
            strokeLinecap="round"
          />
          <path
            d="M16.2 13.7 L16.2 16.4 M14.6 14.5 L17.8 14.5 M14.3 15.5 L18.1 15.5"
            stroke={shellEmboss}
            strokeWidth="0.75"
            strokeLinecap="round"
          />
          <ellipse cx="16.2" cy="19.4" rx="4.5" ry="2.45" fill={shellFront} stroke={shellEmboss} strokeWidth="0.75" />
          <text
            x="16.2"
            y="19.6"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="2.8"
            fontWeight="900"
            letterSpacing="0.25"
            fontFamily="var(--font-sans)"
            fill={shellText}
          >
            OREO
          </text>
          <path
            d="M8.8 12.6 A10.7 10.7 0 0 1 22.8 11.4"
            fill="none"
            stroke={shellText}
            strokeWidth="0.7"
            strokeLinecap="round"
            opacity="0.55"
          />
        </>
      );
    }

    case 'cookie_ringo': {
      const isTotalDark = /\b(?:total\s*black|extra\s*dark|nero|black)\b/.test(combinedNorm);
      const isCocoaCream = /\b(?:cacao|cioccolat\w*|chocolate|choco)\b/.test(combinedNorm);
      const isHazelnut = /\b(?:nocciol\w*|giandui\w*)\b/.test(combinedNorm);
      const isPistachio = /\b(?:pistacch\w*)\b/.test(combinedNorm);
      const isBerry = /\b(?:fragol\w*|lampon\w*|mirtill\w*|frutti\s*di\s*bosco)\b/.test(combinedNorm);
      const isCaramel = /\b(?:caramell\w*|caramel|mou)\b/.test(combinedNorm);
      const isCoconut = /\b(?:cocco|coconut)\b/.test(combinedNorm);

      // Ringo Pavesi: iconic two-tone sandwich (dark cocoa shell + creamy filling + golden vanilla shell)
      const backShellFill = '#3b1b0d';
      const backShellStroke = '#210d05';
      const backShellRidge = '#61331d';

      const frontRimFill = isTotalDark ? '#3d1d0e' : '#c68337';
      const frontRimStroke = isTotalDark ? '#1f0c05' : '#8d5319';
      const frontFaceFill = isTotalDark ? '#542a17' : '#e4a653';
      const frontDomeFill = isTotalDark ? '#6a3820' : '#f4cb7e';
      const frontRingStroke = isTotalDark ? '#78442a' : '#b7742b';
      const frontInnerFill = isTotalDark ? '#4a2312' : '#d89643';
      const frontTextFill = isTotalDark ? '#8b573b' : '#8c4f17';

      const creamFill = isPistachio
        ? '#bef264'
        : isBerry
          ? '#fda4af'
          : isCaramel
            ? '#f59e0b'
            : isHazelnut
              ? '#854d27'
              : isCocoaCream
                ? '#5e2c14'
                : isCoconut
                  ? '#ffffff'
                  : '#fefce8';
      const creamStroke = isPistachio
        ? '#65a30d'
        : isBerry
          ? '#e11d48'
          : isCaramel
            ? '#b45309'
            : isHazelnut || isCocoaCream
              ? '#361607'
              : isCoconut
                ? '#bae6fd'
                : '#cbd5e1';
      const creamGloss = isCocoaCream || isHazelnut ? '#8c4c2a' : '#ffffff';

      return (
        <>
          {/* Back dark cocoa crimped Ringo biscuit */}
          <circle cx="23.6" cy="21.4" r="10.6" fill={backShellFill} stroke={backShellStroke} strokeWidth="0.95" />
          <circle
            cx="23.6"
            cy="21.4"
            r="9.9"
            fill="none"
            stroke={backShellRidge}
            strokeWidth="1.2"
            strokeDasharray="1.35 1.1"
          />

          {/* Thick creamy sandwich center peeking out */}
          <circle cx="21.0" cy="20.4" r="9.9" fill={creamFill} stroke={creamStroke} strokeWidth="0.85" />
          <path
            d="M27.4 13.8 A8.6 8.6 0 0 1 25.4 28.4"
            fill="none"
            stroke={creamGloss}
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Front golden shortbread Ringo biscuit */}
          <circle cx="16.2" cy="18.8" r="10.8" fill={frontRimFill} stroke={frontRimStroke} strokeWidth="1.0" />
          <circle
            cx="16.2"
            cy="18.8"
            r="10.0"
            fill="none"
            stroke={frontDomeFill}
            strokeWidth="1.15"
            strokeDasharray="1.3 1.1"
            opacity="0.72"
          />
          <circle cx="16.2" cy="18.8" r="8.9" fill={frontFaceFill} />
          {/* Luminous baked top dome highlight */}
          <path
            d="M8.6 17.6 C8.8 13.0 12.6 10.1 17.2 10.4 C20.4 10.6 22.8 12.6 23.6 15.6 C21.8 17.6 18.2 19.0 13.8 19.0 C11.4 19.0 9.6 18.5 8.6 17.6 Z"
            fill={frontDomeFill}
            opacity="0.7"
          />
          {/* Classic Ringo embossed concentric rings & center emblem */}
          <circle cx="16.2" cy="18.8" r="7.2" fill="none" stroke={frontRingStroke} strokeWidth="0.8" opacity="0.8" />
          <circle cx="16.2" cy="18.8" r="4.8" fill={frontInnerFill} stroke={frontRingStroke} strokeWidth="0.65" opacity="0.9" />
          <text
            x="16.2"
            y="19.0"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="2.55"
            fontWeight="900"
            letterSpacing="0.18"
            fontFamily="var(--font-sans)"
            fill={frontTextFill}
          >
            RINGO
          </text>
          {/* Traditional perimeter docking pinholes */}
          <circle cx="16.2" cy="12.7" r="0.48" fill={frontTextFill} opacity="0.65" />
          <circle cx="16.2" cy="24.9" r="0.48" fill={frontTextFill} opacity="0.65" />
          <circle cx="10.1" cy="18.8" r="0.48" fill={frontTextFill} opacity="0.65" />
          <circle cx="22.3" cy="18.8" r="0.48" fill={frontTextFill} opacity="0.65" />
        </>
      );
    }

    case 'cookie_pavesini': {
      const isCoffee = /\b(?:caff[eè]|espresso|moka|tiramis[uù])\b/.test(combinedNorm);
      const isDouble = /\b(?:double|doppi\w*|cioccolat\w*|chocolate|farcit\w*)\b/.test(combinedNorm);
      const isCocoa = !isDouble && /\b(?:cacao|dark|fondent\w*)\b/.test(combinedNorm);

      const rimFill = isCocoa ? '#4a210f' : isCoffee ? '#7c451e' : '#d6892d';
      const rimStroke = isCocoa ? '#270f05' : isCoffee ? '#4e270d' : '#9c5812';
      const faceFill = isCocoa ? '#6b331b' : isCoffee ? '#a86432' : '#f4bf5a';
      const domeFill = isCocoa ? '#84462a' : isCoffee ? '#c78550' : '#fde69a';
      const ribStroke = isCocoa ? '#3f1b0c' : isCoffee ? '#6b3816' : '#c97c23';
      const sugarColor = isCoffee ? '#fef3c7' : '#fffdf7';

      const spongePath =
        'M -11.4 0 C -11.4 -3.8, -7.8 -4.2, -4.4 -3.4 C -1.6 -2.7, 1.6 -2.7, 4.4 -3.4 C 7.8 -4.2, 11.4 -3.8, 11.4 0 C 11.4 3.8, 7.8 4.2, 4.4 3.4 C 1.6 2.7, -1.6 2.7, -4.4 3.4 C -7.8 4.2, -11.4 3.8, -11.4 0 Z';
      const innerPath =
        'M -10.1 0 C -10.1 -2.8, -7.0 -3.2, -4.2 -2.5 C -1.5 -1.9, 1.5 -1.9, 4.2 -2.5 C 7.0 -3.2, 10.1 -2.8, 10.1 0 C 10.1 2.8, 7.0 3.2, 4.2 2.5 C 1.5 1.9, -1.5 1.9, -4.2 2.5 C -7.0 3.2, -10.1 2.8, -10.1 0 Z';

      return (
        <>
          {/* Back slender Pavesino biscuit */}
          <g transform="translate(17.8 17.8) rotate(-28)">
            <path d={spongePath} fill={rimFill} stroke={rimStroke} strokeWidth="0.95" strokeLinejoin="round" />
            <path d={innerPath} fill={faceFill} />
            <path
              d="M -8.6 -0.8 C -6.5 -2.2, -2.5 -1.8, 0 -1.5 C 2.5 -1.8, 6.5 -2.2, 8.6 -0.8 C 5.5 -0.2, -5.5 -0.2, -8.6 -0.8 Z"
              fill={domeFill}
              opacity="0.7"
            />
            <circle cx="-6.2" cy="-0.4" r="0.52" fill={sugarColor} opacity="0.9" />
            <circle cx="-1.5" cy="0.6" r="0.45" fill={sugarColor} opacity="0.85" />
            <circle cx="4.8" cy="-0.5" r="0.5" fill={sugarColor} opacity="0.9" />
          </g>

          {/* Front overlapping Pavesino biscuit */}
          <g transform="translate(22.2 22.8) rotate(22)">
            <path d={spongePath} fill={rimFill} stroke={rimStroke} strokeWidth="1.0" strokeLinejoin="round" />
            <path d={innerPath} fill={faceFill} />
            <path
              d="M -8.6 -0.8 C -6.5 -2.2, -2.5 -1.8, 0 -1.5 C 2.5 -1.8, 6.5 -2.2, 8.6 -0.8 C 5.5 -0.2, -5.5 -0.2, -8.6 -0.8 Z"
              fill={domeFill}
              opacity="0.76"
            />
            {isDouble && (
              <path
                d="M -10.8 0.4 C -8.2 -0.6, -4.0 0.8, 0 0.2 C 4.0 -0.4, 8.2 0.7, 10.8 0.4 C 10.4 3.4, 7.0 3.7, 4.2 3.0 C 1.5 2.4, -1.5 2.4, -4.2 3.0 C -7.0 3.7, -10.4 3.4, -10.8 0.4 Z"
                fill="#3b1909"
                stroke="#220d04"
                strokeWidth="0.45"
              />
            )}
            <path
              d="M -5.2 -1.4 L -5.2 1.4 M 0 -1.1 L 0 1.1 M 5.2 -1.4 L 5.2 1.4"
              stroke={ribStroke}
              strokeWidth="0.55"
              strokeLinecap="round"
              opacity="0.42"
            />
            {/* Airy sugar crystals */}
            <circle cx="-7.4" cy="-0.6" r="0.55" fill={sugarColor} opacity="0.92" />
            <circle cx="-3.0" cy="-0.3" r="0.5" fill={sugarColor} opacity="0.9" />
            <circle cx="2.2" cy="-0.4" r="0.55" fill={sugarColor} opacity="0.92" />
            <circle cx="7.0" cy="-0.6" r="0.52" fill={sugarColor} opacity="0.9" />
            <circle cx="-0.4" cy="0.8" r="0.44" fill={sugarColor} opacity="0.82" />
          </g>
        </>
      );
    }

    case 'cookie_sandwich': {
      const isPistachio = /\b(?:pistacch\w*)\b/.test(combinedNorm);
      const isBerry = /\b(?:fragol\w*|lampon\w*|mirtill\w*|frutti\s*di\s*bosco)\b/.test(combinedNorm);
      const isLemon = /\b(?:limon\w*|lemon)\b/.test(combinedNorm);
      const isCoconut = /\b(?:cocco|coconut)\b/.test(combinedNorm);
      const isCaramel = /\b(?:caramell\w*|caramel)\b/.test(combinedNorm);
      const isHazelnut = /\b(?:nocciol\w*|giandui\w*)\b/.test(combinedNorm);
      const isCocoa = /\b(?:cacao|cioccolat\w*|dark|fondent\w*)\b/.test(combinedNorm);

      const creamFill = isPistachio
        ? '#a3e635'
        : isBerry
          ? '#fb7185'
          : isLemon
            ? '#fde047'
            : isCoconut
              ? '#ffffff'
              : isCaramel
                ? '#f59e0b'
                : isHazelnut
                  ? '#7c3f1d'
                  : isCocoa
                    ? '#4a1f0d'
                    : '#fef3c7';
      const creamStroke = isPistachio
        ? '#65a30d'
        : isBerry
          ? '#e11d48'
          : isLemon
            ? '#ca8a04'
            : isCoconut
              ? '#bae6fd'
              : isCaramel
                ? '#b45309'
                : isHazelnut || isCocoa
                  ? '#2f1207'
                  : '#e2e8f0';

      return (
        <>
          <circle cx="19" cy="22" r="10.5" fill="#451a03" />
          <ellipse cx="20.2" cy="19.8" rx="10.2" ry="9.8" fill={creamFill} stroke={creamStroke} strokeWidth="0.95" />
          <circle cx="21" cy="17.5" r="10.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.1" />
          <circle cx="21" cy="17.5" r="8.2" fill="#fbbf24" />
          <circle cx="17.8" cy="15.5" r="1.2" fill="#92400e" />
          <circle cx="24" cy="16" r="1.2" fill="#92400e" />
          <circle cx="21" cy="20" r="1.3" fill="#92400e" />
        </>
      );
    }

    case 'cookie_grisbi': {
      const isLemon = /\b(?:limon\w*|lemon|cedr\w*|agrum\w*)\b/.test(combinedNorm);
      const isPistachio = /\b(?:pistacch\w*)\b/.test(combinedNorm);
      const isHazelnut = /\b(?:nocciol\w*|giandui\w*)\b/.test(combinedNorm);
      const isVanilla = /\b(?:vanigli\w*|crema\b|panna|latte|bianc[oa]|fior\s*di\s*latte)\b/.test(
        combinedNorm
      );
      const isCoconut = /\b(?:cocco|coconut)\b/.test(combinedNorm);
      const isBerry = /\b(?:fragol\w*|lampon\w*|mirtill\w*|ciliegi\w*|amaren\w*|frutti\s*di\s*bosco)\b/.test(
        combinedNorm
      );

      // Pastry shell colors (golden shortbread for lemon/vanilla/berry/pistachio, cocoa shortbread for chocolate/hazelnut/coconut)
      const isLightPastry = isLemon || isVanilla || isBerry || isPistachio;
      const shellBack = isLightPastry ? '#c6934b' : '#8b4828';
      const shellBackTop = isLightPastry ? '#dfb06b' : '#a85e3a';
      const shellFront = isLightPastry ? '#d7a55d' : '#9c5533';
      const shellDome = isLightPastry ? '#ecc383' : '#b46945';
      const shellStroke = isLightPastry ? '#8f5e24' : '#5c2a12';
      const shellHighlight = isLightPastry ? '#f8dcab' : '#c37b56';
      const cutRimFill = isLightPastry ? '#a67432' : '#5e2a12';
      const cutRimStroke = isLightPastry ? '#bd8842' : '#7c3a1b';

      // Cream filling colors
      const creamBase = isLemon
        ? '#eab308'
        : isPistachio
          ? '#65a30d'
          : isHazelnut
            ? '#7c3f1d'
            : isVanilla
              ? '#fde68a'
              : isCoconut
                ? '#e2e8f0'
                : isBerry
                  ? '#e11d48'
                  : '#461b0b';
      const creamInner = isLemon
        ? '#fef08a'
        : isPistachio
          ? '#a3e635'
          : isHazelnut
            ? '#a3582c'
            : isVanilla
              ? '#fffbeb'
              : isCoconut
                ? '#ffffff'
                : isBerry
                  ? '#fb7185'
                  : '#6b2f17';
      const creamGloss = isLemon || isVanilla || isCoconut ? '#ffffff' : '#fff7ed';
      const creamSubGloss = isLemon
        ? '#fef9c3'
        : isPistachio
          ? '#ecfccb'
          : isBerry
            ? '#ffe4e6'
            : '#fde6d8';

      return (
        <>
          {/* Grisbì: two rounded shortbread cushions, front one open with glossy flavor cream */}
          {/* Back-right whole Grisbì */}
          <ellipse
            cx="26"
            cy="23"
            rx="10.2"
            ry="7.4"
            transform="rotate(-4 26 23)"
            fill={shellBack}
            stroke={shellStroke}
            strokeWidth="1.05"
          />
          <ellipse
            cx="26.2"
            cy="21.4"
            rx="8.8"
            ry="5.2"
            transform="rotate(-4 26.2 21.4)"
            fill={shellBackTop}
          />
          <path
            d="M21 18.8 C24.5 17.6 28.5 17.8 31.4 19.2"
            stroke={shellHighlight}
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />

          {/* Front-left open Grisbì shell */}
          <path
            d="M5.8 22.5 C4.8 16.4 9.8 11.4 16.5 11 C21.5 10.7 25.6 13.5 26.6 17.6 C27.2 20 25 22.8 22.6 25.4 C19.8 28.4 14.8 30.6 10.6 29.4 C7.4 28.5 6.3 25.8 5.8 22.5 Z"
            fill={shellFront}
            stroke={shellStroke}
            strokeWidth="1.05"
          />
          {/* Top matte dome highlight */}
          <path
            d="M7.6 21 C7 16.5 11.2 12.6 16.6 12.3 C20.4 12.1 23.6 14 24.8 16.8 C21 15.2 14.5 17.2 10.8 23 C9.2 23.2 8 22.4 7.6 21 Z"
            fill={shellDome}
          />
          {/* Crumbly cut pastry rim framing the cream center */}
          <path
            d="M11.6 28.4 C11 24.2 13.8 18.8 18.5 16.5 C21.8 14.9 25 15.8 26.2 18.5 C27 20.4 25.2 23.8 21.8 26.8 C18.5 29.6 14 30.6 11.6 28.4 Z"
            fill={cutRimFill}
            stroke={cutRimStroke}
            strokeWidth="1.2"
          />
          {/* Rich glossy flavor cream heart */}
          <path
            d="M12.9 27.2 C12.8 24.2 15.2 19.9 19 18 C21.5 16.7 24.2 17.4 24.8 19.6 C25.4 21.8 23.3 24.5 20.5 26.5 C17.6 28.6 14.2 29 12.9 27.2 Z"
            fill={creamBase}
          />
          <path
            d="M14.5 25.8 C15 23.2 17 20.4 19.8 19 C21.6 18.1 23.3 18.7 23.6 20.2 C23.8 21.7 22 23.8 19.7 25.2 C17.3 26.7 15.1 26.9 14.5 25.8 Z"
            fill={creamInner}
          />
          {/* Glossy liquid cream highlights */}
          <path
            d="M19.8 19.3 C21.3 18.7 22.6 19.3 22.8 20.6"
            stroke={creamGloss}
            strokeWidth="1.65"
            strokeLinecap="round"
            fill="none"
            opacity="0.88"
          />
          <path
            d="M15.8 24.3 C16.5 23.1 17.8 22.1 19 21.6"
            stroke={creamSubGloss}
            strokeWidth="1.35"
            strokeLinecap="round"
            fill="none"
            opacity="0.65"
          />
        </>
      );
    }

    case 'cookie_coconut':
      return (
        <>
          {/* Snowy coconut-flake wafer pralines (Happy Bianco / coconut cream wafer domes) */}
          {/* Back-right whole coconut wafer dome */}
          <path
            d="M18 19.5 C18 12.6 21.6 9 26 9 C30.4 9 34 12.6 34 19.5 C34 21.4 31.8 22.5 26 22.5 C20.2 22.5 18 21.4 18 19.5 Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="1.15"
          />
          <path
            d="M19.4 19.8 C22 21 30 21 32.6 19.8 C31.6 21.3 29.6 21.9 26 21.9 C22.4 21.9 20.4 21.3 19.4 19.8 Z"
            fill="#e2e8f0"
          />
          {/* Shredded coconut flakes on back dome */}
          <path
            d="M22.2 12.2 L24.2 11.4 M27 11.5 L29.2 12.3 M21 15.2 L23.2 15.8 M25.2 14.3 L27.6 14.8 M29.5 15 L31.6 16 M23 18.2 L25.5 17.7 M28 18.2 L30.4 18.8"
            stroke="#cbd5e1"
            strokeWidth="1.15"
            strokeLinecap="round"
          />

          {/* Front-left halved coconut wafer dome revealing golden wafer shell & white cream */}
          <path
            d="M8 25.5 C8 17.4 12.2 13.2 17.2 13.2 C22.2 13.2 26.4 17.4 26.4 25.5 C26.4 28.6 23.2 30.6 17.2 30.6 C11.2 30.6 8 28.6 8 25.5 Z"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="1.2"
          />
          {/* Fluffy coconut flakes on upper front dome */}
          <path
            d="M13 15.8 L15.2 15.1 M17.5 15 L19.8 15.7 M10.8 19 L13 18.3 M15.6 17.7 L18.2 17.9 M20.6 18.1 L22.9 19 M10.2 22.3 L12.2 21.4 M22.2 21.6 L24.2 22.4"
            stroke="#cbd5e1"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          {/* Crispy golden wafer rim */}
          <path
            d="M10.2 26.2 C10.8 21.2 13.8 18.9 17.2 18.9 C20.6 18.9 23.6 21.2 24.2 26.2 C24.4 28.2 21.4 29.6 17.2 29.6 C13 29.6 10 28.2 10.2 26.2 Z"
            fill="#f59e0b"
            stroke="#d97706"
            strokeWidth="1"
          />
          {/* Creamy white coconut mousse filling */}
          <path
            d="M11.6 26 C12.1 22.2 14.5 20.3 17.2 20.3 C19.9 20.3 22.3 22.2 22.8 26 C22.9 27.4 20.6 28.4 17.2 28.4 C13.8 28.4 11.5 27.4 11.6 26 Z"
            fill="#fffdf5"
          />
          {/* Cream swirl detail */}
          <path
            d="M13.5 25.2 C15.2 23.7 19.2 23.7 20.9 25.1"
            stroke="#e7d6b8"
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M15 23 C16.4 22 18.3 22 19.5 23"
            stroke="#efe2ca"
            strokeWidth="1.1"
            strokeLinecap="round"
            fill="none"
          />

          {/* Compact fresh coconut slice & palm leaves accent at bottom-right */}
          <path
            d="M27.5 27.5 C29.5 24.8 33 24 35.5 25 C33.5 26.8 31 28 28 28.5 Z"
            fill="#16a34a"
          />
          <path
            d="M28 29 C30.5 28.2 33.2 28.8 35.2 30.2 C32.8 30.8 30.5 30.6 28 29.8 Z"
            fill="#22c55e"
          />
          <path
            d="M23.5 31.8 C24 27.8 27.2 25.5 31.2 26.8 L32.2 30.5 C31.2 32.8 27.5 33.8 23.5 31.8 Z"
            fill="#78350f"
          />
          <path
            d="M24.6 31.1 C25.1 28.2 27.6 26.6 30.6 27.5 L31.2 29.9 C30.2 31.4 27.5 32.1 24.6 31.1 Z"
            fill="#ffffff"
          />
          <path
            d="M26.2 30.5 C26.8 28.8 28.4 28 30 28.5"
            stroke="#cbd5e1"
            strokeWidth="1"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    case 'cookie_filipinos':
      return (
        <>
          {/* Filipinos: glossy white-chocolate coated cocoa ring biscuits (whole tilted ring + front halved arch showing dark cocoa center) */}
          {/* Back-right standing/tilted whole white-chocolate glazed ring */}
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M26.8 6.4 C32.3 6.4 36.2 10.8 36.2 16.5 C36.2 22.2 32.3 26.6 26.8 26.6 C21.3 26.6 17.4 22.2 17.4 16.5 C17.4 10.8 21.3 6.4 26.8 6.4 Z M26.8 12.6 C24.6 12.6 23.1 14.3 23.1 16.5 C23.1 18.7 24.6 20.4 26.8 20.4 C29 20.4 30.5 18.7 30.5 16.5 C30.5 14.3 29 12.6 26.8 12.6 Z"
            fill="#f7f1db"
            stroke="#cfc2a4"
            strokeWidth="1.05"
          />
          {/* Inner hole shading & glossy white glaze curve on back ring */}
          <path
            d="M24.2 13.8 C23.3 15.2 23.3 17.9 24.4 19.3"
            stroke="#d6cab0"
            strokeWidth="1.1"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M21.2 10.8 C22.8 8.8 26.2 8 29.2 8.7"
            stroke="#ffffff"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.92"
          />

          {/* Front-left halved Filipinos arch coated in smooth white chocolate */}
          <path
            d="M4.8 26.8 C5.1 19.4 10.6 14.5 18.2 14.5 C25.8 14.5 31.3 19.4 31.6 26.8 C31.7 28.4 30.2 30.4 28 30.9 C26.2 31.3 24.2 30.7 23.3 28.9 C22.4 27 20.5 25.8 18.2 25.8 C15.9 25.8 14 27 13.1 28.9 C12.2 30.7 10.2 31.3 8.4 30.9 C6.2 30.4 4.7 28.4 4.8 26.8 Z"
            fill="#fbf6e4"
            stroke="#cabca0"
            strokeWidth="1.1"
          />
          {/* Creamy glaze volume highlight on top arch */}
          <path
            d="M8.8 19.3 C11.8 16.6 16.6 15.8 21.4 16.8"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
            opacity="0.95"
          />
          {/* Subtle underside shadow in inner arch */}
          <path
            d="M13.5 25.8 C15.6 24.2 20.8 24.2 22.9 25.8"
            stroke="#ddd2b8"
            strokeWidth="1.1"
            strokeLinecap="round"
            fill="none"
          />

          {/* Left snapped dark-cocoa biscuit cross-section */}
          <path
            d="M6.4 26.5 C6.8 24.6 9.8 24.6 11.4 26.1 C12.2 27 11.7 29.4 9.5 29.9 C7.2 30.3 6 28.4 6.4 26.5 Z"
            fill="#6c3619"
            stroke="#4c230d"
            strokeWidth="0.95"
          />
          <circle cx="8.2" cy="26.8" r="0.7" fill="#461d09" />
          <circle cx="10.1" cy="27.6" r="0.65" fill="#8b4a26" />
          <circle cx="8.7" cy="28.6" r="0.6" fill="#461d09" />

          {/* Right snapped dark-cocoa biscuit cross-section */}
          <path
            d="M30 26.5 C29.6 24.6 26.6 24.6 25 26.1 C24.2 27 24.7 29.4 26.9 29.9 C29.2 30.3 30.4 28.4 30 26.5 Z"
            fill="#6c3619"
            stroke="#4c230d"
            strokeWidth="0.95"
          />
          <circle cx="28.2" cy="26.8" r="0.7" fill="#461d09" />
          <circle cx="26.3" cy="27.6" r="0.65" fill="#8b4a26" />
          <circle cx="27.7" cy="28.6" r="0.6" fill="#461d09" />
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

    case 'wafer': {
      const isVanilla = /\b(?:vanigli\w*|latte|panna|bianc[oa])\b/.test(combinedNorm);
      const isCoconut = /\b(?:cocco|coconut)\b/.test(combinedNorm);
      const isLemon = /\b(?:limon\w*|lemon)\b/.test(combinedNorm);
      const isPistachio = /\b(?:pistacch\w*)\b/.test(combinedNorm);
      const isBerry = /\b(?:fragol\w*|lampon\w*|mirtill\w*|frutti\s*di\s*bosco)\b/.test(combinedNorm);
      const isDark = /\b(?:dark|fondent\w*|cacao)\b/.test(combinedNorm);
      const isHazelnut = /\b(?:nocciol\w*|napolitaner|giandui\w*)\b/.test(combinedNorm);

      const outerFill = isDark ? '#5c2c16' : '#d97706';
      const layerTop = isDark ? '#783c21' : '#fbbf24';
      const layerMid = isDark ? '#6a331a' : '#f59e0b';
      const creamFill = isCoconut
        ? '#f8fafc'
        : isVanilla
          ? '#fef3c7'
          : isLemon
            ? '#facc15'
            : isPistachio
              ? '#84cc16'
              : isBerry
                ? '#f43f5e'
                : isHazelnut
                  ? '#7c3f1d'
                  : isDark
                    ? '#281007'
                    : '#451a03';

      return (
        <>
          <rect x="8.5" y="13" width="23" height="17" rx="2.5" transform="rotate(-10 20 21.5)" fill={outerFill} />
          <rect x="9.5" y="15.5" width="21" height="3.2" transform="rotate(-10 20 21.5)" fill={layerTop} />
          <rect x="9.5" y="19" width="21" height="2.4" transform="rotate(-10 20 21.5)" fill={creamFill} />
          <rect x="9.5" y="21.6" width="21" height="3.2" transform="rotate(-10 20 21.5)" fill={layerMid} />
          <rect x="9.5" y="25" width="21" height="2.4" transform="rotate(-10 20 21.5)" fill={creamFill} />
          <path d="M13 13.5 L16 28.5 M19 12.5 L22 27.5 M25 11.5 L28 26.5" stroke={isDark ? '#2d1208' : '#92400e'} strokeWidth="0.9" opacity="0.45" />
        </>
      );
    }

    case 'savoiardi':
      return (
        <>
          {/* Savoiardi / Pavesini elongated sugar-dusted sponge biscuits */}
          <rect x="9.5" y="16" width="23" height="8" rx="4" transform="rotate(-28 21 20)" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />
          <rect x="8.5" y="18.5" width="23" height="8" rx="4" transform="rotate(14 20 22.5)" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
          <path d="M12 20.5 L27.5 24.3" stroke="#fef3c7" strokeWidth="2.1" strokeLinecap="round" strokeDasharray="2 2.2" />
        </>
      );

    case 'cookie': {
      const isDark = /\b(?:dark|fondent\w*|cacao|nero)\b/.test(combinedNorm);
      const isCaramel = /\b(?:caramell\w*|caramel|mou)\b/.test(combinedNorm);
      const isIntegral = /\b(?:integral\w*|avena|crusca)\b/.test(combinedNorm);
      const isPistachio = /\b(?:pistacch\w*)\b/.test(combinedNorm);
      const isLemon = /\b(?:limon\w*|lemon)\b/.test(combinedNorm);
      const isOrange = /\b(?:aranci\w*|orange)\b/.test(combinedNorm);
      const isBerry = /\b(?:fragol\w*|lampon\w*|mirtill\w*|frutti\s*di\s*bosco)\b/.test(combinedNorm);
      const isWhite = /\b(?:bianc[oa]|white|vanigli\w*|latte)\b/.test(combinedNorm);

      const outer = isDark
        ? '#451a03'
        : isIntegral
          ? '#8d5b32'
          : isCaramel
            ? '#b45309'
            : '#d97706';
      const inner = isDark
        ? '#6b2f17'
        : isIntegral
          ? '#b07b4c'
          : isCaramel
            ? '#d97706'
            : '#f59e0b';
      const chip = isDark
        ? '#1f0c05'
        : isPistachio
          ? '#65a30d'
          : isLemon
            ? '#fef08a'
            : isOrange
              ? '#ea580c'
              : isBerry
                ? '#e11d48'
                : isWhite
                  ? '#fffbeb'
                  : '#451a03';

      return (
        <>
          <circle cx="20" cy="20" r="12" fill={outer} />
          <circle cx="20" cy="20" r="10.2" fill={inner} />
          <circle cx="15.5" cy="15.5" r="1.9" fill={chip} />
          <circle cx="24" cy="15" r="1.6" fill={chip} />
          <circle cx="19.5" cy="21" r="2" fill={chip} />
          <circle cx="14.5" cy="24.5" r="1.5" fill={chip} />
          <circle cx="25" cy="24.5" r="1.8" fill={chip} />
        </>
      );
    }

    case 'croissant':
      return (
        <>
          <path d="M8 25.5 C7.5 17 13.5 12 20 12 C26.5 12 32.5 17 32 25.5 C30 27 27.5 26.5 26 24.5 C23.5 22 22 21.5 20 21.5 C18 21.5 16.5 22 14 24.5 C12.5 26.5 10 27 8 25.5 Z" fill="#f59e0b" />
          <path d="M16 13 L15 22.5 M24 13 L25 22.5" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M17.5 15 C19 14.3 21 14.3 22.5 15" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'cocoa_powder':
      return (
        <>
          {/* Cocoa powder tin + mound of rich dark cocoa powder */}
          {/* Vintage cocoa tin box */}
          <rect x="7" y="10.5" width="17.5" height="21.5" rx="2.6" fill="#5c2810" stroke="#3b1808" strokeWidth="1.1" />
          {/* Tin lid */}
          <rect x="6.4" y="7.4" width="18.7" height="3.8" rx="1.4" fill="#f59e0b" stroke="#b45309" strokeWidth="0.9" />
          {/* Cream label band & cocoa pod emblem */}
          <rect x="8.8" y="14.5" width="13.9" height="10.5" rx="1.4" fill="#fef3c7" />
          <ellipse cx="15.75" cy="19.75" rx="3.4" ry="2.2" transform="rotate(-18 15.75 19.75)" fill="#5c2810" />
          <path d="M13.5 20.4 Q15.75 18.8 18 19.2" stroke="#d97706" strokeWidth="0.8" fill="none" strokeLinecap="round" />
          {/* Mound of sifted dark cocoa powder in front */}
          <path
            d="M16.5 33.2 C18.2 26.2 21.8 22.8 25.8 22.8 C29.8 22.8 33.4 26.2 35 33.2 Z"
            fill="#471d0a"
            stroke="#2a0f04"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M20.2 31.2 C21.8 26.8 24.1 24.8 26.2 24.8 C27.8 24.8 29.4 25.8 30.8 28.4"
            fill="none"
            stroke="#78350f"
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.7"
          />
          <circle cx="23.2" cy="29.4" r="0.65" fill="#7c3a1a" />
          <circle cx="28.4" cy="30.2" r="0.65" fill="#7c3a1a" />
          <circle cx="25.6" cy="27.2" r="0.55" fill="#8b451f" />
        </>
      );

    case 'chocolate_chips':
      return (
        <>
          {/* Gocce di cioccolato: heaped pyramid mound of swirled-peak & flat-bottomed cocoa chips + loose foreground chips */}
          {/* Warm cocoa mound shadow base */}
          <path
            d="M7.5 29.2 C10.0 21.8 14.8 14.0 20.0 13.0 C25.2 14.0 30.0 21.8 32.5 29.2 C28.2 31.2 11.8 31.2 7.5 29.2 Z"
            fill="#36180f"
            stroke="#240e08"
            strokeWidth="0.7"
          />

          {/* Top peak chip */}
          <g transform="translate(20.0 12.6)">
            <path d="M-3.2 2.2 C-3.2 0.2 -1.2 -1.8 0.0 -3.2 C0.6 -1.6 3.2 0.2 3.2 2.2 C3.2 3.6 -3.2 3.6 -3.2 2.2 Z" fill="#592e20" stroke="#2c130b" strokeWidth="0.65" />
            <path d="M-1.5 0.6 C-0.8 -0.4 -0.2 -1.2 0.1 -2.0" stroke="#8c5442" strokeWidth="0.75" strokeLinecap="round" fill="none" />
          </g>

          {/* Upper-mid row chips */}
          <g transform="translate(15.6 17.6) rotate(-14)">
            <path d="M-3.2 2.0 C-3.0 0.0 -1.0 -1.8 0.2 -3.0 C0.8 -1.4 3.0 0.2 3.2 2.0 C3.2 3.4 -3.2 3.4 -3.2 2.0 Z" fill="#4f271a" stroke="#261009" strokeWidth="0.6" />
          </g>
          <g transform="translate(24.0 18.0) rotate(18)">
            <ellipse cx="0" cy="0.6" rx="3.1" ry="2.6" fill="#633627" stroke="#2c130b" strokeWidth="0.65" />
            <ellipse cx="-0.4" cy="0.3" rx="1.6" ry="1.2" fill="#7c4736" opacity="0.55" />
          </g>

          {/* Mid-layer tumbled & upright chips */}
          <g transform="translate(12.2 22.8) rotate(-24)">
            <ellipse cx="0" cy="0.4" rx="3.1" ry="2.5" fill="#5b3022" stroke="#261009" strokeWidth="0.6" />
          </g>
          <g transform="translate(18.6 22.4)">
            <ellipse cx="0" cy="0.5" rx="3.3" ry="2.8" fill="#6a3b2b" stroke="#2c130b" strokeWidth="0.65" />
            <circle cx="-0.6" cy="-0.3" r="1.2" fill="#8c5442" opacity="0.5" />
          </g>
          <g transform="translate(25.2 22.8) rotate(12)">
            <path d="M-3.2 2.0 C-3.0 0.0 -1.0 -1.8 0.0 -3.0 C0.8 -1.4 3.0 0.2 3.2 2.0 C3.2 3.4 -3.2 3.4 -3.2 2.0 Z" fill="#4c2519" stroke="#240e08" strokeWidth="0.6" />
            <path d="M-1.4 0.6 L0.0 -1.8" stroke="#854f3d" strokeWidth="0.7" strokeLinecap="round" />
          </g>

          {/* Lower mound row */}
          <g transform="translate(10.8 26.8)">
            <ellipse cx="0" cy="0" rx="3.2" ry="2.5" fill="#4f271a" stroke="#240e08" strokeWidth="0.6" />
          </g>
          <g transform="translate(15.6 27.0) rotate(8)">
            <path d="M-3.2 1.8 C-3.0 -0.2 -1.0 -1.8 0.0 -2.9 C0.8 -1.4 3.0 0.0 3.2 1.8 C3.2 3.2 -3.2 3.2 -3.2 1.8 Z" fill="#633627" stroke="#2c130b" strokeWidth="0.6" />
          </g>
          <g transform="translate(22.0 27.2) rotate(-10)">
            <ellipse cx="0" cy="0" rx="3.3" ry="2.6" fill="#5e3223" stroke="#261009" strokeWidth="0.6" />
            <ellipse cx="-0.3" cy="-0.3" rx="1.6" ry="1.1" fill="#824d3b" opacity="0.5" />
          </g>
          <g transform="translate(28.4 26.8) rotate(20)">
            <path d="M-3.1 1.8 C-2.9 -0.2 -1.0 -1.8 0.0 -2.8 C0.8 -1.4 2.9 0.0 3.1 1.8 C3.1 3.1 -3.1 3.1 -3.1 1.8 Z" fill="#4f271a" stroke="#240e08" strokeWidth="0.6" />
          </g>

          {/* Distinct loose foreground chocolate chips (left, center, right) */}
          <g transform="translate(7.4 30.8)">
            <path d="M-2.8 1.5 C-2.7 -0.2 -0.9 -1.5 0.0 -2.5 C0.7 -1.2 2.6 0.0 2.8 1.5 C2.8 2.7 -2.8 2.7 -2.8 1.5 Z" fill="#592e20" stroke="#240e08" strokeWidth="0.6" />
            <path d="M-1.2 0.4 L0.0 -1.5" stroke="#8c5442" strokeWidth="0.65" strokeLinecap="round" />
          </g>
          <g transform="translate(17.8 32.0)">
            <path d="M-3.1 1.6 C-3.0 -0.2 -1.0 -1.7 0.0 -2.8 C0.8 -1.4 2.9 0.0 3.1 1.6 C3.1 3.0 -3.1 3.0 -3.1 1.6 Z" fill="#633627" stroke="#240e08" strokeWidth="0.65" />
            <path d="M-1.4 0.5 L0.0 -1.7" stroke="#965e4b" strokeWidth="0.7" strokeLinecap="round" />
          </g>
          <g transform="translate(32.4 30.8)">
            <path d="M-2.8 1.5 C-2.7 -0.2 -0.9 -1.5 0.0 -2.5 C0.7 -1.2 2.6 0.0 2.8 1.5 C2.8 2.7 -2.8 2.7 -2.8 1.5 Z" fill="#542b1e" stroke="#240e08" strokeWidth="0.6" />
            <path d="M-1.2 0.4 L0.0 -1.5" stroke="#8c5442" strokeWidth="0.65" strokeLinecap="round" />
          </g>
        </>
      );

    case 'dark_chocolate':
      return (
        <>
          {/* Dark chocolate bar: deep espresso cocoa squares + black & gold foil wrapper + snapped piece */}
          <rect x="9.5" y="7" width="18" height="25.5" rx="2.4" fill="#231008" stroke="#140804" strokeWidth="0.9" />
          {/* Dark chamfered squares */}
          <rect x="11.5" y="9" width="6" height="5" rx="0.9" fill="#3a1a0d" stroke="#532815" strokeWidth="0.6" />
          <rect x="19.5" y="9" width="6" height="5" rx="0.9" fill="#3a1a0d" stroke="#532815" strokeWidth="0.6" />
          <rect x="11.5" y="15.3" width="6" height="5" rx="0.9" fill="#3a1a0d" stroke="#532815" strokeWidth="0.6" />
          <rect x="19.5" y="15.3" width="6" height="5" rx="0.9" fill="#3a1a0d" stroke="#532815" strokeWidth="0.6" />
          {/* Matte black wrapper with metallic gold diagonal sash */}
          <path d="M8.5 19.8 L28.5 23.2 L28.5 31.2 C28.5 32.3 27.6 33.1 26.5 33.1 L10.5 33.1 C9.4 33.1 8.5 32.3 8.5 31.2 Z" fill="#1c1917" stroke="#0c0a09" strokeWidth="0.8" />
          <path d="M8.5 21.8 L28.5 25.2 L28.5 27.4 L8.5 24.0 Z" fill="#f59e0b" />
          <rect x="13" y="28.2" width="11" height="1.8" rx="0.9" fill="#fbbf24" opacity="0.85" />
          {/* Small snapped dark square at bottom-right */}
          <rect x="25.5" y="27.2" width="7.2" height="6.2" rx="1.2" transform="rotate(-12 29.1 30.3)" fill="#2d1409" stroke="#532815" strokeWidth="0.7" />
        </>
      );

    case 'milk_chocolate':
      return (
        <>
          {/* Milk chocolate bar: warm caramel-brown squares + sky-blue & cream milk splash wrapper */}
          <rect x="10.5" y="7" width="19" height="26" rx="2.5" fill="#8b4a22" stroke="#5c2d12" strokeWidth="0.9" />
          {/* Smooth creamy milk chocolate squares */}
          <rect x="12.6" y="9" width="6.4" height="5" rx="1.1" fill="#aa5e2f" stroke="#ca7e4b" strokeWidth="0.6" />
          <rect x="21" y="9" width="6.4" height="5" rx="1.1" fill="#aa5e2f" stroke="#ca7e4b" strokeWidth="0.6" />
          <rect x="12.6" y="15.4" width="6.4" height="5" rx="1.1" fill="#aa5e2f" stroke="#ca7e4b" strokeWidth="0.6" />
          <rect x="21" y="15.4" width="6.4" height="5" rx="1.1" fill="#aa5e2f" stroke="#ca7e4b" strokeWidth="0.6" />
          {/* Sky-blue wrapper with cream milk wave & droplet */}
          <path d="M9.5 20.5 L30.5 23.8 L30.5 31.6 C30.5 32.8 29.5 33.6 28.3 33.6 L11.7 33.6 C10.5 33.6 9.5 32.8 9.5 31.6 Z" fill="#0284c7" />
          <path d="M9.5 25.8 Q15.5 22.8 20.5 26.2 T30.5 26.8 L30.5 31.6 C30.5 32.8 29.5 33.6 28.3 33.6 L11.7 33.6 C10.5 33.6 9.5 32.8 9.5 31.6 Z" fill="#fffbeb" />
          <path d="M20 25.4 C21.2 27.1 22 28.1 22 29.2 C22 30.3 21.1 31.1 20 31.1 C18.9 31.1 18 30.3 18 29.2 C18 28.1 18.8 27.1 20 25.4 Z" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="0.7" />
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

    case 'mortadella':
      return (
        <>
          {/* Bologna mortadella rosy oval slices dotted with white fat cubes & pistachio specks */}
          <ellipse cx="22.5" cy="18.5" rx="10.2" ry="8.5" transform="rotate(-12 22.5 18.5)" fill="#fda4af" stroke="#f43f5e" strokeWidth="1.1" />
          <ellipse cx="17.5" cy="23" rx="10.8" ry="9" transform="rotate(8 17.5 23)" fill="#fecdd3" stroke="#fb7185" strokeWidth="1.2" />
          <rect x="12" y="19" width="2.6" height="2.4" rx="0.6" fill="#ffffff" />
          <rect x="19" y="18" width="2.5" height="2.5" rx="0.6" fill="#ffffff" />
          <rect x="22.5" y="23.5" width="2.8" height="2.4" rx="0.6" fill="#ffffff" />
          <rect x="14.5" y="25.5" width="2.4" height="2.2" rx="0.6" fill="#ffffff" />
          <circle cx="16.8" cy="21.8" r="1.1" fill="#16a34a" />
          <circle cx="23.5" cy="19.5" r="1" fill="#16a34a" />
          <circle cx="19.5" cy="26.5" r="1" fill="#15803d" />
        </>
      );

    case 'salame':
      return (
        <>
          {/* Diagonal salami stick & thick peppery crimson slices */}
          <rect x="8.5" y="9" width="21" height="10" rx="5" transform="rotate(-24 19 14)" fill="#991b1b" stroke="#7f1d1d" strokeWidth="1.1" />
          <ellipse cx="27.5" cy="10.2" rx="3.2" ry="4.8" transform="rotate(-24 27.5 10.2)" fill="#b91c1c" stroke="#f8fafc" strokeWidth="1.3" />
          <path d="M12.5 14 L15.5 20.5 M18 11.5 L21 18" stroke="#f8fafc" strokeWidth="1.1" opacity="0.85" />
          <circle cx="16" cy="26.5" r="7.2" fill="#dc2626" stroke="#f8fafc" strokeWidth="1.3" />
          <circle cx="25.5" cy="28" r="6.5" fill="#b91c1c" stroke="#f8fafc" strokeWidth="1.2" />
          <circle cx="13.8" cy="24.5" r="1.2" fill="#fef2f2" />
          <circle cx="17.8" cy="25.5" r="1" fill="#fef2f2" />
          <circle cx="15.5" cy="29" r="1.1" fill="#fef2f2" />
          <circle cx="24" cy="26.5" r="1.1" fill="#fef2f2" />
          <circle cx="27.2" cy="29.5" r="1" fill="#fef2f2" />
        </>
      );

    case 'prosciutto_cotto':
      return (
        <>
          {/* Soft pastel-pink folded prosciutto cotto ham slices */}
          <path d="M8 22 C8 14.5 14 11 22 11.5 C28 12 31.5 15.5 31 21 C30.5 26 25 29.5 17 29.5 C11.5 29.5 8 26.5 8 22 Z" fill="#f9a8d4" stroke="#ec4899" strokeWidth="1.1" />
          <path d="M11 25 C12 18.5 18 15 26 15.5 C30 15.8 32.5 18.5 32 23 C31.5 27.5 26 30.5 18.5 30.5 C13.5 30.5 11 28 11 25 Z" fill="#fbcfe8" stroke="#f472b6" strokeWidth="1.1" />
          <path d="M12.5 27 C14.5 29.5 20.5 30.5 27 28.5" stroke="#fff1f2" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M16 19.5 C19.5 18.5 23.5 19 26.5 20.5" stroke="#f472b6" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'prosciutto_crudo':
      return (
        <>
          {/* Deep ruby Parma/San Daniele slices with creamy white fat edge */}
          <path d="M7.5 22.5 C9.5 14.5 17 11 26.5 13 C31 14 33 17.5 31.5 22 C29.5 28 21.5 31.5 13 30 C9 29.2 6.8 26 7.5 22.5 Z" fill="#be123c" stroke="#fff1f2" strokeWidth="2" />
          <path d="M10.5 25 C13 18 20 15 28 16.8 C31.5 17.6 32.5 20.5 31 24 C29 28.8 21.5 31.5 14.5 30.2 C11.5 29.5 9.8 27.5 10.5 25 Z" fill="#e11d48" stroke="#fff1f2" strokeWidth="1.8" />
          <path d="M15.5 22.5 C19.5 20.5 24 21 27.5 22.8" stroke="#fda4af" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'speck':
      return (
        <>
          {/* Tyrolean smoked speck rectangular slices with dark smoked pepper rind */}
          <rect x="8" y="12.5" width="21" height="11" rx="2.5" transform="rotate(-12 18.5 18)" fill="#9f1239" stroke="#451a03" strokeWidth="2" />
          <path d="M9.5 16.5 L27.5 12.8" stroke="#ffe4e6" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="11" y="19" width="21" height="11" rx="2.5" transform="rotate(8 21.5 24.5)" fill="#be123c" stroke="#451a03" strokeWidth="2" />
          <path d="M12.5 22.5 L30.5 25" stroke="#fff1f2" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M13 26.5 L28 28.5" stroke="#fda4af" strokeWidth="1.3" strokeLinecap="round" />
        </>
      );

    case 'bresaola':
      return (
        <>
          {/* Lean burgundy-maroon Valtellina bresaola slices */}
          <ellipse cx="18" cy="18.5" rx="10" ry="6.8" transform="rotate(-18 18 18.5)" fill="#7f1d1d" stroke="#450a0a" strokeWidth="1.1" />
          <ellipse cx="22" cy="24" rx="10.2" ry="7" transform="rotate(14 22 24)" fill="#991b1b" stroke="#450a0a" strokeWidth="1.1" />
          <path d="M14.5 17.5 C17.5 16.5 20.5 17 22.5 18" stroke="#fca5a5" strokeWidth="1.1" strokeLinecap="round" opacity="0.65" fill="none" />
          <path d="M16.5 23.5 C20 22.5 23.5 23 26 24.5" stroke="#fca5a5" strokeWidth="1.1" strokeLinecap="round" opacity="0.65" fill="none" />
        </>
      );

    case 'pancetta_bacon':
      return (
        <>
          {/* Striped streaky pancetta / bacon rashers */}
          <path d="M8 16 C14 13.5 25 18.5 32 15.5 L32 21.5 C25 24.5 14 19.5 8 22 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="1" strokeLinejoin="round" />
          <path d="M8.5 18.8 C14.5 16.3 25 21.3 31.5 18.3" stroke="#fff1f2" strokeWidth="2.2" fill="none" />
          <path d="M8 24 C14 21.5 25 26.5 32 23.5 L32 29.5 C25 32.5 14 27.5 8 30 Z" fill="#e11d48" stroke="#9f1239" strokeWidth="1" strokeLinejoin="round" />
          <path d="M8.5 26.8 C14.5 24.3 25 29.3 31.5 26.3" stroke="#fff1f2" strokeWidth="2.2" fill="none" />
        </>
      );

    case 'guanciale':
      return (
        <>
          {/* Triangular cured pork cheek wedge with thick ivory fat & peppered rind */}
          <path d="M8.5 27.5 L29 10 L32 27.5 Z" fill="#fef3c7" stroke="#78350f" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M15 22 L29.5 10.5 L30.8 18.5 L17.5 25 Z" fill="#dc2626" />
          <path d="M8.5 27.5 L32 27.5" stroke="#451a03" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="14" cy="25.8" r="0.8" fill="#451a03" />
          <circle cx="20" cy="25.5" r="0.8" fill="#451a03" />
          <circle cx="26" cy="25.8" r="0.8" fill="#451a03" />
        </>
      );

    case 'nduja':
      return (
        <>
          {/* Fiery Calabrian spreadable salami / chili jar */}
          <rect x="13" y="8" width="14" height="4.2" rx="1.5" fill="#dc2626" />
          <path d="M11.5 14 C11.5 12.5 13 12 14.5 12 L25.5 12 C27 12 28.5 12.5 28.5 14 L29 31.5 C29 33 27.5 34 25.5 34 L14.5 34 C12.5 34 11 33 11 31.5 Z" fill="#b91c1c" />
          <rect x="12.5" y="19" width="15" height="9" rx="1.5" fill="#fff1f2" />
          <path d="M22.5 21 C24.5 22.5 23.5 25.5 19.5 26 C17.5 26.2 16 25.5 16 25.5 C18.5 24 20.5 22.5 22.5 21 Z" fill="#ea580c" />
        </>
      );

    case 'cured_meat':
      return (
        <>
          {/* Marbled coppa / culatello cured meat slices */}
          <circle cx="17" cy="21" r="9.2" fill="#be123c" stroke="#9f1239" strokeWidth="1.2" />
          <circle cx="24" cy="21.5" r="9.2" fill="#e11d48" stroke="#be123c" strokeWidth="1.2" />
          <path d="M20.5 16.5 C23.5 16 27 17.5 28 20.5 M20 22.5 C23 23.5 26 24.5 28.5 23" stroke="#fff1f2" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="24" cy="20" r="1.4" fill="#ffe4e6" />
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

    case 'steak':
      return (
        <>
          {/* Seared beef steak / bistecca with T-bone & grill marks */}
          <path d="M8.5 22 C8.5 14 14.5 9.5 23.5 10.5 C29.5 11.2 32.5 15.5 32.5 21 C32.5 27.5 27.5 31.5 19 31.5 C12 31.5 8.5 27.5 8.5 22 Z" fill="#9f1239" />
          <path d="M11 21.5 C11 15.5 15.8 12.2 23 13 C27.5 13.5 29.8 16.8 29.8 20.8 C29.8 25.5 26 28.5 19 28.5 C13.5 28.5 11 25.5 11 21.5 Z" fill="#e11d48" />
          <path d="M14.5 16 L18 25.5 M20.5 15 L24 25.5" stroke="#881337" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
          <circle cx="25.5" cy="22.5" r="2.6" fill="#fff1f2" />
        </>
      );

    case 'ground_meat':
      return (
        <>
          {/* Butcher tray of ribbed ground beef (macinato) */}
          <rect x="7.5" y="14.5" width="25" height="16.5" rx="3.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="10" y="12.5" width="20" height="15" rx="3" fill="#dc2626" />
          <path d="M12.5 16 Q16 14.8 19.5 16 T27 16 M12.5 20 Q16 18.8 19.5 20 T27 20 M12.5 24 Q16 22.8 19.5 24 T27 24" stroke="#fca5a5" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </>
      );

    case 'meatballs':
      return (
        <>
          {/* Savory browned meatballs in sauce */}
          <ellipse cx="20" cy="29" rx="13" ry="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" />
          <ellipse cx="20" cy="27" rx="10.5" ry="3.2" fill="#ef4444" />
          <circle cx="14.5" cy="21" r="5.2" fill="#92400e" />
          <circle cx="25.5" cy="21" r="5.2" fill="#78350f" />
          <circle cx="20" cy="17.5" r="5.5" fill="#b45309" />
          <path d="M18.5 13 C20 10.5 23 11 22.5 13.5 C21 14 19.5 13.8 18.5 13 Z" fill="#16a34a" />
        </>
      );

    case 'skewer':
      return (
        <>
          {/* Grilled meat skewers / arrosticini */}
          <path d="M8.5 31.5 L31.5 8.5" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
          <rect x="11.5" y="21.5" width="5.5" height="5.5" rx="1.2" transform="rotate(-45 14.2 24.2)" fill="#92400e" />
          <rect x="17" y="16" width="5.5" height="5.5" rx="1.2" transform="rotate(-45 19.7 18.7)" fill="#b45309" />
          <rect x="22.5" y="10.5" width="5.5" height="5.5" rx="1.2" transform="rotate(-45 25.2 13.2)" fill="#78350f" />
          <path d="M14.5 29.5 L33.5 15.5" stroke="#d97706" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="20" y="21" width="5" height="5" rx="1.2" transform="rotate(-36 22.5 23.5)" fill="#b45309" />
          <rect x="25.5" y="17" width="5" height="5" rx="1.2" transform="rotate(-36 28 19.5)" fill="#92400e" />
        </>
      );

    case 'roast':
      return (
        <>
          {/* Tied golden-brown arista / roast joint */}
          <ellipse cx="20" cy="22" rx="11.5" ry="8.2" fill="#b45309" />
          <ellipse cx="28" cy="22" rx="3.8" ry="6.8" fill="#fca5a5" stroke="#92400e" strokeWidth="1.1" />
          <path d="M13 14.5 L13 29.5 M18.5 13.8 L18.5 30.2 M24 14.5 L24 29.5" stroke="#fef3c7" strokeWidth="1.5" />
          <path d="M15 12 C18 9.5 22 9.5 24.5 12" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'cutlet':
      return (
        <>
          {/* Crispy golden breaded cutlet / cotoletta with lemon wedge */}
          <path d="M8.5 22.5 C8.5 15.5 14 11.5 21.5 12 C27 12.5 31 16.5 30.5 22.5 C30 28 24 31.5 16.5 31 C11 30.5 8.5 27 8.5 22.5 Z" fill="#d97706" />
          <path d="M10.5 22 C10.5 16.5 15 13.5 21 14 C25.5 14.5 28.5 17.5 28 22 C27.5 26.5 22.5 29.2 16.8 29 C12.5 28.8 10.5 26 10.5 22 Z" fill="#fbbf24" />
          <circle cx="15.5" cy="19.5" r="1" fill="#92400e" />
          <circle cx="20.5" cy="24" r="1" fill="#92400e" />
          <path d="M22.5 26.5 C24.5 31.5 30 33 33.5 29.5 L28 24 Z" fill="#facc15" stroke="#eab308" strokeWidth="1" />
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
          {/* Soft drop shadow */}
          <ellipse cx="20" cy="32.8" rx="12" ry="2.4" fill="#0f172a" opacity="0.2" />
          {/* Glossy blue & gold tuna/mackerel tin body */}
          <path
            d="M8.0 15.0 L32.0 15.0 L32.0 28.4 C32.0 31.4 26.6 33.4 20.0 33.4 C13.4 33.4 8.0 31.4 8.0 28.4 Z"
            fill="#0369a1"
            stroke="#075985"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Left metallic highlight band on tin label */}
          <path
            d="M8.8 15.6 L16.2 15.6 L16.2 32.0 C12.2 31.5 9.2 30.1 8.8 28.2 Z"
            fill="#0ea5e9"
            opacity="0.72"
          />
          {/* Warm pink-gold label band */}
          <path d="M8.6 20.4 Q20 23.2 31.4 20.4 L31.4 27.4 Q20 30.2 8.6 27.4 Z" fill="#f59e0b" opacity="0.92" />
          {/* Crisp sculpted fish emblem on tin */}
          <path d="M13.5 24.4 C16.2 21.8 20.5 21.8 23.8 24.4 C20.5 27.0 16.2 27.0 13.5 24.4 Z" fill="#fef08a" stroke="#92400e" strokeWidth="0.65" />
          <path d="M23.2 24.4 L26.5 22.4 L26.5 26.4 Z" fill="#fde047" stroke="#92400e" strokeWidth="0.65" strokeLinejoin="round" />
          <circle cx="16.2" cy="24.1" r="0.6" fill="#78350f" />
          {/* Brushed aluminum rim & recessed easy-open lid with pull-tab */}
          <ellipse cx="20" cy="15.0" rx="12.0" ry="4.2" fill="#f1f5f9" stroke="#64748b" strokeWidth="1.0" />
          <ellipse cx="20" cy="15.0" rx="9.4" ry="2.9" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="0.7" />
          <path d="M13.5 14.5 C16.5 13.6 21.5 13.6 24.5 14.5" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
          {/* Metallic pull-ring tab */}
          <ellipse cx="25.6" cy="14.9" rx="2.4" ry="1.35" fill="#e2e8f0" stroke="#475569" strokeWidth="0.75" />
          <circle cx="24.2" cy="14.9" r="0.75" fill="#475569" />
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

    case 'salt': {
      const isPinkSalt = /\b(?:rosa|himalaya)\b/.test(combinedNorm);
      const crystalMain = isPinkSalt ? '#fda4af' : '#ffffff';
      const crystalShade = isPinkSalt ? '#fb7185' : '#e2e8f0';
      return (
        <>
          <ellipse cx="20" cy="34.2" rx="9" ry="1.8" fill="#0f172a" opacity="0.16" />
          {/* Brushed steel dome cap with shaker holes */}
          <path d="M13.2 13.2 C13.2 8.6 16.2 6.4 20.0 6.4 C23.8 6.4 26.8 8.6 26.8 13.2 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
          <path d="M14.5 12.4 C14.6 9.4 16.6 7.4 19.2 7.2 C18.0 8.8 17.6 10.6 17.8 12.4 Z" fill="#ffffff" opacity="0.72" />
          <rect x="12.0" y="12.6" width="16.0" height="3.0" rx="1.2" fill="#64748b" stroke="#334155" strokeWidth="0.8" />
          <circle cx="17.6" cy="9.4" r="0.75" fill="#1e293b" />
          <circle cx="20.0" cy="8.4" r="0.75" fill="#1e293b" />
          <circle cx="22.4" cy="9.4" r="0.75" fill="#1e293b" />
          {/* Faceted glass shaker body */}
          <path
            d="M13.0 15.6 L27.0 15.6 L28.6 31.6 C28.6 33.2 27.4 34.2 25.8 34.2 L14.2 34.2 C12.6 34.2 11.4 33.2 11.4 31.6 Z"
            fill="#e0f2fe"
            stroke="#64748b"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Crystalline salt fill inside */}
          <path
            d="M12.3 23.4 Q16 21.8 20 23.2 T27.7 23.4 L28.0 31.6 C28.0 32.6 27.0 33.4 25.6 33.4 L14.4 33.4 C13.0 33.4 12.0 32.6 12.0 31.6 Z"
            fill={crystalMain}
          />
          <path
            d="M20.2 23.2 Q24 24.4 27.7 23.4 L28.0 31.6 C28.0 32.6 27.0 33.4 25.6 33.4 L20.2 33.4 Z"
            fill={crystalShade}
            opacity="0.7"
          />
          {/* Glass specular vertical reflection */}
          <path d="M15.0 17.4 L14.0 31.2" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" opacity="0.88" />
          <path d="M24.6 17.6 L25.2 21.8" stroke="#94a3b8" strokeWidth="0.8" strokeLinecap="round" opacity="0.55" />
          {/* Coarse crystal grains */}
          <circle cx="17.2" cy="27.2" r="0.7" fill={isPinkSalt ? '#be123c' : '#94a3b8'} opacity="0.45" />
          <circle cx="22.4" cy="29.0" r="0.75" fill={isPinkSalt ? '#be123c' : '#94a3b8'} opacity="0.45" />
          <circle cx="31.5" cy="11.8" r="1.05" fill={crystalMain} stroke={isPinkSalt ? '#fb7185' : '#94a3b8'} strokeWidth="0.45" />
          <circle cx="33.2" cy="15.4" r="0.95" fill={crystalMain} stroke={isPinkSalt ? '#fb7185' : '#94a3b8'} strokeWidth="0.45" />
        </>
      );
    }

    case 'oil': {
      const isSeedOil = /\b(?:semi|girasole|mais|arachid\w*|colza)\b/.test(combinedNorm);
      const isCoconutOil = /\b(?:cocco)\b/.test(combinedNorm);
      const glassOuter = isCoconutOil ? '#e0f2fe' : isSeedOil ? '#d97706' : '#365314';
      const glassBody = isCoconutOil ? '#f8fafc' : isSeedOil ? '#facc15' : '#65a30d';
      const glassShade = isCoconutOil ? '#bae6fd' : isSeedOil ? '#fef08a' : '#a3e635';
      const capColor = isCoconutOil ? '#0284c7' : isSeedOil ? '#dc2626' : '#b45309';
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="8.8" ry="1.8" fill="#1a2e05" opacity="0.2" />
          {/* Foil/ribbed bottle cap & neck collar */}
          <rect x="17.2" y="5.8" width="5.6" height="4.4" rx="1.1" fill={capColor} stroke="#451a03" strokeWidth="0.8" />
          <rect x="16.8" y="9.8" width="6.4" height="2.0" rx="0.7" fill="#fbbf24" stroke="#78350f" strokeWidth="0.6" />
          {/* Sculpted glass bottle silhouette */}
          <path
            d="M17.2 11.6 L22.8 11.6 L23.8 14.8 C25.8 16.4 27.6 17.6 27.6 19.6 L27.6 32.4 C27.6 33.8 26.4 34.6 24.8 34.6 L15.2 34.6 C13.6 34.6 12.4 33.8 12.4 32.4 L12.4 19.6 C12.4 17.6 14.2 16.4 16.2 14.8 Z"
            fill={glassOuter}
            stroke={isCoconutOil ? '#64748b' : '#1a2e05'}
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M17.8 12.4 L22.2 12.4 L23.0 15.2 C24.8 16.6 26.5 17.8 26.5 19.6 L26.5 32.2 C26.5 33.1 25.8 33.6 24.6 33.6 L15.4 33.6 C14.2 33.6 13.5 33.1 13.5 32.2 L13.5 19.6 C13.5 17.8 15.2 16.6 17.0 15.2 Z"
            fill={glassBody}
          />
          {/* Left golden-green vertical specular glass reflection */}
          <path
            d="M17.8 13.2 L17.0 15.4 C15.6 16.7 14.4 17.8 14.4 19.6 L14.4 32.4 L16.2 32.4 L16.2 19.6 C16.2 18.0 17.2 16.8 18.4 15.4 L18.8 13.2 Z"
            fill={glassShade}
            opacity="0.72"
          />
          {/* Embossed cream parchment label with olive sprig / sunflower emblem */}
          <rect x="13.8" y="20.4" width="12.4" height="9.4" rx="1.6" fill="#fefce8" stroke="#a16207" strokeWidth="0.8" />
          <path d="M13.8 21.8 L26.2 21.8" stroke="#d97706" strokeWidth="0.65" opacity="0.65" />
          {isSeedOil ? (
            <>
              <circle cx="20" cy="25.6" r="2.6" fill="#facc15" stroke="#b45309" strokeWidth="0.6" />
              <circle cx="20" cy="25.6" r="1.2" fill="#78350f" />
            </>
          ) : isCoconutOil ? (
            <>
              <circle cx="20" cy="25.6" r="2.7" fill="#78350f" />
              <circle cx="20" cy="25.6" r="1.8" fill="#ffffff" />
            </>
          ) : (
            <>
              <path d="M16.8 26.8 C18.5 25.5 21.5 24.5 23.4 23.6" stroke="#3f6212" strokeWidth="0.9" strokeLinecap="round" />
              <ellipse cx="18.6" cy="26.2" rx="1.6" ry="2.1" transform="rotate(-18 18.6 26.2)" fill="#65a30d" stroke="#365314" strokeWidth="0.55" />
              <ellipse cx="21.6" cy="25.4" rx="1.5" ry="2.0" transform="rotate(20 21.6 25.4)" fill="#84cc16" stroke="#365314" strokeWidth="0.55" />
            </>
          )}
        </>
      );
    }

    case 'vinegar':
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="8.4" ry="1.8" fill="#27060f" opacity="0.22" />
          {/* Red-gold wax capsule & neck seal */}
          <rect x="17.4" y="5.8" width="5.2" height="4.4" rx="1.1" fill="#be123c" stroke="#4c0519" strokeWidth="0.8" />
          <rect x="17.0" y="9.8" width="6.0" height="2.0" rx="0.7" fill="#fbbf24" stroke="#78350f" strokeWidth="0.6" />
          {/* Dark oak/ruby Modena balsamic glass bottle */}
          <path
            d="M17.4 11.6 L22.6 11.6 L23.6 15.0 C25.6 16.5 27.2 17.8 27.2 19.6 L27.2 32.4 C27.2 33.8 26.0 34.6 24.4 34.6 L15.6 34.6 C14.0 34.6 12.8 33.8 12.8 32.4 L12.8 19.6 C12.8 17.8 14.4 16.5 16.4 15.0 Z"
            fill="#4c0519"
            stroke="#2a030d"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M18.0 12.4 L22.0 12.4 L22.8 15.2 C24.6 16.6 26.2 17.8 26.2 19.6 L26.2 32.2 C26.2 33.1 25.4 33.6 24.2 33.6 L15.8 33.6 C14.6 33.6 13.8 33.1 13.8 32.2 L13.8 19.6 C13.8 17.8 15.4 16.6 17.2 15.2 Z"
            fill="#7f1d1d"
          />
          {/* Glossy vertical glass specular reflection */}
          <path
            d="M18.0 13.2 L17.2 15.4 C15.8 16.7 14.8 17.8 14.8 19.6 L14.8 32.2 L16.4 32.2 L16.4 19.6 C16.4 18.0 17.4 16.8 18.5 15.4 L18.9 13.2 Z"
            fill="#fda4af"
            opacity="0.46"
          />
          {/* Gold-trimmed vintage parchment label with balsamic droplet emblem */}
          <rect x="13.8" y="20.4" width="12.4" height="9.4" rx="1.6" fill="#fef3c7" stroke="#b45309" strokeWidth="0.85" />
          <path d="M14.2 22.0 L25.8 22.0" stroke="#9f1239" strokeWidth="0.85" />
          <path d="M20 23.2 C21.6 25.0 22.2 26.2 22.2 27.1 C22.2 28.3 21.2 29.0 20 29.0 C18.8 29.0 17.8 28.3 17.8 27.1 C17.8 26.2 18.4 25.0 20 23.2 Z" fill="#881337" />
          <circle cx="19.3" cy="26.8" r="0.55" fill="#fda4af" opacity="0.8" />
        </>
      );

    case 'tomato_sauce':
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="8.6" ry="1.8" fill="#450a0a" opacity="0.2" />
          {/* Ribbed metal twist-off jar cap */}
          <rect x="15.2" y="6.2" width="9.6" height="4.4" rx="1.4" fill="#f8fafc" stroke="#64748b" strokeWidth="0.95" />
          <path d="M17.2 6.8 L17.2 10.0 M20 6.8 L20 10.0 M22.8 6.8 L22.8 10.0" stroke="#cbd5e1" strokeWidth="0.8" />
          {/* Glass passata bottle filled with deep rich crimson passata */}
          <path
            d="M15.8 10.6 L24.2 10.6 L26.8 15.2 L27.6 32.0 C27.6 33.6 26.2 34.4 24.4 34.4 L15.6 34.4 C13.8 34.4 12.4 33.6 12.4 32.0 L13.2 15.2 Z"
            fill="#b91c1c"
            stroke="#7f1d1d"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M16.4 11.4 L23.6 11.4 L25.8 15.4 L26.5 31.8 C26.5 32.8 25.6 33.4 24.2 33.4 L15.8 33.4 C14.4 33.4 13.5 32.8 13.5 31.8 L14.2 15.4 Z"
            fill="#dc2626"
          />
          {/* Left glass curvature highlight */}
          <path d="M16.4 12.4 L14.8 16.0 L14.4 31.6 L16.0 31.6 L16.2 16.2 L17.4 12.4 Z" fill="#fca5a5" opacity="0.52" />
          {/* Cream label with sculpted vine tomato + basil leaf */}
          <rect x="13.8" y="18.6" width="12.4" height="10.4" rx="1.6" fill="#fffbeb" stroke="#b91c1c" strokeWidth="0.8" />
          <circle cx="20" cy="24.8" r="3.1" fill="#ef4444" stroke="#991b1b" strokeWidth="0.7" />
          <circle cx="19.0" cy="23.8" r="0.8" fill="#fecaca" opacity="0.85" />
          <path d="M19.8 21.8 C21.2 19.6 23.6 19.8 23.4 21.8 C22.0 22.4 20.6 22.2 19.8 21.8 Z" fill="#16a34a" stroke="#14532d" strokeWidth="0.45" />
          <path d="M20.2 21.8 C18.8 20.2 17.2 20.8 17.8 22.0 Z" fill="#22c55e" />
        </>
      );

    case 'sauce': {
      const isDado = /\b(?:dado|brodo)\b/.test(combinedNorm);
      if (isDado) {
        return (
          <>
            <ellipse cx="20" cy="32.4" rx="11.2" ry="2.2" fill="#422006" opacity="0.18" />
            {/* Boxy rich vegetable/meat bouillon pack + unwrapped golden cube */}
            <rect x="8.5" y="10.5" width="18.5" height="19.5" rx="2.8" fill="#15803d" stroke="#14532d" strokeWidth="0.95" />
            <rect x="10.2" y="12.2" width="15" height="16" rx="1.8" fill="#22c55e" opacity="0.35" />
            <rect x="10.5" y="14.5" width="14.5" height="8.5" rx="1.4" fill="#fef3c7" stroke="#d97706" strokeWidth="0.7" />
            <circle cx="17.8" cy="18.8" r="2.5" fill="#f59e0b" />
            {/* Foreground wrapped golden bouillon cube */}
            <path d="M20.5 23.5 L26.5 20.8 L32.5 23.5 L32.5 29.5 L26.5 32.2 L20.5 29.5 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="0.9" strokeLinejoin="round" />
            <path d="M20.5 23.5 L26.5 20.8 L32.5 23.5 L26.5 26.2 Z" fill="#fef08a" />
            <path d="M26.5 26.2 L32.5 23.5 L32.5 29.5 L26.5 32.2 Z" fill="#d97706" />
          </>
        );
      }
      return (
        <>
          <ellipse cx="20" cy="34.4" rx="9.6" ry="1.9" fill="#14532d" opacity="0.18" />
          {/* Ribbed jar cap */}
          <rect x="12.5" y="7.2" width="15.0" height="4.8" rx="1.6" fill="#16a34a" stroke="#14532d" strokeWidth="0.9" />
          <path d="M15.5 7.8 L15.5 11.2 M20 7.8 L20 11.2 M24.5 7.8 L24.5 11.2" stroke="#86efac" strokeWidth="0.85" opacity="0.65" />
          {/* Glass antipasto/condiment jar */}
          <path
            d="M11.6 14.2 C11.6 12.6 13.0 12.0 14.6 12.0 L25.4 12.0 C27.0 12.0 28.4 12.6 28.4 14.2 L29.0 31.6 C29.0 33.2 27.6 34.2 25.6 34.2 L14.4 34.2 C12.4 34.2 11.0 33.2 11.0 31.6 Z"
            fill="#65a30d"
            stroke="#365314"
            strokeWidth="0.95"
          />
          <path
            d="M12.6 14.4 C12.6 13.4 13.6 13.0 14.8 13.0 L25.2 13.0 C26.4 13.0 27.4 13.4 27.4 14.4 L27.8 31.4 C27.8 32.4 26.8 33.0 25.4 33.0 L14.6 33.0 C13.2 33.0 12.2 32.4 12.2 31.4 Z"
            fill="#84cc16"
          />
          <path d="M13.8 14.4 L13.4 31.2 L15.2 31.2 L15.4 14.4 Z" fill="#ecfccb" opacity="0.62" />
          {/* Cream label with pickled vegetable / herb icon */}
          <rect x="13.2" y="18.8" width="13.6" height="9.8" rx="1.6" fill="#fffbeb" stroke="#3f6212" strokeWidth="0.8" />
          <circle cx="17.8" cy="23.8" r="2.1" fill="#ef4444" stroke="#991b1b" strokeWidth="0.55" />
          <circle cx="22.2" cy="24.2" r="2.0" fill="#16a34a" stroke="#14532d" strokeWidth="0.55" />
          <circle cx="20.0" cy="21.8" r="1.4" fill="#facc15" />
        </>
      );
    }

    case 'nuts':
      return (
        <>
          <ellipse cx="20" cy="33.0" rx="11.5" ry="2.2" fill="#451a03" opacity="0.18" />
          {/* Back-left golden pistachio/cashew nut */}
          <g transform="rotate(-24 14.2 21.8)">
            <ellipse cx="14.2" cy="21.8" rx="6.2" ry="8.4" fill="#92400e" stroke="#451a03" strokeWidth="0.9" />
            <ellipse cx="14.2" cy="21.6" rx="5.1" ry="7.2" fill="#c27428" />
            <path d="M11.6 17.2 C10.6 20.0 10.8 23.4 12.0 26.0" stroke="#fcd34d" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.72" />
          </g>
          {/* Back-right roasted pecan/almond */}
          <g transform="rotate(22 25.8 20.5)">
            <ellipse cx="25.8" cy="20.5" rx="6.0" ry="8.0" fill="#b45309" stroke="#5c2808" strokeWidth="0.9" />
            <ellipse cx="25.8" cy="20.3" rx="4.9" ry="6.8" fill="#d97706" />
            <path d="M25.6 15.2 L25.6 25.4" stroke="#78350f" strokeWidth="1.15" strokeLinecap="round" opacity="0.72" />
            <path d="M23.5 17.5 C23.0 19.6 23.0 21.8 23.6 23.6" stroke="#fde68a" strokeWidth="1.0" strokeLinecap="round" fill="none" opacity="0.75" />
          </g>
          {/* Front-center salted peanut / hazelnut */}
          <path
            d="M16.2 22.8 C14.5 24.4 14.5 27.6 16.4 29.6 C17.8 31.0 19.2 30.8 20.2 30.0 C21.2 30.8 22.8 31.2 24.4 29.8 C26.2 28.0 26.2 24.8 24.4 23.0 C23.0 21.6 21.4 21.8 20.2 22.6 C19.0 21.8 17.4 21.6 16.2 22.8 Z"
            fill="#f59e0b"
            stroke="#78350f"
            strokeWidth="0.9"
          />
          <path d="M17.2 24.8 C18.2 26.8 18.0 28.2 17.4 29.0 M22.8 24.8 C22.0 26.8 22.2 28.2 22.8 29.0" stroke="#b45309" strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.7" />
          <circle cx="18.2" cy="24.0" r="0.85" fill="#fef3c7" opacity="0.8" />
        </>
      );

    case 'water': {
      const isSparkling = /\b(?:frizzant\w*|gassat\w*|effervesc\w*|tonica|bollicin\w*)\b/.test(combinedNorm);
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="7.6" ry="1.7" fill="#0369a1" opacity="0.18" />
          {/* Ribbed blue cap & neck ring */}
          <rect x="16.8" y="5.6" width="6.4" height="3.8" rx="1.1" fill="#0284c7" stroke="#075985" strokeWidth="0.85" />
          <rect x="16.4" y="9.0" width="7.2" height="1.5" rx="0.6" fill="#38bdf8" stroke="#0369a1" strokeWidth="0.55" />
          {/* Faceted crystal PET bottle */}
          <path
            d="M16.6 10.2 L23.4 10.2 L24.6 13.6 C26.0 14.8 26.8 15.8 26.8 17.0 L26.8 32.8 C26.8 33.9 25.8 34.6 24.4 34.6 L15.6 34.6 C14.2 34.6 13.2 33.9 13.2 32.8 L13.2 17.0 C13.2 15.8 14.0 14.8 15.4 13.6 Z"
            fill="#bae6fd"
            stroke="#0284c7"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Inner chilled water reflection & bottle ribs */}
          <path d="M16.8 11.2 L15.8 14.0 C14.8 15.0 14.2 15.8 14.2 17.0 L14.2 33.0 L16.2 33.0 L16.2 17.0 L17.6 11.2 Z" fill="#ffffff" opacity="0.72" />
          <path d="M13.6 17.6 Q20 18.4 26.4 17.6 M13.6 29.8 Q20 30.6 26.4 29.8" stroke="#38bdf8" strokeWidth="0.75" fill="none" opacity="0.7" />
          {/* Alpine wave label band */}
          <rect x="13.5" y="19.6" width="13.0" height="7.8" fill="#0284c7" />
          <path d="M13.5 23.8 Q16.8 21.8 20.0 23.6 T26.5 23.4 L26.5 27.4 L13.5 27.4 Z" fill="#0ea5e9" />
          <path d="M15.0 23.2 Q17.6 21.4 20.0 23.2 T25.0 23.0" stroke="#ffffff" strokeWidth="1.35" strokeLinecap="round" fill="none" />
          {isSparkling && (
            <>
              <circle cx="17.2" cy="15.8" r="0.9" fill="#ffffff" stroke="#0284c7" strokeWidth="0.35" />
              <circle cx="21.6" cy="14.6" r="0.8" fill="#ffffff" stroke="#0284c7" strokeWidth="0.35" />
              <circle cx="23.2" cy="31.6" r="0.9" fill="#ffffff" stroke="#0284c7" strokeWidth="0.35" />
              <circle cx="18.2" cy="31.2" r="0.7" fill="#ffffff" stroke="#0284c7" strokeWidth="0.35" />
            </>
          )}
        </>
      );
    }

    case 'beer':
      return (
        <>
          <ellipse cx="19.5" cy="34.4" rx="10.2" ry="1.9" fill="#451a03" opacity="0.18" />
          {/* Thick crystal beer mug handle */}
          <path
            d="M26.2 17.2 C30.4 17.2 32.0 19.6 32.0 22.8 C32.0 26.0 30.4 28.4 26.2 28.4"
            stroke="#94a3b8"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M26.2 17.2 C30.0 17.2 31.4 19.6 31.4 22.8 C31.4 26.0 30.0 28.4 26.2 28.4"
            stroke="#f1f5f9"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
          {/* Golden amber glass mug body */}
          <rect x="10.6" y="13.6" width="16.2" height="20.6" rx="2.6" fill="#d97706" stroke="#78350f" strokeWidth="0.95" />
          <rect x="11.6" y="14.6" width="10.2" height="18.4" rx="1.6" fill="#f59e0b" />
          {/* Dimpled glass ribs & golden highlights */}
          <path d="M14.2 19.0 L14.2 30.6 M18.6 19.0 L18.6 30.6 M23.0 19.0 L23.0 30.6" stroke="#fde047" strokeWidth="1.4" strokeLinecap="round" opacity="0.72" />
          {/* Carbonation micro-bubbles */}
          <circle cx="16.4" cy="26.5" r="0.75" fill="#fef9c3" opacity="0.9" />
          <circle cx="20.8" cy="22.8" r="0.85" fill="#fef9c3" opacity="0.9" />
          <circle cx="16.6" cy="21.0" r="0.65" fill="#fef9c3" opacity="0.85" />
          {/* Lush sculpted white foam crown & drip */}
          <path
            d="M9.0 14.0 C9.0 11.2 11.2 9.6 13.8 9.8 C15.2 7.6 18.0 7.0 20.2 8.8 C22.4 7.2 25.8 8.4 26.8 11.0 C28.6 11.6 28.4 15.0 26.2 15.6 L21.8 15.6 L20.8 18.2 C20.4 19.0 19.2 18.8 19.2 17.8 L19.2 15.6 L11.2 15.6 C9.6 15.6 9.0 14.8 9.0 14.0 Z"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path d="M12.6 11.4 C14.6 10.0 17.4 9.8 19.4 10.6" stroke="#e2e8f0" strokeWidth="0.85" strokeLinecap="round" opacity="0.85" />
        </>
      );

    case 'wine':
      return (
        <>
          <ellipse cx="18.5" cy="34.5" rx="11.2" ry="1.8" fill="#0f172a" opacity="0.18" />
          {/* Crimson foil capsule & neck collar */}
          <rect x="12.6" y="5.8" width="4.4" height="4.2" rx="0.9" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.8" />
          {/* Dark emerald wine bottle with vertical specular highlight */}
          <path
            d="M12.6 10.0 L17.0 10.0 L17.8 14.0 L20.6 17.8 L20.6 32.8 C20.6 34.0 19.8 34.6 18.6 34.6 L11.0 34.6 C9.8 34.6 9.0 34.0 9.0 32.8 L9.0 17.8 L11.8 14.0 Z"
            fill="#14532d"
            stroke="#052e16"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path d="M13.2 11.0 L12.5 14.2 L10.2 18.0 L10.2 33.0 L11.8 33.0 L11.8 18.2 L13.8 14.4 L14.2 11.0 Z" fill="#4ade80" opacity="0.34" />
          {/* Vintage parchment wine label with crimson crest */}
          <rect x="10.4" y="20.6" width="8.8" height="7.4" rx="1.1" fill="#fef3c7" stroke="#b45309" strokeWidth="0.7" />
          <path d="M12.0 23.0 L17.6 23.0" stroke="#991b1b" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M12.6 25.4 L17.0 25.4" stroke="#92400e" strokeWidth="0.8" strokeLinecap="round" opacity="0.65" />
          {/* Crystal stemmed glass with glossy ruby red wine */}
          <path
            d="M22.4 17.6 L32.0 17.6 L31.2 22.8 C30.8 25.2 29.2 26.8 27.2 26.8 C25.2 26.8 23.6 25.2 23.2 22.8 Z"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          <path
            d="M23.0 19.6 L31.4 19.6 L30.8 22.6 C30.5 24.6 29.0 26.0 27.2 26.0 C25.4 26.0 23.9 24.6 23.6 22.6 Z"
            fill="#9f1239"
          />
          <ellipse cx="27.2" cy="19.6" rx="4.2" ry="1.0" fill="#e11d48" />
          <path d="M24.2 20.6 C24.4 22.8 25.0 24.2 26.0 25.0" stroke="#fda4af" strokeWidth="0.95" strokeLinecap="round" fill="none" opacity="0.8" />
          <path d="M27.2 26.8 L27.2 33.8 M23.8 33.8 L30.6 33.8" stroke="#64748b" strokeWidth="1.45" strokeLinecap="round" />
        </>
      );

    case 'soda': {
      const isOrange = /\b(?:aranciata|fanta)\b/.test(combinedNorm);
      const isLemon = /\b(?:limonata|lemonsoda)\b/.test(combinedNorm);
      const isChinotto = /\b(?:chinotto)\b/.test(combinedNorm);
      const isTonic = /\b(?:tonica|schweppes)\b/.test(combinedNorm);
      const bodyDark = isOrange ? '#ea580c' : isLemon ? '#ca8a04' : isChinotto ? '#5c2808' : isTonic ? '#1d4ed8' : '#b91c1c';
      const bodyBright = isOrange ? '#f97316' : isLemon ? '#facc15' : isChinotto ? '#92400e' : isTonic ? '#3b82f6' : '#ef4444';
      const bodyStroke = isOrange ? '#9a3412' : isLemon ? '#854d0e' : isChinotto ? '#451a03' : isTonic ? '#1e3a8a' : '#7f1d1d';
      return (
        <>
          <ellipse cx="20" cy="34.4" rx="8.4" ry="1.7" fill="#0f172a" opacity="0.2" />
          {/* Tapered aluminum can cylinder */}
          <rect x="12.2" y="8.8" width="15.6" height="24.2" rx="2.8" fill={bodyDark} stroke={bodyStroke} strokeWidth="0.95" />
          <rect x="13.2" y="9.8" width="8.6" height="22.2" rx="1.6" fill={bodyBright} />
          {/* Chamfered metallic top & bottom rims */}
          <rect x="12.8" y="6.8" width="14.4" height="2.8" rx="1.2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.85" />
          <rect x="13.0" y="31.8" width="14.0" height="2.4" rx="1.1" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.8" />
          {/* Glossy diagonal ribbon */}
          <path d="M12.6 22.0 L27.4 17.4 L27.4 21.0 L12.6 25.6 Z" fill="#ffffff" opacity="0.94" />
          {/* Left cylindrical specular reflection */}
          <path d="M14.4 11.2 L14.4 30.4" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.52" />
          <circle cx="22.8" cy="13.8" r="1.15" fill="#ffffff" opacity="0.55" />
          <circle cx="17.2" cy="27.8" r="1.25" fill="#ffffff" opacity="0.48" />
        </>
      );
    }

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

    case 'masking_tape':
      return (
        <>
          {/* Wide cream crepe-paper painter's masking tape roll with torn paper tail */}
          {/* Peeled paper tail with jagged torn right edge */}
          <path
            d="M17.5 29.2 L33.8 29.2 L32.7 27.6 L34.2 26 L32.9 24.4 L21 24.4 Z"
            fill="#fef3c7"
            stroke="#b45309"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* Subtle crepe-paper width bands / 3D cylinder rim */}
          <ellipse cx="18.6" cy="19.2" rx="11.2" ry="11.2" fill="#e7d3a8" stroke="#b45309" strokeWidth="1.15" />
          <circle cx="17.2" cy="19.2" r="10.8" fill="#fef3c7" stroke="#b45309" strokeWidth="1.15" />
          {/* Paper roll concentric lines */}
          <circle cx="17.2" cy="19.2" r="8.4" fill="none" stroke="#e5cfa0" strokeWidth="0.85" />
          {/* Warm kraft cardboard core */}
          <circle cx="17.2" cy="19.2" r="5.1" fill="#c27832" stroke="#92400e" strokeWidth="0.9" />
          <circle cx="17.2" cy="19.2" r="3.4" fill="#fffbeb" stroke="#92400e" strokeWidth="0.85" />
          {/* Matte paper grain highlight */}
          <path d="M10.8 14.5 C12.4 12.2 14.8 11.2 17.6 11.2" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" fill="none" />
        </>
      );

    case 'electrical_tape':
      return (
        <>
          {/* Sleek black PVC electrical insulation tape roll + safety lightning spark */}
          {/* Peeled black vinyl strip */}
          <path d="M17.5 29.6 L33.6 29.6 L32.2 25.4 L20.5 25.4 Z" fill="#18181b" stroke="#64748b" strokeWidth="1.1" strokeLinejoin="round" />
          {/* Subtle inner black tape sheen on tail */}
          <path d="M23 27.4 L31.2 27.4" stroke="#475569" strokeWidth="1.1" strokeLinecap="round" />
          {/* Outer glossy black vinyl roll */}
          <circle cx="17.5" cy="19.6" r="10.8" fill="#18181b" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="17.5" cy="19.6" r="8.5" fill="#27272a" />
          {/* High-contrast inner plastic core + center hole */}
          <circle cx="17.5" cy="19.6" r="4.9" fill="#dc2626" stroke="#991b1b" strokeWidth="0.8" />
          <circle cx="17.5" cy="19.6" r="3.2" fill="#f8fafc" stroke="#475569" strokeWidth="0.85" />
          {/* Glossy PVC vinyl reflection arcs */}
          <path d="M10.8 14.6 C12.5 11.8 15.6 10.6 18.8 11" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" fill="none" />
          <path d="M21.8 25.6 C23.6 24.4 25 22.4 25.4 20.2" stroke="#64748b" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" fill="none" />
          {/* Electrical safety bolt badge */}
          <path
            d="M32.4 6.8 L28 13.4 H31.2 L29.8 18.6 L35.2 11.6 H32 Z"
            fill="#facc15"
            stroke="#a16207"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
        </>
      );

    case 'tape': {
      const isPackingTape = /\b(pacch[io]|imballagg\w*|marron\w*|avana)\b/.test(combinedNorm);
      const isDuctTape = /\b(americano|telato|grigi\w*|argent\w*)\b/.test(combinedNorm);
      const isDoubleSided = /\b(biadesiv\w*)\b/.test(combinedNorm);
      const isClearTape = /\b(trasparent\w*|ufficio)\b/.test(combinedNorm);

      const rollOuter = isPackingTape
        ? '#b45309'
        : isDuctTape
          ? '#64748b'
          : isDoubleSided
            ? '#dc2626'
            : isClearTape
              ? '#bae6fd'
              : '#facc15';
      const rollInner = isPackingTape
        ? '#d97706'
        : isDuctTape
          ? '#94a3b8'
          : isDoubleSided
            ? '#f8fafc'
            : isClearTape
              ? '#e0f2fe'
              : '#fef08a';
      const rollStroke = isPackingTape
        ? '#78350f'
        : isDuctTape
          ? '#475569'
          : isDoubleSided
            ? '#b91c1c'
            : isClearTape
              ? '#0284c7'
              : '#ca8a04';
      const coreFill = isDuctTape ? '#334155' : isClearTape ? '#0284c7' : '#d97706';

      return (
        <>
          {/* Adhesive tape roll with peeled sticky tail */}
          <path d="M18 29.5 L34.5 29.5 L33 25 L22 25 Z" fill={rollInner} stroke={rollStroke} strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="18" cy="19.5" r="11.2" fill={rollOuter} stroke={rollStroke} strokeWidth="1.2" />
          <circle cx="18" cy="19.5" r="9.4" fill={rollInner} />
          <circle cx="18" cy="19.5" r="5" fill={coreFill} />
          <circle cx="18" cy="19.5" r="3.4" fill="#f8fafc" stroke={rollStroke} strokeWidth="0.9" />
          <path d="M11.5 15 C13 12.5 15.5 11.5 18.5 11.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" fill="none" />
        </>
      );
    }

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

    case 'pen':
      return (
        <>
          {/* Ballpoint writing pen with metallic clip, nib & smooth ink stroke */}
          <path d="M9.5 33 Q14.5 30 19.5 32.8 T31 32" stroke="#38bdf8" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <g transform="rotate(42 20 19)">
            <rect x="17" y="7.5" width="6" height="19" rx="2.2" fill="#2563eb" />
            <rect x="17" y="7.5" width="6" height="4.5" rx="2" fill="#94a3b8" />
            <path d="M23 10.5 L25 10.5 L25 17.5" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M17.4 26.2 L22.6 26.2 L20 32.8 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.9" strokeLinejoin="round" />
            <path d="M19.2 30.8 L20.8 30.8 L20 33.2 Z" fill="#1e293b" />
            <path d="M18.6 13.5 L18.6 24" stroke="#93c5fd" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        </>
      );

    case 'notebook':
      return (
        <>
          {/* Spiral notebook & sticky note tab */}
          <rect x="10.5" y="7.5" width="20.5" height="25" rx="2.5" fill="#3b82f6" />
          <rect x="13" y="9.5" width="16" height="21" rx="1.5" fill="#f8fafc" />
          <path d="M15.5 14 L26.5 14 M15.5 18 L26.5 18 M15.5 22 L24 22 M15.5 26 L22 26" stroke="#cbd5e1" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="8" y="11" width="4.5" height="2.2" rx="1.1" fill="#64748b" />
          <rect x="8" y="16" width="4.5" height="2.2" rx="1.1" fill="#64748b" />
          <rect x="8" y="21" width="4.5" height="2.2" rx="1.1" fill="#64748b" />
          <rect x="8" y="26" width="4.5" height="2.2" rx="1.1" fill="#64748b" />
          <rect x="22.5" y="21.5" width="9" height="9" rx="1.4" fill="#facc15" stroke="#eab308" strokeWidth="0.9" />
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

    case 'underwear':
      return (
        <>
          <path d="M8.5 13 L31.5 13 L31.5 18.5 C27.2 19.2 23.6 23.5 22 30 L18 30 C16.4 23.5 12.8 19.2 8.5 18.5 Z" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="8.5" y="11" width="23" height="3.8" rx="1.1" fill="#1e293b" />
          <line x1="11.5" y1="12.9" x2="28.5" y2="12.9" stroke="#93c5fd" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M10.5 19 C13.8 20 16.5 23.2 17.8 27.8 M29.5 19 C26.2 20 23.5 23.2 22.2 27.8" stroke="#93c5fd" strokeWidth="1" fill="none" opacity="0.7" />
        </>
      );

    case 'bra':
      return (
        <>
          <path d="M12.5 9.5 L12.5 17.5 M27.5 9.5 L27.5 17.5" stroke="#be185d" strokeWidth="2" strokeLinecap="round" />
          <path d="M8.5 22.5 C8.5 18 11.8 16.2 14.8 16.5 C17.5 16.8 19.2 19.2 20 21.5 C20.8 19.2 22.5 16.8 25.2 16.5 C28.2 16.2 31.5 18 31.5 22.5 C31.5 26.8 28 29.2 24.5 29.2 C22.3 29.2 20.8 28 20 26.5 C19.2 28 17.7 29.2 15.5 29.2 C12 29.2 8.5 26.8 8.5 22.5 Z" fill="#ec4899" stroke="#be185d" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M11.5 22.8 C12.5 25.2 15 26.4 17.5 25.6 M22.5 25.6 C25 26.4 27.5 25.2 28.5 22.8" stroke="#fbcfe8" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          <circle cx="20" cy="22.8" r="1.2" fill="#fce7f3" />
        </>
      );

    case 'undershirt':
      return (
        <>
          <path d="M13 8.5 L16 8.5 C16.6 12.2 18.1 14 20 14 C21.9 14 23.4 12.2 24 8.5 L27 8.5 L27 14 C27 15.6 28.2 16.8 29 17.5 L28.5 32.5 C28.5 33.4 27.8 34 26.8 34 L13.2 34 C12.2 34 11.5 33.4 11.5 32.5 L11 17.5 C11.8 16.8 13 15.6 13 14 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.3" strokeLinejoin="round" />
          <line x1="15.5" y1="18" x2="15.5" y2="30.5" stroke="#cbd5e1" strokeWidth="1" strokeLinecap="round" />
          <line x1="20" y1="18.5" x2="20" y2="30.5" stroke="#cbd5e1" strokeWidth="1" strokeLinecap="round" />
          <line x1="24.5" y1="18" x2="24.5" y2="30.5" stroke="#cbd5e1" strokeWidth="1" strokeLinecap="round" />
        </>
      );

    case 'tshirt':
      return (
        <>
          <path d="M14.5 9.5 L9.2 12 L6.5 18.2 L11.5 20.5 L13 17.5 L13 32.5 C13 33.4 13.7 34 14.6 34 L25.4 34 C26.3 34 27 33.4 27 32.5 L27 17.5 L28.5 20.5 L33.5 18.2 L30.8 12 L25.5 9.5 C24.4 11.8 22.4 13 20 13 C17.6 13 15.6 11.8 14.5 9.5 Z" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M14.8 9.8 C16 12.2 17.8 13.3 20 13.3 C22.2 13.3 24 12.2 25.2 9.8" stroke="#bae6fd" strokeWidth="1.4" fill="none" />
          <line x1="15.5" y1="30.5" x2="24.5" y2="30.5" stroke="#7dd3fc" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'polo':
      return (
        <>
          <path d="M14.5 9.5 L9 12 L6.5 18.2 L11.5 20.5 L13 17.5 L13 32.5 C13 33.4 13.7 34 14.6 34 L25.4 34 C26.3 34 27 33.4 27 32.5 L27 17.5 L28.5 20.5 L33.5 18.2 L31 12 L25.5 9.5 Z" fill="#10b981" stroke="#047857" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M14.2 9.5 L17.8 13.8 L20 11.2 L22.2 13.8 L25.8 9.5" fill="#ecfdf5" stroke="#047857" strokeWidth="1.1" strokeLinejoin="round" />
          <rect x="19" y="12.5" width="2" height="7" rx="0.8" fill="#d1fae5" />
          <circle cx="20" cy="15" r="0.85" fill="#047857" />
          <circle cx="20" cy="17.8" r="0.85" fill="#047857" />
        </>
      );

    case 'shirt':
      return (
        <>
          <path d="M14.5 9 L9.5 11.2 L6.8 25.2 L10.8 26 L12.5 17.5 L12.5 32.5 C12.5 33.4 13.2 34 14.2 34 L25.8 34 C26.8 34 27.5 33.4 27.5 32.5 L27.5 17.5 L29.2 26 L33.2 25.2 L30.5 11.2 L25.5 9 Z" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M14.5 9 L18 14 L20 11 L22 14 L25.5 9" fill="#ffffff" stroke="#64748b" strokeWidth="1.1" strokeLinejoin="round" />
          <line x1="20" y1="11.5" x2="20" y2="33" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="20" cy="17.5" r="0.85" fill="#475569" />
          <circle cx="20" cy="22.5" r="0.85" fill="#475569" />
          <circle cx="20" cy="27.5" r="0.85" fill="#475569" />
          <rect x="22" y="17" width="3.5" height="4" rx="0.7" fill="#cbd5e1" />
        </>
      );

    case 'sweater':
      return (
        <>
          <path d="M14.5 9.2 L9.2 11.5 L6.5 25.5 L10.8 26.5 L12.6 17.8 L12.6 32 C12.6 33 13.3 33.8 14.3 33.8 L25.7 33.8 C26.7 33.8 27.4 33 27.4 32 L27.4 17.8 L29.2 26.5 L33.5 25.5 L30.8 11.5 L25.5 9.2 C24.3 11.2 22.3 12.2 20 12.2 C17.7 12.2 15.7 11.2 14.5 9.2 Z" fill="#ea580c" stroke="#9a3412" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M15 9.4 C16.2 11.6 18 12.6 20 12.6 C22 12.6 23.8 11.6 25 9.4" stroke="#fed7aa" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <rect x="12.8" y="30.4" width="14.4" height="3.2" rx="1" fill="#c2410c" />
          <path d="M13 18.5 L27 18.5 M13 22 L27 22" stroke="#fdba74" strokeWidth="1.6" opacity="0.85" />
        </>
      );

    case 'jeans':
      return (
        <>
          <path d="M11.5 8.5 L28.5 8.5 L30.2 33.2 C30.2 33.8 29.7 34.2 29 34.2 L23 34.2 C22.3 34.2 21.8 33.8 21.7 33.1 L20 19.5 L18.3 33.1 C18.2 33.8 17.7 34.2 17 34.2 L11 34.2 C10.3 34.2 9.8 33.8 9.8 33.2 Z" fill="#2563eb" stroke="#1e40af" strokeWidth="1.2" strokeLinejoin="round" />
          <line x1="11.5" y1="11.8" x2="28.5" y2="11.8" stroke="#fbbf24" strokeWidth="1.2" />
          <line x1="20" y1="11.8" x2="20" y2="18.2" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M12 13.5 C14.5 13.8 15.8 15.2 16 17.5 M28 13.5 C25.5 13.8 24.2 15.2 24 17.5" stroke="#fbbf24" strokeWidth="1.1" fill="none" strokeLinecap="round" />
          <circle cx="20" cy="10.2" r="0.9" fill="#f59e0b" />
        </>
      );

    case 'pants':
      return (
        <>
          <path d="M11.5 8.5 L28.5 8.5 L30.2 33.2 C30.2 33.8 29.7 34.2 29 34.2 L23 34.2 C22.3 34.2 21.8 33.8 21.7 33.1 L20 19.5 L18.3 33.1 C18.2 33.8 17.7 34.2 17 34.2 L11 34.2 C10.3 34.2 9.8 33.8 9.8 33.2 Z" fill="#475569" stroke="#334155" strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="11.3" y="8.5" width="17.4" height="3.2" rx="0.8" fill="#334155" />
          <line x1="20" y1="12" x2="20" y2="18" stroke="#94a3b8" strokeWidth="1.1" strokeLinecap="round" />
          <line x1="15" y1="16" x2="14.2" y2="31" stroke="#64748b" strokeWidth="1.1" strokeLinecap="round" />
          <line x1="25" y1="16" x2="25.8" y2="31" stroke="#64748b" strokeWidth="1.1" strokeLinecap="round" />
        </>
      );

    case 'skirt':
      return (
        <>
          <rect x="12.5" y="9" width="15" height="3.8" rx="1.1" fill="#7e22ce" />
          <path d="M12.8 12.8 L27.2 12.8 L32.2 31.5 C32.4 32.3 31.8 33 30.8 33 L9.2 33 C8.2 33 7.6 32.3 7.8 31.5 Z" fill="#a855f7" stroke="#7e22ce" strokeWidth="1.2" strokeLinejoin="round" />
          <line x1="16.8" y1="13.5" x2="14.2" y2="31.5" stroke="#e9d5ff" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="20" y1="13.5" x2="20" y2="31.5" stroke="#e9d5ff" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="23.2" y1="13.5" x2="25.8" y2="31.5" stroke="#e9d5ff" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'dress':
      return (
        <>
          <path d="M14.5 8 L14.5 12 M25.5 8 L25.5 12" stroke="#be123c" strokeWidth="2" strokeLinecap="round" />
          <path d="M13 11.5 L16 11.5 C16.8 13.8 18.2 15 20 15 C21.8 15 23.2 13.8 24 11.5 L27 11.5 L25.8 19.5 L31.2 32.5 C31.5 33.3 30.9 34 30 34 L10 34 C9.1 34 8.5 33.3 8.8 32.5 L14.2 19.5 Z" fill="#f43f5e" stroke="#be123c" strokeWidth="1.2" strokeLinejoin="round" />
          <line x1="14.2" y1="19.5" x2="25.8" y2="19.5" stroke="#fda4af" strokeWidth="1.6" />
          <path d="M16 22.5 L14 31 M24 22.5 L26 31" stroke="#fecdd3" strokeWidth="1.1" strokeLinecap="round" opacity="0.8" />
        </>
      );

    case 'jacket':
      return (
        <>
          <path d="M14.2 8.8 L9 11.2 L6.5 25.8 L10.8 26.8 L12.8 18 L12.8 32.6 C12.8 33.4 13.5 34 14.4 34 L25.6 34 C26.5 34 27.2 33.4 27.2 32.6 L27.2 18 L29.2 26.8 L33.5 25.8 L31 11.2 L25.8 8.8 Z" fill="#1e3a8a" stroke="#172554" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M14.2 8.8 L17.6 14 L20 11.2 L22.4 14 L25.8 8.8" fill="#3b82f6" stroke="#172554" strokeWidth="1.1" strokeLinejoin="round" />
          <line x1="20" y1="11.5" x2="20" y2="33.5" stroke="#93c5fd" strokeWidth="1.4" />
          <rect x="14.5" y="23" width="3.2" height="4" rx="0.8" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="0.9" />
          <rect x="22.3" y="23" width="3.2" height="4" rx="0.8" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="0.9" />
        </>
      );

    case 'pajamas':
      return (
        <>
          <path d="M14.2 9 L9.2 11.4 L6.8 25 L10.8 25.8 L12.5 17.5 L12.5 32.5 C12.5 33.4 13.2 34 14.2 34 L25.8 34 C26.8 34 27.5 33.4 27.5 32.5 L27.5 17.5 L29.2 25.8 L33.2 25 L30.8 11.4 L25.8 9 Z" fill="#6366f1" stroke="#4338ca" strokeWidth="1.2" strokeLinejoin="round" />
          <line x1="15.5" y1="13" x2="15.5" y2="32.5" stroke="#c7d2fe" strokeWidth="1.2" opacity="0.7" />
          <line x1="24.5" y1="13" x2="24.5" y2="32.5" stroke="#c7d2fe" strokeWidth="1.2" opacity="0.7" />
          <path d="M14.5 9 L18 13.8 L20 11.2 L22 13.8 L25.5 9" fill="#e0e7ff" stroke="#4338ca" strokeWidth="1" strokeLinejoin="round" />
          <line x1="20" y1="11.5" x2="20" y2="33" stroke="#e0e7ff" strokeWidth="1.2" />
          <circle cx="20" cy="17.5" r="0.85" fill="#ffffff" />
          <circle cx="20" cy="22.5" r="0.85" fill="#ffffff" />
          <circle cx="20" cy="27.5" r="0.85" fill="#ffffff" />
        </>
      );

    case 'swimwear':
      return (
        <>
          <path d="M10 12.5 L30 12.5 L32 29.5 C32 30.3 31.4 30.8 30.6 30.8 L22.5 30.8 C21.8 30.8 21.3 30.3 21.2 29.6 L20 22.8 L18.8 29.6 C18.7 30.3 18.2 30.8 17.5 30.8 L9.4 30.8 C8.6 30.8 8 30.3 8 29.5 Z" fill="#06b6d4" stroke="#0e7490" strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="10" y="10.5" width="20" height="3.2" rx="1" fill="#0891b2" />
          <path d="M18.5 13.5 L17.5 17.5 M21.5 13.5 L22.5 17.5" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M10.5 23 L17.5 23 M22.5 23 L29.5 23" stroke="#f97316" strokeWidth="2.2" />
        </>
      );

    case 'hat':
      return (
        <>
          <circle cx="20" cy="9.2" r="2.6" fill="#fef3c7" stroke="#d97706" strokeWidth="1" />
          <path d="M10.5 24 C10.5 15.8 14.5 10.8 20 10.8 C25.5 10.8 29.5 15.8 29.5 24 Z" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
          <path d="M15.5 12.5 C14.5 16 14.5 20 14.5 23.5 M20 11.5 L20 23.5 M24.5 12.5 C25.5 16 25.5 20 25.5 23.5" stroke="#fde68a" strokeWidth="1.1" fill="none" opacity="0.75" />
          <rect x="8.8" y="23.5" width="22.4" height="5.8" rx="2.4" fill="#d97706" stroke="#b45309" strokeWidth="1.1" />
          <line x1="13" y1="24.5" x2="13" y2="28.3" stroke="#fde68a" strokeWidth="1" />
          <line x1="20" y1="24.5" x2="20" y2="28.3" stroke="#fde68a" strokeWidth="1" />
          <line x1="27" y1="24.5" x2="27" y2="28.3" stroke="#fde68a" strokeWidth="1" />
        </>
      );

    case 'scarf':
      return (
        <>
          <path d="M21 15 L27.5 15 L28.5 32.5 L22 32.5 Z" fill="#b91c1c" stroke="#991b1b" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M12.5 16.5 L19 16.5 L18 33.5 L11.5 33.5 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="1.1" strokeLinejoin="round" />
          <rect x="10" y="9.5" width="20" height="8.5" rx="3.8" fill="#dc2626" stroke="#991b1b" strokeWidth="1.2" />
          <line x1="13.5" y1="13.5" x2="26.5" y2="13.5" stroke="#fecaca" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M12.5 33.5 L12.5 35.5 M14.8 33.5 L14.8 35.5 M17 33.5 L17 35.5" stroke="#fca5a5" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'gloves':
      return (
        <>
          <path d="M10.5 28 L10.5 17 C10.5 15.8 11.4 15 12.4 15 C13.3 15 14 15.7 14 16.8 L14 12 C14 10.8 14.9 10 15.9 10 C16.9 10 17.8 10.8 17.8 12 L17.8 18 L19.2 16.5 C19.9 15.8 21 15.9 21.6 16.6 C22.2 17.3 22.1 18.4 21.4 19.2 L18.5 22.8 L18.5 28 Z" fill="#8b5cf6" stroke="#5b21b6" strokeWidth="1.1" strokeLinejoin="round" />
          <rect x="10" y="27.2" width="9" height="4.2" rx="1.2" fill="#6d28d9" />
          <path d="M29.5 29.5 L29.5 18.5 C29.5 17.3 28.6 16.5 27.6 16.5 C26.7 16.5 26 17.2 26 18.3 L26 13.5 C26 12.3 25.1 11.5 24.1 11.5 C23.1 11.5 22.2 12.3 22.2 13.5 L22.2 19.5 L20.8 18 C20.1 17.3 19 17.4 18.4 18.1 C17.8 18.8 17.9 19.9 18.6 20.7 L21.5 24.3 L21.5 29.5 Z" fill="#a78bfa" stroke="#5b21b6" strokeWidth="1.1" strokeLinejoin="round" />
          <rect x="21" y="28.7" width="9" height="4.2" rx="1.2" fill="#7c3aed" />
        </>
      );

    case 'belt':
      return (
        <>
          <rect x="6.5" y="16" width="27" height="8" rx="2.5" fill="#92400e" stroke="#78350f" strokeWidth="1.2" />
          <line x1="9" y1="20" x2="14.5" y2="20" stroke="#d97706" strokeWidth="1" strokeDasharray="1.8 1.5" strokeLinecap="round" />
          <circle cx="26.5" cy="20" r="0.9" fill="#451a03" />
          <circle cx="29.8" cy="20" r="0.9" fill="#451a03" />
          <rect x="15.5" y="14.2" width="8.5" height="11.6" rx="2" fill="none" stroke="#cbd5e1" strokeWidth="2.4" />
          <line x1="16" y1="20" x2="20.2" y2="20" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'shoes':
      return (
        <>
          <path d="M8.5 25 L10 15.5 C10.3 14.5 11.2 14.2 12.1 14.8 C13.8 16.1 16.5 16.3 18.5 15.2 L23.5 18.8 C26.2 20.5 30 21 31.8 22.8 C32.5 23.5 32.6 25 31.8 25.8 L8.5 25.8 Z" fill="#2563eb" stroke="#1e40af" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M8 25.8 L32.2 25.8 C32.5 27.6 31.5 29.2 29.6 29.2 L10.2 29.2 C8.7 29.2 7.8 28 8 25.8 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.1" />
          <path d="M19.5 17 L21.8 15.8 M21.8 18.6 L24.1 17.4" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M13 21.5 L18 22.8" stroke="#93c5fd" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'slippers':
      return (
        <>
          <rect x="9.5" y="10" width="9" height="20" rx="4.5" fill="#99f6e4" stroke="#0f766e" strokeWidth="1.2" />
          <path d="M9.5 16.2 C11.5 15 16.5 15 18.5 16.2 L18.5 21.5 C16.5 20.6 11.5 20.6 9.5 21.5 Z" fill="#0d9488" />
          <rect x="21.5" y="11" width="9" height="20" rx="4.5" fill="#99f6e4" stroke="#0f766e" strokeWidth="1.2" />
          <path d="M21.5 17.2 C23.5 16 28.5 16 30.5 17.2 L30.5 22.5 C28.5 21.6 23.5 21.6 21.5 22.5 Z" fill="#0d9488" />
        </>
      );

    case 'face_soap':
      return (
        <>
          {/* Back Aloe Vera Soap carton box (slightly left & up) */}
          {/* Top face */}
          <path
            d="M4.2 10.6 L23.6 9.8 L25.6 11.4 L6.0 12.2 Z"
            fill="#f4f4ee"
            stroke="#cbd5e1"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
          <path d="M4.2 10.6 L11.4 10.3 L12.8 11.9 L6.0 12.2 Z" fill="#8fb339" opacity="0.88" />
          {/* Left green spine */}
          <path
            d="M4.2 10.6 L6.0 12.2 L6.0 27.6 L4.2 26.2 Z"
            fill="#6c911f"
            stroke="#4d6b13"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
          {/* Front white/olive carton face */}
          <path
            d="M6.0 12.2 L25.6 11.4 L25.6 26.8 L6.0 27.6 Z"
            fill="#f5f5ef"
            stroke="#cbd5e1"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
          {/* Olive-green left vertical stripe */}
          <path d="M6.0 12.2 L12.8 11.9 L12.8 27.3 L6.0 27.6 Z" fill="#7aa322" />
          {/* Tiny white "ALOE SOAP" lines on green panel */}
          <line x1="7.0" y1="15.8" x2="11.6" y2="15.6" stroke="#ffffff" strokeWidth="0.7" strokeLinecap="round" opacity="0.92" />
          <line x1="7.0" y1="17.8" x2="11.8" y2="17.6" stroke="#ffffff" strokeWidth="1.25" strokeLinecap="round" />
          <line x1="7.0" y1="20.0" x2="10.8" y2="19.8" stroke="#ecfccb" strokeWidth="0.5" strokeLinecap="round" opacity="0.9" />
          <line x1="7.0" y1="21.4" x2="11.4" y2="21.2" stroke="#ecfccb" strokeWidth="0.45" strokeLinecap="round" opacity="0.82" />
          {/* Tiny die-cut oval window showing soap edge */}
          <path d="M12.8 17.6 A3.0 4.0 0 0 1 12.8 24.4 Z" fill="#9bc040" />
          {/* Tiny aloe vera leaf blades on right white half */}
          <path d="M15.4 22.8 L19.4 17.4 L21.0 22.4 Z" fill="#65a30d" opacity="0.82" />
          <path d="M18.0 23.0 L22.4 19.0 L23.4 22.8 Z" fill="#84cc16" opacity="0.75" />
          {/* Small dark green ORIGINAL seal top right */}
          <circle cx="22.8" cy="14.2" r="1.55" fill="#7aa322" opacity="0.85" />
          <rect x="21.1" y="13.7" width="3.4" height="1.0" rx="0.2" fill="#1f2937" />
          {/* Dark olive bottom border stripe on box */}
          <path d="M6.0 25.8 L25.6 25.0 L25.6 26.8 L6.0 27.6 Z" fill="#4d6b13" />

          {/* Foreground plump oval olive-green Olive Spa soap bar */}
          <ellipse cx="23.8" cy="29.8" rx="9.2" ry="1.8" fill="#64748b" opacity="0.18" />
          <ellipse
            cx="23.8"
            cy="24.2"
            rx="11.5"
            ry="7.6"
            fill="#95b838"
            stroke="#6e8f1f"
            strokeWidth="0.7"
          />
          {/* Smooth convex 3D satin olive top sheen */}
          <ellipse cx="23.4" cy="23.2" rx="9.8" ry="6.1" fill="#a8c94c" opacity="0.82" />
          <path
            d="M16.2 20.6 C19.0 17.6 26.6 17.0 30.8 19.8"
            fill="none"
            stroke="#dce99c"
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Soft lower bevel shadow */}
          <path
            d="M15.4 28.0 C19.2 31.2 28.2 31.2 32.2 28.0"
            fill="none"
            stroke="#739422"
            strokeWidth="1.05"
            strokeLinecap="round"
            opacity="0.45"
          />

          {/* Embossed subtle darker olive "Olive Spa" cursive wordmark + little leaf on O */}
          <path d="M18.6 20.8 C18.2 19.8 19.0 19.1 19.8 19.5 C19.6 20.2 19.0 20.7 18.6 20.8 Z" fill="#789923" />
          <text
            x="23.8"
            y="25.8"
            textAnchor="middle"
            fill="#6c8c1d"
            fontSize="4.6"
            fontStyle="italic"
            fontWeight="600"
            fontFamily="Georgia, 'Times New Roman', serif"
            letterSpacing="-0.25"
          >
            Olive Spa
          </text>
          <text
            x="23.65"
            y="25.65"
            textAnchor="middle"
            fill="#b6d65c"
            fontSize="4.6"
            fontStyle="italic"
            fontWeight="600"
            fontFamily="Georgia, 'Times New Roman', serif"
            letterSpacing="-0.25"
            opacity="0.35"
          >
            Olive Spa
          </text>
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

    case 'ace_detergent':
      return (
        <>
          {/* Frosted translucent ribbed cap */}
          <path
            d="M16.6 3.5 C16.7 2.9 17.6 2.6 20.0 2.6 C22.4 2.6 23.3 2.9 23.4 3.5 L24.0 6.8 L16.0 6.8 Z"
            fill="#dbeafe"
            stroke="#93c5fd"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <line x1="16.8" y1="4.4" x2="23.2" y2="4.4" stroke="#bfdbfe" strokeWidth="0.6" />
          <line x1="16.5" y1="5.7" x2="23.5" y2="5.7" stroke="#93c5fd" strokeWidth="0.55" opacity="0.75" />

          {/* Bright blue curved bottle body with transparent handle cutout */}
          <path
            fillRule="evenodd"
            d="M16.0 6.8 L24.0 6.8 C26.6 9.6 30.3 14.2 31.0 20.4 C31.6 26.6 30.0 32.8 27.4 35.8 C26.5 36.8 24.5 37.3 20.0 37.3 C15.4 37.3 13.5 36.8 12.6 35.8 C9.8 32.6 8.4 26.4 9.6 19.6 C10.6 13.8 13.6 9.6 16.0 6.8 Z M24.1 13.0 C25.7 12.4 27.8 14.2 28.2 17.1 C28.6 19.9 27.6 22.0 26.0 21.8 C24.5 21.6 23.2 19.3 23.0 16.6 C22.8 14.7 23.3 13.3 24.1 13.0 Z"
            fill="#1e88e5"
            stroke="#0d5bb5"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />

          {/* Sculpted handle recess shadow & glossy left shoulder sheen */}
          <path
            d="M22.8 10.6 C21.2 12.4 20.8 16.2 21.8 19.6 C22.6 22.2 25.0 23.2 27.4 22.4"
            fill="none"
            stroke="#1565c0"
            strokeWidth="0.95"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M15.4 9.0 C12.9 12.2 11.2 16.6 10.7 21.8"
            fill="none"
            stroke="#60a5fa"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M29.4 17.2 C30.4 22.2 29.8 28.4 27.8 33.4"
            fill="none"
            stroke="#1565c0"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.45"
          />

          {/* Front glossy aqua/sky label background */}
          <path
            d="M10.7 22.4 C14.6 19.8 22.2 19.4 27.8 22.4 C28.2 26.4 27.8 29.8 26.8 32.0 C22.2 34.4 15.6 34.4 11.8 31.8 C10.6 29.0 10.2 25.8 10.7 22.4 Z"
            fill="#38bdf8"
            opacity="0.72"
          />
          <path
            d="M11.6 29.8 C16.0 28.2 22.4 27.2 27.0 27.8 L26.4 31.6 C21.8 33.6 16.0 33.8 12.2 31.6 Z"
            fill="#bae6fd"
            opacity="0.78"
          />

          {/* Yellow upper-left wedge ("Efficace anche a freddo") */}
          <path
            d="M11.6 19.2 C12.2 15.2 13.8 12.7 15.8 12.4 C16.6 13.4 17.2 15.4 17.6 17.4 L11.4 19.8 Z"
            fill="#facc15"
          />
          <path
            d="M13.0 15.5 L15.6 14.9 M12.7 16.9 L15.9 16.2"
            stroke="#713f12"
            strokeWidth="0.55"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Green diagonal band (recycled plastic) */}
          <path
            d="M11.0 20.6 C13.2 18.8 16.0 17.8 18.6 17.4 L19.1 19.0 C16.2 19.6 13.3 20.6 10.8 22.4 Z"
            fill="#15803d"
          />
          <line x1="11.9" y1="20.6" x2="17.8" y2="18.6" stroke="#dcfce7" strokeWidth="0.55" strokeLinecap="round" opacity="0.85" />

          {/* Right-side yellow tab + tiny red award seal */}
          <path
            d="M23.5 22.6 C25.2 22.4 26.8 22.9 27.6 24.4 L27.3 28.4 C25.8 28.6 24.4 28.1 23.6 27.3 Z"
            fill="#facc15"
          />
          <rect x="24.4" y="25.2" width="2.2" height="2.4" rx="0.35" fill="#dc2626" />
          <line x1="24.7" y1="26.3" x2="26.3" y2="26.0" stroke="#ffffff" strokeWidth="0.4" />

          {/* Iconic red-outlined blue heart/wings ACE emblem */}
          <path
            d="M12.2 23.8 C11.7 21.4 13.8 19.7 16.3 20.8 C17.1 21.1 17.6 21.6 18.0 22.1 C18.8 21.1 20.2 20.3 21.8 20.5 C23.4 20.7 23.9 22.3 23.1 24.4 L22.1 27.2 C19.8 28.6 15.6 28.9 13.0 27.4 Z"
            fill="#0256c2"
            stroke="#dc2626"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <text
            x="17.9"
            y="25.4"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="5.4"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.25"
            transform="rotate(-8 17.9 25.4)"
          >
            ACE
          </text>
          {/* "DETERSIVO" compact bar below ACE */}
          <path d="M12.9 26.8 L22.7 25.3 L22.9 27.0 L13.1 28.5 Z" fill="#0d47a1" stroke="#dc2626" strokeWidth="0.45" strokeLinejoin="round" />
          <line x1="13.9" y1="27.5" x2="21.9" y2="26.2" stroke="#ffffff" strokeWidth="0.7" strokeLinecap="round" opacity="0.92" />

          {/* Small red-ring germ seal + white "IGIENIZZANTE" highlight */}
          <circle cx="14.2" cy="30.6" r="1.35" fill="#ffffff" stroke="#dc2626" strokeWidth="0.45" />
          <line x1="13.5" y1="30.6" x2="14.9" y2="30.6" stroke="#dc2626" strokeWidth="0.45" />
          <line x1="16.4" y1="30.3" x2="23.2" y2="29.1" stroke="#dc2626" strokeWidth="0.85" strokeLinecap="round" opacity="0.85" />
          <line x1="16.4" y1="30.2" x2="23.2" y2="29.0" stroke="#ffffff" strokeWidth="0.3" strokeLinecap="round" opacity="0.4" />

          {/* Curved deep royal-blue "Classico" bottom banner + tiny Italian flag */}
          <path
            d="M13.8 33.4 C17.0 31.6 21.4 31.0 25.4 31.6 C24.6 34.0 21.8 35.4 18.6 35.3 C16.4 35.2 14.6 34.5 13.8 33.4 Z"
            fill="#1d4ed8"
          />
          <line x1="16.6" y1="33.1" x2="22.4" y2="32.4" stroke="#ffffff" strokeWidth="0.85" strokeLinecap="round" opacity="0.95" />
          <rect x="18.2" y="34.1" width="1.15" height="0.55" fill="#16a34a" />
          <rect x="19.35" y="34.1" width="1.15" height="0.55" fill="#ffffff" />
          <rect x="20.5" y="34.1" width="1.15" height="0.55" fill="#dc2626" />

          {/* Ribbed bottom base rim */}
          <path
            d="M14.2 36.1 C17.6 36.9 22.4 36.9 25.8 36.1"
            fill="none"
            stroke="#0d47a1"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M15.8 35.9 L15.8 36.8 M17.9 36.2 L17.9 37.0 M20.0 36.2 L20.0 37.1 M22.1 36.2 L22.1 37.0 M24.2 35.9 L24.2 36.8"
            stroke="#0d47a1"
            strokeWidth="0.55"
            strokeLinecap="round"
            opacity="0.45"
          />
        </>
      );

    case 'spuma_sciampagna':
      return (
        <>
          {/* Stepped metallic gold cap */}
          <path
            d="M17.3 3.2 C17.3 2.6 18.2 2.3 20.0 2.3 C21.8 2.3 22.7 2.6 22.7 3.2 L23.0 5.3 L17.0 5.3 Z"
            fill="#d49b27"
            stroke="#9a6b12"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <path
            d="M16.6 5.2 L23.4 5.2 L23.7 7.1 L16.3 7.1 Z"
            fill="#e2b03c"
            stroke="#9a6b12"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <line x1="17.8" y1="3.4" x2="21.4" y2="3.4" stroke="#fef08a" strokeWidth="0.65" strokeLinecap="round" opacity="0.8" />
          <line x1="17.1" y1="6.1" x2="22.9" y2="6.1" stroke="#b47b14" strokeWidth="0.55" opacity="0.7" />

          {/* Creamy-white contoured jug body with transparent narrow handle cutout */}
          <path
            fillRule="evenodd"
            d="M16.2 7.1 L23.8 7.1 C26.6 9.8 30.0 13.8 30.7 19.8 C31.4 25.8 31.2 31.8 29.7 35.6 C29.1 36.8 25.6 37.5 20.0 37.5 C14.4 37.5 11.2 36.8 10.5 35.6 C9.0 31.6 8.8 24.8 9.6 19.2 C10.4 13.6 13.4 9.8 16.2 7.1 Z M25.6 15.6 C26.7 15.4 27.6 16.8 27.7 19.4 C27.8 22.0 27.0 23.6 25.9 23.5 C24.8 23.4 24.2 21.8 24.2 19.4 C24.2 17.0 24.6 15.7 25.6 15.6 Z"
            fill="#f7f6f0"
            stroke="#b8b5a8"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />

          {/* Subtle shoulder molding ribs & side shading */}
          <path
            d="M19.8 7.4 C17.6 10.2 15.6 13.2 12.2 16.2"
            fill="none"
            stroke="#d6d3c7"
            strokeWidth="0.7"
            strokeLinecap="round"
          />
          <path
            d="M22.2 7.6 C21.0 11.0 18.8 13.8 14.8 16.2"
            fill="none"
            stroke="#d6d3c7"
            strokeWidth="0.6"
            strokeLinecap="round"
          />
          <path
            d="M22.2 11.6 C25.0 12.2 27.4 13.4 29.0 15.2"
            fill="none"
            stroke="#d6d3c7"
            strokeWidth="0.6"
            strokeLinecap="round"
          />
          <path
            d="M14.4 9.4 C11.8 12.8 10.3 17.2 10.1 22.6"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.0"
            strokeLinecap="round"
            opacity="0.9"
          />

          {/* Blue satin wave main label */}
          <path
            d="M10.8 20.6 C14.6 18.4 19.8 18.0 23.4 19.4 L23.4 25.0 C23.6 28.0 25.6 30.8 27.6 32.8 C23.4 35.0 16.4 35.2 12.2 33.8 C10.6 30.2 10.2 25.0 10.8 20.6 Z"
            fill="#3b82f6"
          />
          <path
            d="M11.0 24.4 C15.2 23.2 20.4 24.0 23.6 26.8 C25.0 28.2 26.2 30.4 27.2 32.6 C22.8 34.4 16.4 34.6 12.4 33.4 C11.0 30.6 10.7 27.4 11.0 24.4 Z"
            fill="#60a5fa"
            opacity="0.82"
          />
          <path
            d="M12.2 25.2 C16.0 24.4 19.6 25.8 22.2 28.2"
            fill="none"
            stroke="#dbeafe"
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Red top arch ("3 LITRI") */}
          <path
            d="M11.8 19.2 C13.2 15.8 16.4 14.0 20.4 14.2 C21.8 14.3 22.6 15.4 22.9 17.6 L11.4 20.2 Z"
            fill="#c8102e"
          />
          <text
            x="17.2"
            y="17.6"
            textAnchor="middle"
            fill="#fde047"
            fontSize="4.1"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.2"
          >
            3L
          </text>

          {/* Yellow curved "MAXI CONVENIENZA" banner */}
          <path
            d="M11.1 19.6 C14.6 18.0 19.0 17.4 23.0 17.7 L23.1 19.3 C19.0 19.0 14.6 19.6 10.9 21.3 Z"
            fill="#facc15"
          />
          <line x1="12.2" y1="20.1" x2="21.9" y2="18.6" stroke="#991b1b" strokeWidth="0.55" strokeLinecap="round" opacity="0.7" />

          {/* Cream oval medallion with brown border ("Spuma di Sciampagna") */}
          <ellipse
            cx="17.3"
            cy="23.2"
            rx="6.1"
            ry="3.1"
            fill="#fcfbf4"
            stroke="#7c4a12"
            strokeWidth="0.8"
          />
          {/* Stylized brown double-S crest & text ticks */}
          <path
            d="M13.6 22.0 C12.5 21.9 12.6 22.9 13.5 23.1 C14.3 23.3 14.2 24.3 13.1 24.2"
            fill="none"
            stroke="#7c4a12"
            strokeWidth="0.7"
            strokeLinecap="round"
          />
          <path d="M15.1 22.5 L20.4 22.5 M15.1 23.6 L21.0 23.6" stroke="#6b3e0d" strokeWidth="0.85" strokeLinecap="round" />
          <line x1="15.0" y1="24.9" x2="19.6" y2="24.9" stroke="#1e293b" strokeWidth="0.55" strokeLinecap="round" opacity="0.75" />

          {/* Deep navy "Morbida Tradizione" band */}
          <path
            d="M13.1 27.1 L21.2 26.2 L21.5 28.0 L13.4 28.9 Z"
            fill="#1e3a8a"
            stroke="#ffffff"
            strokeWidth="0.5"
            strokeLinejoin="round"
          />
          <line x1="14.2" y1="27.8" x2="20.2" y2="27.1" stroke="#ffffff" strokeWidth="0.75" strokeLinecap="round" opacity="0.95" />

          {/* Cream frame ("Profumo di Marsiglia") on lower left */}
          <rect
            x="11.8"
            y="29.9"
            width="6.5"
            height="3.0"
            rx="0.9"
            fill="#fcfbf4"
            stroke="#a88b61"
            strokeWidth="0.5"
          />
          <line x1="12.9" y1="31.0" x2="17.2" y2="31.0" stroke="#1e3a8a" strokeWidth="0.55" strokeLinecap="round" />
          <line x1="13.3" y1="32.0" x2="16.8" y2="32.0" stroke="#1e3a8a" strokeWidth="0.5" strokeLinecap="round" opacity="0.8" />

          {/* Stacked Marsiglia soap bars tied with brown twine (bottom right) */}
          <path d="M19.8 32.0 L24.6 31.2 L26.0 32.7 L21.2 33.6 Z" fill="#dfd0b6" stroke="#a69274" strokeWidth="0.35" strokeLinejoin="round" />
          <path d="M19.4 30.8 L23.9 29.9 L25.3 31.2 L20.8 32.2 Z" fill="#f3ead9" stroke="#b5a284" strokeWidth="0.35" strokeLinejoin="round" />
          <path d="M21.4 30.4 L23.4 32.5 M20.2 31.8 L24.7 30.8" stroke="#6d3f1d" strokeWidth="0.55" strokeLinecap="round" />

          {/* Tiny Italian flag at bottom-left */}
          <rect x="13.0" y="33.4" width="0.9" height="0.55" fill="#16a34a" />
          <rect x="13.9" y="33.4" width="0.9" height="0.55" fill="#ffffff" />
          <rect x="14.8" y="33.4" width="0.9" height="0.55" fill="#dc2626" />

          {/* Soft base rim shadow */}
          <path
            d="M12.2 36.2 C16.2 37.0 23.8 37.0 28.0 36.2"
            fill="none"
            stroke="#c7c4b8"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      );

    case 'lycia_pads':
      return (
        <>
          {/* Soft top face of the plastic pack */}
          <path
            d="M9.6 5.6 L30.4 5.6 C32.0 5.6 33.4 7.0 33.6 9.4 L6.4 9.4 C6.6 7.0 8.0 5.6 9.6 5.6 Z"
            fill="#c22592"
            stroke="#831260"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          {/* Top-edge mini label badges & dashed opening perforation */}
          <rect x="13.2" y="6.3" width="4.4" height="1.4" rx="0.3" fill="#f3d1ec" opacity="0.9" />
          <rect x="20.4" y="6.3" width="3.0" height="1.4" rx="0.2" fill="#dc2626" />
          <rect x="23.4" y="6.3" width="3.0" height="1.4" rx="0.2" fill="#38bdf8" />
          <line
            x1="6.9"
            y1="8.7"
            x2="33.1"
            y2="8.7"
            stroke="#ffffff"
            strokeWidth="0.5"
            strokeDasharray="1.2 1.0"
            opacity="0.7"
          />

          {/* Main magenta/fuchsia pouch body */}
          <path
            d="M6.4 9.3 L33.6 9.3 L33.6 33.0 C33.6 34.5 32.5 35.4 31.0 35.4 L9.0 35.4 C7.5 35.4 6.4 34.5 6.4 33.0 Z"
            fill="#b0007a"
            stroke="#7d0057"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />

          {/* Iconic pale lavender/lilac curved side wings (hourglass motif) */}
          <path
            d="M6.8 9.7 L10.2 9.7 C14.6 15.8 14.9 25.0 10.8 34.9 L6.8 34.9 Z"
            fill="#dca1d6"
          />
          <path
            d="M7.0 11.4 L8.4 11.4 C11.4 17.0 11.6 25.0 8.5 34.2 L7.0 34.2 Z"
            fill="#edd0eb"
            opacity="0.65"
          />
          <path
            d="M33.2 9.7 L29.8 9.7 C25.4 15.8 25.1 25.0 29.2 34.9 L33.2 34.9 Z"
            fill="#dca1d6"
          />
          <path
            d="M33.0 11.4 L31.6 11.4 C28.6 17.0 28.4 25.0 31.5 34.2 L33.0 34.2 Z"
            fill="#edd0eb"
            opacity="0.65"
          />

          {/* Deeper magenta bottom edge depth */}
          <path
            d="M6.8 32.6 L33.2 32.6 L33.2 33.2 C33.2 34.3 32.3 35.0 31.0 35.0 L9.0 35.0 C7.7 35.0 6.8 34.3 6.8 33.2 Z"
            fill="#83005c"
            opacity="0.38"
          />

          {/* Subtle top-left glossy wrap highlight */}
          <path
            d="M9.6 10.6 C10.8 13.0 11.6 16.0 11.9 19.2"
            fill="none"
            stroke="#ffffff"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.35"
          />

          {/* Classic white serif LYCIA wordmark */}
          <text
            x="20"
            y="16.4"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="6.4"
            fontWeight="700"
            fontFamily="Georgia, 'Times New Roman', serif"
            letterSpacing="0.2"
          >
            LYCIA
          </text>
          <text
            x="20"
            y="20.0"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="3.5"
            fontWeight="600"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="0.1"
          >
            Comfort
          </text>
          <text
            x="20"
            y="24.0"
            textAnchor="middle"
            fill="#fdf2f8"
            fontSize="3.2"
            fontWeight="500"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          >
            giorno
          </text>

          {/* Bottom-left circular delicate-filter badge */}
          <circle cx="12.2" cy="30.2" r="2.75" fill="#f8fafc" stroke="#86198f" strokeWidth="0.45" />
          <path d="M11.2 32.1 C11.4 30.2 12.2 29.0 13.1 29.2 C13.5 29.3 13.8 30.3 13.6 32.0" fill="none" stroke="#1e3a8a" strokeWidth="0.45" />
          <path d="M12.3 31.3 L12.3 28.6 M11.7 29.3 L12.3 28.5 L12.9 29.3" fill="none" stroke="#0284c7" strokeWidth="0.6" strokeLinecap="round" strokeLinejoin="round" />

          {/* "14" circle + 4 absorbency droplets (3 filled, 1 outline) */}
          <circle cx="18.2" cy="29.0" r="1.85" fill="none" stroke="#ffffff" strokeWidth="0.5" />
          <text
            x="18.2"
            y="29.95"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="2.35"
            fontWeight="700"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          >
            14
          </text>
          <line x1="20.5" y1="28.3" x2="27.2" y2="28.3" stroke="#ffffff" strokeWidth="0.4" opacity="0.8" />
          <circle cx="21.2" cy="30.0" r="0.55" fill="#ffffff" />
          <circle cx="22.7" cy="30.0" r="0.55" fill="#ffffff" />
          <circle cx="24.2" cy="30.0" r="0.55" fill="#ffffff" />
          <circle cx="25.7" cy="30.0" r="0.5" fill="none" stroke="#ffffff" strokeWidth="0.45" />

          {/* Tiny curved white winged pad illustration on lower right */}
          <path d="M26.2 32.6 L28.4 31.8 L28.9 33.4 L26.9 33.9 Z" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.3" strokeLinejoin="round" />
          <path
            d="M23.8 32.5 C25.6 32.1 27.6 30.8 29.2 30.1 C29.8 30.6 29.6 31.6 28.2 32.6 C26.8 33.5 25.0 33.8 23.6 33.1 Z"
            fill="#ffffff"
            stroke="#475569"
            strokeWidth="0.35"
            strokeLinejoin="round"
          />
          <path d="M25.0 32.6 C26.4 32.2 27.7 31.5 28.6 30.8" fill="none" stroke="#0ea5e9" strokeWidth="0.4" strokeLinecap="round" opacity="0.7" />
        </>
      );

    case 'malizia_bath_foam':
      return (
        <>
          {/* Two-tone flip-top cap: golden dome + glossy dark collar */}
          <path
            d="M16.2 3.3 C16.2 2.5 17.6 2.1 20.0 2.1 C22.4 2.1 23.8 2.5 23.8 3.3 L23.8 4.4 L16.2 4.4 Z"
            fill="#eab829"
            stroke="#9a6b0d"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
          <rect x="16.1" y="4.1" width="7.8" height="2.7" rx="0.35" fill="#1e1714" stroke="#0c0a09" strokeWidth="0.45" />
          {/* Tiny gold thumb notch on left of cap + glossy reflection */}
          <path d="M16.1 4.4 L17.6 4.4 L17.4 5.4 L16.1 5.1 Z" fill="#facc15" opacity="0.92" />
          <line x1="17.8" y1="3.1" x2="22.1" y2="3.1" stroke="#fef08a" strokeWidth="0.6" strokeLinecap="round" opacity="0.75" />
          <rect x="20.4" y="4.3" width="1.1" height="2.2" fill="#57534e" opacity="0.5" />

          {/* Main golden-amber Malizia bottle silhouette */}
          <path
            d="M16.1 6.7 L23.9 6.7 L24.2 10.6 C24.4 12.1 26.8 12.9 27.6 15.6 C28.5 18.8 28.4 28.2 27.4 33.4 C27.0 35.4 26.2 36.8 24.4 37.0 L15.6 37.0 C13.8 36.8 13.0 35.4 12.6 33.4 C11.6 28.2 11.5 18.8 12.4 15.6 C13.2 12.9 15.6 12.1 15.8 10.6 Z"
            fill="#d49615"
            stroke="#8a5a0a"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />

          {/* Soft golden vertical sheen on left shoulder & center neck */}
          <path
            d="M15.8 12.6 C13.8 14.0 13.0 15.8 12.8 18.6"
            fill="none"
            stroke="#fde047"
            strokeWidth="1.0"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Neck "1L" dark oval badge + tiny vanilla flower */}
          <circle cx="18.6" cy="9.1" r="1.55" fill="#231f20" />
          <text
            x="18.6"
            y="9.85"
            textAnchor="middle"
            fill="#f8fafc"
            fontSize="1.95"
            fontWeight="700"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          >
            1L
          </text>
          <circle cx="21.5" cy="9.4" r="1.15" fill="#fef08a" />
          <circle cx="21.5" cy="9.4" r="0.35" fill="#7c2d12" />
          <line x1="17.8" y1="11.5" x2="22.2" y2="11.5" stroke="#262626" strokeWidth="0.55" strokeLinecap="round" opacity="0.75" />

          {/* Iconic black curved side panels framing the pouring golden cream funnel */}
          <path
            d="M12.1 20.6 C14.6 23.0 18.0 24.4 19.6 27.6 C20.2 28.8 20.1 30.8 19.4 33.4 L12.8 33.4 C11.9 29.2 11.8 24.2 12.1 20.6 Z"
            fill="#171717"
          />
          <path
            d="M27.9 20.2 C25.2 23.0 22.8 25.0 22.1 28.4 C21.8 29.8 21.8 31.4 22.2 33.4 L27.2 33.4 C28.1 29.0 28.2 23.8 27.9 20.2 Z"
            fill="#171717"
          />
          {/* Subtle vertical glossy highlights on black side panels */}
          <path d="M12.6 22.0 C12.4 25.4 12.5 29.0 13.0 32.0" fill="none" stroke="#52525b" strokeWidth="0.75" strokeLinecap="round" opacity="0.5" />
          <path d="M27.3 21.8 C27.5 25.2 27.4 28.8 26.9 31.8" fill="none" stroke="#52525b" strokeWidth="0.75" strokeLinecap="round" opacity="0.5" />

          {/* Rich golden pouring swirl highlight down the center */}
          <path
            d="M19.4 22.8 C20.4 25.0 21.0 28.0 20.6 32.4"
            fill="none"
            stroke="#facc15"
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Bold dark "Malizia" wordmark & "BAGNO SCHIUMA" bar */}
          <text
            x="20"
            y="18.2"
            textAnchor="middle"
            fill="#1f2937"
            fontSize="5.1"
            fontWeight="700"
            fontFamily="Georgia, 'Times New Roman', serif"
            letterSpacing="-0.25"
          >
            Malizia
          </text>
          <text
            x="20"
            y="20.4"
            textAnchor="middle"
            fill="#1f2937"
            fontSize="1.65"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="0.05"
          >
            BAGNO SCHIUMA
          </text>

          {/* Left panel golden text hint ("argan e vaniglia") */}
          <line x1="13.2" y1="26.4" x2="17.2" y2="26.4" stroke="#facc15" strokeWidth="0.65" strokeLinecap="round" />
          <line x1="13.8" y1="27.8" x2="17.8" y2="27.8" stroke="#facc15" strokeWidth="0.5" strokeLinecap="round" opacity="0.9" />

          {/* Right panel mini Italian flag ("Made in Italy") */}
          <rect x="23.5" y="26.2" width="0.9" height="0.75" fill="#16a34a" />
          <rect x="24.4" y="26.2" width="0.9" height="0.75" fill="#ffffff" />
          <rect x="25.3" y="26.2" width="0.9" height="0.75" fill="#dc2626" />

          {/* Creamy golden splash band across the lower bottle */}
          <path
            d="M12.6 32.0 C15.2 31.2 18.6 31.6 20.6 32.4 C22.8 31.4 25.4 31.2 27.4 32.2 L26.9 35.0 C26.4 36.2 25.6 36.8 24.4 36.9 L15.6 36.9 C14.4 36.8 13.6 36.2 13.1 35.0 Z"
            fill="#eab308"
          />

          {/* Left creamy-yellow 5-petal vanilla blossom */}
          <path d="M16.1 31.2 L17.3 33.4 L19.4 32.6 L17.9 34.4 L19.0 36.2 L16.6 35.1 L15.4 36.6 L15.2 34.5 L13.1 34.0 L15.3 33.2 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.3" strokeLinejoin="round" />
          <circle cx="16.4" cy="34.0" r="0.75" fill="#9a3412" />

          {/* Dark glossy brown argan nuts + halved nut showing cream kernel */}
          <ellipse cx="25.4" cy="31.5" rx="2.0" ry="1.2" transform="rotate(-48 25.4 31.5)" fill="#5c2d16" />
          <ellipse cx="24.0" cy="33.8" rx="2.5" ry="1.5" transform="rotate(14 24.0 33.8)" fill="#6f361a" />
          <path d="M22.8 33.2 C23.8 32.9 24.8 33.1 25.6 33.5" fill="none" stroke="#c28b69" strokeWidth="0.45" strokeLinecap="round" opacity="0.75" />
          <ellipse cx="22.1" cy="35.3" rx="2.1" ry="1.45" fill="#5c2d16" />
          <ellipse cx="22.0" cy="35.3" rx="1.45" ry="0.95" fill="#f3e5c0" />

          {/* Subtle frosted base line */}
          <line x1="15.2" y1="36.8" x2="24.8" y2="36.8" stroke="#fef9c3" strokeWidth="0.55" strokeLinecap="round" opacity="0.75" />
        </>
      );

    case 'coccolino_softener':
      return (
        <>
          {/* Stepped frosted white cap */}
          <path
            d="M17.4 3.2 C17.4 2.6 18.4 2.3 20.0 2.3 C21.6 2.3 22.6 2.6 22.6 3.2 L22.9 5.2 L17.1 5.2 Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <path
            d="M16.7 5.1 L23.3 5.1 L23.6 7.4 L16.4 7.4 Z"
            fill="#f1f5f9"
            stroke="#cbd5e1"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <line x1="17.3" y1="6.2" x2="22.7" y2="6.2" stroke="#e2e8f0" strokeWidth="0.6" />

          {/* Blush-pink rounded jug body with transparent oval handle cutout */}
          <path
            fillRule="evenodd"
            d="M16.3 7.3 L23.7 7.3 C27.8 8.8 30.8 13.0 31.1 19.6 C31.4 25.8 31.1 32.0 29.8 35.4 C29.2 36.7 25.4 37.4 20.0 37.4 C14.6 37.4 10.9 36.7 10.3 35.4 C8.9 32.0 8.7 25.6 9.1 19.4 C9.5 12.8 12.4 8.8 16.3 7.3 Z M26.1 16.0 C27.4 15.9 28.5 17.6 28.5 20.2 C28.5 22.8 27.4 24.4 26.1 24.3 C24.9 24.2 24.0 22.6 24.0 20.2 C24.0 17.7 24.9 16.1 26.1 16.0 Z"
            fill="#fad4dc"
            stroke="#e4a4b4"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          {/* Softer milky-pink top shoulder glow */}
          <path
            d="M16.5 7.9 C13.2 9.4 11.2 12.2 10.5 16.0"
            fill="none"
            stroke="#fff1f2"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.85"
          />
          {/* Soft recessed handle crease shadow */}
          <path
            d="M24.2 14.5 C22.5 16.4 22.1 21.8 23.8 24.8"
            fill="none"
            stroke="#eaa3b4"
            strokeWidth="0.85"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Curved front label (sky blue top + pink meadow + lush flower bottom) */}
          <path
            d="M11.1 18.8 C12.4 13.8 16.6 11.5 22.2 12.0 C23.2 12.2 23.8 13.6 23.5 15.8 C22.4 18.4 22.2 23.2 24.2 26.4 C25.4 28.0 26.5 29.0 26.8 31.2 C26.6 33.4 25.0 34.4 20.0 34.6 C14.6 34.8 11.8 33.6 11.2 31.2 C10.6 27.6 10.5 22.6 11.1 18.8 Z"
            fill="#fbcfe8"
          />
          {/* Bright sky-blue upper sky arc */}
          <path
            d="M11.8 17.6 C13.2 13.4 17.0 11.6 22.1 12.1 C23.0 12.3 23.6 13.5 23.3 15.5 L22.5 17.8 L11.5 18.2 Z"
            fill="#38bdf8"
          />
          <path
            d="M14.2 12.8 C16.8 11.8 19.8 11.7 22.0 12.2 C22.8 12.5 23.2 13.4 22.8 14.5 L15.0 15.2 Z"
            fill="#0284c7"
            opacity="0.32"
          />
          {/* Two floating magenta rose petals in the sky */}
          <path d="M19.0 13.8 C19.8 13.0 21.1 13.3 21.4 14.1 C20.6 14.6 19.5 14.7 19.0 13.8 Z" fill="#ec4899" />
          <path d="M21.4 16.0 C21.9 15.5 22.7 15.6 22.9 16.2 C22.4 16.6 21.8 16.6 21.4 16.0 Z" fill="#f472b6" />

          {/* Adorable golden Coccolino teddy bear peeking above the white badge */}
          <circle cx="13.6" cy="15.8" r="1.45" fill="#de9c52" />
          <circle cx="13.6" cy="15.8" r="0.85" fill="#b77432" />
          <circle cx="18.6" cy="16.2" r="1.4" fill="#de9c52" />
          <circle cx="18.6" cy="16.2" r="0.8" fill="#b77432" />
          {/* Little waving bear paw on right */}
          <circle cx="21.4" cy="20.4" r="1.45" fill="#de9c52" />
          <circle cx="21.4" cy="20.4" r="0.8" fill="#f3d2a4" />
          {/* Bear head */}
          <ellipse cx="16.1" cy="18.0" rx="2.9" ry="2.6" fill="#e5a65c" />
          {/* Pale cream muzzle */}
          <ellipse cx="16.1" cy="18.8" rx="1.35" ry="1.05" fill="#f8e1be" />
          {/* Cute tiny eyes, dark nose & smile */}
          <circle cx="15.1" cy="17.5" r="0.38" fill="#291709" />
          <circle cx="17.1" cy="17.6" r="0.38" fill="#291709" />
          <ellipse cx="16.1" cy="18.45" rx="0.48" ry="0.32" fill="#291709" />
          <path d="M15.4 19.05 Q16.1 19.55 16.8 19.05" fill="none" stroke="#7c2d12" strokeWidth="0.35" strokeLinecap="round" />

          {/* White rounded chest circle with navy "Coccolino" wordmark */}
          <ellipse cx="16.9" cy="23.9" rx="4.9" ry="3.7" fill="#ffffff" />
          <text
            x="17.0"
            y="22.8"
            textAnchor="middle"
            fill="#1e3a8a"
            fontSize="3.35"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.2"
          >
            Coccolino
          </text>
          {/* Delicate rose-pink subtitle lines ("SENSAZIONE SETA") */}
          <line x1="14.2" y1="24.5" x2="19.8" y2="24.5" stroke="#db2777" strokeWidth="0.55" strokeLinecap="round" opacity="0.72" />
          <line x1="15.3" y1="25.7" x2="18.7" y2="25.7" stroke="#db2777" strokeWidth="0.5" strokeLinecap="round" opacity="0.65" />

          {/* Lush magenta & pink peony flowers across the bottom of the label */}
          <circle cx="13.4" cy="30.2" r="2.9" fill="#db2777" />
          <circle cx="13.8" cy="29.8" r="1.9" fill="#f472b6" />
          <circle cx="19.4" cy="31.8" r="2.8" fill="#ec4899" />
          <circle cx="19.6" cy="31.4" r="1.7" fill="#f9a8d4" />
          <circle cx="23.2" cy="30.0" r="2.2" fill="#be185d" />
          <circle cx="22.8" cy="29.7" r="1.2" fill="#ec4899" />
          <circle cx="16.8" cy="29.0" r="1.25" fill="#f472b6" />
          {/* Tiny fresh green leaf accents */}
          <path d="M11.6 32.8 C12.4 32.0 13.6 32.2 13.9 33.2 Z" fill="#16a34a" opacity="0.8" />
          <path d="M23.8 33.0 C24.6 32.2 25.8 32.2 26.2 33.0 Z" fill="#16a34a" opacity="0.75" />

          {/* Compact bottom-left white pill ("40") */}
          <rect x="12.6" y="31.8" width="6.2" height="1.9" rx="0.5" fill="#ffffff" opacity="0.95" />
          <line x1="13.3" y1="32.75" x2="16.0" y2="32.75" stroke="#be185d" strokeWidth="0.4" strokeLinecap="round" opacity="0.75" />
          <text
            x="17.5"
            y="33.35"
            textAnchor="middle"
            fill="#9d174d"
            fontSize="1.65"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          >
            40
          </text>

          {/* Soft bottom rim shading */}
          <path
            d="M12.4 36.1 C16.4 36.9 23.6 36.9 27.6 36.1"
            fill="none"
            stroke="#e4a4b4"
            strokeWidth="0.85"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      );

    case 'rio_casamia':
      return (
        <>
          {/* Stepped cobalt-blue cap */}
          <path
            d="M17.8 3.0 C17.8 2.5 18.6 2.2 20.0 2.2 C21.4 2.2 22.2 2.5 22.2 3.0 L22.4 4.4 L17.6 4.4 Z"
            fill="#1e40af"
            stroke="#1e3a8a"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
          <path
            d="M17.0 4.3 L23.0 4.3 L23.2 6.5 L16.8 6.5 Z"
            fill="#1d4ed8"
            stroke="#1e3a8a"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
          <line x1="18.1" y1="3.1" x2="19.8" y2="3.1" stroke="#93c5fd" strokeWidth="0.5" strokeLinecap="round" opacity="0.8" />
          <line x1="17.8" y1="5.3" x2="22.2" y2="5.3" stroke="#60a5fa" strokeWidth="0.45" opacity="0.55" />

          {/* Tall white bottle silhouette with sculpted right waist grip indentation */}
          <path
            d="M16.7 6.5 L23.3 6.5 C26.6 7.9 28.4 10.6 28.5 13.6 C28.5 14.8 26.8 15.8 26.9 18.2 C27.0 20.2 28.5 21.8 28.5 24.4 L28.4 33.8 C28.3 35.8 27.0 37.2 24.8 37.3 L15.2 37.3 C13.0 37.2 11.7 35.8 11.6 33.8 L11.5 13.8 C11.6 10.6 13.4 7.9 16.7 6.5 Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />

          {/* Subtle shoulder shadow & embossed RIO hint */}
          <path d="M12.2 13.0 C12.4 10.4 14.0 8.2 16.7 7.1" fill="none" stroke="#ffffff" strokeWidth="1.0" strokeLinecap="round" opacity="0.9" />
          <text
            x="20"
            y="11.6"
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize="3.2"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="0.2"
          >
            RIO
          </text>

          {/* Sculpted oval grip hollow on upper-right side */}
          <ellipse cx="22.8" cy="17.2" rx="2.0" ry="2.2" fill="#edf2f7" stroke="#e2e8f0" strokeWidth="0.45" />

          {/* Main green & mint curved label */}
          <path
            d="M12.4 15.0 C12.4 14.3 13.0 13.9 14.0 13.9 C15.8 13.9 17.6 14.5 18.6 15.8 C19.8 17.8 21.8 20.6 25.2 22.0 C26.6 22.6 27.2 23.4 27.2 24.4 L27.2 33.4 C27.2 34.1 26.6 34.5 25.8 34.5 L14.2 34.5 C13.2 34.5 12.6 34.0 12.5 33.2 Z"
            fill="#dcfce7"
          />
          {/* Rich emerald-green lower & right sweeping body */}
          <path
            d="M12.5 23.4 C15.8 20.4 21.4 20.4 27.2 23.2 L27.2 33.4 C27.2 34.1 26.6 34.5 25.8 34.5 L14.2 34.5 C13.2 34.5 12.6 34.0 12.5 33.2 Z"
            fill="#059669"
          />
          <path
            d="M12.5 27.6 C16.6 26.4 22.2 26.4 27.2 27.8 L27.2 33.4 C27.2 34.1 26.6 34.5 25.8 34.5 L14.2 34.5 C13.2 34.5 12.6 34.0 12.5 33.2 Z"
            fill="#047857"
            opacity="0.5"
          />

          {/* Red top-left "Nuova Formula" tab */}
          <path
            d="M12.4 14.9 C12.4 14.2 13.0 13.9 13.9 13.9 L16.9 13.9 C17.5 13.9 18.0 14.3 18.1 14.9 L18.3 16.5 L12.4 17.8 Z"
            fill="#dc2626"
          />
          <line x1="13.2" y1="15.1" x2="16.8" y2="14.7" stroke="#ffffff" strokeWidth="0.55" strokeLinecap="round" opacity="0.92" />
          <line x1="13.2" y1="16.2" x2="17.2" y2="15.7" stroke="#ffffff" strokeWidth="0.5" strokeLinecap="round" opacity="0.88" />

          {/* Mint leaves & small white blossoms above the RIO logo */}
          <path d="M13.0 21.8 C14.0 19.6 16.0 19.2 17.4 20.6 C16.0 21.8 14.4 22.2 13.0 21.8 Z" fill="#15803d" />
          <path d="M17.2 20.4 C18.6 19.0 20.4 19.2 21.4 20.6 C19.8 21.6 18.4 21.6 17.2 20.4 Z" fill="#16a34a" />
          <circle cx="15.0" cy="21.0" r="0.95" fill="#ffffff" />
          <circle cx="18.6" cy="20.4" r="1.05" fill="#ffffff" />
          <circle cx="18.6" cy="20.4" r="0.32" fill="#f472b6" />
          <circle cx="17.1" cy="21.6" r="0.7" fill="#fce7f3" />

          {/* Iconic blue oval RIO logo */}
          <ellipse cx="19.1" cy="23.6" rx="4.4" ry="2.6" fill="#0284c7" stroke="#ffffff" strokeWidth="0.65" />
          <ellipse cx="19.1" cy="23.6" rx="3.9" ry="2.1" fill="#1d4ed8" opacity="0.4" />
          <text
            x="19.1"
            y="24.9"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="3.8"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.15"
            transform="rotate(-5 19.1 23.6)"
          >
            RIO
          </text>

          {/* Curved red CASAMIA banner with crisp white border */}
          <path
            d="M14.0 26.2 Q19.2 27.6 24.4 25.0 L24.9 27.0 Q19.4 29.8 13.7 28.1 Z"
            fill="#dc2626"
            stroke="#ffffff"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          <text
            x="19.3"
            y="27.45"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="2.2"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="0.05"
            transform="rotate(-7 19.3 27.0)"
          >
            CASAMIA
          </text>
          {/* Thin white & red sub-ribbon ("SUPER IGIENIZZANTE") */}
          <path d="M15.4 29.2 Q19.4 30.2 23.3 28.6" fill="none" stroke="#ffffff" strokeWidth="1.25" strokeLinecap="round" />
          <path d="M15.8 29.2 Q19.4 30.1 22.9 28.7" fill="none" stroke="#dc2626" strokeWidth="0.55" strokeLinecap="round" />

          {/* Tiny white sparkling stars */}
          <path d="M25.6 24.6 L25.85 25.4 L26.6 25.6 L25.85 25.8 L25.6 26.6 L25.35 25.8 L24.6 25.6 L25.35 25.4 Z" fill="#ffffff" opacity="0.92" />
          <path d="M24.6 30.0 L24.8 30.6 L25.4 30.8 L24.8 31.0 L24.6 31.6 L24.4 31.0 L23.8 30.8 L24.4 30.6 Z" fill="#ffffff" opacity="0.9" />
          <path d="M14.2 30.4 L14.35 30.9 L14.85 31.05 L14.35 31.2 L14.2 31.7 L14.05 31.2 L13.55 31.05 L14.05 30.9 Z" fill="#ffffff" opacity="0.88" />

          {/* White bottom accent bar + red "1250" pill */}
          <rect x="13.2" y="32.4" width="3.0" height="1.15" rx="0.25" fill="#dc2626" stroke="#ffffff" strokeWidth="0.3" />
          <rect x="16.8" y="32.5" width="9.5" height="0.95" rx="0.25" fill="#ffffff" opacity="0.92" />

          {/* Soft base rim shadow */}
          <path
            d="M14.0 36.2 C17.6 36.9 22.4 36.9 26.0 36.2"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="0.85"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      );

    case 'svelto_refill':
      return (
        <>
          {/* White angled spout & ribbed cap on upper-left */}
          <g transform="rotate(-38 8.0 4.6)">
            <rect x="6.5" y="4.9" width="3.0" height="1.5" rx="0.25" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="0.35" />
            <rect x="6.2" y="2.5" width="3.6" height="2.6" rx="0.45" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.4" />
            <line x1="7.0" y1="2.8" x2="7.0" y2="4.8" stroke="#e2e8f0" strokeWidth="0.35" />
            <line x1="8.0" y1="2.8" x2="8.0" y2="4.8" stroke="#e2e8f0" strokeWidth="0.35" />
            <line x1="9.0" y1="2.8" x2="9.0" y2="4.8" stroke="#e2e8f0" strokeWidth="0.35" />
          </g>

          {/* Main stand-up green pouch silhouette with transparent right handle cutout */}
          <path
            fillRule="evenodd"
            d="M12.2 3.1 C18.5 2.5 26.8 2.6 32.0 3.0 C33.1 3.1 33.9 4.2 33.8 5.6 L33.1 11.4 C32.9 13.0 31.8 14.2 31.7 15.8 C31.6 18.8 32.6 24.4 33.0 31.8 C33.1 34.4 32.5 36.2 31.2 36.6 C26.6 37.5 14.2 37.6 9.6 36.7 C8.2 36.4 7.7 34.8 7.6 32.6 L6.8 16.4 C6.6 13.2 5.4 10.6 5.6 8.2 C5.8 6.8 7.2 5.8 8.8 4.9 L10.7 3.8 C11.1 3.4 11.6 3.2 12.2 3.1 Z M28.0 4.9 C28.8 4.4 30.2 4.6 30.4 5.7 L29.7 10.7 C29.5 11.7 28.1 12.0 27.3 11.2 C26.7 10.6 27.0 6.1 28.0 4.9 Z"
            fill="#15803d"
            stroke="#065f1f"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />

          {/* Bright emerald inner front panel */}
          <path
            d="M7.6 12.6 C10.6 8.0 18.2 4.4 25.4 4.2 C26.0 7.4 26.2 10.6 27.0 12.6 C28.4 13.6 30.4 13.6 31.0 16.2 L32.2 32.6 C32.3 34.6 31.6 35.8 30.4 36.1 C25.6 36.9 14.4 37.0 10.0 36.1 C8.9 35.8 8.5 34.6 8.4 32.8 Z"
            fill="#16a34a"
            opacity="0.55"
          />

          {/* Deeper green lower pouch shading for volume */}
          <path
            d="M8.4 27.8 C14.6 30.8 24.4 30.6 31.8 27.4 L32.4 33.4 C32.4 35.0 31.6 36.0 30.4 36.3 C25.4 37.1 14.6 37.2 10.0 36.3 C8.8 36.0 8.3 34.8 8.3 33.0 Z"
            fill="#047857"
            opacity="0.62"
          />

          {/* Clean yellow-green upper-left shoulder (no '2L formato risparmio' text) */}
          <path
            d="M6.2 8.2 C6.4 6.8 7.8 5.8 9.2 4.9 L12.0 3.3 C16.6 2.9 21.8 3.0 24.2 3.8 C21.8 7.4 15.8 11.4 7.6 15.2 C6.8 12.4 6.0 10.0 6.2 8.2 Z"
            fill="#d9e91b"
          />
          <path
            d="M7.0 9.0 C8.2 7.0 11.6 4.8 15.8 3.6 C18.2 3.4 20.6 3.5 22.6 4.0 C19.4 6.8 13.8 10.2 7.8 13.0 Z"
            fill="#bef264"
            opacity="0.65"
          />
          {/* Soft pouch seam folds near the spout */}
          <line x1="7.2" y1="6.8" x2="10.2" y2="9.2" stroke="#a3c40d" strokeWidth="0.45" strokeLinecap="round" opacity="0.65" />
          <line x1="8.2" y1="5.8" x2="11.2" y2="8.0" stroke="#a3c40d" strokeWidth="0.4" strokeLinecap="round" opacity="0.55" />
          {/* Thin red decorative accent curve along shoulder border */}
          <path
            d="M7.6 16.0 C10.4 11.4 16.4 7.4 23.0 5.4"
            fill="none"
            stroke="#dc2626"
            strokeWidth="0.55"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Soft radiant white-lime burst behind the central lime slice */}
          <path
            d="M11.6 11.2 L16.2 4.8 L18.4 5.2 L14.8 12.4 Z"
            fill="#ffffff"
            opacity="0.48"
          />
          <path
            d="M18.6 10.0 L23.2 4.0 L25.0 4.8 L21.0 11.2 Z"
            fill="#ffffff"
            opacity="0.42"
          />
          <path
            d="M23.0 12.6 L25.8 8.2 L26.2 11.6 L24.2 14.4 Z"
            fill="#ffffff"
            opacity="0.34"
          />

          {/* Right edge glossy highlight & dark green seam fold */}
          <path d="M31.6 15.2 C31.5 19.6 32.3 25.2 32.5 31.8" fill="none" stroke="#4ade80" strokeWidth="0.65" strokeLinecap="round" opacity="0.38" />
          <path d="M26.2 4.0 C25.6 6.8 25.6 10.2 26.8 12.4" fill="none" stroke="#064e3b" strokeWidth="0.55" strokeLinecap="round" opacity="0.45" />

          {/* Tilted hero lime/lemon cross-section slice */}
          <g transform="rotate(-17 18.4 16.6)">
            {/* Soft luminous aura */}
            <ellipse cx="18.4" cy="16.6" rx="10.8" ry="8.1" fill="#ecfccb" opacity="0.52" />
            {/* Dark green rind visible at lower curve */}
            <ellipse cx="18.4" cy="17.2" rx="9.7" ry="7.2" fill="#15803d" />
            {/* Crisp white pith */}
            <ellipse cx="18.4" cy="16.4" rx="9.6" ry="7.1" fill="#f8fafc" />
            {/* Bright citrus interior */}
            <ellipse cx="18.4" cy="16.3" rx="8.4" ry="6.0" fill="#65a30d" />
            {/* Citrus juice segments */}
            <path d="M18.4 16.3 L18.4 10.7 A8.0 5.6 0 0 1 24.4 12.6 Z" fill="#bef264" />
            <path d="M18.4 16.3 L24.6 13.0 A8.0 5.6 0 0 1 25.8 18.0 Z" fill="#a3e635" />
            <path d="M18.4 16.3 L25.4 18.5 A8.0 5.6 0 0 1 19.8 21.9 Z" fill="#84cc16" />
            <path d="M18.4 16.3 L19.2 22.0 A8.0 5.6 0 0 1 12.2 19.6 Z" fill="#a3e635" />
            <path d="M18.4 16.3 L11.8 19.1 A8.0 5.6 0 0 1 12.2 13.2 Z" fill="#84cc16" />
            <path d="M18.4 16.3 L12.6 12.8 A8.0 5.6 0 0 1 18.0 10.7 Z" fill="#bef264" />
            {/* Crisp white segment membrane spokes */}
            <line x1="18.4" y1="10.5" x2="18.4" y2="22.1" stroke="#f8fafc" strokeWidth="0.65" opacity="0.92" />
            <line x1="10.5" y1="16.3" x2="26.3" y2="16.3" stroke="#f8fafc" strokeWidth="0.55" opacity="0.88" />
            <line x1="12.2" y1="12.6" x2="24.6" y2="20.0" stroke="#f8fafc" strokeWidth="0.55" opacity="0.86" />
            <line x1="12.4" y1="20.1" x2="24.4" y2="12.5" stroke="#f8fafc" strokeWidth="0.55" opacity="0.86" />
            {/* Specular juice droplets on slice */}
            <ellipse cx="16.2" cy="19.6" rx="0.45" ry="0.7" fill="#ecfccb" opacity="0.92" />
            <ellipse cx="20.9" cy="19.2" rx="0.42" ry="0.65" fill="#ecfccb" opacity="0.9" />
          </g>

          {/* Curved yellow banner under lime slice ("con VERO succo di limone") */}
          <path
            d="M9.6 22.8 Q19.2 26.2 27.6 17.6 L26.9 19.6 Q19.4 28.0 9.4 24.4 Z"
            fill="#fde047"
          />
          <path
            d="M11.6 23.6 Q18.8 25.4 25.2 20.4"
            fill="none"
            stroke="#14532d"
            strokeWidth="0.55"
            strokeLinecap="round"
            opacity="0.78"
          />

          {/* Bold dark-green tilted Svelto wordmark */}
          <g transform="rotate(-19 18.2 16.4)">
            <text
              x="18.2"
              y="18.9"
              textAnchor="middle"
              fill="#052e16"
              stroke="#f0fdf4"
              strokeWidth="0.75"
              paintOrder="stroke"
              fontSize="8.3"
              fontWeight="900"
              fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
              letterSpacing="-0.35"
            >
              Svelto
            </text>
          </g>

          {/* Floating sparkling lime juice droplet on right */}
          <circle cx="28.3" cy="17.8" r="2.2" fill="#fef08a" opacity="0.42" />
          <path
            d="M27.3 16.2 C28.2 16.6 29.2 17.2 29.3 18.1 C29.4 18.9 28.6 19.3 27.8 18.9 C27.2 18.5 27.0 17.4 27.3 16.2 Z"
            fill="#a3e635"
            stroke="#3f6212"
            strokeWidth="0.35"
          />
          <circle cx="28.2" cy="17.8" r="0.45" fill="#ffffff" opacity="0.92" />

          {/* Small yellow serrated badge on lower right */}
          <circle cx="30.2" cy="22.8" r="2.1" fill="#fde047" stroke="#eab308" strokeWidth="0.35" strokeDasharray="0.9 0.55" />
          <line x1="29.3" y1="22.2" x2="31.1" y2="22.2" stroke="#14532d" strokeWidth="0.45" strokeLinecap="round" opacity="0.8" />
          <line x1="29.1" y1="23.0" x2="31.3" y2="23.0" stroke="#14532d" strokeWidth="0.35" strokeLinecap="round" opacity="0.65" />
          <line x1="29.4" y1="23.7" x2="30.9" y2="23.7" stroke="#14532d" strokeWidth="0.32" strokeLinecap="round" opacity="0.58" />

          {/* White plate & gleaming crystal wine glass on lower right */}
          <ellipse cx="25.6" cy="29.2" rx="4.9" ry="4.7" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.45" />
          <ellipse cx="25.6" cy="29.2" rx="3.4" ry="3.2" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.4" />
          <g transform="rotate(9 26.2 28.4)">
            {/* Glass bowl */}
            <path
              d="M24.2 24.6 L27.6 24.6 L27.5 27.6 C27.4 29.0 26.6 29.8 25.9 29.8 C25.2 29.8 24.4 29.0 24.3 27.6 Z"
              fill="#f1f5f9"
              fillOpacity="0.62"
              stroke="#64748b"
              strokeWidth="0.42"
              strokeLinejoin="round"
            />
            <path d="M24.9 25.4 L24.9 27.8" fill="none" stroke="#ffffff" strokeWidth="0.55" strokeLinecap="round" opacity="0.9" />
            {/* Stem & foot */}
            <line x1="25.9" y1="29.8" x2="25.9" y2="33.0" stroke="#64748b" strokeWidth="0.45" />
            <ellipse cx="25.9" cy="33.1" rx="1.6" ry="0.42" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.32" />
          </g>

          {/* Iconic red curved Lemon-100 / EcoRicarica banner */}
          <path
            d="M9.6 23.0 C12.8 26.6 18.8 27.4 23.6 25.2 L22.9 31.8 C18.0 33.2 12.2 31.8 10.2 27.8 Z"
            fill="#dc2626"
            stroke="#ffffff"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
          <text
            x="16.6"
            y="28.95"
            textAnchor="middle"
            fill="#fde047"
            fontSize="2.2"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.08"
            transform="rotate(4 16.6 28.95)"
          >
            Lemon-100
          </text>
          <text
            x="16.4"
            y="31.05"
            textAnchor="middle"
            fill="#fef08a"
            fontSize="1.65"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.05"
            transform="rotate(4 16.4 31.05)"
          >
            EcoRicarica
          </text>

          {/* Small fresh lime slice & wedges along bottom */}
          <g transform="translate(14.0 34.0)">
            <ellipse cx="0" cy="0.35" rx="2.7" ry="1.35" fill="#15803d" />
            <ellipse cx="0" cy="0" rx="2.6" ry="1.25" fill="#f8fafc" />
            <ellipse cx="0" cy="0" rx="2.1" ry="0.92" fill="#84cc16" />
            <line x1="-1.9" y1="0" x2="1.9" y2="0" stroke="#f8fafc" strokeWidth="0.28" />
            <line x1="0" y1="-0.85" x2="0" y2="0.85" stroke="#f8fafc" strokeWidth="0.28" />
          </g>
          {/* Center tiny lime wedge */}
          <path d="M19.0 35.1 L22.0 33.4 C22.5 34.2 22.1 35.3 20.8 35.7 C19.9 35.9 19.3 35.6 19.0 35.1 Z" fill="#16a34a" />
          <path d="M19.3 34.9 L21.7 33.5 C21.9 34.1 21.5 34.8 20.6 35.1 Z" fill="#bef264" />
          {/* Right tiny lime wedge */}
          <path d="M24.2 33.9 L26.0 35.2 C25.4 35.8 24.4 35.8 23.9 35.1 Z" fill="#16a34a" />
          <path d="M24.4 34.2 L25.6 35.0 C25.2 35.3 24.6 35.3 24.3 34.9 Z" fill="#a3e635" />

          {/* Crisp white cleaning sparkles */}
          <path d="M25.6 23.4 L25.9 24.3 L26.8 24.6 L25.9 24.9 L25.6 25.8 L25.3 24.9 L24.4 24.6 L25.3 24.3 Z" fill="#ffffff" opacity="0.95" />
          <path d="M22.2 31.8 L22.45 32.5 L23.15 32.7 L22.45 32.9 L22.2 33.6 L21.95 32.9 L21.25 32.7 L21.95 32.5 Z" fill="#ffffff" opacity="0.92" />
          <path d="M10.4 22.4 L10.58 22.9 L11.08 23.08 L10.58 23.25 L10.4 23.75 L10.22 23.25 L9.72 23.08 L10.22 22.9 Z" fill="#ffffff" opacity="0.88" />

          {/* Subtle bottom gusset crease line */}
          <path
            d="M11.6 36.1 C16.6 36.7 23.8 36.7 28.8 36.1"
            fill="none"
            stroke="#064e3b"
            strokeWidth="0.65"
            strokeLinecap="round"
            opacity="0.45"
          />
        </>
      );

    case 'heliocare_spray':
      return (
        <>
          {/* Glossy black trigger spray head pointing left */}
          {/* Angled curved trigger lever */}
          <path
            d="M14.2 7.2 L12.8 7.2 C11.8 9.2 10.6 11.4 9.2 13.6 L10.6 14.0 C12.0 12.0 13.2 9.8 14.2 7.2 Z"
            fill="#171717"
          />
          {/* Small trigger lock nub under nozzle */}
          <path d="M13.6 7.5 C14.6 7.5 15.2 8.2 15.0 9.0 L13.4 8.6 Z" fill="#27272a" />
          {/* Main black domed trigger shroud & nozzle */}
          <path
            d="M12.2 3.3 L12.6 3.3 L22.0 2.6 C24.8 2.6 26.8 4.4 27.6 6.8 L24.6 7.8 L24.2 11.8 L17.6 11.8 L17.4 7.6 L12.2 7.4 Z"
            fill="#171717"
          />
          {/* Nozzle face tip */}
          <rect x="11.6" y="3.5" width="1.1" height="3.6" rx="0.25" fill="#27272a" />
          {/* Glossy reflections on black trigger housing */}
          <path d="M14.4 3.7 C17.8 3.2 21.8 3.0 24.4 4.0" fill="none" stroke="#52525b" strokeWidth="0.7" strokeLinecap="round" opacity="0.75" />
          <path d="M19.8 5.2 C20.4 4.2 22.0 4.2 22.6 5.4 L22.5 10.4" fill="none" stroke="#3f3f46" strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />
          <line x1="17.8" y1="11.2" x2="24.0" y2="11.2" stroke="#52525b" strokeWidth="0.45" opacity="0.55" />

          {/* Smooth matte-white asymmetrical rounded bottle */}
          <path
            d="M17.4 11.8 L24.2 11.8 C27.8 14.6 30.2 19.6 30.3 25.6 C30.4 30.8 29.6 34.4 28.4 36.2 C27.8 36.9 26.6 37.2 20.6 37.2 C14.6 37.2 13.4 36.9 12.8 36.2 C11.4 33.4 11.0 28.8 11.8 23.6 C12.6 18.8 15.8 16.4 17.8 14.0 Z"
            fill="#fafafa"
            stroke="#cbd5e1"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          {/* Subtle left shoulder soft light sheen */}
          <path
            d="M17.8 14.8 C14.6 18.0 12.8 21.6 12.5 26.4"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.95"
          />

          {/* Tiny cantabria labs circular mark */}
          <circle cx="21.0" cy="14.5" r="0.9" fill="none" stroke="#52525b" strokeWidth="0.45" />
          <circle cx="21.0" cy="14.5" r="0.32" fill="#52525b" />
          <line x1="18.2" y1="16.2" x2="23.8" y2="16.2" stroke="#94a3b8" strokeWidth="0.45" strokeLinecap="round" />

          {/* Crisp tall dark "HELIOCARE" wordmark */}
          <text
            x="21.0"
            y="19.8"
            textAnchor="middle"
            fill="#171717"
            fontSize="3.1"
            fontWeight="700"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.08"
          >
            HELIOCARE
          </text>

          {/* Signature warm mustard-gold "360°" bar */}
          <rect x="16.0" y="20.6" width="10.0" height="2.6" rx="0.3" fill="#d99a14" />
          <text
            x="21.0"
            y="22.7"
            textAnchor="middle"
            fill="#171717"
            fontSize="2.25"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="0.05"
          >
            360°
          </text>

          {/* "Fluid Spray" gold accent line + grey descriptor lines */}
          <line x1="17.0" y1="24.8" x2="24.8" y2="24.8" stroke="#d99a14" strokeWidth="0.7" strokeLinecap="round" />
          <line x1="17.0" y1="26.2" x2="23.0" y2="26.2" stroke="#94a3b8" strokeWidth="0.45" strokeLinecap="round" />
          <line x1="17.0" y1="27.3" x2="24.2" y2="27.3" stroke="#eab308" strokeWidth="0.4" strokeLinecap="round" opacity="0.85" />

          {/* Iconic circular mustard-gold SPF 50 badge (lower left) */}
          <circle cx="16.6" cy="31.5" r="2.75" fill="none" stroke="#d99a14" strokeWidth="0.45" />
          <circle cx="16.6" cy="31.5" r="2.1" fill="#eab308" />
          <text
            x="16.6"
            y="32.35"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="2.2"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          >
            50
          </text>

          {/* Right-side compact UV/PA spec lines */}
          <line x1="23.2" y1="29.6" x2="27.2" y2="29.6" stroke="#64748b" strokeWidth="0.4" strokeLinecap="round" />
          <line x1="23.8" y1="30.8" x2="27.2" y2="30.8" stroke="#d99a14" strokeWidth="0.5" strokeLinecap="round" />
          <line x1="23.8" y1="31.9" x2="27.2" y2="31.9" stroke="#d99a14" strokeWidth="0.5" strokeLinecap="round" />
          <line x1="24.4" y1="33.1" x2="27.2" y2="33.1" stroke="#64748b" strokeWidth="0.4" strokeLinecap="round" />

          {/* Bottom "Fernblock+" subtle mark & base rim */}
          <line x1="18.2" y1="35.1" x2="23.8" y2="35.1" stroke="#52525b" strokeWidth="0.5" strokeLinecap="round" opacity="0.7" />
          <path
            d="M14.2 36.2 C18.0 36.9 23.2 36.9 27.0 36.2"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="0.8"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      );

    case 'dishwasher_salt':
      return (
        <>
          {/* 3D top flap of the blue box */}
          <path
            d="M7.6 5.2 L29.6 3.8 L33.6 5.0 L11.4 6.6 Z"
            fill="#3b82f6"
            stroke="#1e3a8a"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
          <path d="M13.5 5.4 L25.0 4.6" stroke="#eff6ff" strokeWidth="0.8" opacity="0.7" strokeLinecap="round" />

          {/* Deep navy-blue left spine */}
          <path
            d="M7.6 5.2 L11.4 6.6 L11.4 36.2 L7.6 34.4 Z"
            fill="#0b2875"
            stroke="#081c54"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
          {/* Tiny vertical orange-red Dexal hint on spine */}
          <rect x="8.8" y="10.4" width="1.6" height="4.8" rx="0.2" fill="#ea580c" stroke="#ffffff" strokeWidth="0.25" />
          <line x1="8.7" y1="18.2" x2="10.3" y2="18.8" stroke="#93c5fd" strokeWidth="0.35" opacity="0.65" />
          <line x1="8.7" y1="20.0" x2="10.3" y2="20.6" stroke="#93c5fd" strokeWidth="0.35" opacity="0.55" />
          <line x1="8.7" y1="21.8" x2="10.3" y2="22.4" stroke="#93c5fd" strokeWidth="0.35" opacity="0.5" />

          {/* Vivid blue front face */}
          <path
            d="M11.4 6.6 L33.6 5.0 L33.6 34.4 L11.4 36.2 Z"
            fill="#1565c0"
            stroke="#0b3a82"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />
          {/* Brighter upper-left azure sheen */}
          <path
            d="M11.6 6.8 L33.2 5.3 L33.2 14.0 C26.0 11.2 18.0 11.2 11.6 13.4 Z"
            fill="#2b8be6"
            opacity="0.65"
          />
          {/* Deeper blue lower curved band */}
          <path
            d="M11.6 25.0 C18.2 28.0 26.2 27.6 33.2 24.4 L33.2 27.2 C26.2 30.2 18.2 30.4 11.6 27.8 Z"
            fill="#0d3b9c"
          />

          {/* Curved white/ice-blue banner across upper front */}
          <path
            d="M11.6 12.2 C18.4 14.2 26.2 13.6 33.2 10.6 L33.2 16.0 C26.2 18.6 18.4 18.8 11.6 16.6 Z"
            fill="#eef6ff"
          />

          {/* Bold dark royal-blue "SALE" text */}
          <text
            x="21.8"
            y="14.3"
            textAnchor="middle"
            fill="#0d3b9c"
            fontSize="5.4"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.15"
            transform="rotate(-3 21.8 13.6)"
          >
            SALE
          </text>
          {/* Thin dark blue subtitle line ("PER LAVASTOVIGLIE") */}
          <line x1="16.4" y1="16.2" x2="27.2" y2="15.6" stroke="#0d3b9c" strokeWidth="0.7" strokeLinecap="round" opacity="0.88" />

          {/* Coarse white/ice-blue salt crystals mound on right */}
          <g fill="#f0f9ff" stroke="#bae6fd" strokeWidth="0.28">
            <circle cx="29.0" cy="12.2" r="1.05" />
            <circle cx="30.6" cy="11.6" r="1.2" />
            <circle cx="31.9" cy="12.3" r="0.95" />
            <circle cx="29.9" cy="13.2" r="1.0" fill="#dbeafe" />
            <circle cx="31.4" cy="13.2" r="1.05" fill="#ffffff" />
            <circle cx="28.3" cy="13.3" r="0.85" fill="#e0f2fe" />
          </g>

          {/* Floating sparkling bubbles on the left */}
          <circle cx="14.4" cy="9.2" r="1.1" fill="#93c5fd" opacity="0.65" />
          <circle cx="14.1" cy="8.9" r="0.35" fill="#ffffff" />
          <circle cx="14.8" cy="19.6" r="1.35" fill="#93c5fd" stroke="#e0f2fe" strokeWidth="0.3" opacity="0.72" />
          <circle cx="16.6" cy="23.2" r="1.05" fill="#93c5fd" opacity="0.65" />
          <circle cx="13.4" cy="23.0" r="0.75" fill="#e0f2fe" opacity="0.7" />
          <circle cx="15.2" cy="26.0" r="0.6" fill="#ffffff" opacity="0.8" />

          {/* Bold orange-red "Dexal" wordmark with crisp white halo */}
          <text
            x="21.8"
            y="22.8"
            textAnchor="middle"
            fill="#ffffff"
            stroke="#ffffff"
            strokeWidth="1.4"
            strokeLinejoin="round"
            fontSize="5.0"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.25"
            transform="rotate(-3 21.8 22.0)"
          >
            Dexal
          </text>
          <text
            x="21.8"
            y="22.8"
            textAnchor="middle"
            fill="#ea580c"
            fontSize="5.0"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.25"
            transform="rotate(-3 21.8 22.0)"
          >
            Dexal
          </text>

          {/* Sparkling translucent wine glass on lower right */}
          <line x1="27.8" y1="30.2" x2="28.3" y2="34.9" stroke="#e0f2fe" strokeWidth="1.0" strokeLinecap="round" opacity="0.9" />
          <path
            d="M23.8 23.0 L30.2 21.2 C31.4 25.0 30.8 29.2 27.9 30.1 C25.0 30.8 23.2 27.6 23.8 23.0 Z"
            fill="#93c5fd"
            fillOpacity="0.4"
            stroke="#e0f2fe"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <path d="M24.6 24.4 C24.5 26.8 25.2 28.6 26.6 29.2" fill="none" stroke="#ffffff" strokeWidth="0.55" strokeLinecap="round" opacity="0.75" />
          {/* Big bright sparkle star on glass rim */}
          <path d="M30.0 21.4 L30.4 22.7 L31.7 23.0 L30.4 23.3 L30.0 24.6 L29.6 23.3 L28.3 23.0 L29.6 22.7 Z" fill="#ffffff" />

          {/* Flowing white wave ribbons + bottom-left tagline lines */}
          <path d="M11.8 32.0 C18.0 30.4 25.2 31.8 32.8 29.2" fill="none" stroke="#bfdbfe" strokeWidth="0.55" opacity="0.65" />
          <path d="M11.8 34.0 C18.4 32.4 25.8 33.4 33.0 31.0" fill="none" stroke="#93c5fd" strokeWidth="0.5" opacity="0.6" />
          <line x1="13.2" y1="30.6" x2="19.6" y2="30.3" stroke="#ffffff" strokeWidth="0.75" strokeLinecap="round" opacity="0.92" />
          <line x1="13.2" y1="32.1" x2="18.2" y2="31.9" stroke="#e0f2fe" strokeWidth="0.55" strokeLinecap="round" opacity="0.85" />
          <line x1="13.2" y1="33.4" x2="17.2" y2="33.2" stroke="#e0f2fe" strokeWidth="0.55" strokeLinecap="round" opacity="0.8" />

          {/* Tiny "1kg" label at bottom right */}
          <text
            x="30.8"
            y="33.6"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="1.95"
            fontWeight="700"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          >
            1kg
          </text>
        </>
      );

    case 'viakal':
      return (
        <>
          {/* White trigger nozzle & angled lever pointing left */}
          <path
            d="M15.8 5.3 L14.8 5.3 C14.1 6.7 13.4 8.0 12.6 9.3 L13.7 9.6 C14.6 8.3 15.2 6.8 15.8 5.3 Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="0.5"
            strokeLinejoin="round"
          />
          <rect x="13.2" y="2.8" width="1.4" height="2.4" rx="0.25" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.45" />
          {/* Two-tone cobalt-blue rear trigger housing & collar */}
          <path
            d="M15.0 3.0 L24.6 3.2 C25.2 3.4 25.0 4.2 23.4 5.2 L23.0 8.5 L18.4 8.5 L18.2 5.4 L15.2 5.2 Z"
            fill="#1e3a8a"
            stroke="#172554"
            strokeWidth="0.5"
            strokeLinejoin="round"
          />
          {/* Glossy white top cap crown over blue trigger */}
          <path
            d="M14.3 2.5 C17.6 1.8 21.8 2.0 24.7 3.1 L24.2 3.8 C21.2 3.4 17.8 3.6 14.5 4.8 L14.3 2.5 Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
          {/* Glossy highlight on blue collar */}
          <path d="M19.2 5.4 L19.4 7.9" stroke="#60a5fa" strokeWidth="0.6" strokeLinecap="round" opacity="0.65" />

          {/* Tall sleek asymmetrical white Viakal bottle */}
          <path
            d="M18.4 8.5 L23.0 8.5 C24.6 11.4 25.6 13.8 26.8 15.6 L26.9 33.4 C26.8 35.8 26.0 37.2 24.2 37.3 L15.0 37.3 C13.4 37.2 12.6 35.8 12.5 33.4 L12.4 19.6 C12.4 17.8 13.6 16.4 15.8 15.0 C17.4 14.0 18.2 11.8 18.4 8.5 Z"
            fill="#fafafa"
            stroke="#cbd5e1"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          {/* Subtle left shoulder sheen */}
          <path d="M18.0 12.8 C17.2 15.0 15.0 16.4 13.2 18.6" fill="none" stroke="#ffffff" strokeWidth="1.0" strokeLinecap="round" opacity="0.95" />

          {/* Front curved bathroom-tile & sky-blue label */}
          <path
            d="M13.3 19.6 C16.0 17.4 20.6 16.2 25.4 16.4 L25.5 32.8 C25.4 34.4 24.0 35.2 19.5 35.2 C15.2 35.2 13.6 34.4 13.4 32.8 Z"
            fill="#e0f2fe"
          />
          {/* Bright sky-blue tile wash upper left & sides */}
          <path
            d="M13.3 19.6 C15.4 18.0 18.2 17.0 21.0 16.6 L21.0 23.8 L13.3 23.8 Z"
            fill="#0284c7"
            opacity="0.72"
          />
          <path d="M13.3 24.0 L25.4 24.0 L25.4 27.6 L13.3 27.6 Z" fill="#38bdf8" opacity="0.35" />

          {/* Deep crimson top-right "NUOVO" wedge */}
          <path
            d="M17.2 17.6 C20.0 16.5 22.8 16.1 25.4 16.4 L25.4 21.2 L17.2 17.6 Z"
            fill="#991b1b"
          />
          <line x1="20.4" y1="17.8" x2="24.5" y2="17.8" stroke="#ffffff" strokeWidth="0.65" strokeLinecap="round" opacity="0.92" />
          <line x1="21.0" y1="19.0" x2="24.4" y2="19.0" stroke="#fecaca" strokeWidth="0.45" strokeLinecap="round" opacity="0.85" />

          {/* Gleaming chrome showerhead illustration */}
          <path d="M15.4 23.4 L16.3 20.8" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
          <ellipse cx="18.2" cy="20.6" rx="2.4" ry="1.25" transform="rotate(-28 18.2 20.6)" fill="#cbd5e1" stroke="#475569" strokeWidth="0.4" />
          <ellipse cx="18.5" cy="21.0" rx="1.75" ry="0.75" transform="rotate(-28 18.5 21.0)" fill="#f8fafc" />
          {/* Tiny sparkle on upper left */}
          <path d="M14.8 18.6 L15.05 19.3 L15.7 19.5 L15.05 19.7 L14.8 20.4 L14.55 19.7 L13.9 19.5 L14.55 19.3 Z" fill="#ffffff" />

          {/* Iconic metallic-framed royal-blue VIAKAL shield */}
          <path
            d="M14.6 24.4 L24.2 24.4 L24.2 29.4 C22.0 30.8 19.4 31.4 19.4 31.4 C19.4 31.4 16.8 30.8 14.6 29.4 Z"
            fill="#1e3a8a"
            stroke="#cbd5e1"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          {/* Crimson top & bottom shield accent stripes */}
          <rect x="14.9" y="24.2" width="9.0" height="0.65" fill="#dc2626" />
          <path
            d="M14.6 28.6 Q19.4 30.8 24.2 28.6 L24.2 29.6 Q19.4 31.8 14.6 29.6 Z"
            fill="#f8fafc"
            stroke="#b91c1c"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
          {/* Bold tall white "VIAKAL" wordmark */}
          <text
            x="19.4"
            y="28.15"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="3.45"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.25"
          >
            VIAKAL
          </text>

          {/* Subtle white sink/bidet hints on lower tile section */}
          <path d="M13.5 31.2 L18.2 31.2 L17.6 32.8 L14.1 32.8 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.3" strokeLinejoin="round" />
          <path d="M20.2 31.4 L24.8 31.4 L24.4 33.1 L20.6 33.1 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.3" strokeLinejoin="round" />

          {/* Deep royal-blue "CLASSICO" bottom bar */}
          <path
            d="M13.5 33.2 L25.4 33.2 C25.2 34.4 23.6 35.1 19.5 35.1 C15.4 35.1 13.7 34.4 13.5 33.2 Z"
            fill="#1d4ed8"
          />
          <line x1="16.4" y1="34.2" x2="22.6" y2="34.2" stroke="#ffffff" strokeWidth="0.65" strokeLinecap="round" opacity="0.95" />

          {/* Soft base rim */}
          <path d="M14.4 36.3 C17.6 36.9 21.8 36.9 24.8 36.3" fill="none" stroke="#cbd5e1" strokeWidth="0.75" strokeLinecap="round" opacity="0.65" />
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

    case 'blueberry':
      return (
        <>
          <path d="M16 11 C19.5 7.5 24 7.5 25.5 10.5 C22.5 12 19 12 16 11 Z" fill="#16a34a" />
          <circle cx="15" cy="21" r="7.5" fill="#1d4ed8" />
          <circle cx="25.5" cy="20.5" r="7.2" fill="#2563eb" />
          <circle cx="20" cy="26.8" r="7.8" fill="#1e40af" />
          <circle cx="19.5" cy="24.2" r="2.1" fill="#1e3a8a" />
          <path d="M17.5 23.2 L20 22 L22 23.5" stroke="#60a5fa" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          <circle cx="12.5" cy="18.5" r="1.4" fill="#93c5fd" />
          <circle cx="23.5" cy="18" r="1.3" fill="#93c5fd" />
        </>
      );

    case 'mango':
      return (
        <>
          <path d="M23.5 9.5 C25 6.5 28.5 5.8 30 7.8 C27.8 9.8 25.5 10.2 23.5 9.5 Z" fill="#16a34a" />
          <path d="M22.5 9.5 C15 9.5 10 15.5 10 22.5 C10 28.8 14 33.5 20.5 33.5 C25.5 33.5 29 30.2 30 26.5 C31.2 22 29.5 17 28 13.5 C27 11 25 9.5 22.5 9.5 Z" fill="#f59e0b" />
          <path d="M12.5 15 C16.5 10.5 23 10.5 26 14.5 C23 18 16.5 19.5 12.5 15 Z" fill="#ef4444" opacity="0.72" />
          <path d="M13.5 21 C13 24 14 27 16.2 29" stroke="#fef08a" strokeWidth="1.9" strokeLinecap="round" fill="none" />
        </>
      );

    case 'coconut':
      return (
        <>
          <circle cx="20" cy="20.5" r="12" fill="#78350f" />
          <circle cx="20" cy="20.5" r="9.8" fill="#ffffff" />
          <circle cx="20" cy="20.5" r="6.8" fill="#f1f5f9" />
          <path d="M12.5 13 C15 10.5 25 10.5 27.5 13" stroke="#92400e" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          <circle cx="15" cy="28" r="1" fill="#451a03" />
          <circle cx="25" cy="27.5" r="1" fill="#451a03" />
        </>
      );

    case 'pomegranate':
      return (
        <>
          <path d="M16.5 11.5 L15.5 7 L18.5 9 L20 6.5 L21.5 9 L24.5 7 L23.5 11.5 Z" fill="#be123c" />
          <circle cx="20" cy="22.5" r="11.2" fill="#e11d48" />
          <circle cx="23.5" cy="24.5" r="5.5" fill="#9f1239" />
          <circle cx="22" cy="23.5" r="1.3" fill="#fda4af" />
          <circle cx="25" cy="23.2" r="1.3" fill="#fecdd3" />
          <circle cx="23.5" cy="26.2" r="1.3" fill="#fda4af" />
          <path d="M13 18 C12 20.5 12 23.5 13 25.5" stroke="#fda4af" strokeWidth="1.9" strokeLinecap="round" fill="none" />
        </>
      );

    case 'fig':
      return (
        <>
          <path d="M16.5 8 C13.5 12.5 9 16.5 9 23.5 C9 29.5 13.5 33.5 19.5 33.5 C25.5 33.5 29.5 29.5 29.5 23.5 C29.5 16.5 24 12.5 21 8 Z" fill="#6b21a8" />
          <path d="M17.2 14 C15.5 17 13 20 13 24 C13 27.8 15.8 30.5 19.5 30.5 C23.2 30.5 26 27.8 26 24 C26 20 23.5 17 21.8 14 Z" fill="#fb7185" />
          <circle cx="17.5" cy="23.5" r="1" fill="#fde047" />
          <circle cx="21" cy="24.5" r="1" fill="#fde047" />
          <circle cx="19.5" cy="27" r="1" fill="#fde047" />
        </>
      );

    case 'herbs_rosemary':
      return (
        <>
          {/* Rosmarino: woody stems packed with slender spiky pine-needle leaves */}
          {/* Woody central & side stems */}
          <path
            d="M15.5 33.5 L22.5 8.5 M18.2 24.5 L10.2 14.5 M20.0 20.5 L29.2 14.2"
            stroke="#78350f"
            strokeWidth="1.9"
            strokeLinecap="round"
            fill="none"
          />
          {/* Left-side pine needles along main sprig */}
          <path
            d="M16.5 29.0 L11.0 24.2 M17.6 25.0 L12.0 19.6 M18.8 20.8 L13.4 15.2 M20.0 16.6 L15.2 11.2 M21.2 12.6 L17.6 8.2"
            stroke="#15803d"
            strokeWidth="1.85"
            strokeLinecap="round"
            fill="none"
          />
          {/* Right-side pine needles along main sprig */}
          <path
            d="M17.0 29.2 L23.4 25.8 M18.2 25.2 L24.6 21.8 M19.4 21.0 L25.8 17.6 M20.6 16.8 L26.8 13.6 M21.6 12.8 L26.6 9.6"
            stroke="#16a34a"
            strokeWidth="1.85"
            strokeLinecap="round"
            fill="none"
          />
          {/* Needles on left side-branch */}
          <path
            d="M14.8 20.2 L9.5 18.8 M12.8 17.6 L8.6 15.2 M11.6 16.2 L12.2 11.2 M13.8 19.0 L14.6 13.8"
            stroke="#22c55e"
            strokeWidth="1.55"
            strokeLinecap="round"
            fill="none"
          />
          {/* Needles on right side-branch */}
          <path
            d="M23.5 18.2 L28.4 19.4 M26.2 16.2 L31.2 16.8 M24.8 17.2 L26.4 12.0 M27.4 15.4 L29.8 11.2"
            stroke="#22c55e"
            strokeWidth="1.55"
            strokeLinecap="round"
            fill="none"
          />
          {/* Top tip needles */}
          <path
            d="M22.5 8.5 L20.2 5.6 M22.5 8.5 L24.8 5.8"
            stroke="#4ade80"
            strokeWidth="1.65"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    case 'herbs_sage':
      return (
        <>
          {/* Salvia: broad, elongated silvery-sage velvety leaves with pale midrib */}
          {/* Stems */}
          <path
            d="M20 34 L20 22 M20 29 L14 23 M20 27 L26 22"
            stroke="#6b7280"
            strokeWidth="1.7"
            strokeLinecap="round"
            fill="none"
          />
          {/* Back-left silvery sage leaf */}
          <g transform="rotate(-34 12.5 19.5)">
            <ellipse cx="12.5" cy="19.5" rx="4.2" ry="8.8" fill="#84a98c" stroke="#52796f" strokeWidth="0.9" />
            <path d="M12.5 11.8 L12.5 26.8" stroke="#d8e2dc" strokeWidth="1.0" strokeLinecap="round" />
            <path d="M12.5 16.2 L10.2 14.4 M12.5 19.8 L14.8 17.8 M12.5 22.8 L10.2 21.0" stroke="#cad2c5" strokeWidth="0.7" strokeLinecap="round" />
          </g>
          {/* Back-right silvery sage leaf */}
          <g transform="rotate(34 27.5 19.5)">
            <ellipse cx="27.5" cy="19.5" rx="4.2" ry="8.8" fill="#95b89d" stroke="#52796f" strokeWidth="0.9" />
            <path d="M27.5 11.8 L27.5 26.8" stroke="#e2ece9" strokeWidth="1.0" strokeLinecap="round" />
            <path d="M27.5 16.2 L29.8 14.4 M27.5 19.8 L25.2 17.8 M27.5 22.8 L29.8 21.0" stroke="#d8e2dc" strokeWidth="0.7" strokeLinecap="round" />
          </g>
          {/* Center hero velvety sage leaf */}
          <ellipse cx="20" cy="16.5" rx="4.8" ry="10.2" fill="#a3c4a8" stroke="#52796f" strokeWidth="1.0" />
          <path d="M20 7.6 L20 25.4" stroke="#f0f4f1" strokeWidth="1.15" strokeLinecap="round" />
          <path
            d="M20 12.2 L17.2 10.2 M20 15.8 L22.8 13.8 M20 19.2 L17.2 17.2 M20 22.4 L22.6 20.6"
            stroke="#e2ece9"
            strokeWidth="0.8"
            strokeLinecap="round"
          />
        </>
      );

    case 'herbs_basil':
      return (
        <>
          {/* Basilico: glossy cupped bright-emerald spoon-shaped basil leaves */}
          <path d="M20 34 L20 21 M20 28.5 L14 23.5 M20 27.5 L26 23" stroke="#15803d" strokeWidth="2.0" strokeLinecap="round" fill="none" />
          {/* Left cupped basil leaf */}
          <g transform="rotate(-38 12.8 20.2)">
            <path
              d="M12.8 12.4 C17.0 14.0 18.8 19.2 17.2 24.0 C15.8 27.2 14.0 28.0 12.8 28.0 C11.6 28.0 9.8 27.2 8.4 24.0 C6.8 19.2 8.6 14.0 12.8 12.4 Z"
              fill="#16a34a"
              stroke="#14532d"
              strokeWidth="0.9"
            />
            <path d="M12.8 14.5 L12.8 26.8" stroke="#86efac" strokeWidth="1.0" strokeLinecap="round" />
          </g>
          {/* Right cupped basil leaf */}
          <g transform="rotate(38 27.2 20.2)">
            <path
              d="M27.2 12.4 C31.4 14.0 33.2 19.2 31.6 24.0 C30.2 27.2 28.4 28.0 27.2 28.0 C26.0 28.0 24.2 27.2 22.8 24.0 C21.2 19.2 23.0 14.0 27.2 12.4 Z"
              fill="#22c55e"
              stroke="#15803d"
              strokeWidth="0.9"
            />
            <path d="M27.2 14.5 L27.2 26.8" stroke="#bbf7d0" strokeWidth="1.0" strokeLinecap="round" />
          </g>
          {/* Center hero glossy cupped basil leaf */}
          <path
            d="M20 7.2 C25.2 9.4 27.2 15.8 25.0 21.4 C23.4 24.8 21.4 25.8 20 25.8 C18.6 25.8 16.6 24.8 15.0 21.4 C12.8 15.8 14.8 9.4 20 7.2 Z"
            fill="#22c55e"
            stroke="#15803d"
            strokeWidth="1.0"
          />
          {/* Glossy cupped highlight & central midrib */}
          <path d="M17.2 11.2 C16.0 14.2 16.2 18.2 17.5 21.4" stroke="#86efac" strokeWidth="1.35" strokeLinecap="round" fill="none" opacity="0.65" />
          <path d="M20 9.6 L20 24.4 M20 14.5 L17.2 13.0 M20 18.2 L22.8 16.8" stroke="#bbf7d0" strokeWidth="1.05" strokeLinecap="round" fill="none" />
        </>
      );

    case 'herbs_parsley':
      return (
        <>
          {/* Prezzemolo / Coriandolo: slender stalks fanning into jagged 3-lobed flat-leaf parsley clusters */}
          {/* Slender green stalks */}
          <path
            d="M20 34 L20 17 M20 28 L12.5 18.5 M20 26 L27.5 18"
            stroke="#15803d"
            strokeWidth="1.75"
            strokeLinecap="round"
            fill="none"
          />
          {/* Left 3-lobed parsley leaf cluster */}
          <path
            d="M12.5 19.5 C9.0 19.2 7.2 16.8 8.4 14.5 C9.4 14.8 10.2 15.4 10.6 15.8 C9.8 13.5 10.8 11.0 12.8 11.2 C14.6 11.4 15.2 13.6 14.4 15.6 C15.2 14.8 16.2 14.4 17.0 14.8 C17.8 17.2 15.8 19.5 12.5 19.5 Z"
            fill="#16a34a"
            stroke="#14532d"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          {/* Right 3-lobed parsley leaf cluster */}
          <path
            d="M27.5 19.2 C24.2 19.2 22.2 17.0 23.0 14.6 C23.8 14.2 24.8 14.6 25.6 15.4 C24.8 13.4 25.4 11.2 27.2 11.0 C29.2 10.8 30.2 13.2 29.4 15.6 C29.8 15.2 30.6 14.6 31.6 14.4 C32.8 16.6 31.0 19.0 27.5 19.2 Z"
            fill="#22c55e"
            stroke="#15803d"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          {/* Top center lush 3-lobed parsley cluster */}
          <path
            d="M20 18.2 C16.0 17.8 14.0 15.0 15.4 12.4 C16.6 12.8 17.4 13.6 17.8 14.2 C16.8 11.4 18.0 8.2 20.0 8.2 C22.0 8.2 23.2 11.4 22.2 14.2 C22.6 13.6 23.4 12.8 24.6 12.4 C26.0 15.0 24.0 17.8 20 18.2 Z"
            fill="#22c55e"
            stroke="#14532d"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path d="M20 11.5 L20 17.5 M12.5 14.0 L12.5 18.5 M27.5 13.8 L27.5 18.2" stroke="#bbf7d0" strokeWidth="0.9" strokeLinecap="round" />
        </>
      );

    case 'herbs_mint':
      return (
        <>
          {/* Menta: cool teal-emerald serrated opposite-paired mint leaves with crisp mint-vein ribs */}
          <path d="M20 34 L20 12" stroke="#047857" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          {/* Left serrated mint leaf */}
          <g transform="rotate(-44 13.2 22.0)">
            <path
              d="M13.2 14.2 L15.2 16.5 L16.2 16.2 L16.0 18.6 L17.0 19.0 L15.8 21.4 L16.6 22.2 L14.8 24.8 L13.2 27.2 L11.6 24.8 L9.8 22.2 L10.6 21.4 L9.4 19.0 L10.4 18.6 L10.2 16.2 L11.2 16.5 Z"
              fill="#059669"
              stroke="#064e3b"
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
            <path d="M13.2 16.5 L13.2 25.8" stroke="#a7f3d0" strokeWidth="0.9" strokeLinecap="round" />
          </g>
          {/* Right serrated mint leaf */}
          <g transform="rotate(44 26.8 22.0)">
            <path
              d="M26.8 14.2 L28.8 16.5 L29.8 16.2 L29.6 18.6 L30.6 19.0 L29.4 21.4 L30.2 22.2 L28.4 24.8 L26.8 27.2 L25.2 24.8 L23.4 22.2 L24.2 21.4 L23.0 19.0 L24.0 18.6 L23.8 16.2 L24.8 16.5 Z"
              fill="#10b981"
              stroke="#065f46"
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
            <path d="M26.8 16.5 L26.8 25.8" stroke="#a7f3d0" strokeWidth="0.9" strokeLinecap="round" />
          </g>
          {/* Top pair of crisp serrated mint leaves */}
          <path
            d="M20 7.2 L22.2 10.0 L23.4 9.8 L23.2 12.6 L24.2 13.2 L22.8 16.2 L23.6 17.0 L21.6 19.8 L20 21.8 L18.4 19.8 L16.4 17.0 L17.2 16.2 L15.8 13.2 L16.8 12.6 L16.6 9.8 L17.8 10.0 Z"
            fill="#10b981"
            stroke="#064e3b"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path d="M20 9.6 L20 20.6 M20 13.2 L17.8 11.8 M20 16.4 L22.2 15.0" stroke="#d1fae5" strokeWidth="0.95" strokeLinecap="round" />
        </>
      );

    case 'herbs_thyme':
      return (
        <>
          {/* Timo / Origano / Maggiorana: delicate branching woody twigs dotted with tiny oval micro-leaves */}
          <path
            d="M17.5 33.5 L20.5 9.0 M18.6 25.0 L11.5 13.5 M19.5 21.0 L28.5 12.5"
            stroke="#78350f"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />
          {/* Tiny paired oval leaves along left twig */}
          <ellipse cx="10.2" cy="12.2" rx="1.6" ry="2.2" transform="rotate(-35 10.2 12.2)" fill="#65a30d" />
          <ellipse cx="13.8" cy="14.2" rx="1.6" ry="2.2" transform="rotate(15 13.8 14.2)" fill="#84cc16" />
          <ellipse cx="11.4" cy="17.2" rx="1.6" ry="2.2" transform="rotate(-55 11.4 17.2)" fill="#4d7c0f" />
          <ellipse cx="15.8" cy="18.2" rx="1.6" ry="2.2" transform="rotate(10 15.8 18.2)" fill="#65a30d" />
          <ellipse cx="14.0" cy="21.5" rx="1.6" ry="2.2" transform="rotate(-45 14.0 21.5)" fill="#84cc16" />
          {/* Tiny paired oval leaves along center sprig */}
          <ellipse cx="20.6" cy="8.2" rx="1.7" ry="2.4" fill="#84cc16" />
          <ellipse cx="17.8" cy="11.2" rx="1.7" ry="2.3" transform="rotate(-35 17.8 11.2)" fill="#4d7c0f" />
          <ellipse cx="22.8" cy="11.4" rx="1.7" ry="2.3" transform="rotate(35 22.8 11.4)" fill="#65a30d" />
          <ellipse cx="17.4" cy="15.6" rx="1.7" ry="2.3" transform="rotate(-35 17.4 15.6)" fill="#65a30d" />
          <ellipse cx="22.4" cy="15.8" rx="1.7" ry="2.3" transform="rotate(35 22.4 15.8)" fill="#84cc16" />
          <ellipse cx="16.4" cy="24.2" rx="1.6" ry="2.2" transform="rotate(-40 16.4 24.2)" fill="#4d7c0f" />
          <ellipse cx="21.6" cy="24.6" rx="1.6" ry="2.2" transform="rotate(40 21.6 24.6)" fill="#65a30d" />
          {/* Tiny paired oval leaves along right twig */}
          <ellipse cx="29.4" cy="11.4" rx="1.6" ry="2.2" transform="rotate(35 29.4 11.4)" fill="#84cc16" />
          <ellipse cx="25.6" cy="12.8" rx="1.6" ry="2.2" transform="rotate(-15 25.6 12.8)" fill="#4d7c0f" />
          <ellipse cx="28.2" cy="16.2" rx="1.6" ry="2.2" transform="rotate(50 28.2 16.2)" fill="#65a30d" />
          <ellipse cx="24.2" cy="17.6" rx="1.6" ry="2.2" transform="rotate(-10 24.2 17.6)" fill="#84cc16" />
          <ellipse cx="25.8" cy="20.8" rx="1.6" ry="2.2" transform="rotate(45 25.8 20.8)" fill="#4d7c0f" />
        </>
      );

    case 'herbs_bay':
      return (
        <>
          {/* Alloro: stiff glossy dark-olive pointed laurel leaves with warm chartreuse center rib */}
          <path d="M18.5 34 L20.5 22" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          {/* Back-left dark laurel leaf */}
          <g transform="rotate(-32 13.5 19.5)">
            <path
              d="M13.5 8.5 C17.2 12.2 18.0 19.5 15.8 25.4 C15.0 27.2 14.1 28.0 13.5 28.0 C12.9 28.0 12.0 27.2 11.2 25.4 C9.0 19.5 9.8 12.2 13.5 8.5 Z"
              fill="#14532d"
              stroke="#052e16"
              strokeWidth="0.9"
            />
            <path d="M13.5 10.6 L13.5 26.8" stroke="#a3e635" strokeWidth="1.05" strokeLinecap="round" opacity="0.85" />
          </g>
          {/* Back-right dark laurel leaf */}
          <g transform="rotate(28 26.5 20.0)">
            <path
              d="M26.5 9.0 C30.2 12.7 31.0 20.0 28.8 25.9 C28.0 27.7 27.1 28.5 26.5 28.5 C25.9 28.5 25.0 27.7 24.2 25.9 C22.0 20.0 22.8 12.7 26.5 9.0 Z"
              fill="#166534"
              stroke="#052e16"
              strokeWidth="0.9"
            />
            <path d="M26.5 11.1 L26.5 27.3" stroke="#bef264" strokeWidth="1.05" strokeLinecap="round" opacity="0.85" />
          </g>
          {/* Hero upright pointed laurel leaf */}
          <path
            d="M20.2 6.8 C24.4 11.0 25.2 19.2 22.8 25.8 C21.9 27.8 20.9 28.8 20.2 28.8 C19.5 28.8 18.5 27.8 17.6 25.8 C15.2 19.2 16.0 11.0 20.2 6.8 Z"
            fill="#15803d"
            stroke="#052e16"
            strokeWidth="1.0"
          />
          <path d="M20.2 9.2 L20.2 27.5" stroke="#bef264" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M18.0 13.0 C17.3 15.8 17.3 19.0 17.8 21.8" stroke="#4ade80" strokeWidth="1.0" strokeLinecap="round" fill="none" opacity="0.5" />
        </>
      );

    case 'herbs_chives':
      return (
        <>
          {/* Erba cipollina: tall bundled hollow bright-green grass-like stalks tied with twine */}
          <path d="M15.5 33.5 L12.0 8.5" stroke="#15803d" strokeWidth="2.3" strokeLinecap="round" fill="none" />
          <path d="M17.8 33.5 L16.2 7.2" stroke="#22c55e" strokeWidth="2.3" strokeLinecap="round" fill="none" />
          <path d="M20.0 33.5 L20.0 6.8" stroke="#4ade80" strokeWidth="2.3" strokeLinecap="round" fill="none" />
          <path d="M22.2 33.5 L23.8 7.5" stroke="#16a34a" strokeWidth="2.3" strokeLinecap="round" fill="none" />
          <path d="M24.5 33.5 L28.0 9.0" stroke="#22c55e" strokeWidth="2.3" strokeLinecap="round" fill="none" />
          {/* Tiny snipped hollow tips */}
          <ellipse cx="12.0" cy="8.4" rx="1.1" ry="0.65" fill="#bbf7d0" />
          <ellipse cx="16.2" cy="7.1" rx="1.1" ry="0.65" fill="#bbf7d0" />
          <ellipse cx="20.0" cy="6.7" rx="1.1" ry="0.65" fill="#dcfce7" />
          <ellipse cx="23.8" cy="7.4" rx="1.1" ry="0.65" fill="#bbf7d0" />
          <ellipse cx="28.0" cy="8.9" rx="1.1" ry="0.65" fill="#bbf7d0" />
          {/* Twine tie band near the base */}
          <rect x="13.8" y="25.8" width="12.4" height="2.6" rx="1.3" fill="#d97706" stroke="#92400e" strokeWidth="0.6" />
        </>
      );

    case 'herbs':
      return (
        <>
          <path d="M20 33 L20 15 M20 27 L14 21 M20 23 L26 17" stroke="#15803d" strokeWidth="2.1" strokeLinecap="round" />
          <ellipse cx="20" cy="11.5" rx="4.5" ry="6" fill="#22c55e" />
          <ellipse cx="12.5" cy="19.5" rx="4.2" ry="5.5" transform="rotate(-35 12.5 19.5)" fill="#16a34a" />
          <ellipse cx="27.5" cy="16.5" rx="4.2" ry="5.5" transform="rotate(35 27.5 16.5)" fill="#4ade80" />
          <path d="M20 9 L20 14" stroke="#bbf7d0" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'celery':
      return (
        <>
          <path d="M12.5 14 L14.5 33.5 M20 12.5 L20 33.5 M27.5 14 L25.5 33.5" stroke="#84cc16" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M14.5 16 L16 32 M20 14.5 L20 32 M25.5 16 L24 32" stroke="#bef264" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="12.5" cy="11.5" r="4.2" fill="#16a34a" />
          <circle cx="20" cy="9.8" r="4.8" fill="#22c55e" />
          <circle cx="27.5" cy="11.5" r="4.2" fill="#16a34a" />
          <rect x="14.2" y="27.5" width="11.6" height="2.6" rx="1.3" fill="#ef4444" />
        </>
      );

    case 'fennel':
      return (
        <>
          <path d="M16.5 13 L13.5 7 M20 12 L20 6 M23.5 13 L26.5 7" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="20" cy="23.5" rx="10" ry="10.2" fill="#ecfccb" stroke="#84cc16" strokeWidth="1.2" />
          <path d="M20 13.5 C16 17.5 15.5 27.5 18 33.2 M20 13.5 C24 17.5 24.5 27.5 22 33.2" stroke="#bef264" strokeWidth="1.8" fill="none" />
        </>
      );

    case 'artichoke':
      return (
        <>
          <rect x="18" y="28.5" width="4" height="6" rx="1.5" fill="#4d7c0f" />
          <path d="M11 22 C11 13.5 15 8.5 20 8.5 C25 8.5 29 13.5 29 22 C29 27 25 30 20 30 C15 30 11 27 11 22 Z" fill="#15803d" />
          <path d="M14 23 L20 13 L26 23 L20 29 Z" fill="#22c55e" />
          <path d="M15.5 17 L20 10 L24.5 17 Z" fill="#84cc16" />
          <path d="M11.5 21 L17 16 M28.5 21 L23 16" stroke="#86efac" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'asparagus':
      return (
        <>
          <path d="M13 33 L14.5 12 M20 33.5 L20 9.5 M27 33 L25.5 12" stroke="#16a34a" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M13 13 L14.5 9.5 L16 13 Z M18.2 11 L20 7 L21.8 11 Z M24 13 L25.5 9.5 L27 13 Z" fill="#166534" />
          <rect x="12" y="24" width="16" height="2.6" rx="1.3" fill="#ef4444" />
        </>
      );

    case 'cucumber':
      return (
        <>
          <rect x="8.5" y="13.5" width="21" height="8.5" rx="4.2" transform="rotate(-24 19 17.7)" fill="#15803d" />
          <path d="M11.5 19.5 L25.5 13" stroke="#22c55e" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="26.5" cy="26.5" r="6" fill="#15803d" />
          <circle cx="26.5" cy="26.5" r="4.5" fill="#dcfce7" />
          <circle cx="25.2" cy="25.5" r="0.7" fill="#84cc16" />
          <circle cx="27.8" cy="25.5" r="0.7" fill="#84cc16" />
          <circle cx="26.5" cy="28" r="0.7" fill="#84cc16" />
        </>
      );

    case 'chili':
      return (
        <>
          <path d="M27.5 11.5 C28.5 8.5 31 7.5 32.5 8.5" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M26 11.5 C30 13 30 19 25 24.5 C20.5 29.5 13.5 32 8 30.5 C12.5 28 16.5 24.5 19 19.5 C21 15 22.5 10.5 26 11.5 Z" fill="#dc2626" />
          <path d="M25.5 14.5 C24 19.5 20.5 24 15.5 27.5" stroke="#fca5a5" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </>
      );

    case 'cauliflower':
      return (
        <>
          <path d="M8.5 23 C8 17 12 13 16 14 L24 14 C28 13 32 17 31.5 23 C31 29.5 26.5 33.5 20 33.5 C13.5 33.5 9 29.5 8.5 23 Z" fill="#22c55e" />
          <circle cx="15" cy="18.5" r="5.5" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
          <circle cx="25" cy="18.5" r="5.5" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
          <circle cx="20" cy="14" r="6" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1" />
          <circle cx="20" cy="22" r="5.8" fill="#f1f5f9" />
        </>
      );

    case 'corn':
      return (
        <>
          <path d="M13.5 29 C11 22 14 10 20 8 C26 10 29 22 26.5 29 Z" fill="#facc15" />
          <path d="M17 12 L17 24 M20 10 L20 24 M23 12 L23 24 M14.5 16.5 L25.5 16.5 M14.5 21 L25.5 21" stroke="#eab308" strokeWidth="1.2" />
          <path d="M10 19 C10 27 14 33.5 20 33.5 C17 28 15 23 10 19 Z" fill="#16a34a" />
          <path d="M30 19 C30 27 26 33.5 20 33.5 C23 28 25 23 30 19 Z" fill="#22c55e" />
        </>
      );

    case 'radish':
      return (
        <>
          <path d="M17 12.5 L14 7 L19.5 10.5 L21 6 L23.5 10.5 L27 7.5 L23 13 Z" fill="#16a34a" />
          <path d="M20 12 C13.5 12 9.5 16.5 9.5 22.5 C9.5 28 14 31.5 20 32.5 C26 31.5 30.5 28 30.5 22.5 C30.5 16.5 26.5 12 20 12 Z" fill="#e11d48" />
          <path d="M14.5 28.5 C16.5 31 18.5 32.5 20 33.5 C21.5 32.5 23.5 31 25.5 28.5 Z" fill="#fff1f2" />
          <path d="M13 17.5 C12.2 19.5 12.2 21.8 13.2 23.5" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'ginger':
      return (
        <>
          <path d="M9.5 24 C8 20.5 10.5 17 14 18 C14.5 13.5 19 11 22.5 14 C25.5 11.5 30.5 13.5 30 18 C32.5 20 31.5 25 27.5 25.5 C25 28.5 19.5 28 16.5 26.5 C13.5 27.5 10.8 26.5 9.5 24 Z" fill="#d97706" />
          <circle cx="27" cy="22.5" r="4.2" fill="#fde68a" stroke="#b45309" strokeWidth="1" />
          <path d="M15.5 18.5 C17 19 18 20 18.5 21.5 M22.5 16.5 C23.5 17 24.5 18 24.5 19.5" stroke="#92400e" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        </>
      );

    case 'plant_milk':
      return (
        <>
          <ellipse cx="20" cy="34.8" rx="9.8" ry="1.8" fill="#064e3b" opacity="0.16" />
          <path
            d="M10.5 14.5 L15.5 7.2 L23.5 7.2 L29.5 13.8 L29.5 32.2 C29.5 33.4 28.6 34.2 27.4 34.2 L12.6 34.2 C11.4 34.2 10.5 33.4 10.5 32.2 Z"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <path d="M23.2 14.5 L29.5 13.8 L29.5 32.2 C29.5 33.4 28.6 34.2 27.4 34.2 L23.2 34.2 Z" fill="#e2e8f0" />
          <path d="M12 16 L13.8 16 L13.8 32.5 L12 32.5 Z" fill="#ffffff" opacity="0.9" />
          <path d="M10.8 14.5 L15.6 8.2 L23.2 8.2 L23.2 14.5 Z" fill="#34d399" />
          <path d="M23.2 8.2 L29.2 13.8 L23.2 14.5 Z" fill="#059669" />
          <rect x="15" y="6.2" width="9" height="2.2" rx="1" fill="#047857" />
          <ellipse cx="19.6" cy="11.2" rx="2.6" ry="1.4" fill="#047857" />
          <rect x="17" y="9.4" width="5.2" height="1.8" rx="0.9" fill="#059669" stroke="#047857" strokeWidth="0.6" />
          <ellipse cx="19.6" cy="9.4" rx="2.4" ry="1.1" fill="#6ee7b7" />
          <rect x="11.0" y="18.2" width="12.2" height="11.2" fill="#10b981" />
          <rect x="23.2" y="18.2" width="5.8" height="11.2" fill="#047857" opacity="0.88" />
          <path d="M11.2 18.8 L23.0 18.8" stroke="#6ee7b7" strokeWidth="1.0" opacity="0.8" />
          <path d="M14.2 26.2 C14.2 22.0 17.6 20.2 20.4 20.8 C19.8 24.4 17.6 26.8 14.2 26.2 Z" fill="#ffffff" />
          <path d="M14.8 25.8 L18.4 22.2" stroke="#10b981" strokeWidth="0.9" strokeLinecap="round" />
        </>
      );

    case 'parmesan':
      return (
        <>
          <path d="M7.5 23 L26.5 10.5 C29.5 13.5 31.5 17 32.5 21 L7.5 23 Z" fill="#fef08a" />
          <path d="M7.5 23 L32.5 21 L32.5 30.5 L7.5 30.5 Z" fill="#fde047" />
          <path d="M29.5 14 L32.5 21 L32.5 30.5 L29.5 30.5 Z" fill="#d97706" />
          <circle cx="15.5" cy="26.5" r="0.9" fill="#ca8a04" />
          <circle cx="21" cy="25" r="0.9" fill="#ca8a04" />
          <circle cx="25" cy="27.5" r="0.9" fill="#ca8a04" />
        </>
      );

    case 'gorgonzola':
      return (
        <>
          <path d="M7.5 22.5 L27 10.5 C29.5 13 31.5 16.5 32.5 20.5 L7.5 22.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <path d="M7.5 22.5 L32.5 20.5 L32.5 31 L7.5 31 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
          <path d="M13 26.5 L16 24 M19.5 27.5 L22.5 24.5 M25.5 26 L28.5 28.5 M18 19 L21.5 17" stroke="#0d9488" strokeWidth="1.7" strokeLinecap="round" />
        </>
      );

    case 'tofu':
      return (
        <>
          <path d="M8 22 L20 17 L32 22 L20 27 Z" fill="#fef3c7" stroke="#e2e8f0" strokeWidth="1" />
          <path d="M8 22 L20 27 L20 33.5 L8 28.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <path d="M20 27 L32 22 L32 28.5 L20 33.5 Z" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1" />
          <circle cx="18" cy="21" r="1.4" fill="#16a34a" />
          <circle cx="22.5" cy="21.5" r="1.3" fill="#22c55e" />
        </>
      );

    case 'lasagna':
      return (
        <>
          <rect x="8.5" y="13" width="23" height="17" rx="3" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
          <rect x="10" y="16" width="20" height="3.2" fill="#dc2626" />
          <rect x="10" y="20" width="20" height="3" fill="#fef3c7" />
          <rect x="10" y="23.8" width="20" height="3.2" fill="#dc2626" />
          <path d="M12 13 C15 11.5 25 11.5 28 13" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'cookie_togo':
      return (
        <>
          {/* Togo Pavesi: black & amber-gold wrapper + standing glossy rippled chocolate sticks + snapped biscuit-core stick */}
          {/* Two standing rippled dark-chocolate Togo sticks on the left */}
          <g transform="rotate(-10 8.5 22)">
            <rect x="6.5" y="12.5" width="3.6" height="19.5" rx="1.8" fill="#45150c" stroke="#260a05" strokeWidth="0.7" />
            <path d="M7.6 14.5 L7.6 30.0 M7.2 16.5 L9.4 16.0 M7.2 20.0 L9.4 19.5 M7.2 23.5 L9.4 23.0 M7.2 27.0 L9.4 26.5" stroke="#7c2d12" strokeWidth="0.6" strokeLinecap="round" opacity="0.75" />
          </g>
          <g transform="rotate(8 13.0 19)">
            <rect x="11.2" y="8.2" width="3.6" height="20.5" rx="1.8" fill="#52190e" stroke="#260a05" strokeWidth="0.7" />
            <path d="M12.3 10.2 L12.3 26.5 M11.9 13.0 L14.1 12.5 M11.9 16.5 L14.1 16.0 M11.9 20.0 L14.1 19.5" stroke="#8c3718" strokeWidth="0.6" strokeLinecap="round" opacity="0.75" />
          </g>

          {/* Black & amber-gold Togo wrapper on the right */}
          <rect x="15.5" y="13.5" width="19.0" height="18.0" rx="2.0" fill="#181210" stroke="#0c0908" strokeWidth="0.8" />
          {/* Warm amber radial glow behind TOGO lettering */}
          <ellipse cx="25.0" cy="22.5" rx="7.6" ry="5.5" fill="#b45309" opacity="0.65" />
          <rect x="15.5" y="13.5" width="19.0" height="2.6" rx="1.0" fill="#9a4510" opacity="0.85" />
          {/* Crisp white & amber-outlined TOGO wordmark */}
          <text
            x="25.0"
            y="24.2"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="6.4"
            fontWeight="900"
            letterSpacing="0.3"
            fontFamily="var(--font-sans)"
            fill="#ffffff"
            stroke="#f59e0b"
            strokeWidth="0.55"
            paintOrder="stroke"
          >
            TOGO
          </text>
          {/* Snapped dark-chocolate Togo stick perched horizontally on upper-right showing golden biscuit interior */}
          <g transform="rotate(-6 26.5 16.8)">
            <rect x="20.5" y="15.2" width="12.5" height="3.2" rx="1.5" fill="#4b170d" stroke="#260a05" strokeWidth="0.6" />
            <ellipse cx="21.0" cy="16.8" rx="1.2" ry="1.4" fill="#fde68a" stroke="#d97706" strokeWidth="0.45" />
            <path d="M23.5 16.0 L31.2 16.0" stroke="#8c3718" strokeWidth="0.6" strokeLinecap="round" opacity="0.75" />
          </g>
        </>
      );

    case 'biscuit_stick':
      return (
        <>
          {/* Mikado: slender crisp golden biscuit sticks half-dipped in glossy chocolate */}
          <g transform="rotate(-18 20 20)">
            <rect x="12" y="6" width="4.4" height="27.5" rx="2.2" fill="#f59e0b" stroke="#b45309" strokeWidth="0.9" />
            <path d="M12 8.2 C12 6.9 13 6 14.2 6 C15.4 6 16.4 6.9 16.4 8.2 L16.4 23 L12 23 Z" fill="#3f1d0b" />
            <path d="M13.3 8.5 L13.3 19.5" stroke="#78350f" strokeWidth="1" strokeLinecap="round" />
          </g>
          <g transform="rotate(14 23 20.5)">
            <rect x="20.5" y="6.5" width="4.4" height="27.5" rx="2.2" fill="#fbbf24" stroke="#b45309" strokeWidth="0.9" />
            <path d="M20.5 8.7 C20.5 7.4 21.5 6.5 22.7 6.5 C23.9 6.5 24.9 7.4 24.9 8.7 L24.9 23.5 L20.5 23.5 Z" fill="#451a03" />
            <path d="M21.8 9 L21.8 20" stroke="#92400e" strokeWidth="1" strokeLinecap="round" />
          </g>
        </>
      );

    case 'plumcake':
      return (
        <>
          <path d="M9.5 18 C9.5 12 14 9.5 20 9.5 C26 9.5 30.5 12 30.5 18 Z" fill="#f59e0b" />
          <path d="M8.5 18 L31.5 18 L29.5 31.5 C29.3 32.8 28.2 33.5 26.8 33.5 L13.2 33.5 C11.8 33.5 10.7 32.8 10.5 31.5 Z" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" />
          <path d="M14 20 L14.5 31.5 M20 20 L20 31.5 M26 20 L25.5 31.5" stroke="#f59e0b" strokeWidth="1.2" opacity="0.6" />
          <path d="M15 12.5 C17.5 11.2 22.5 11.2 25 12.5" stroke="#fef3c7" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        </>
      );

    case 'tartlet':
      return (
        <>
          <circle cx="20" cy="20" r="13" fill="#d97706" />
          <circle cx="20" cy="20" r="10.2" fill="#f43f5e" />
          <path d="M12.5 15 L25 27.5 M15 12.5 L27.5 25 M12.5 25 L25 12.5 M15 27.5 L27.5 15" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'merendina':
      return (
        <>
          <rect x="8.5" y="12" width="23" height="17" rx="3.5" fill="#451a03" />
          <rect x="8.5" y="17.5" width="23" height="4.5" fill="#fef3c7" />
          <path d="M12 15.2 Q16 13.5 20 15.2 T28 15.2" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </>
      );

    case 'candy_bar':
      return (
        <>
          <rect x="8" y="13.5" width="24" height="13" rx="3" transform="rotate(-18 20 20)" fill="#d97706" />
          <rect x="10" y="15.5" width="20" height="9" rx="2" transform="rotate(-18 20 20)" fill="#fbbf24" />
          <path d="M12.5 20 L26.5 15.5" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
        </>
      );

    case 'candy':
      return (
        <>
          <path d="M7.5 16 L12.5 19 L7.5 24 Z M32.5 16 L27.5 19 L32.5 24 Z" fill="#fb7185" />
          <ellipse cx="20" cy="20" rx="8.5" ry="6.5" fill="#f43f5e" />
          <path d="M15.5 17 C17.5 15.5 21 15.5 23.5 17" stroke="#fecdd3" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'popcorn':
      return (
        <>
          <ellipse cx="20" cy="34.0" rx="8.6" ry="1.8" fill="#451a03" opacity="0.18" />
          {/* Overflowing buttery puffed popcorn kernels */}
          <circle cx="13.8" cy="14.2" r="3.4" fill="#fef08a" stroke="#b45309" strokeWidth="0.85" />
          <circle cx="26.2" cy="14.2" r="3.4" fill="#fde047" stroke="#b45309" strokeWidth="0.85" />
          <circle cx="17.2" cy="11.2" r="3.6" fill="#fef9c3" stroke="#b45309" strokeWidth="0.85" />
          <circle cx="23.0" cy="11.4" r="3.5" fill="#fef08a" stroke="#b45309" strokeWidth="0.85" />
          <circle cx="20.0" cy="13.8" r="3.8" fill="#ffffff" stroke="#ca8a04" strokeWidth="0.85" />
          <circle cx="18.8" cy="12.6" r="1.0" fill="#fde047" opacity="0.65" />
          {/* Striped retro cinema popcorn tub */}
          <path d="M10.8 15.8 L29.2 15.8 L26.6 33.4 L13.4 33.4 Z" fill="#ffffff" stroke="#64748b" strokeWidth="0.95" strokeLinejoin="round" />
          <path d="M14.2 16.2 L15.6 33.0 M20.0 16.2 L20.0 33.0 M25.8 16.2 L24.4 33.0" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="butt" />
          <rect x="10.2" y="15.0" width="19.6" height="2.2" rx="1.0" fill="#facc15" stroke="#b45309" strokeWidth="0.7" />
        </>
      );

    case 'grissini':
      return (
        <>
          <ellipse cx="20" cy="33.5" rx="11.2" ry="2.0" fill="#451a03" opacity="0.16" />
          {/* Crisp golden sesame breadsticks with toasted outlines & seeded specks */}
          <g transform="rotate(-14 12.6 20.4)">
            <rect x="10.4" y="8.4" width="4.4" height="23.8" rx="2.2" fill="#b45309" stroke="#78350f" strokeWidth="0.85" />
            <rect x="11.2" y="9.4" width="2.2" height="21.6" rx="1.1" fill="#f59e0b" />
          </g>
          <g transform="rotate(14 27.4 20.4)">
            <rect x="25.2" y="8.4" width="4.4" height="23.8" rx="2.2" fill="#d97706" stroke="#78350f" strokeWidth="0.85" />
            <rect x="26.0" y="9.4" width="2.2" height="21.6" rx="1.1" fill="#fbbf24" />
          </g>
          <rect x="17.8" y="7.4" width="4.6" height="25.2" rx="2.3" fill="#d97706" stroke="#78350f" strokeWidth="0.9" />
          <rect x="18.6" y="8.4" width="2.2" height="23.0" rx="1.1" fill="#fcd34d" />
          {/* Sesame seed specks */}
          <ellipse cx="19.6" cy="12.5" rx="0.7" ry="0.9" fill="#fef3c7" stroke="#92400e" strokeWidth="0.3" />
          <ellipse cx="20.6" cy="18.2" rx="0.7" ry="0.9" fill="#fef3c7" stroke="#92400e" strokeWidth="0.3" />
          <ellipse cx="19.4" cy="24.4" rx="0.7" ry="0.9" fill="#fef3c7" stroke="#92400e" strokeWidth="0.3" />
        </>
      );

    case 'taralli':
      return (
        <>
          <ellipse cx="20" cy="32.8" rx="11.5" ry="2.2" fill="#451a03" opacity="0.16" />
          {/* Back-left golden Pugliese tarallo ring */}
          <circle cx="16.2" cy="17.8" r="7.4" fill="none" stroke="#78350f" strokeWidth="5.4" />
          <circle cx="16.2" cy="17.8" r="7.4" fill="none" stroke="#d97706" strokeWidth="4.0" />
          <path d="M11.2 14.0 C13.2 11.4 16.4 10.6 19.2 11.4" stroke="#fde68a" strokeWidth="1.25" strokeLinecap="round" fill="none" opacity="0.85" />
          {/* Front-right glazed golden tarallo ring */}
          <circle cx="23.6" cy="23.4" r="7.4" fill="none" stroke="#78350f" strokeWidth="5.4" />
          <circle cx="23.6" cy="23.4" r="7.4" fill="none" stroke="#fbbf24" strokeWidth="4.0" />
          <path d="M18.6 19.6 C20.6 17.0 23.8 16.2 26.6 17.0" stroke="#fef3c7" strokeWidth="1.35" strokeLinecap="round" fill="none" opacity="0.9" />
          <circle cx="28.6" cy="24.6" r="0.55" fill="#78350f" opacity="0.65" />
        </>
      );

    case 'rice_cake': {
      const isCornCake = /\b(?:mais)\b/.test(combinedNorm);
      const outerCol = isCornCake ? '#facc15' : '#fef3c7';
      const rimStroke = isCornCake ? '#b45309' : '#b45309';
      const puffA = isCornCake ? '#fde047' : '#fde68a';
      const puffB = isCornCake ? '#f59e0b' : '#fcd34d';
      return (
        <>
          <ellipse cx="20" cy="33.4" rx="11.8" ry="2.2" fill="#451a03" opacity="0.18" />
          {/* 3D puffed rice/corn cake disc with side edge depth */}
          <ellipse cx="20" cy="21.8" rx="12.6" ry="11.8" fill="#d97706" stroke={rimStroke} strokeWidth="0.95" />
          <circle cx="20" cy="19.8" r="12.2" fill={outerCol} stroke={rimStroke} strokeWidth="0.9" />
          {/* Tactile popped grain clusters */}
          <circle cx="15.0" cy="15.2" r="2.5" fill={puffA} stroke="#d97706" strokeWidth="0.45" />
          <circle cx="22.8" cy="14.4" r="2.6" fill={puffB} stroke="#d97706" strokeWidth="0.45" />
          <circle cx="19.6" cy="20.2" r="2.7" fill={puffA} stroke="#d97706" strokeWidth="0.45" />
          <circle cx="13.8" cy="22.6" r="2.3" fill={puffB} stroke="#d97706" strokeWidth="0.45" />
          <circle cx="25.6" cy="21.4" r="2.4" fill={puffA} stroke="#d97706" strokeWidth="0.45" />
          <circle cx="19.8" cy="26.4" r="2.4" fill={puffB} stroke="#d97706" strokeWidth="0.45" />
          <circle cx="18.6" cy="18.8" r="0.8" fill="#ffffff" opacity="0.7" />
        </>
      );
    }

    case 'burger':
      return (
        <>
          <path d="M9.5 18 C9.5 11.5 14 9 20 9 C26 9 30.5 11.5 30.5 18 Z" fill="#f59e0b" />
          <circle cx="16" cy="13" r="0.8" fill="#fef3c7" />
          <circle cx="21" cy="12" r="0.8" fill="#fef3c7" />
          <circle cx="24.5" cy="14" r="0.8" fill="#fef3c7" />
          <path d="M8.5 19.5 Q12 22 16 19.5 T24 19.5 T31.5 19.5" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <rect x="8.5" y="21.5" width="23" height="4.5" rx="2.2" fill="#78350f" />
          <rect x="9.5" y="26.5" width="21" height="4.5" rx="2" fill="#d97706" />
        </>
      );

    case 'mussels':
      return (
        <>
          <path d="M9 21 C8.5 13 13.5 9 19 10.5 C23 11.8 25 16 23.5 22 C22 28 16.5 31 12 29 C9.8 28 9.2 24.5 9 21 Z" fill="#1e293b" />
          <path d="M16.5 21.5 C18 14 23 11 28 13 C32 14.5 33 20 30.5 25.5 C28 30.5 22.5 32.5 18.5 29.5 C16.2 27.8 16 24.5 16.5 21.5 Z" fill="#334155" />
          <ellipse cx="24.5" cy="21.5" rx="4.2" ry="5.5" transform="rotate(20 24.5 21.5)" fill="#fb923c" />
        </>
      );

    case 'octopus':
      return (
        <>
          <circle cx="20" cy="15.5" r="7.8" fill="#f43f5e" />
          <path d="M13 21.5 C11 26 9 29.5 10.5 32 M16.5 22.5 C16 27.5 15 31.5 16.5 33.5 M23.5 22.5 C24 27.5 25 31.5 23.5 33.5 M27 21.5 C29 26 31 29.5 29.5 32" stroke="#e11d48" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <circle cx="17" cy="16" r="1.4" fill="#ffffff" />
          <circle cx="23" cy="16" r="1.4" fill="#ffffff" />
          <circle cx="17" cy="16" r="0.7" fill="#0f172a" />
          <circle cx="23" cy="16" r="0.7" fill="#0f172a" />
        </>
      );

    case 'swordfish':
      return (
        <>
          {/* Streamlined swordfish with long pointed bill, tall dorsal fin & forked tail */}
          <path d="M13.5 18.2 L2.5 19.6 L13.5 21 Z" fill="#475569" />
          <path d="M16.5 14.5 C17.4 8.2 20.6 7.2 22.2 9.6 C21.2 12 20.8 13.6 21.4 15.2 Z" fill="#0369a1" />
          <path d="M30 19.5 L37.2 13 L34.4 19.5 L37.2 26 Z" fill="#0369a1" />
          <path d="M11.5 19.5 C15 13.8 23.8 13.5 31 19.2 C27 24.8 17 25.4 11.5 19.5 Z" fill="#0284c7" />
          <path d="M12.2 19.8 C17.5 19.5 24.8 19.4 30.6 19.2 C26.6 24.4 17 25 12.2 19.8 Z" fill="#e0f2fe" />
          <circle cx="15.2" cy="18.2" r="1.4" fill="#0f172a" />
          <circle cx="14.8" cy="17.8" r="0.5" fill="#ffffff" />
          <path d="M19.5 21.5 L23.5 24 L21.2 20.8 Z" fill="#38bdf8" />
        </>
      );

    case 'salmon_fillet':
      return (
        <>
          <path d="M8.5 24 C8.5 14.5 15 10 23.5 11.5 C29 12.5 32 16.5 31.5 22 C31 27.5 25.5 31.5 17 31.5 C11.5 31.5 8.5 28 8.5 24 Z" fill="#fb7185" stroke="#e11d48" strokeWidth="1.2" />
          <path d="M11 22 C15 18 22 17 28 19 M12.5 26 C16.5 22.5 23 22 28.5 24" stroke="#ffe4e6" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'soy_sauce':
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="8.4" ry="1.8" fill="#090d16" opacity="0.22" />
          {/* Iconic flared crimson dispenser cap */}
          <path d="M16.2 6.2 L23.8 6.2 L23.0 10.6 L17.0 10.6 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.85" strokeLinejoin="round" />
          <rect x="16.4" y="10.2" width="7.2" height="1.8" rx="0.6" fill="#facc15" stroke="#854d0e" strokeWidth="0.6" />
          {/* Sculpted dark soy glass dispenser carafe */}
          <path
            d="M17.0 11.8 L23.0 11.8 L24.0 15.0 L27.4 20.0 L27.4 32.4 C27.4 33.8 26.2 34.6 24.6 34.6 L15.4 34.6 C13.8 34.6 12.6 33.8 12.6 32.4 L12.6 20.0 L16.0 15.0 Z"
            fill="#0f172a"
            stroke="#020617"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M17.8 12.6 L22.2 12.6 L23.0 15.4 L26.2 20.2 L26.2 32.2 C26.2 33.0 25.5 33.6 24.4 33.6 L15.6 33.6 C14.5 33.6 13.8 33.0 13.8 32.2 L13.8 20.2 L17.0 15.4 Z"
            fill="#1e293b"
          />
          {/* Glossy curved glass reflection */}
          <path d="M17.6 13.4 L14.8 20.2 L14.8 32.0 L16.3 32.0 L16.3 20.4 L18.6 13.4 Z" fill="#94a3b8" opacity="0.45" />
          {/* Crimson & gold soy emblem label */}
          <rect x="13.8" y="20.4" width="12.4" height="9.2" rx="1.6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.8" />
          <circle cx="20" cy="25.0" r="2.6" fill="#fef08a" stroke="#92400e" strokeWidth="0.65" />
          <ellipse cx="20" cy="25.0" rx="1.1" ry="1.6" transform="rotate(-18 20 25)" fill="#451a03" />
        </>
      );

    case 'mustard': {
      const isKetchup = /\b(?:ketchup)\b/.test(combinedNorm);
      const isMayo = /\b(?:maionese|mayo)\b/.test(combinedNorm);
      const isBbq = /\b(?:bbq|barbecue)\b/.test(combinedNorm);
      const bottleFill = isKetchup ? '#dc2626' : isMayo ? '#fefce8' : isBbq ? '#5c2110' : '#facc15';
      const bottleShade = isKetchup ? '#b91c1c' : isMayo ? '#fef08a' : isBbq ? '#3b1207' : '#eab308';
      const bottleStroke = isKetchup ? '#7f1d1d' : isMayo ? '#ca8a04' : isBbq ? '#260a03' : '#a16207';
      const capFill = isKetchup ? '#ef4444' : isMayo ? '#2563eb' : isBbq ? '#d97706' : '#eab308';
      return (
        <>
          <ellipse cx="20" cy="34.4" rx="8.6" ry="1.8" fill="#422006" opacity="0.18" />
          {/* Tapered squeeze nozzle & ribbed collar */}
          <path d="M18.6 5.8 L21.4 5.8 L22.6 11.2 L17.4 11.2 Z" fill={capFill} stroke={bottleStroke} strokeWidth="0.85" strokeLinejoin="round" />
          <rect x="15.0" y="10.8" width="10.0" height="3.2" rx="1.1" fill={capFill} stroke={bottleStroke} strokeWidth="0.85" />
          {/* Rounded squeeze bottle silhouette */}
          <path
            d="M12.6 14.0 L27.4 14.0 L28.0 31.8 C28.0 33.4 26.6 34.4 24.8 34.4 L15.2 34.4 C13.4 34.4 12.0 33.4 12.0 31.8 Z"
            fill={bottleShade}
            stroke={bottleStroke}
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M13.6 14.8 L23.5 14.8 L22.5 33.4 L15.2 33.4 C13.8 33.4 13.0 32.8 13.0 31.8 Z"
            fill={bottleFill}
          />
          <path d="M14.4 16.0 L14.2 31.0" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.58" />
          {/* Crisp label badge with sauce swirl */}
          <rect x="14.0" y="19.6" width="12.0" height="9.2" rx="1.6" fill="#ffffff" stroke={bottleStroke} strokeWidth="0.75" />
          <path
            d="M16.2 25.4 C17.5 23.0 19.2 26.2 20.5 23.4 C21.8 20.8 23.0 24.4 24.0 23.0"
            stroke={bottleFill === '#fefce8' ? '#f59e0b' : bottleFill}
            strokeWidth="2.0"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );
    }

    case 'soup':
      return (
        <>
          <ellipse cx="20" cy="33.4" rx="8.6" ry="1.8" fill="#0f172a" opacity="0.18" />
          <path d="M16.2 11.2 C15.2 9.0 16.8 7.5 16.2 5.8 M22.4 11.2 C21.4 9.0 23.0 7.5 22.4 5.8" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.78" />
          {/* Creamy golden-orange soup broth + veggies */}
          <ellipse cx="20" cy="18.6" rx="11.8" ry="4.2" fill="#ea580c" stroke="#9a3412" strokeWidth="0.8" />
          <ellipse cx="20" cy="18.8" rx="10.4" ry="3.2" fill="#fb923c" />
          <circle cx="16.2" cy="18.2" r="1.4" fill="#16a34a" stroke="#14532d" strokeWidth="0.45" />
          <circle cx="22.6" cy="19.0" r="1.4" fill="#facc15" stroke="#a16207" strokeWidth="0.45" />
          <circle cx="19.6" cy="17.2" r="1.0" fill="#fef08a" opacity="0.7" />
          {/* Ceramic bowl with foot ring */}
          <path d="M7.6 19.0 L32.4 19.0 C31.4 27.8 26.6 32.6 20.0 32.6 C13.4 32.6 8.6 27.8 7.6 19.0 Z" fill="#ffffff" stroke="#64748b" strokeWidth="1.0" strokeLinejoin="round" />
          <path d="M9.4 20.2 C10.2 26.4 13.6 30.6 18.8 31.4 L15.0 20.2 Z" fill="#f1f5f9" opacity="0.75" />
          <path d="M15.8 32.6 L24.2 32.6 L23.4 34.2 L16.6 34.2 Z" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.85" strokeLinejoin="round" />
        </>
      );

    case 'energy_drink':
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="7.8" ry="1.6" fill="#020617" opacity="0.22" />
          {/* Sleek tall dark-cobalt aluminum energy can */}
          <rect x="12.6" y="7.8" width="14.8" height="25.6" rx="2.6" fill="#0f172a" stroke="#020617" strokeWidth="0.95" />
          <rect x="13.4" y="8.6" width="6.8" height="23.8" rx="1.6" fill="#1e293b" />
          {/* Brushed chrome top & base rims */}
          <rect x="13.2" y="6.2" width="13.6" height="2.4" rx="1.0" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
          <rect x="13.2" y="32.2" width="13.6" height="2.2" rx="1.0" fill="#cbd5e1" stroke="#475569" strokeWidth="0.75" />
          {/* Electric cyan vertical highlight & neon lightning bolt */}
          <path d="M14.8 10.4 L14.8 30.8" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
          <path
            d="M21.8 11.8 L16.0 21.0 L19.8 21.0 L18.2 29.2 L24.2 19.6 L20.4 19.6 Z"
            fill="#38bdf8"
            stroke="#0284c7"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
          <path d="M20.8 14.0 L17.6 19.8" stroke="#e0f2fe" strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
        </>
      );

    case 'spirits': {
      const isAmaro = /\b(?:amaro|montenegro|averna|jager|fernet|bitter|whisky|rum|brandy|cognac)\b/.test(combinedNorm);
      const bottleOuter = isAmaro ? '#451a03' : '#ca8a04';
      const bottleBody = isAmaro ? '#7c2d12' : '#facc15';
      const bottleShine = isAmaro ? '#fdba74' : '#fef9c3';
      const capCol = isAmaro ? '#1e293b' : '#b45309';
      return (
        <>
          <ellipse cx="20" cy="34.5" rx="8.8" ry="1.8" fill="#422006" opacity="0.2" />
          {/* Corked stopper & gold collar */}
          <rect x="16.8" y="5.8" width="6.4" height="4.2" rx="1.1" fill={capCol} stroke="#0f172a" strokeOpacity="0.45" strokeWidth="0.8" />
          <rect x="16.4" y="9.6" width="7.2" height="1.8" rx="0.6" fill="#fbbf24" stroke="#78350f" strokeWidth="0.6" />
          {/* Square-shouldered spirit decanter bottle */}
          <path
            d="M16.8 11.2 L23.2 11.2 L23.8 14.4 C26.2 16.0 27.8 17.4 27.8 19.0 L27.8 32.4 C27.8 33.8 26.6 34.6 25.0 34.6 L15.0 34.6 C13.4 34.6 12.2 33.8 12.2 32.4 L12.2 19.0 C12.2 17.4 13.8 16.0 16.2 14.4 Z"
            fill={bottleOuter}
            stroke="#451a03"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M17.4 12.2 L22.6 12.2 L23.0 14.8 C25.2 16.2 26.6 17.4 26.6 19.0 L26.6 32.2 C26.6 33.0 25.8 33.6 24.6 33.6 L15.4 33.6 C14.2 33.6 13.4 33.0 13.4 32.2 L13.4 19.0 C13.4 17.4 14.8 16.2 17.0 14.8 Z"
            fill={bottleBody}
          />
          <path d="M14.6 18.8 L14.6 32.0 L16.4 32.0 L16.4 18.8 Z" fill={bottleShine} opacity="0.58" />
          {/* Cream heritage label with citrus/herb crest */}
          <rect x="13.8" y="20.4" width="12.4" height="9.2" rx="1.6" fill="#fffbeb" stroke="#78350f" strokeWidth="0.8" />
          <circle cx="20" cy="25.0" r="2.7" fill={isAmaro ? '#9a3412' : '#fde047'} stroke="#92400e" strokeWidth="0.65" />
          <path d="M19.8 22.8 C21.2 21.8 22.4 22.2 21.8 23.4" stroke="#16a34a" strokeWidth="0.9" strokeLinecap="round" fill="none" />
        </>
      );
    }

    case 'ice':
      return (
        <>
          <rect x="9" y="14" width="13.5" height="13.5" rx="3" transform="rotate(-12 15.7 20.7)" fill="#bae6fd" stroke="#38bdf8" strokeWidth="1.3" />
          <rect x="17" y="13" width="13.5" height="13.5" rx="3" transform="rotate(14 23.7 19.7)" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.3" />
          <path d="M12.5 17.5 L16 16.5 M21.5 16.5 L25 18" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'medicine':
      return (
        <>
          <rect x="8.5" y="11" width="23" height="18" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.3" />
          <rect x="17.8" y="14.5" width="4.4" height="11" rx="1.2" fill="#ef4444" />
          <rect x="14.5" y="17.8" width="11" height="4.4" rx="1.2" fill="#ef4444" />
        </>
      );

    case 'pet_food':
      return (
        <>
          <circle cx="15" cy="14" r="2.2" fill="#d97706" />
          <circle cx="20" cy="12" r="2.2" fill="#b45309" />
          <circle cx="25" cy="14" r="2.2" fill="#d97706" />
          <ellipse cx="20" cy="19.5" rx="4.2" ry="3.2" fill="#92400e" />
          <path d="M8.5 22 L31.5 22 L33 32.5 C33 33.5 32 34.2 30.5 34.2 L9.5 34.2 C8 34.2 7 33.5 7 32.5 Z" fill="#0ea5e9" />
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

    case 'burrata':
      return (
        <>
          <path d="M10 29 C11.5 23 28.5 23 30 29" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M15.5 11.5 L14 8.5 L20 10 L26 8.5 L24.5 11.5 C29 14.5 31 19 30.5 24 C30 28.5 25.5 31.5 20 31.5 C14.5 31.5 10 28.5 9.5 24 C9 19 11 14.5 15.5 11.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
          <path d="M16 12.5 L24 12.5" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M14.5 22.5 C16.5 25.5 23.5 25.5 25.5 22.5" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'scamorza':
      return (
        <>
          <path d="M16.5 8 C16.5 6.5 23.5 6.5 23.5 8 L22.5 12.5 C26.5 15 29.5 19.5 29.5 24.5 C29.5 30 25.5 33.5 20 33.5 C14.5 33.5 10.5 30 10.5 24.5 C10.5 19.5 13.5 15 17.5 12.5 Z" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
          <path d="M16.2 13 L23.8 13" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M14.5 21 C13.5 23.5 13.8 26.5 15 28.5" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'brie':
      return (
        <>
          <path d="M7.5 22.5 L28 10.5 C31 13.5 32.5 17 32.5 21 L7.5 22.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
          <path d="M7.5 22.5 L32.5 21 L32.5 29.5 L7.5 29.5 Z" fill="#fef08a" stroke="#eab308" strokeWidth="1.1" />
          <path d="M29.5 21 L32.5 21 L32.5 29.5 L29.5 29.5 Z" fill="#f8fafc" />
        </>
      );

    case 'feta':
      return (
        <>
          <rect x="8.5" y="13.5" width="16" height="16" rx="2.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.3" />
          <rect x="21.5" y="21.5" width="9.5" height="9.5" rx="2" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
          <circle cx="14" cy="18.5" r="1" fill="#cbd5e1" />
          <circle cx="18.5" cy="23.5" r="1.2" fill="#cbd5e1" />
          <path d="M13 11.5 L16 14.5 M18 10.5 L19.5 13.5" stroke="#16a34a" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'cream_cheese':
      return (
        <>
          <rect x="9.5" y="15.5" width="21" height="16" rx="3.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
          <ellipse cx="20" cy="15.5" rx="10.5" ry="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
          <path d="M14 15.5 C16.5 13 23.5 13 26 15.5" stroke="#f1f5f9" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <rect x="12" y="20.5" width="16" height="6.5" rx="1.5" fill="#38bdf8" />
        </>
      );

    case 'sottilette':
      return (
        <>
          <rect x="8.5" y="10.5" width="18" height="18" rx="2" fill="#facc15" stroke="#eab308" strokeWidth="1.1" />
          <rect x="13.5" y="14.5" width="18" height="18" rx="2" fill="#fde047" stroke="#eab308" strokeWidth="1.1" />
          <path d="M16 18 L27 18" stroke="#fef9c3" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'fish_fillet':
      return (
        <>
          <path d="M8 22 C9.5 14.5 16 12 24.5 14 C29.5 15.2 32 19 31.5 23.5 C31 27.5 25 30 16.5 29.5 C11 29.2 7.5 26 8 22 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
          <path d="M13 18.5 L16 25.5 M18.5 17.5 L21.5 25.5 M24 18.5 L26.5 24.5" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="28" cy="25.5" r="4.5" fill="#facc15" />
        </>
      );

    case 'anchovy':
      return (
        <>
          <path d="M7.5 16.5 C13 13 21.5 13.5 27.5 16.5 L32 14 L30.8 16.5 L32 19 L27.5 16.5 C21.5 19.5 13 20 7.5 16.5 Z" fill="#64748b" />
          <path d="M8.5 24.5 C14 21 22.5 21.5 28.5 24.5 L33 22 L31.8 24.5 L33 27 L28.5 24.5 C22.5 27.5 14 28 8.5 24.5 Z" fill="#94a3b8" />
          <circle cx="11.5" cy="16" r="0.9" fill="#0f172a" />
          <circle cx="12.5" cy="24" r="0.9" fill="#0f172a" />
        </>
      );

    case 'plum':
      return (
        <>
          <path d="M20 9.5 L20.5 6.5" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
          <path d="M20.5 9 C24 6.8 27.5 7.5 27 10.5 C24.5 11.5 22 10.8 20.5 9 Z" fill="#16a34a" />
          <ellipse cx="16.5" cy="22.5" rx="8.5" ry="10.2" fill="#7e22ce" />
          <ellipse cx="24" cy="23.5" rx="8" ry="9.8" fill="#9333ea" />
          <path d="M13 17.5 C12 20 12 23 13 25" stroke="#d8b4fe" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'apricot':
      return (
        <>
          <path d="M20 10 L20.5 7" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
          <path d="M20.5 9.5 C24 7 27.5 7.8 27 10.8 C24.5 11.8 22 11 20.5 9.5 Z" fill="#16a34a" />
          <circle cx="16" cy="22.5" r="8.8" fill="#f59e0b" />
          <circle cx="24.5" cy="23.5" r="8.5" fill="#fb923c" />
          <path d="M24 16 C22.8 19.5 23 24 24.5 27.5" stroke="#ea580c" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'raspberry':
      return (
        <>
          <path d="M15 11.5 L18 8 L20 11 L22 8 L25 11.5 Z" fill="#16a34a" />
          <circle cx="15.5" cy="15.5" r="4" fill="#e11d48" />
          <circle cx="24.5" cy="15.5" r="4" fill="#f43f5e" />
          <circle cx="20" cy="16" r="4.2" fill="#be123c" />
          <circle cx="15" cy="22" r="4.1" fill="#be123c" />
          <circle cx="25" cy="22" r="4.1" fill="#e11d48" />
          <circle cx="20" cy="22.5" r="4.3" fill="#f43f5e" />
          <circle cx="17.5" cy="28" r="3.8" fill="#e11d48" />
          <circle cx="22.5" cy="28" r="3.8" fill="#be123c" />
          <circle cx="20" cy="31.5" r="3.3" fill="#e11d48" />
        </>
      );

    case 'lime':
      return (
        <>
          <ellipse cx="20" cy="21" rx="11.5" ry="9.2" transform="rotate(-20 20 21)" fill="#16a34a" />
          <circle cx="9.8" cy="24.8" r="1.8" fill="#16a34a" />
          <circle cx="30.2" cy="17.2" r="1.8" fill="#16a34a" />
          <path d="M13.5 18.5 C16.5 15.5 20.5 14.8 23.5 15.2" stroke="#86efac" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'grapefruit':
      return (
        <>
          <circle cx="20" cy="21" r="12" fill="#fb923c" />
          <circle cx="20" cy="21" r="10.2" fill="#fef3c7" />
          <circle cx="20" cy="21" r="8.6" fill="#fb7185" />
          <path d="M20 12.4 L20 29.6 M11.4 21 L28.6 21 M14 15 L26 27 M26 15 L14 27" stroke="#fef3c7" strokeWidth="1.2" />
        </>
      );

    case 'cabbage':
      return (
        <>
          <circle cx="20" cy="21" r="11.5" fill="#16a34a" />
          <path d="M12.5 17 C16 14 22.5 14.5 26 18.5 M13.5 25.5 C17.5 28.5 23.5 28 27 24" stroke="#bbf7d0" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M20 10.5 C17.5 15.5 17.5 26.5 20 31.5" stroke="#86efac" strokeWidth="1.5" fill="none" />
        </>
      );

    case 'radicchio':
      return (
        <>
          <circle cx="20" cy="21.5" r="11.5" fill="#881337" />
          <path d="M20 32.5 C16.5 26 16.5 17 20 11 M20 32.5 C13.5 26 13.5 18.5 16.5 13 M20 32.5 C26.5 26 26.5 18.5 23.5 13" stroke="#fff1f2" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'rucola':
      return (
        <>
          <path d="M20 33.5 L20 16 M20 26 L13.5 19.5 M20 23 L26.5 16.5" stroke="#15803d" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18 10 C15 10 14 13.5 16.5 15.5 C14.5 17 15.5 20 18.5 20 L21.5 20 C24.5 20 25.5 17 23.5 15.5 C26 13.5 25 10 22 10 Z" fill="#16a34a" />
          <path d="M9.5 17 C8.5 19.5 11.5 22.5 14.5 21.5 L15.5 18.5 C14 16 10.5 15 9.5 17 Z" fill="#22c55e" />
          <path d="M30.5 14 C31.5 16.5 28.5 19.5 25.5 18.5 L24.5 15.5 C26 13 29.5 12 30.5 14 Z" fill="#22c55e" />
        </>
      );

    case 'beans':
      return (
        <>
          <ellipse cx="20" cy="32.8" rx="11.5" ry="2.2" fill="#450a0a" opacity="0.18" />
          {/* Back-left glossy dark-crimson kidney bean */}
          <g transform="rotate(-30 14.0 17.8)">
            <path
              d="M7.5 17.8 C7.5 14.0 10.5 12.6 14.2 13.0 C17.8 13.4 20.6 14.8 20.6 18.0 C20.6 21.0 17.6 22.0 14.4 21.6 C12.4 21.4 11.4 22.2 9.8 21.4 C8.2 20.6 7.5 19.6 7.5 17.8 Z"
              fill="#991b1b"
              stroke="#450a0a"
              strokeWidth="0.9"
            />
            <path d="M10.2 15.2 C12.4 14.2 15.4 14.2 17.6 15.4" stroke="#fca5a5" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.65" />
          </g>
          {/* Back-right speckled pink Borlotto bean */}
          <g transform="rotate(24 26.0 17.2)">
            <ellipse cx="26.0" cy="17.2" rx="6.6" ry="4.7" fill="#fecdd3" stroke="#9f1239" strokeWidth="0.9" />
            <path d="M21.4 15.0 C23.8 14.0 27.6 14.2 29.8 15.4" stroke="#ffffff" strokeWidth="1.0" strokeLinecap="round" fill="none" opacity="0.72" />
            <circle cx="23.6" cy="16.4" r="0.95" fill="#9f1239" />
            <circle cx="26.8" cy="18.2" r="1.05" fill="#be123c" />
            <circle cx="28.4" cy="15.8" r="0.75" fill="#9f1239" />
          </g>
          {/* Front-center rich mahogany kidney bean with ivory hilum eye */}
          <g transform="rotate(-8 20.0 26.2)">
            <path
              d="M13.0 26.2 C13.0 22.2 16.4 21.0 20.2 21.4 C24.0 21.8 27.2 23.4 27.2 26.6 C27.2 29.8 23.8 31.2 20.2 30.8 C16.6 30.4 13.0 29.6 13.0 26.2 Z"
              fill="#b91c1c"
              stroke="#450a0a"
              strokeWidth="0.95"
            />
            <path d="M15.8 23.6 C18.2 22.6 21.4 22.8 24.0 23.8" stroke="#fecaca" strokeWidth="1.25" strokeLinecap="round" fill="none" opacity="0.68" />
            <ellipse cx="20.0" cy="29.4" rx="1.6" ry="0.65" fill="#fef2f2" opacity="0.82" />
          </g>
        </>
      );

    case 'green_beans':
      return (
        <>
          <path
            d="M8.5 29 C13 21.5 20.5 14 29.5 8.5"
            stroke="#15803d"
            strokeWidth="3.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M11.5 31.5 C16.5 24 23.5 16.5 32.5 11"
            stroke="#16a34a"
            strokeWidth="3.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M15 32.5 C20 25.5 26.5 19 33.5 14.5"
            stroke="#22c55e"
            strokeWidth="3.4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M7.5 25 C12 18.5 18 12.5 25 8"
            stroke="#22c55e"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M12.5 29.5 C17 22.8 23.5 16 30.8 11.4"
            stroke="#86efac"
            strokeWidth="1.1"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M9.5 27 C13.5 20.5 20 14 27.5 9.5"
            stroke="#86efac"
            strokeWidth="1"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    case 'chickpeas':
      return (
        <>
          <ellipse cx="20" cy="32.4" rx="11.2" ry="2.1" fill="#451a03" opacity="0.16" />
          {/* Three sculpted plump chickpeas with authentic curved crease & warm tan dome */}
          <path
            d="M10.2 14.2 C11.8 11.2 15.8 10.8 18.4 12.6 C20.4 14.0 20.8 17.4 19.0 19.6 C17.0 21.8 12.8 22.0 10.6 19.8 C9.0 18.2 9.0 16.2 10.2 14.2 Z"
            fill="#d9ad7c"
            stroke="#8a5a36"
            strokeWidth="0.95"
          />
          <circle cx="13.4" cy="14.2" r="1.8" fill="#fef3c7" opacity="0.58" />
          <path d="M12.0 13.4 C13.6 14.2 14.6 15.6 15.2 17.4" stroke="#8a5a36" strokeWidth="1.05" strokeLinecap="round" fill="none" />

          <path
            d="M21.4 13.6 C23.4 11.4 27.4 11.6 29.6 14.0 C31.4 16.0 31.2 19.6 28.8 21.2 C26.4 22.8 22.4 22.2 20.8 19.8 C19.4 17.6 19.8 15.2 21.4 13.6 Z"
            fill="#cca06e"
            stroke="#7f4f24"
            strokeWidth="0.95"
          />
          <circle cx="24.6" cy="14.6" r="1.7" fill="#fef3c7" opacity="0.52" />
          <path d="M23.2 14.4 C24.6 15.2 25.4 16.6 25.8 18.2" stroke="#7f4f24" strokeWidth="1.05" strokeLinecap="round" fill="none" />

          <path
            d="M15.4 22.2 C17.4 19.8 22.2 19.8 24.4 22.4 C26.4 24.8 26.0 29.0 23.4 30.8 C20.6 32.6 16.2 32.0 14.4 29.4 C13.0 27.2 13.4 24.4 15.4 22.2 Z"
            fill="#e0b583"
            stroke="#7f4f24"
            strokeWidth="1.0"
          />
          <circle cx="18.2" cy="23.4" r="2.0" fill="#fef3c7" opacity="0.62" />
          <path d="M17.2 23.0 C18.8 24.0 19.8 25.6 20.2 27.6" stroke="#7f4f24" strokeWidth="1.15" strokeLinecap="round" fill="none" />
        </>
      );

    case 'lentils':
      return (
        <>
          <ellipse cx="20" cy="31.5" rx="11.5" ry="2.2" fill="#451a03" opacity="0.16" />
          {/* Clustered earthy brown/amber/coral convex lentil discs with glossy rim highlights */}
          {[
            { cx: 14.2, cy: 14.6, fill: '#92400e', hi: '#f59e0b' },
            { cx: 21.2, cy: 13.4, fill: '#b45309', hi: '#fbbf24' },
            { cx: 26.8, cy: 15.8, fill: '#78350f', hi: '#d97706' },
            { cx: 11.4, cy: 20.6, fill: '#7c2d12', hi: '#ea580c' },
            { cx: 18.0, cy: 19.6, fill: '#a16207', hi: '#fde047' },
            { cx: 24.6, cy: 20.6, fill: '#92400e', hi: '#fbbf24' },
            { cx: 29.2, cy: 22.2, fill: '#6d3518', hi: '#d97706' },
            { cx: 14.5, cy: 26.4, fill: '#854d0e', hi: '#facc15' },
            { cx: 20.8, cy: 26.8, fill: '#7c2d12', hi: '#f97316' },
            { cx: 26.6, cy: 27.0, fill: '#92400e', hi: '#f59e0b' },
          ].map((l, idx) => (
            <g key={idx}>
              <ellipse cx={l.cx} cy={l.cy} rx="3.4" ry="2.8" fill={l.fill} stroke="#451a03" strokeWidth="0.75" />
              <ellipse cx={l.cx - 0.8} cy={l.cy - 0.7} rx="1.2" ry="0.7" fill={l.hi} opacity="0.68" />
            </g>
          ))}
        </>
      );

    case 'scallion':
      return (
        <>
          <path d="M13 11 L15 26.5 M19.5 8 L19.5 26 M26 10.5 L24 26.5" stroke="#16a34a" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="15.2" cy="29.5" rx="3.2" ry="4.6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" />
          <ellipse cx="19.5" cy="29.5" rx="3.4" ry="4.8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.1" />
          <ellipse cx="23.8" cy="29.5" rx="3.2" ry="4.6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" />
        </>
      );

    case 'golden_onion':
      return (
        <>
          <path d="M20 7 L20 11" stroke="#b45309" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M20 10.5 C14.5 13 10 17.5 10 23.5 C10 29.5 14.5 33 20 33 C25.5 33 30 29.5 30 23.5 C30 17.5 25.5 13 20 10.5 Z" fill="#d97706" />
          <path d="M20 11.5 C16.5 16 15.5 24 18 32.5" stroke="#fef3c7" strokeWidth="1.5" fill="none" />
          <path d="M20 11.5 C23.5 16 24.5 24 22 32.5" stroke="#b45309" strokeWidth="1.5" fill="none" />
          <path d="M17.5 33 L22.5 33 L21 35 L19 35 Z" fill="#78350f" />
        </>
      );

    case 'porcini':
      return (
        <>
          <path d="M14.5 21 C13.5 26.5 13.5 33 16 33.5 L24 33.5 C26.5 33 26.5 26.5 25.5 21 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="1.1" />
          <path d="M7.5 21.5 C7.5 13 13 8.5 20 8.5 C27 8.5 32.5 13 32.5 21.5 C28 22.8 12 22.8 7.5 21.5 Z" fill="#78350f" />
          <path d="M12.5 14.5 C15 12 18.5 11.5 21.5 12" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      );

    case 'truffle':
      return (
        <>
          <path d="M11 21 C11 14 15.5 10.5 21 11 C27 11.5 30.5 15.5 30 22 C29.5 28 24.5 31.5 18.5 31 C13.5 30.5 11 26.5 11 21 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="16.5" cy="17.5" r="1.4" fill="#475569" />
          <circle cx="23" cy="18.5" r="1.6" fill="#334155" />
          <circle cx="19.5" cy="24.5" r="1.5" fill="#475569" />
        </>
      );

    case 'panettone':
      return (
        <>
          <path d="M11 19 C11 11 14.8 7.5 20 7.5 C25.2 7.5 29 11 29 19 Z" fill="#d97706" />
          <path d="M10.5 18.5 L29.5 18.5 L28 32.5 C28 33.6 26.8 34.2 25 34.2 L15 34.2 C13.2 34.2 12 33.6 12 32.5 Z" fill="#78350f" />
          <circle cx="16.5" cy="13.5" r="1.1" fill="#451a03" />
          <circle cx="22.5" cy="12" r="1.1" fill="#f97316" />
          <circle cx="24" cy="15.5" r="1" fill="#451a03" />
        </>
      );

    case 'muffin':
      return (
        <>
          <path d="M10 19 C10 12 14.5 8.5 20 8.5 C25.5 8.5 30 12 30 19 Z" fill="#d97706" />
          <path d="M11 19 L29 19 L26.8 32.5 C26.6 33.5 25.5 34 24.2 34 L15.8 34 C14.5 34 13.4 33.5 13.2 32.5 Z" fill="#ef4444" />
          <path d="M16 19 L17 34 M20 19 L20 34 M24 19 L23 34" stroke="#b91c1c" strokeWidth="1.1" />
          <circle cx="16" cy="14" r="1.3" fill="#451a03" />
          <circle cx="22.5" cy="13" r="1.4" fill="#451a03" />
          <circle cx="20" cy="16.5" r="1.2" fill="#451a03" />
        </>
      );

    case 'donut':
      return (
        <>
          <path d="M20 7.5 A12.5 12.5 0 1 0 20 32.5 A12.5 12.5 0 1 0 20 7.5 Z M20 15.5 A4.5 4.5 0 1 1 20 24.5 A4.5 4.5 0 1 1 20 15.5 Z" fill="#f59e0b" fillRule="evenodd" />
          <path d="M20 7.5 A12.5 12.5 0 0 1 32 18.5 C29 21 26 19.5 24 21 C22 22.5 22 15.5 20 15.5 C17 15.5 16 19 13 18.5 C10.5 18 8 19.5 8 19.5 A12.5 12.5 0 0 1 20 7.5 Z" fill="#f472b6" />
          <circle cx="15" cy="12" r="1" fill="#ffffff" />
          <circle cx="23" cy="11.5" r="1" fill="#fde047" />
        </>
      );

    case 'kinder_milk':
      return (
        <>
          <rect x="8.5" y="12.5" width="23" height="16" rx="2.5" fill="#451a03" />
          <rect x="8.5" y="18.2" width="23" height="5" fill="#ffffff" />
          <path d="M12.5 15.5 L27.5 15.5" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'coffee_pod':
      return (
        <>
          <path d="M12.5 11.5 L27.5 11.5 L30.5 28.5 C30.5 31 25.8 33 20 33 C14.2 33 9.5 31 9.5 28.5 Z" fill="#78350f" />
          <ellipse cx="20" cy="11.5" rx="7.5" ry="2.6" fill="#d97706" />
          <ellipse cx="20" cy="29.5" rx="11.5" ry="2.2" fill="#92400e" />
        </>
      );

    case 'espresso_pack':
      return (
        <>
          <rect x="11.5" y="8.5" width="17" height="25.5" rx="2.5" fill="#b91c1c" />
          <rect x="13" y="13.5" width="14" height="12" rx="1.8" fill="#fef3c7" />
          <ellipse cx="20" cy="19.5" rx="3.2" ry="4.2" transform="rotate(-22 20 19.5)" fill="#451a03" />
          <path d="M19 16.5 L21 22.5" stroke="#fde68a" strokeWidth="1" />
        </>
      );

    case 'peanut_butter':
      return (
        <>
          <ellipse cx="20" cy="34.4" rx="9.4" ry="1.8" fill="#451a03" opacity="0.2" />
          <rect x="12.2" y="7.2" width="15.6" height="4.8" rx="1.6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.9" />
          <path d="M15.2 7.8 L15.2 11.2 M20 7.8 L20 11.2 M24.8 7.8 L24.8 11.2" stroke="#fca5a5" strokeWidth="0.8" opacity="0.55" />
          <path
            d="M11.4 14.0 C11.4 12.6 12.8 12.0 14.4 12.0 L25.6 12.0 C27.2 12.0 28.6 12.6 28.6 14.0 L29.2 31.6 C29.2 33.2 27.6 34.2 25.6 34.2 L14.4 34.2 C12.4 34.2 10.8 33.2 10.8 31.6 Z"
            fill="#b45309"
            stroke="#78350f"
            strokeWidth="0.95"
          />
          <path
            d="M12.4 14.2 C12.4 13.4 13.4 13.0 14.6 13.0 L25.4 13.0 C26.6 13.0 27.6 13.4 27.6 14.2 L28.0 31.4 C28.0 32.4 27.0 33.0 25.4 33.0 L14.6 33.0 C13.0 33.0 12.0 32.4 12.0 31.4 Z"
            fill="#d97706"
          />
          <path d="M13.6 14.4 L13.2 31.4 L15.0 31.4 L15.2 14.4 Z" fill="#fde68a" opacity="0.62" />
          <rect x="12.6" y="18.6" width="14.8" height="9.8" rx="1.6" fill="#fef3c7" stroke="#92400e" strokeWidth="0.8" />
          <path
            d="M16.2 22.8 C15.2 23.8 15.2 25.4 16.4 26.2 C17.6 27.0 19.0 25.6 20.0 25.4 C21.0 25.6 22.4 27.0 23.6 26.2 C24.8 25.4 24.8 23.8 23.8 22.8 C22.8 21.8 21.2 22.2 20.0 22.8 C18.8 22.2 17.2 21.8 16.2 22.8 Z"
            fill="#b45309"
            stroke="#78350f"
            strokeWidth="0.65"
          />
        </>
      );

    case 'pesto': {
      const isRedPesto = /\b(?:rosso|pomodor\w*)\b/.test(combinedNorm);
      const lidCol = isRedPesto ? '#dc2626' : '#16a34a';
      const lidEdge = isRedPesto ? '#7f1d1d' : '#14532d';
      const jarDark = isRedPesto ? '#991b1b' : '#15803d';
      const jarBright = isRedPesto ? '#ef4444' : '#22c55e';
      return (
        <>
          <ellipse cx="20" cy="34.4" rx="9.4" ry="1.8" fill="#052e16" opacity="0.2" />
          {/* Ribbed metallic jar lid */}
          <rect x="12.2" y="7.2" width="15.6" height="4.8" rx="1.6" fill={lidCol} stroke={lidEdge} strokeWidth="0.9" />
          <path d="M15.2 7.8 L15.2 11.2 M20 7.8 L20 11.2 M24.8 7.8 L24.8 11.2" stroke="#ffffff" strokeWidth="0.8" opacity="0.45" />
          {/* Faceted glass pesto jar */}
          <path
            d="M11.4 14.0 C11.4 12.6 12.8 12.0 14.4 12.0 L25.6 12.0 C27.2 12.0 28.6 12.6 28.6 14.0 L29.2 31.6 C29.2 33.2 27.6 34.2 25.6 34.2 L14.4 34.2 C12.4 34.2 10.8 33.2 10.8 31.6 Z"
            fill={jarDark}
            stroke={lidEdge}
            strokeWidth="0.95"
          />
          <path
            d="M12.4 14.2 C12.4 13.4 13.4 13.0 14.6 13.0 L25.4 13.0 C26.6 13.0 27.6 13.4 27.6 14.2 L28.0 31.4 C28.0 32.4 27.0 33.0 25.4 33.0 L14.6 33.0 C13.0 33.0 12.0 32.4 12.0 31.4 Z"
            fill={jarBright}
          />
          <path d="M13.6 14.4 L13.2 31.4 L15.0 31.4 L15.2 14.4 Z" fill="#fef08a" opacity="0.52" />
          {/* Label with veined basil leaf & pine nuts (or sun-dried tomato for pesto rosso) */}
          <rect x="12.6" y="18.6" width="14.8" height="9.8" rx="1.6" fill="#fefce8" stroke={lidEdge} strokeWidth="0.8" />
          {isRedPesto ? (
            <>
              <circle cx="19.2" cy="23.6" r="2.6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.65" />
              <ellipse cx="23.4" cy="24.2" rx="1.3" ry="2.0" transform="rotate(24 23.4 24.2)" fill="#16a34a" />
            </>
          ) : (
            <>
              <path
                d="M16.4 25.6 C17.0 21.8 20.6 20.4 23.2 21.6 C22.6 24.8 19.6 26.6 16.4 25.6 Z"
                fill="#16a34a"
                stroke="#14532d"
                strokeWidth="0.65"
                strokeLinejoin="round"
              />
              <path d="M17.2 25.0 C19.0 23.8 20.8 22.8 22.2 22.2" stroke="#bbf7d0" strokeWidth="0.65" strokeLinecap="round" />
              <ellipse cx="24.2" cy="24.6" rx="1.4" ry="0.9" transform="rotate(-18 24.2 24.6)" fill="#fde68a" stroke="#92400e" strokeWidth="0.5" />
            </>
          )}
        </>
      );
    }

    case 'spices': {
      const isPepper = /\b(?:pepe)\b/.test(combinedNorm);
      const isTurmeric = /\b(?:curry|curcuma|zafferan\w*)\b/.test(combinedNorm);
      const isCinnamon = /\b(?:cannella|noce\s*moscata|anice)\b/.test(combinedNorm);
      const spiceFill = isPepper ? '#334155' : isTurmeric ? '#f59e0b' : isCinnamon ? '#92400e' : '#dc2626';
      const spiceTop = isPepper ? '#64748b' : isTurmeric ? '#fde047' : isCinnamon ? '#d97706' : '#fb923c';
      return (
        <>
          <ellipse cx="20" cy="34.2" rx="8.8" ry="1.8" fill="#451a03" opacity="0.18" />
          {/* Brushed chrome shaker lid */}
          <rect x="14.2" y="7.0" width="11.6" height="4.8" rx="1.6" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
          <path d="M16.5 7.8 L16.5 11.0 M20 7.8 L20 11.0 M23.5 7.8 L23.5 11.0" stroke="#ffffff" strokeWidth="0.8" opacity="0.7" />
          {/* Glass spice jar silhouette */}
          <path
            d="M13.0 11.8 L27.0 11.8 L28.6 31.6 C28.6 33.2 27.2 34.2 25.4 34.2 L14.6 34.2 C12.8 34.2 11.4 33.2 11.4 31.6 Z"
            fill="#e2e8f0"
            stroke="#64748b"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          {/* Rich spice powder fill inside lower jar */}
          <path
            d="M12.3 18.0 Q20 16.5 27.7 18.0 L28.0 31.6 C28.0 32.6 27.0 33.4 25.4 33.4 L14.6 33.4 C13.0 33.4 12.0 32.6 12.0 31.6 Z"
            fill={spiceFill}
          />
          <ellipse cx="20" cy="18.0" rx="7.6" ry="1.5" fill={spiceTop} />
          {/* Glass highlight */}
          <path d="M14.8 13.4 L14.0 31.2" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
          {/* Clean paper label with herb/spice glyph */}
          <rect x="13.8" y="21.0" width="12.4" height="7.6" rx="1.4" fill="#fffbeb" stroke="#78350f" strokeWidth="0.75" />
          <circle cx="17.8" cy="24.8" r="1.2" fill={spiceFill} />
          <circle cx="22.2" cy="24.8" r="1.2" fill={spiceTop} stroke="#78350f" strokeWidth="0.45" />
          <path d="M19.8 23.0 L20.2 26.6" stroke="#16a34a" strokeWidth="1.1" strokeLinecap="round" />
        </>
      );
    }

    case 'baking_yeast':
      return (
        <>
          <rect x="9.5" y="9" width="21" height="22.5" rx="2.2" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.3" />
          <rect x="9.5" y="9" width="21" height="6" rx="2" fill="#ef4444" />
          <circle cx="20" cy="23.5" r="4.5" fill="#fde047" />
          <path d="M18.2 23.5 L21.8 23.5 M20 21.7 L20 25.3" stroke="#ca8a04" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'bread_sliced':
      return (
        <>
          <ellipse cx="20" cy="34.0" rx="10.2" ry="1.9" fill="#451a03" opacity="0.18" />
          {/* Back toasted-crust sandwich bread slice */}
          <path
            d="M12.2 13.8 C12.2 10.2 30.0 10.2 30.0 13.8 L30.0 28.4 C30.0 30.0 28.8 31.0 27.2 31.0 L15.0 31.0 C13.4 31.0 12.2 30.0 12.2 28.4 Z"
            fill="#d97706"
            stroke="#78350f"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Front sandwich bread slice with crisp golden crust & soft ivory crumb */}
          <path
            d="M9.0 17.0 C9.0 12.8 27.0 12.8 27.0 17.0 L27.0 31.4 C27.0 33.0 25.8 34.0 24.2 34.0 L11.8 34.0 C10.2 34.0 9.0 33.0 9.0 31.4 Z"
            fill="#b45309"
            stroke="#78350f"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d="M10.8 17.6 C10.8 14.8 25.2 14.8 25.2 17.6 L25.2 30.8 C25.2 31.8 24.4 32.2 23.4 32.2 L12.6 32.2 C11.6 32.2 10.8 31.8 10.8 30.8 Z"
            fill="#fef3c7"
          />
          <circle cx="15.2" cy="22.4" r="0.65" fill="#d97706" opacity="0.35" />
          <circle cx="20.4" cy="26.8" r="0.8" fill="#d97706" opacity="0.32" />
          <circle cx="18.6" cy="19.6" r="0.55" fill="#d97706" opacity="0.3" />
        </>
      );

    case 'baguette':
      return (
        <>
          <ellipse cx="21" cy="31.0" rx="11.2" ry="2.1" fill="#451a03" opacity="0.18" />
          <g transform="rotate(-32 20 20.5)">
            <rect x="6.2" y="15.8" width="27.6" height="9.4" rx="4.7" fill="#b45309" stroke="#78350f" strokeWidth="0.95" />
            <rect x="7.4" y="16.8" width="25.2" height="5.6" rx="2.8" fill="#f59e0b" />
            <path d="M11.5 18.2 L14.5 22.8 M18.5 18.0 L21.5 22.8 M25.5 18.2 L28.5 22.8" stroke="#fef3c7" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M12.2 19.0 L14.2 22.0 M19.2 18.8 L21.2 22.0 M26.2 19.0 L28.2 22.0" stroke="#b45309" strokeWidth="0.6" strokeLinecap="round" opacity="0.5" />
          </g>
        </>
      );

    case 'pretzel':
      return (
        <>
          <ellipse cx="20" cy="31.5" rx="10.8" ry="2.0" fill="#451a03" opacity="0.18" />
          {/* Dark baked rim under pretzel loop */}
          <path
            d="M11.6 24.0 C7.6 19.4 9.8 11.4 16.0 11.4 C21.2 11.4 20.0 19.0 20.0 21.0 C20.0 19.0 18.8 11.4 24.0 11.4 C30.2 11.4 32.4 19.4 28.4 24.0 C25.2 27.6 14.8 27.6 11.6 24.0 Z M13.8 26.8 L26.2 19.8 M26.2 26.8 L13.8 19.8"
            stroke="#5c2808"
            strokeWidth="4.8"
            strokeLinecap="round"
            fill="none"
          />
          {/* Rich lye-brown glossy pretzel glaze */}
          <path
            d="M11.6 24.0 C7.6 19.4 9.8 11.4 16.0 11.4 C21.2 11.4 20.0 19.0 20.0 21.0 C20.0 19.0 18.8 11.4 24.0 11.4 C30.2 11.4 32.4 19.4 28.4 24.0 C25.2 27.6 14.8 27.6 11.6 24.0 Z M13.8 26.8 L26.2 19.8 M26.2 26.8 L13.8 19.8"
            stroke="#b45309"
            strokeWidth="3.3"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M12.0 13.8 C13.8 12.0 16.2 11.8 18.0 13.2 M22.0 13.2 C23.8 11.8 26.2 12.0 28.0 13.8" stroke="#fbbf24" strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.72" />
          {/* Coarse white salt grains */}
          <circle cx="14.6" cy="13.6" r="0.95" fill="#ffffff" stroke="#78350f" strokeWidth="0.3" />
          <circle cx="25.4" cy="13.6" r="0.95" fill="#ffffff" stroke="#78350f" strokeWidth="0.3" />
          <circle cx="20.0" cy="24.8" r="0.95" fill="#ffffff" stroke="#78350f" strokeWidth="0.3" />
          <circle cx="11.2" cy="19.6" r="0.8" fill="#ffffff" stroke="#78350f" strokeWidth="0.25" />
          <circle cx="28.8" cy="19.6" r="0.8" fill="#ffffff" stroke="#78350f" strokeWidth="0.25" />
        </>
      );

    case 'nuts_pistachio':
      return (
        <>
          <ellipse cx="20" cy="21" rx="9" ry="11.5" transform="rotate(-15 20 21)" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" />
          <ellipse cx="20" cy="21" rx="5.2" ry="8" transform="rotate(-15 20 21)" fill="#84cc16" />
          <path d="M18 14.5 C20 17.5 20 24.5 18.5 27.5" stroke="#4d7c0f" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </>
      );

    case 'nuts_walnut':
      return (
        <>
          <ellipse cx="20" cy="33.2" rx="10.2" ry="2.0" fill="#451a03" opacity="0.18" />
          {/* Whole ribbed walnut shell in back-left */}
          <ellipse cx="16.4" cy="19.6" rx="9.2" ry="10.6" fill="#78350f" stroke="#451a03" strokeWidth="0.95" />
          <ellipse cx="16.4" cy="19.4" rx="8.0" ry="9.4" fill="#92400e" />
          <path d="M16.4 9.6 L16.4 29.4" stroke="#451a03" strokeWidth="1.2" strokeLinecap="round" />
          <path
            d="M11.6 14.8 C13.8 16.8 13.8 21.8 11.6 24.4 M21.2 14.8 C19.0 16.8 19.0 21.8 21.2 24.4"
            stroke="#5c2808"
            strokeWidth="1.35"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M12.2 13.2 C10.6 15.6 10.6 19.2 11.6 21.4" stroke="#d97706" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.72" />
          {/* Front-right butterfly walnut kernel */}
          <path
            d="M26.6 19.8 C29.4 19.0 32.2 21.2 31.8 24.4 C31.6 25.8 30.6 26.8 29.6 27.2 C30.8 28.0 31.4 30.0 30.0 31.6 C28.6 33.0 26.8 32.0 26.4 30.4 C26.0 32.0 24.2 33.0 22.8 31.6 C21.4 30.0 22.0 28.0 23.2 27.2 C22.2 26.8 21.2 25.8 21.0 24.4 C20.6 21.2 23.4 19.0 26.2 19.8 Z"
            fill="#d97706"
            stroke="#78350f"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path d="M26.4 22.4 L26.4 29.4" stroke="#78350f" strokeWidth="1.0" strokeLinecap="round" />
          <circle cx="24.2" cy="23.4" r="1.2" fill="#fde68a" opacity="0.72" />
          <circle cx="28.6" cy="23.4" r="1.2" fill="#fde68a" opacity="0.72" />
        </>
      );

    case 'nuts_hazelnut':
      return (
        <>
          {/* Nocciole: bright serrated green leaves, whole mahogany nuts (in husk & with tan cap), halved hollow-cored nut & peeled ribbed nut */}
          {/* Back serrated green hazelnut leaves */}
          <path
            d="M14.5 18.5 L11.5 11.2 L13.8 11.4 L15.4 6.8 L18.2 10.6 L20.4 9.6 L20.2 18.0 Z"
            fill="#a3e635"
            stroke="#4d7c0f"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <path
            d="M18.8 18.0 L21.0 11.4 L23.4 13.0 L25.8 11.6 L24.6 15.2 L26.2 16.0 L22.0 19.4 Z"
            fill="#65a30d"
            stroke="#3f6212"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <path d="M15.6 9.2 L16.2 16.5" stroke="#ecfccb" strokeWidth="0.7" strokeLinecap="round" opacity="0.8" />

          {/* Back-right whole mahogany hazelnut with rough pale-tan cap at top-right */}
          <g transform="rotate(28 24.4 20.4)">
            <ellipse cx="24.4" cy="20.4" rx="5.6" ry="6.4" fill="#882d14" stroke="#451a03" strokeWidth="0.8" />
            {/* Pale-tan rough cap at top */}
            <path
              d="M19.4 17.2 C21.2 15.6 27.6 15.6 29.4 17.2 C28.6 14.5 26.7 13.8 24.4 13.8 C22.1 13.8 20.2 14.5 19.4 17.2 Z"
              fill="#d6b083"
              stroke="#9a6b3d"
              strokeWidth="0.55"
            />
            <path d="M22.2 18.5 C21.8 20.8 22.0 23.0 22.8 24.6" stroke="#c25e32" strokeWidth="1.0" strokeLinecap="round" fill="none" opacity="0.7" />
          </g>

          {/* Left whole hazelnut nestled in leafy green husk */}
          <g transform="rotate(-64 11.4 21.8)">
            <path
              d="M11.4 15.4 C15.2 17.8 16.8 21.0 16.2 24.2 C15.6 26.8 13.6 28.0 11.4 28.0 C9.2 28.0 7.2 26.8 6.6 24.2 C6.0 21.0 7.6 17.8 11.4 15.4 Z"
              fill="#8f3418"
              stroke="#451a03"
              strokeWidth="0.8"
            />
            <path d="M9.6 18.8 C9.0 20.8 9.0 22.8 9.6 24.6" stroke="#d6b89c" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.6" />
          </g>
          {/* Green leafy calyx gripping left nut */}
          <path
            d="M8.0 16.6 C10.4 15.2 13.8 16.2 16.4 19.6 L14.8 20.6 C12.6 18.4 10.2 17.8 8.0 18.2 Z"
            fill="#84cc16"
            stroke="#4d7c0f"
            strokeWidth="0.65"
            strokeLinejoin="round"
          />

          {/* Front-left halved hazelnut showing creamy interior & almond-shaped hollow core */}
          <path
            d="M16.2 19.4 C19.2 21.6 21.2 24.6 20.8 28.2 C20.4 31.4 18.4 33.2 16.2 33.2 C14.0 33.2 12.0 31.4 11.6 28.2 C11.2 24.6 13.2 21.6 16.2 19.4 Z"
            fill="#fef3c7"
            stroke="#9a4414"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <ellipse cx="16.2" cy="27.2" rx="1.95" ry="2.7" fill="#c28445" stroke="#a16207" strokeWidth="0.55" />
          <path d="M16.2 29.9 L16.2 33.0" stroke="#d99b52" strokeWidth="0.65" />

          {/* Front-right whole peeled cinnamon-tan hazelnut with fine vertical skin ribs */}
          <path
            d="M27.8 21.0 C31.2 23.4 33.4 26.2 33.0 29.4 C32.6 32.2 30.4 33.6 27.8 33.6 C25.2 33.6 23.0 32.2 22.6 29.4 C22.2 26.2 24.4 23.4 27.8 21.0 Z"
            fill="#c97b42"
            stroke="#7c3610"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          <path
            d="M25.6 24.4 C24.8 26.8 24.8 29.6 25.8 31.8 M27.8 22.8 L27.8 32.6 M30.0 24.4 C30.8 26.8 30.8 29.6 29.8 31.8"
            stroke="#9a4b1f"
            strokeWidth="0.85"
            strokeLinecap="round"
            fill="none"
            opacity="0.78"
          />
          <path d="M26.4 25.0 C26.0 26.6 26.0 28.4 26.4 29.8" stroke="#f5c794" strokeWidth="0.85" strokeLinecap="round" fill="none" opacity="0.7" />
        </>
      );

    case 'nuts_almond':
      return (
        <>
          {/* Mandorle: natural overlapping trio of whole golden-cinnamon textured almonds + halved ivory-cored almond */}
          {/* Back-left tilted almond */}
          <g transform="rotate(-38 15.2 16.8)">
            <path
              d="M15.2 6.8 C20.2 11.8 21.6 17.8 20.2 22.8 C19.0 26.2 17.2 27.4 15.2 27.4 C13.2 27.4 11.4 26.2 10.2 22.8 C8.8 17.8 10.2 11.8 15.2 6.8 Z"
              fill="#b46427"
              stroke="#6c320d"
              strokeWidth="0.9"
            />
            <path
              d="M13.2 11.6 C12.4 15.6 12.6 19.8 13.4 23.4 M15.3 10.4 L15.3 25.0 M17.2 11.8 C17.9 15.8 17.8 19.8 17.0 23.4"
              stroke="#7c3c13"
              strokeWidth="0.75"
              strokeLinecap="round"
              fill="none"
              opacity="0.72"
            />
            <path d="M12.6 12.6 C11.9 15.6 12.0 18.8 12.6 21.4" stroke="#f5c78e" strokeWidth="0.95" strokeLinecap="round" fill="none" opacity="0.65" />
          </g>

          {/* Right upright-tilted hero whole almond */}
          <g transform="rotate(20 24.4 20.0)">
            <path
              d="M24.4 9.0 C29.8 14.4 31.4 21.0 29.8 26.4 C28.5 30.2 26.5 31.4 24.4 31.4 C22.3 31.4 20.3 30.2 19.0 26.4 C17.4 21.0 19.0 14.4 24.4 9.0 Z"
              fill="#cf8340"
              stroke="#6c320d"
              strokeWidth="0.95"
            />
            <path
              d="M22.0 14.2 C21.2 18.6 21.4 23.4 22.3 27.2 M24.5 12.6 L24.5 29.0 M26.8 14.4 C27.5 18.8 27.4 23.4 26.5 27.2"
              stroke="#8f4818"
              strokeWidth="0.8"
              strokeLinecap="round"
              fill="none"
              opacity="0.78"
            />
            <path d="M21.5 15.0 C20.7 18.4 20.8 22.0 21.5 25.0" stroke="#fde68a" strokeWidth="1.05" strokeLinecap="round" fill="none" opacity="0.7" />
          </g>

          {/* Front-left halved almond showing crisp creamy-white interior inside thin cinnamon skin */}
          <g transform="rotate(-14 14.2 26.8)">
            <path
              d="M14.2 18.4 C18.2 22.4 19.2 27.2 18.0 31.2 C17.0 34.0 15.6 34.8 14.2 34.8 C12.8 34.8 11.4 34.0 10.4 31.2 C9.2 27.2 10.2 22.4 14.2 18.4 Z"
              fill="#fffbeb"
              stroke="#9a4d19"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <path d="M14.2 21.2 L14.2 32.8" stroke="#fde68a" strokeWidth="0.85" strokeLinecap="round" />
            <ellipse cx="13.2" cy="26.5" rx="1.6" ry="3.4" fill="#ffffff" opacity="0.75" />
          </g>
        </>
      );

    case 'nuts_pine':
      return (
        <>
          {/* Pinoli: rustic pine cone + green pine needle sprig behind 3 natural overlapping ivory pine nuts */}
          {/* Fresh pine needle sprig peeking behind */}
          <path
            d="M14.0 15.0 L9.2 8.2 M15.4 14.2 L13.8 6.8 M17.0 14.4 L18.8 7.5"
            stroke="#16a34a"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Rustic scaled pine cone (pigna) on the left/back */}
          <g transform="rotate(-24 14.8 20.2)">
            <ellipse cx="14.8" cy="20.2" rx="7.2" ry="9.8" fill="#78350f" stroke="#451a03" strokeWidth="0.9" />
            {/* Overlapping warm brown cone scales */}
            <path d="M11.6 13.8 Q14.8 15.4 18.0 13.8" stroke="#d97706" strokeWidth="1.35" strokeLinecap="round" fill="none" />
            <path d="M9.6 17.6 Q14.8 19.6 20.0 17.6" stroke="#b45309" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            <path d="M9.4 21.6 Q14.8 23.8 20.2 21.6" stroke="#d97706" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            <path d="M10.8 25.4 Q14.8 27.2 18.8 25.4" stroke="#b45309" strokeWidth="1.4" strokeLinecap="round" fill="none" />
            <path d="M14.8 11.4 L11.4 16.0 M14.8 11.4 L18.2 16.0 M11.6 17.8 L14.8 22.8 M18.0 17.8 L14.8 22.8" stroke="#451a03" strokeWidth="0.7" opacity="0.6" />
          </g>

          {/* Three natural overlapping ivory-cream pine nut kernels nestled in the foreground */}
          {/* Back-right upright pine nut */}
          <g transform="rotate(14 27.8 20.8)">
            <path
              d="M27.8 13.8 C30.8 17.4 31.6 21.4 30.8 25.0 C30.2 27.6 29.1 28.6 27.8 28.6 C26.5 28.6 25.4 27.6 24.8 25.0 C24.0 21.4 24.8 17.4 27.8 13.8 Z"
              fill="#fde68a"
              stroke="#b45309"
              strokeWidth="0.9"
            />
            <path d="M26.8 16.4 L27.8 14.5 L28.8 16.4 Z" fill="#f59e0b" opacity="0.7" />
          </g>

          {/* Front-center-left overlapping pine nut */}
          <g transform="rotate(-48 20.8 27.6)">
            <path
              d="M20.8 20.2 C24.0 24.0 24.8 28.4 24.0 32.2 C23.3 34.8 22.1 35.8 20.8 35.8 C19.5 35.8 18.3 34.8 17.6 32.2 C16.8 28.4 17.6 24.0 20.8 20.2 Z"
              fill="#fffbeb"
              stroke="#b45309"
              strokeWidth="0.95"
            />
            <path d="M19.6 22.8 L20.8 20.8 L22.0 22.8 Z" fill="#f59e0b" opacity="0.65" />
            <path d="M19.4 25.6 C19.0 28.2 19.1 30.8 19.6 33.0" stroke="#ffffff" strokeWidth="1.0" strokeLinecap="round" fill="none" />
          </g>

          {/* Front-right tilted pine nut resting beside it */}
          <g transform="rotate(56 28.2 29.2)">
            <path
              d="M28.2 22.0 C31.2 25.6 32.0 29.8 31.2 33.4 C30.6 36.0 29.5 37.0 28.2 37.0 C26.9 37.0 25.8 36.0 25.2 33.4 C24.4 29.8 25.2 25.6 28.2 22.0 Z"
              fill="#fef3c7"
              stroke="#b45309"
              strokeWidth="0.95"
            />
            <path d="M27.1 24.4 L28.2 22.5 L29.3 24.4 Z" fill="#f59e0b" opacity="0.65" />
            <path d="M26.8 27.2 C26.4 29.6 26.5 32.0 27.0 34.2" stroke="#ffffff" strokeWidth="0.95" strokeLinecap="round" fill="none" />
          </g>
        </>
      );

    case 'seeds_chia':
      return (
        <>
          {/* Semi di chia: small slate-white bowl brimming with marbled charcoal, ash-grey & silver-white oval chia seeds */}
          {/* Heaped mound of chia seeds */}
          <path
            d="M8.5 22.5 C9.8 13.8 14.4 9.8 20.0 9.8 C25.6 9.8 30.2 13.8 31.5 22.5 Z"
            fill="#334155"
            stroke="#1e293b"
            strokeWidth="0.9"
          />
          {/* Marbled dark/grey/pale seed texture across the mound */}
          <ellipse cx="14.5" cy="16.5" rx="1.5" ry="1.0" transform="rotate(-25 14.5 16.5)" fill="#0f172a" />
          <ellipse cx="18.2" cy="13.8" rx="1.5" ry="1.0" transform="rotate(18 18.2 13.8)" fill="#64748b" />
          <ellipse cx="22.4" cy="14.2" rx="1.6" ry="1.0" transform="rotate(-12 22.4 14.2)" fill="#0f172a" />
          <ellipse cx="25.8" cy="17.2" rx="1.5" ry="1.0" transform="rotate(30 25.8 17.2)" fill="#94a3b8" />
          <ellipse cx="19.6" cy="17.8" rx="1.7" ry="1.1" transform="rotate(8 19.6 17.8)" fill="#1e293b" />
          <ellipse cx="15.8" cy="20.0" rx="1.6" ry="1.0" transform="rotate(24 15.8 20.0)" fill="#cbd5e1" />
          <ellipse cx="23.6" cy="19.8" rx="1.6" ry="1.0" transform="rotate(-20 23.6 19.8)" fill="#0f172a" />
          <circle cx="17.8" cy="16.0" r="0.65" fill="#e2e8f0" />
          <circle cx="21.5" cy="16.6" r="0.6" fill="#cbd5e1" />
          <circle cx="20.4" cy="12.2" r="0.65" fill="#94a3b8" />
          <circle cx="12.6" cy="19.6" r="0.65" fill="#64748b" />
          <circle cx="27.4" cy="20.0" r="0.65" fill="#0f172a" />

          {/* Clean ceramic bowl holding the seeds */}
          <path
            d="M7.2 21.8 L32.8 21.8 C31.8 28.8 27.0 32.2 20.0 32.2 C13.0 32.2 8.2 28.8 7.2 21.8 Z"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M9.8 24.4 L30.2 24.4" stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round" />

          {/* Distinct oversized marbled chia seeds spilled in the foreground */}
          <g transform="rotate(-20 11.2 33.4)">
            <ellipse cx="11.2" cy="33.4" rx="2.1" ry="1.3" fill="#1e293b" stroke="#0f172a" strokeWidth="0.55" />
            <circle cx="10.6" cy="33.1" r="0.45" fill="#cbd5e1" />
          </g>
          <g transform="rotate(14 19.8 34.0)">
            <ellipse cx="19.8" cy="34.0" rx="2.2" ry="1.35" fill="#475569" stroke="#0f172a" strokeWidth="0.55" />
            <path d="M18.8 33.6 L20.8 34.2" stroke="#e2e8f0" strokeWidth="0.6" strokeLinecap="round" />
          </g>
          <g transform="rotate(26 28.2 33.2)">
            <ellipse cx="28.2" cy="33.2" rx="2.0" ry="1.25" fill="#1e293b" stroke="#0f172a" strokeWidth="0.55" />
            <circle cx="28.7" cy="33.0" r="0.42" fill="#94a3b8" />
          </g>
        </>
      );

    case 'seeds_flax':
      return (
        <>
          {/* Semi di lino: warm olive-wood spoon heaped with tiny glossy mahogany-amber flax seeds + spilled seeds below */}
          {/* Wooden spoon outer shadow & bowl + handle */}
          <path
            d="M35.5 9.2 L26.2 15.2 C23.2 12.6 18.4 12.0 13.6 13.4 C8.8 14.8 6.4 18.2 7.2 21.8 C8.0 25.6 12.4 27.6 18.2 26.8 C22.8 26.2 26.2 23.6 27.4 19.8 L36.4 13.4 C37.2 12.6 36.6 9.8 35.5 9.2 Z"
            fill="#d99345"
            stroke="#8c4c16"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Wood-grain lines on handle & lower rim */}
          <path
            d="M28.2 16.8 L35.2 11.8 M10.2 24.4 C14.6 26.4 21.0 25.8 25.4 22.4"
            stroke="#a1591d"
            strokeWidth="0.85"
            strokeLinecap="round"
            fill="none"
          />
          {/* Recessed inner spoon cavity */}
          <ellipse
            cx="17.2"
            cy="19.6"
            rx="8.4"
            ry="5.2"
            transform="rotate(-8 17.2 19.6)"
            fill="#7c2d12"
            stroke="#9a5219"
            strokeWidth="0.8"
          />

          {/* Heaped mound of tiny glossy mahogany-amber flax seeds inside the spoon */}
          <path
            d="M9.6 19.4 C11.4 14.8 16.2 13.6 21.0 14.8 C24.0 15.6 25.2 17.8 24.8 19.6 C22.6 22.8 14.2 23.2 9.6 19.4 Z"
            fill="#9a3412"
          />
          {[
            { x: 13.6, y: 16.6, r: -28, c: '#b45309' },
            { x: 17.2, y: 15.6, r: 16, c: '#7c2d12' },
            { x: 20.8, y: 16.4, r: 34, c: '#c2410c' },
            { x: 12.0, y: 18.8, r: 22, c: '#9a3412' },
            { x: 15.6, y: 18.4, r: -14, c: '#b45309' },
            { x: 19.2, y: 18.6, r: 40, c: '#7c2d12' },
            { x: 22.6, y: 18.8, r: -20, c: '#b45309' },
            { x: 14.2, y: 20.6, r: 10, c: '#c2410c' },
            { x: 17.8, y: 20.8, r: -30, c: '#9a3412' },
            { x: 21.0, y: 20.4, r: 24, c: '#7c2d12' },
          ].map((s, i) => (
            <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${s.r})`}>
              <path
                d="M0 -1.8 C1.0 -0.6 1.2 0.8 0.6 1.7 C0.2 2.1 -0.2 2.1 -0.6 1.7 C-1.2 0.8 -1.0 -0.6 0 -1.8 Z"
                fill={s.c}
                stroke="#431407"
                strokeWidth="0.35"
              />
              <circle cx="-0.3" cy="-0.4" r="0.32" fill="#fde68a" opacity="0.8" />
            </g>
          ))}

          {/* Spilled glossy flax seeds scattered across foreground */}
          {[
            { x: 9.8, y: 30.2, r: -48, c: '#9a3412' },
            { x: 13.8, y: 31.8, r: 24, c: '#b45309' },
            { x: 18.0, y: 30.6, r: -18, c: '#7c2d12' },
            { x: 22.4, y: 32.0, r: 52, c: '#c2410c' },
            { x: 26.8, y: 30.0, r: -30, c: '#9a3412' },
            { x: 31.2, y: 31.6, r: 16, c: '#b45309' },
          ].map((s, i) => (
            <g key={`fg-${i}`} transform={`translate(${s.x} ${s.y}) rotate(${s.r}) scale(1.25)`}>
              <path
                d="M0 -2.0 C1.1 -0.7 1.3 0.9 0.7 1.9 C0.2 2.3 -0.2 2.3 -0.7 1.9 C-1.3 0.9 -1.1 -0.7 0 -2.0 Z"
                fill={s.c}
                stroke="#431407"
                strokeWidth="0.4"
              />
              <path d="M-0.4 -0.7 L-0.3 0.7" stroke="#fef3c7" strokeWidth="0.4" strokeLinecap="round" opacity="0.82" />
            </g>
          ))}
        </>
      );

    case 'iced_tea':
      return (
        <>
          <path d="M22.5 13 L25.5 7 L29.5 7" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M12.5 13 L27.5 13 L25.5 32.5 C25.3 33.8 24.5 34.5 23.2 34.5 L16.8 34.5 C15.5 34.5 14.7 33.8 14.5 32.5 Z" fill="#b45309" />
          <rect x="15.5" y="16" width="5.5" height="5.5" rx="1" fill="#e0f2fe" opacity="0.85" />
          <circle cx="25.5" cy="14" r="4" fill="#facc15" />
        </>
      );

    case 'white_wine': {
      const isProsecco = /\b(?:prosecco|spumant\w*|franciacorta|champagne|brut)\b/.test(combinedNorm);
      return (
        <>
          <ellipse cx="18.5" cy="34.5" rx="11.2" ry="1.8" fill="#365314" opacity="0.18" />
          {/* Gold foil neck capsule */}
          <rect x="12.6" y="5.8" width="4.4" height="4.2" rx="0.9" fill="#eab308" stroke="#854d0e" strokeWidth="0.8" />
          {/* Olive-lime chilled white wine bottle */}
          <path
            d="M12.6 10.0 L17.0 10.0 L17.8 14.0 L20.6 17.8 L20.6 32.8 C20.6 34.0 19.8 34.6 18.6 34.6 L11.0 34.6 C9.8 34.6 9.0 34.0 9.0 32.8 L9.0 17.8 L11.8 14.0 Z"
            fill="#65a30d"
            stroke="#365314"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path d="M13.2 11.0 L12.5 14.2 L10.2 18.0 L10.2 33.0 L11.8 33.0 L11.8 18.2 L13.8 14.4 L14.2 11.0 Z" fill="#bef264" opacity="0.52" />
          <rect x="10.4" y="20.6" width="8.8" height="7.4" rx="1.1" fill="#fefce8" stroke="#a16207" strokeWidth="0.7" />
          <path d="M12.0 23.0 L17.6 23.0" stroke="#ca8a04" strokeWidth="1.05" strokeLinecap="round" />
          <path d="M12.6 25.4 L17.0 25.4" stroke="#65a30d" strokeWidth="0.8" strokeLinecap="round" opacity="0.65" />
          {/* Tall flute crystal glass with golden straw wine */}
          <path
            d="M24.2 13.8 L30.2 13.8 L29.2 24.0 C29.0 25.8 28.1 26.6 27.2 26.6 C26.3 26.6 25.4 25.8 25.2 24.0 Z"
            fill="#fef9c3"
            stroke="#64748b"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          <path
            d="M24.6 16.6 L29.8 16.6 L29.0 23.8 C28.8 25.2 28.0 25.8 27.2 25.8 C26.4 25.8 25.6 25.2 25.4 23.8 Z"
            fill="#fde047"
          />
          <path d="M25.6 17.6 L26.0 23.6" stroke="#ffffff" strokeWidth="0.85" strokeLinecap="round" opacity="0.82" />
          {isProsecco && (
            <>
              <circle cx="27.0" cy="21.6" r="0.55" fill="#ffffff" opacity="0.9" />
              <circle cx="28.0" cy="19.2" r="0.6" fill="#ffffff" opacity="0.9" />
              <circle cx="26.8" cy="17.8" r="0.5" fill="#ffffff" opacity="0.9" />
            </>
          )}
          <path d="M27.2 26.6 L27.2 33.8 M24.2 33.8 L30.2 33.8" stroke="#64748b" strokeWidth="1.45" strokeLinecap="round" />
        </>
      );
    }

    case 'aperitif':
      return (
        <>
          <ellipse cx="20" cy="34.4" rx="7.6" ry="1.7" fill="#7c2d12" opacity="0.18" />
          {/* Orange wheel garnish perched on glass rim */}
          <circle cx="25.0" cy="13.8" r="4.0" fill="#f97316" stroke="#9a3412" strokeWidth="0.85" />
          <circle cx="25.0" cy="13.8" r="2.8" fill="#fed7aa" />
          <circle cx="25.0" cy="13.8" r="2.1" fill="#fb923c" />
          {/* Balloon spritz wine glass */}
          <path
            d="M11.8 12.6 L28.2 12.6 L27.2 21.0 C26.6 24.8 23.6 27.0 20.0 27.0 C16.4 27.0 13.4 24.8 12.8 21.0 Z"
            fill="#f1f5f9"
            stroke="#64748b"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Glowing sunset-orange bitter spritz liquid */}
          <path
            d="M12.4 14.8 L27.6 14.8 L26.8 20.8 C26.3 24.0 23.4 26.0 20.0 26.0 C16.6 26.0 13.7 24.0 13.2 20.8 Z"
            fill="#f97316"
          />
          <ellipse cx="20.0" cy="14.8" rx="7.6" ry="1.3" fill="#fb923c" />
          {/* Translucent ice cube + straw */}
          <rect x="16.0" y="16.2" width="4.4" height="4.4" rx="1.0" transform="rotate(-14 18.2 18.4)" fill="#fef3c7" opacity="0.58" stroke="#ffffff" strokeWidth="0.5" />
          <path d="M17.2 15.8 L14.4 7.4" stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" />
          {/* Glass rim highlight + stem */}
          <path d="M13.8 16.4 C14.0 20.4 14.8 22.8 16.4 24.2" stroke="#ffffff" strokeWidth="1.05" strokeLinecap="round" fill="none" opacity="0.72" />
          <path d="M20.0 27.0 L20.0 34.0 M15.2 34.0 L24.8 34.0" stroke="#64748b" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'mentadent':
      return (
        <g transform="rotate(-14 20 20)">
          {/* Subtle top/bottom carton shadow rim */}
          <rect
            x="3.2"
            y="14.2"
            width="33.6"
            height="12.8"
            rx="0.9"
            fill="#cbd5e1"
            opacity="0.45"
          />
          {/* White main rectangular carton */}
          <rect
            x="3.2"
            y="13.4"
            width="33.6"
            height="12.8"
            rx="0.85"
            fill="#f8fafc"
            stroke="#94a3b8"
            strokeWidth="0.65"
          />
          {/* Tiny green fold sliver on far left edge */}
          <rect x="3.4" y="15.0" width="0.45" height="9.8" fill="#16a34a" opacity="0.7" />

          {/* Curved grey-silver transition into rich emerald green right section */}
          <path
            d="M21.8 13.7 C20.6 18.2 19.6 22.8 17.8 25.9 L36.4 25.9 L36.4 13.7 Z"
            fill="#94a3b8"
            opacity="0.55"
          />
          <path
            d="M22.2 13.7 C21.0 18.2 20.1 22.8 18.4 25.9 L36.4 25.9 C36.6 25.9 36.6 25.7 36.6 25.4 L36.6 14.2 C36.6 13.9 36.4 13.7 36.1 13.7 Z"
            fill="#04783a"
          />
          {/* Bright emerald diagonal glow */}
          <path
            d="M23.8 13.7 L31.2 13.7 L26.0 25.9 L20.0 25.9 Z"
            fill="#16a34a"
            opacity="0.38"
          />
          {/* Subtle lime-silver horizontal stripe accents on far right */}
          <g stroke="#bef264" strokeWidth="0.38" opacity="0.48">
            <line x1="29.4" y1="15.2" x2="36.4" y2="15.2" />
            <line x1="29.0" y1="16.6" x2="36.4" y2="16.6" />
            <line x1="28.8" y1="18.0" x2="36.4" y2="18.0" />
            <line x1="28.8" y1="21.8" x2="36.4" y2="21.8" />
            <line x1="29.2" y1="23.2" x2="36.4" y2="23.2" />
            <line x1="29.6" y1="24.6" x2="36.4" y2="24.6" />
          </g>

          {/* Left white panel: grey micro header, navy "mentadent", ANDI & recycle badges */}
          <line x1="6.4" y1="15.6" x2="17.2" y2="15.6" stroke="#94a3b8" strokeWidth="0.55" strokeLinecap="round" />
          <text
            x="11.8"
            y="20.4"
            textAnchor="middle"
            fill="#0f244d"
            fontSize="3.45"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            letterSpacing="-0.2"
          >
            mentadent
          </text>
          {/* Mini navy ANDI square seal */}
          <rect x="4.6" y="22.1" width="2.7" height="2.4" rx="0.25" fill="#1e3a8a" />
          <rect x="5.0" y="22.8" width="1.9" height="1.1" rx="0.15" fill="#e2e8f0" opacity="0.92" />
          {/* Mini green recycle circle */}
          <circle cx="8.8" cy="23.3" r="1.05" fill="none" stroke="#16a34a" strokeWidth="0.45" strokeDasharray="1.6 0.65" />
          <line x1="10.4" y1="22.8" x2="13.4" y2="22.8" stroke="#04783a" strokeWidth="0.4" strokeLinecap="round" opacity="0.8" />
          <line x1="10.4" y1="23.7" x2="12.6" y2="23.7" stroke="#04783a" strokeWidth="0.4" strokeLinecap="round" opacity="0.7" />

          {/* Bold silver-white "P" on green section */}
          <text
            x="23.6"
            y="20.3"
            textAnchor="middle"
            fill="#f1f5f9"
            fontSize="6.1"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          >
            P
          </text>
          {/* Compact white bars beside P ("PREVENZIONE COMPLETA") & bottom line */}
          <line x1="25.9" y1="18.0" x2="29.0" y2="18.0" stroke="#ffffff" strokeWidth="0.55" strokeLinecap="round" opacity="0.92" />
          <line x1="25.9" y1="19.3" x2="28.6" y2="19.3" stroke="#ffffff" strokeWidth="0.55" strokeLinecap="round" opacity="0.88" />
          <line x1="21.9" y1="22.2" x2="28.4" y2="22.2" stroke="#dcfce7" strokeWidth="0.45" strokeLinecap="round" opacity="0.85" />
          <line x1="21.6" y1="23.4" x2="26.5" y2="23.4" stroke="#dcfce7" strokeWidth="0.45" strokeLinecap="round" opacity="0.75" />

          {/* Right white circular tooth protection seal */}
          <circle cx="32.7" cy="19.8" r="3.15" fill="#f8fafc" stroke="#065f46" strokeWidth="0.45" />
          <circle cx="32.7" cy="19.8" r="2.25" fill="#04783a" />
          {/* Tiny white molar tooth */}
          <path
            d="M31.6 18.8 C31.6 18.1 32.2 17.9 32.7 18.2 C33.2 17.9 33.8 18.1 33.8 18.8 C33.8 19.6 33.5 21.1 33.1 21.1 C32.9 21.1 32.8 20.5 32.7 20.2 C32.6 20.5 32.5 21.1 32.3 21.1 C31.9 21.1 31.6 19.6 31.6 18.8 Z"
            fill="#f8fafc"
          />
          <ellipse cx="32.7" cy="19.6" rx="1.85" ry="0.55" fill="none" stroke="#86efac" strokeWidth="0.3" opacity="0.85" />

          {/* Subtle top glossy carton sheen */}
          <line x1="4.0" y1="14.2" x2="35.8" y2="14.2" stroke="#ffffff" strokeWidth="0.55" opacity="0.5" />
        </g>
      );

    case 'toothpaste':
      return (
        <>
          <path d="M11 26 L26 11 L30.5 15.5 L15.5 30.5 Z" fill="#0ea5e9" />
          <path d="M26 11 L29 8 L33 12 L30.5 15.5 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.1" />
          <path d="M10.5 25.5 L16 31 L12 33 L8.5 29.5 Z" fill="#0284c7" />
          <path d="M16 21 L23 14" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );

    case 'deodorant':
      return (
        <>
          <ellipse cx="20" cy="11.5" rx="6.2" ry="4.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.1" />
          <rect x="13" y="13.5" width="14" height="20" rx="3.5" fill="#0d9488" />
          <rect x="15" y="19" width="10" height="8" rx="1.5" fill="#ffffff" />
        </>
      );

    case 'perfume': {
      const isLavender =
        /\b(lavand\w*|lilla|iris|viola|violett\w*|orchide\w*)\b/.test(combinedNorm);
      const isFloralRose =
        /\b(ros[ae]|peoni\w*|fior\w*|cilieg\w*|vanigli\w*|muschio\s+bianco|talc\w*|cotone)\b/.test(
          combinedNorm
        );
      const isFreshAqua =
        /\b(mare|marin\w*|fresc\w*|ocean\w*|brezza|blu|acqua|bergamotto)\b/.test(combinedNorm);

      const glassFill = isLavender
        ? '#f5f3ff'
        : isFloralRose
          ? '#fff1f2'
          : isFreshAqua
            ? '#f0f9ff'
            : '#fffbeb';
      const liquidFill = isLavender
        ? '#a855f7'
        : isFloralRose
          ? '#f43f5e'
          : isFreshAqua
            ? '#0ea5e9'
            : '#f59e0b';
      const liquidTop = isLavender
        ? '#c084fc'
        : isFloralRose
          ? '#fb7185'
          : isFreshAqua
            ? '#38bdf8'
            : '#fbbf24';
      const strokeColor = isLavender
        ? '#7e22ce'
        : isFloralRose
          ? '#be123c'
          : isFreshAqua
            ? '#0369a1'
            : '#b45309';
      const mistColor = isLavender
        ? '#c084fc'
        : isFloralRose
          ? '#fda4af'
          : isFreshAqua
            ? '#7dd3fc'
            : '#fcd34d';

      return (
        <>
          <rect x="15.8" y="6.8" width="8.4" height="4.8" rx="1.3" fill="#fbbf24" stroke="#b45309" strokeWidth="1.1" />
          <rect x="17.2" y="11.6" width="5.6" height="2.6" rx="0.6" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
          <circle cx="27" cy="9" r="1.05" fill={mistColor} />
          <circle cx="30" cy="7.4" r="0.85" fill={mistColor} />
          <circle cx="30.4" cy="10.8" r="0.85" fill={mistColor} />
          <path
            d="M16 14.2 H24 L27.8 17.5 C28.6 18.2 29 19.2 29 20.3 V31.4 C29 33 27.7 34.2 26.1 34.2 H13.9 C12.3 34.2 11 33 11 31.4 V20.3 C11 19.2 11.4 18.2 12.2 17.5 Z"
            fill={glassFill}
            stroke={strokeColor}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M12.2 21.8 H27.8 V31.2 C27.8 32.2 27 33 26 33 H14 C13 33 12.2 32.2 12.2 31.2 Z"
            fill={liquidFill}
          />
          <ellipse cx="20" cy="21.8" rx="7.8" ry="1.3" fill={liquidTop} />
          <rect
            x="14.8"
            y="23.5"
            width="10.4"
            height="6.2"
            rx="1.3"
            fill="#ffffff"
            opacity="0.93"
            stroke={strokeColor}
            strokeWidth="0.8"
          />
          <line x1="17" y1="26.6" x2="23" y2="26.6" stroke={strokeColor} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M13.4 18.4 V29.4" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.78" />
        </>
      );
    }

    case 'wax_strips':
      return (
        <>
          {/* Back angled backing strip */}
          <rect
            x="9.5"
            y="10.5"
            width="16.5"
            height="22"
            rx="2.6"
            transform="rotate(-12 17.75 21.5)"
            fill="#fdf2f8"
            stroke="#f472b6"
            strokeWidth="1.2"
          />
          {/* Front wax strip card */}
          <path
            d="M13 8.5 H25 L29.5 13 V31.5 C29.5 32.8 28.5 33.8 27.2 33.8 H15.3 C14 33.8 13 32.8 13 31.5 Z"
            fill="#fff1f2"
            stroke="#e11d48"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          {/* Inner rose-amber wax gel pad */}
          <rect
            x="15.5"
            y="14"
            width="11.5"
            height="16.5"
            rx="1.8"
            fill="#fb7185"
            stroke="#f43f5e"
            strokeWidth="0.9"
          />
          {/* Glossy wax sheen */}
          <path
            d="M17.2 16.5 L20.5 16.5 M17.2 16.5 L17.2 21.5"
            stroke="#ffe4e6"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />
          {/* Peeling corner fold */}
          <path
            d="M25 8.5 L29.5 13 H26.2 C25.5 13 25 12.5 25 11.8 Z"
            fill="#fda4af"
            stroke="#e11d48"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </>
      );

    case 'detergent_pod':
      return (
        <>
          <rect x="9" y="11" width="22" height="18" rx="5.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
          <path d="M11.5 16.5 C15 13 20 13 20 20 C20 27 25 27 28.5 23.5" fill="none" stroke="#0ea5e9" strokeWidth="4.8" strokeLinecap="round" />
          <circle cx="15.5" cy="23.5" r="3.2" fill="#22c55e" />
          <circle cx="24.5" cy="16.5" r="3.2" fill="#f97316" />
        </>
      );

    case 'cable':
      return (
        <>
          <rect x="15" y="7.5" width="10" height="5.5" rx="1.2" fill="#94a3b8" />
          <rect x="14" y="13" width="12" height="7.5" rx="2" fill="#334155" />
          <path d="M20 20.5 L20 28 C20 31.5 14 31.5 14 27.5" stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </>
      );

    case 'scissors':
      return (
        <>
          <path d="M13 24 L27.5 9.5 M27 24 L12.5 9.5" stroke="#94a3b8" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="13" cy="27.5" r="4.2" fill="none" stroke="#ef4444" strokeWidth="2.5" />
          <circle cx="27" cy="27.5" r="4.2" fill="none" stroke="#ef4444" strokeWidth="2.5" />
        </>
      );

    case 'umbrella':
      return (
        <>
          <path d="M7.5 21 C7.5 12.5 13 8 20 8 C27 8 32.5 12.5 32.5 21 Z" fill="#2563eb" />
          <path d="M20 8 L20 30.5 C20 33 17 34 15.5 32.5" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </>
      );

    case 'lighter':
      return (
        <>
          <path d="M20 6.5 C22.5 9.5 22.5 12.5 20 13.5 C17.5 12.5 17.5 9.5 20 6.5 Z" fill="#f97316" />
          <rect x="14.5" y="14.5" width="11" height="4" rx="1" fill="#94a3b8" />
          <rect x="14" y="18.5" width="12" height="15.5" rx="2" fill="#ef4444" />
        </>
      );

    case 'metronome':
      return (
        <>
          {/* Wooden pyramidal body */}
          <path
            d="M14.2 8.2 C14.5 7 15.4 6.5 20 6.5 C24.6 6.5 25.5 7 25.8 8.2 L30.2 32.8 C30.4 34 29.6 34.8 28.4 34.8 L11.6 34.8 C10.4 34.8 9.6 34 9.8 32.8 Z"
            fill="#9a3412"
            stroke="#7c2d12"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Base trim */}
          <rect x="9.5" y="31.2" width="21" height="3.8" rx="1.4" fill="#7c2d12" />
          <circle cx="13" cy="35.3" r="1.2" fill="#451a03" />
          <circle cx="27" cy="35.3" r="1.2" fill="#451a03" />
          {/* Recessed metallic dial plate */}
          <path
            d="M16.2 10 L23.8 10 L26.2 29.5 L13.8 29.5 Z"
            fill="#fef3c7"
            stroke="#b45309"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Tempo scale ticks */}
          <line x1="20" y1="11.8" x2="20" y2="28" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="1.8 1.8" />
          <line x1="17.2" y1="14.5" x2="22.8" y2="14.5" stroke="#d97706" strokeWidth="1" strokeLinecap="round" />
          <line x1="16.8" y1="19" x2="23.2" y2="19" stroke="#d97706" strokeWidth="1" strokeLinecap="round" />
          <line x1="16.4" y1="23.5" x2="23.6" y2="23.5" stroke="#d97706" strokeWidth="1" strokeLinecap="round" />
          {/* Swinging pendulum rod + sliding brass weight */}
          <line x1="20" y1="28.5" x2="27.2" y2="10.2" stroke="#334155" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M22.2 15.2 L26.2 16.8 L24.6 20.8 L20.6 19.2 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="20" cy="28.6" r="1.8" fill="#64748b" />
        </>
      );

    case 'music':
      return (
        <>
          <rect x="8.5" y="8" width="23" height="24" rx="5.5" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="1.2" />
          <path d="M17.5 26 V13.5 L26.5 11.5 V23.5" fill="none" stroke="#6d28d9" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M17.5 16.5 L26.5 14.5" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="15.2" cy="26.5" rx="3.2" ry="2.4" fill="#6d28d9" />
          <ellipse cx="24.2" cy="24" rx="3.2" ry="2.4" fill="#6d28d9" />
        </>
      );

    case 'watch':
      return (
        <>
          <circle cx="13" cy="10.5" r="3" fill="#f59e0b" stroke="#b45309" strokeWidth="1.1" />
          <circle cx="27" cy="10.5" r="3" fill="#f59e0b" stroke="#b45309" strokeWidth="1.1" />
          <path d="M13 31.5 L11 34.5 M27 31.5 L29 34.5" stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="20" cy="21" r="11" fill="#0f172a" stroke="#64748b" strokeWidth="1.8" />
          <circle cx="20" cy="21" r="8.6" fill="#f8fafc" />
          <line x1="20" y1="21" x2="20" y2="15.5" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          <line x1="20" y1="21" x2="24.5" y2="23" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="20" cy="21" r="1.4" fill="#0f172a" />
        </>
      );

    case 'cookware':
      return (
        <>
          <circle cx="17.5" cy="20" r="10.2" fill="#334155" stroke="#64748b" strokeWidth="1.4" />
          <circle cx="17.5" cy="20" r="7.5" fill="#475569" />
          <circle cx="17.5" cy="20" r="2.2" fill="#94a3b8" opacity="0.45" />
          <path d="M26.8 20 L35 20" stroke="#1e293b" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="34" cy="20" r="0.9" fill="#cbd5e1" />
        </>
      );

    case 'ladle':
      return (
        <>
          {/* Long vertical ladle handle with hook */}
          <path
            d="M21.5 23.5 L24 8.8 C24.3 6.8 27 6.8 27.3 8.5"
            fill="none"
            stroke="#64748b"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M21.5 23.5 L24 8.8"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* Deep steel soup bowl */}
          <path
            d="M10.5 23.5 H26.5 C26.5 30.2 23 34 18.5 34 C14 34 10.5 30.2 10.5 23.5 Z"
            fill="#94a3b8"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <ellipse cx="18.5" cy="23.5" rx="8" ry="2.4" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
          <path d="M13.5 27.2 C14.2 30 16.2 31.5 18.5 31.5" fill="none" stroke="#e2e8f0" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />
        </>
      );

    case 'wooden_spoon':
      return (
        <>
          {/* Long wooden handle */}
          <path
            d="M17.8 18.2 L32 32.4"
            stroke="#92400e"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M17.8 18.2 L31.6 32"
            stroke="#d97706"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Wooden spoon bowl */}
          <ellipse
            cx="14.2"
            cy="14.2"
            rx="5.4"
            ry="7.4"
            transform="rotate(-45 14.2 14.2)"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="1.3"
          />
          <ellipse
            cx="13.8"
            cy="13.8"
            rx="3.2"
            ry="4.8"
            transform="rotate(-45 13.8 13.8)"
            fill="#f59e0b"
            opacity="0.85"
          />
        </>
      );

    case 'kitchen_spatula':
      return (
        <>
          {/* Ergonomic handle */}
          <path
            d="M23 17 L32.2 7.8"
            stroke="#1e293b"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <circle cx="32.2" cy="7.8" r="0.9" fill="#94a3b8" />
          {/* Steel neck */}
          <path
            d="M19.8 20.2 L23.5 16.5"
            stroke="#64748b"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Slotted turner blade */}
          <path
            d="M7.8 23.2 L16.2 14.8 L24.5 23.1 L16.1 31.5 C15 32.6 13.2 32.6 12.1 31.5 L7.8 27.2 C6.7 26.1 6.7 24.3 7.8 23.2 Z"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="12.5" y1="22.8" x2="17" y2="18.3" stroke="#475569" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="15.2" y1="25.5" x2="19.7" y2="21" stroke="#475569" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'dustpan':
      return (
        <>
          {/* Angled dustpan handle with hanging hole */}
          <path
            d="M24 16 L32.8 7.2"
            stroke="#0284c7"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <circle cx="32.6" cy="7.4" r="1.1" fill="#e0f2fe" />
          {/* Dustpan sloped scoop tray */}
          <path
            d="M7.5 22.8 L19.8 11.8 L28.8 20.8 L17.4 33 C16.3 34.1 14.5 34.1 13.4 33 L7.5 27.1 C6.4 26 6.4 23.9 7.5 22.8 Z"
            fill="#38bdf8"
            stroke="#0369a1"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Inner tray shading */}
          <path
            d="M11 23.5 L19.6 15.2 L24.8 20.4 L16.5 29 Z"
            fill="#7dd3fc"
            opacity="0.7"
          />
          {/* Dark front rubber lip */}
          <path
            d="M7.2 25.5 L15.2 33.5"
            stroke="#1e293b"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>
      );

    case 'fork':
      return (
        <>
          {/* Four metallic prongs */}
          <line x1="15.2" y1="6.8" x2="15.2" y2="15.2" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="18.4" y1="6.5" x2="18.4" y2="15.2" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="21.6" y1="6.5" x2="21.6" y2="15.2" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="24.8" y1="6.8" x2="24.8" y2="15.2" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
          {/* Fork head bridge & tapered handle */}
          <path
            d="M14.5 14.8 H25.5 C25.5 18.2 22.8 19.8 21.4 20.4 L22 33.2 C22 34.6 18 34.6 18 33.2 L18.6 20.4 C17.2 19.8 14.5 18.2 14.5 14.8 Z"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="20" y1="21.5" x2="20" y2="32.2" stroke="#f8fafc" strokeWidth="1.1" strokeLinecap="round" />
        </>
      );

    case 'spoon':
      return (
        <>
          <path
            d="M18.6 19.2 L21.4 19.2 L22 33.2 C22 34.6 18 34.6 18 33.2 Z"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <ellipse cx="20" cy="13" rx="5.5" ry="7" fill="#cbd5e1" stroke="#475569" strokeWidth="1.3" />
          <ellipse cx="19.4" cy="12.4" rx="3.2" ry="4.5" fill="#f1f5f9" />
        </>
      );

    case 'kitchen_knife':
      return (
        <>
          {/* Steel blade */}
          <path
            d="M27.5 7.5 C21 10.5 16.5 15.5 15 20.5 L20.5 23.5 L30.5 10.5 C31.2 9.5 29.8 6.8 27.5 7.5 Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Dark handle */}
          <path
            d="M15.2 20.4 L19.8 23 L13 33.5 C12.2 34.6 10.4 34 9.8 33 C9.2 32 9.4 30.8 10.2 29.5 Z"
            fill="#1e293b"
            stroke="#0f172a"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="15.8" cy="24.2" r="0.9" fill="#cbd5e1" />
          <circle cx="13.2" cy="28.4" r="0.9" fill="#cbd5e1" />
        </>
      );

    case 'cutlery':
      return (
        <>
          {/* Fork on left */}
          <line x1="11.2" y1="7.5" x2="11.2" y2="14.5" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="14" y1="7.5" x2="14" y2="14.5" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="16.8" y1="7.5" x2="16.8" y2="14.5" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M10.8 14 H17.2 C17.2 17 15.4 18.2 15.2 18.6 L15.6 33 C15.6 34.2 12.4 34.2 12.4 33 L12.8 18.6 C12.6 18.2 10.8 17 10.8 14 Z"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="1.2"
          />
          {/* Knife on right */}
          <path
            d="M27.2 7.5 C23.5 9 23.2 16 23.2 20.5 H27.2 Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect x="23.6" y="20.5" width="3.8" height="13.2" rx="1.6" fill="#334155" stroke="#0f172a" strokeWidth="1.1" />
        </>
      );

    case 'pot':
      return (
        <>
          {/* Side loop handles */}
          <path d="M9.5 18.5 C6.5 18.5 6.5 22.5 9.5 22.5" fill="none" stroke="#475569" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M30.5 18.5 C33.5 18.5 33.5 22.5 30.5 22.5" fill="none" stroke="#475569" strokeWidth="2.1" strokeLinecap="round" />
          {/* Pot body */}
          <path
            d="M9.5 16 H30.5 V30.5 C30.5 32.5 28.8 33.8 26.8 33.8 H13.2 C11.2 33.8 9.5 32.5 9.5 30.5 Z"
            fill="#94a3b8"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <rect x="12.5" y="19" width="4" height="11.5" rx="1.5" fill="#cbd5e1" opacity="0.65" />
          {/* Lid + knob */}
          <path d="M17.2 10.2 C17.2 8.2 22.8 8.2 22.8 10.2" fill="none" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M8.5 16 C10 11.5 14.5 10.5 20 10.5 C25.5 10.5 30 11.5 31.5 16 Z"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </>
      );

    case 'moka':
      return (
        <>
          {/* Handle */}
          <path d="M27.5 14.5 H32.2 C33.5 14.5 34 15.8 33.6 17.5 L31.2 24.5" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Lid knob */}
          <rect x="18" y="6.2" width="4" height="2.8" rx="1" fill="#1e293b" />
          {/* Top chamber + lid */}
          <path
            d="M12.5 12 L20 9 L27.5 12 L25.5 22 H14.5 Z"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="20" y1="9" x2="20" y2="22" stroke="#94a3b8" strokeWidth="1" />
          {/* Waist */}
          <rect x="14" y="21.5" width="12" height="2.2" rx="1" fill="#475569" />
          {/* Bottom boiler */}
          <path
            d="M14.5 23.7 H25.5 L28 33.8 H12 Z"
            fill="#94a3b8"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="20" y1="23.7" x2="20" y2="33.8" stroke="#cbd5e1" strokeWidth="1.1" />
        </>
      );

    case 'plate':
      return (
        <>
          <circle cx="20" cy="20" r="13.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx="20" cy="20" r="8.6" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1.1" />
          <circle cx="20" cy="20" r="7.2" fill="#ffffff" />
          <path d="M13.5 13.5 A9 9 0 0 1 23 11.5" fill="none" stroke="#cbd5e1" strokeWidth="1.3" strokeLinecap="round" />
        </>
      );

    case 'glass_cup':
      return (
        <>
          <path
            d="M12.5 10 H27.5 L25.2 32.5 C25 33.8 24 34.5 22.8 34.5 H17.2 C16 34.5 15 33.8 14.8 32.5 Z"
            fill="#e0f2fe"
            stroke="#38bdf8"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M13.5 17.5 H26.5 L25.3 30 H14.7 Z" fill="#7dd3fc" opacity="0.6" />
          <ellipse cx="20" cy="10" rx="7.5" ry="2" fill="#f0f9ff" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="16" y1="14" x2="17" y2="28" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
        </>
      );

    case 'mug':
      return (
        <>
          {/* Steam */}
          <path d="M16 10.5 C15 8.5 17 7.5 16 6" fill="none" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M21 10.5 C20 8.5 22 7.5 21 6" fill="none" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" />
          {/* Handle */}
          <path d="M26.5 16.5 H29.8 C32 16.5 33 18.2 33 21 C33 23.8 32 25.5 29.8 25.5 H26.5" fill="none" stroke="#ea580c" strokeWidth="2.5" strokeLinecap="round" />
          {/* Mug body */}
          <rect x="9.5" y="13.5" width="17.5" height="19.5" rx="3.5" fill="#fb923c" stroke="#c2410c" strokeWidth="1.3" />
          <ellipse cx="18.2" cy="14" rx="8.2" ry="2.2" fill="#fed7aa" stroke="#c2410c" strokeWidth="1.1" />
          <ellipse cx="18.2" cy="14.2" rx="5.8" ry="1.3" fill="#78350f" />
        </>
      );

    case 'bottle_flask':
      return (
        <>
          <circle cx="20" cy="7.5" r="2.2" fill="none" stroke="#475569" strokeWidth="1.6" />
          <rect x="16.8" y="8.5" width="6.4" height="3.8" rx="1" fill="#64748b" />
          <path
            d="M16.5 12.3 H23.5 L25.5 16.2 V32.2 C25.5 33.8 24.3 34.8 22.8 34.8 H17.2 C15.7 34.8 14.5 33.8 14.5 32.2 V16.2 Z"
            fill="#0d9488"
            stroke="#115e59"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <line x1="17.2" y1="18" x2="17.2" y2="30" stroke="#5eead4" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        </>
      );

    case 'cutting_board':
      return (
        <>
          <rect
            x="9"
            y="8.5"
            width="22"
            height="23.5"
            rx="4"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="1.3"
          />
          <rect x="11" y="10.5" width="18" height="19.5" rx="2.6" fill="#f59e0b" opacity="0.55" />
          <circle cx="20" cy="12.5" r="2" fill="#f8fafc" stroke="#92400e" strokeWidth="1.1" />
          <line x1="13" y1="20" x2="27" y2="20" stroke="#b45309" strokeWidth="1.1" strokeLinecap="round" opacity="0.5" />
          <line x1="14" y1="25" x2="25" y2="25" stroke="#b45309" strokeWidth="1.1" strokeLinecap="round" opacity="0.5" />
        </>
      );

    case 'grater':
      return (
        <>
          <path d="M16 9.5 C16 6.8 24 6.8 24 9.5" fill="none" stroke="#475569" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M13 10.5 H27 L29.8 32.5 H10.2 Z"
            fill="#cbd5e1"
            stroke="#475569"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <rect x="9.5" y="31.8" width="21" height="2.6" rx="1" fill="#64748b" />
          <circle cx="16.5" cy="15.5" r="1.1" fill="#334155" />
          <circle cx="20" cy="15.5" r="1.1" fill="#334155" />
          <circle cx="23.5" cy="15.5" r="1.1" fill="#334155" />
          <circle cx="15.5" cy="20.5" r="1.1" fill="#334155" />
          <circle cx="20" cy="20.5" r="1.1" fill="#334155" />
          <circle cx="24.5" cy="20.5" r="1.1" fill="#334155" />
          <circle cx="15" cy="25.5" r="1.1" fill="#334155" />
          <circle cx="20" cy="25.5" r="1.1" fill="#334155" />
          <circle cx="25" cy="25.5" r="1.1" fill="#334155" />
        </>
      );

    case 'colander':
      return (
        <>
          <path d="M9 17.5 C6.2 17.5 6.2 21 9 21" fill="none" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
          <path d="M31 17.5 C33.8 17.5 33.8 21 31 21" fill="none" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M9 17 H31 C30.5 26 26.2 31 20 31 C13.8 31 9.5 26 9 17 Z"
            fill="#38bdf8"
            stroke="#0369a1"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <rect x="14.5" y="31" width="11" height="2.6" rx="1.2" fill="#0284c7" />
          <circle cx="15" cy="21" r="1.1" fill="#e0f2fe" />
          <circle cx="20" cy="21" r="1.1" fill="#e0f2fe" />
          <circle cx="25" cy="21" r="1.1" fill="#e0f2fe" />
          <circle cx="17.5" cy="25.5" r="1.1" fill="#e0f2fe" />
          <circle cx="22.5" cy="25.5" r="1.1" fill="#e0f2fe" />
        </>
      );

    case 'whisk':
      return (
        <>
          {/* Wire balloon loops */}
          <ellipse cx="20" cy="14.5" rx="6.8" ry="8.2" fill="none" stroke="#64748b" strokeWidth="1.4" />
          <ellipse cx="20" cy="14.5" rx="3.4" ry="8.2" fill="none" stroke="#475569" strokeWidth="1.3" />
          <line x1="20" y1="6.5" x2="20" y2="22.5" stroke="#94a3b8" strokeWidth="1.3" />
          {/* Whisk handle */}
          <rect x="18" y="22.2" width="4" height="12.2" rx="2" fill="#334155" stroke="#0f172a" strokeWidth="1.1" />
        </>
      );

    case 'rolling_pin':
      return (
        <>
          {/* Left & right turned handles */}
          <path d="M8.5 31.5 L12.5 27.5 M27.5 12.5 L31.5 8.5" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" />
          {/* Wooden barrel */}
          <rect
            x="10.5"
            y="16.2"
            width="19"
            height="7.6"
            rx="2.2"
            transform="rotate(-45 20 20)"
            fill="#d97706"
            stroke="#92400e"
            strokeWidth="1.3"
          />
          <line x1="14.5" y1="23.5" x2="24" y2="14" stroke="#fde68a" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
        </>
      );

    case 'baking_mat':
      return (
        <>
          {/* Silicone baking mat outer terracotta border */}
          <rect
            x="5.5"
            y="9.5"
            width="29"
            height="21"
            rx="3.2"
            fill="#ea580c"
            stroke="#9a3412"
            strokeWidth="1.2"
          />
          {/* Fiberglass inner baking surface */}
          <rect
            x="7.5"
            y="11.5"
            width="25"
            height="17"
            rx="1.8"
            fill="#fff7ed"
          />
          {/* 3x2 bigné piping ring guides */}
          <circle cx="12.5" cy="16.2" r="2.7" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.05" strokeDasharray="1.8 1.2" />
          <circle cx="20" cy="16.2" r="2.7" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.05" strokeDasharray="1.8 1.2" />
          <circle cx="27.5" cy="16.2" r="2.7" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.05" strokeDasharray="1.8 1.2" />
          <circle cx="12.5" cy="23.8" r="2.7" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.05" strokeDasharray="1.8 1.2" />
          <circle cx="20" cy="23.8" r="2.7" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.05" strokeDasharray="1.8 1.2" />
          <circle cx="27.5" cy="23.8" r="2.7" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.05" strokeDasharray="1.8 1.2" />
          {/* Golden choux puff highlights */}
          <circle cx="12.5" cy="16.2" r="1.45" fill="#f59e0b" />
          <circle cx="20" cy="16.2" r="1.45" fill="#f59e0b" />
          <circle cx="27.5" cy="16.2" r="1.45" fill="#d97706" opacity="0.45" />
          <circle cx="12.5" cy="23.8" r="1.45" fill="#d97706" opacity="0.45" />
          <circle cx="20" cy="23.8" r="1.45" fill="#d97706" opacity="0.45" />
          <circle cx="27.5" cy="23.8" r="1.45" fill="#d97706" opacity="0.45" />
        </>
      );

    case 'container':
      return (
        <>
          {/* Clear container box */}
          <path
            d="M10 15.5 H30 L28.2 31.2 C28 32.5 27 33.2 25.8 33.2 H14.2 C13 33.2 12 32.5 11.8 31.2 Z"
            fill="#e0f2fe"
            stroke="#64748b"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Snap-lock lid */}
          <rect x="8.5" y="11.5" width="23" height="4.2" rx="1.6" fill="#0284c7" stroke="#0369a1" strokeWidth="1.2" />
          <rect x="14.5" y="19.5" width="11" height="5" rx="1.5" fill="#bae6fd" opacity="0.7" />
        </>
      );

    case 'appliance':
      return (
        <>
          <rect x="9.5" y="10" width="21" height="22" rx="4" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.3" />
          <rect x="13" y="13.5" width="14" height="10" rx="2" fill="#0f172a" />
          <path d="M15.5 19.5 Q20 15.5 24.5 19.5" stroke="#38bdf8" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="25" cy="27.5" r="2" fill="#22c55e" />
          <rect x="13" y="26.5" width="7" height="2" rx="1" fill="#94a3b8" />
        </>
      );

    case 'linen':
      return (
        <>
          <rect x="9" y="11" width="22" height="7" rx="3" fill="#0ea5e9" stroke="#0284c7" strokeWidth="1.1" />
          <rect x="9" y="17" width="22" height="7" rx="3" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.1" />
          <rect x="9" y="23" width="22" height="7" rx="3" fill="#7dd3fc" stroke="#0284c7" strokeWidth="1.1" />
          <path d="M12 14.5 H28 M12 20.5 H28 M12 26.5 H28" stroke="#e0f2fe" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'candle':
      return (
        <>
          <path d="M20 6 C22.4 9 22.4 12.2 20 13.4 C17.6 12.2 17.6 9 20 6 Z" fill="#f97316" />
          <path d="M20 8.5 C21.1 10 21.1 11.6 20 12.4 C18.9 11.6 18.9 10 20 8.5 Z" fill="#fde047" />
          <line x1="20" y1="13.4" x2="20" y2="15.8" stroke="#334155" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="13.5" y="15.8" width="13" height="17" rx="2.8" fill="#fef3c7" stroke="#d97706" strokeWidth="1.2" />
          <path d="M14.5 18 C16.5 21 18.5 18.5 20.5 20.5 C22.2 22 24 19 25.5 19.5" fill="none" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'plant':
      return (
        <>
          <path d="M20 22 C15 21.5 11.5 17 13 12.5 C16.5 13 19.5 16.5 20 22 Z" fill="#22c55e" stroke="#15803d" strokeWidth="1" />
          <path d="M20 22 C25 21.5 28.5 17 27 12.5 C23.5 13 20.5 16.5 20 22 Z" fill="#16a34a" stroke="#15803d" strokeWidth="1" />
          <path d="M20 22 C18 16 18.5 10 20 7.5 C21.5 10 22 16 20 22 Z" fill="#4ade80" stroke="#15803d" strokeWidth="1" />
          <rect x="12" y="21.5" width="16" height="3.2" rx="1.2" fill="#ea580c" stroke="#9a3412" strokeWidth="1" />
          <path d="M13.5 24.7 H26.5 L24.5 34 H15.5 Z" fill="#c2410c" stroke="#9a3412" strokeWidth="1.1" strokeLinejoin="round" />
        </>
      );

    case 'bag':
      return (
        <>
          <path d="M15.5 12 C15.5 8.5 24.5 8.5 24.5 12" fill="none" stroke="#334155" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="10.5" y="12" width="19" height="21" rx="4.5" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.2" />
          <rect x="13" y="21" width="14" height="8.5" rx="2.5" fill="#60a5fa" />
          <line x1="15.5" y1="24" x2="24.5" y2="24" stroke="#1e3a8a" strokeWidth="1.4" strokeLinecap="round" />
        </>
      );

    case 'car_part':
      return (
        <>
          <rect x="9" y="15.5" width="22" height="12.5" rx="3.2" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.2" />
          <path d="M12.5 15.5 L15 10.5 H25 L27.5 15.5 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="14.5" cy="28.5" r="3.4" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="25.5" cy="28.5" r="3.4" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="16.5" y="18.5" width="7" height="3" rx="1" fill="#e0f2fe" />
        </>
      );

    case 'book':
      return (
        <>
          <rect x="10.5" y="8" width="19" height="24" rx="2.8" fill="#4f46e5" stroke="#3730a3" strokeWidth="1.2" />
          <rect x="10.5" y="8" width="4" height="24" rx="1.5" fill="#312e81" />
          <rect x="16.5" y="12.5" width="10" height="4.5" rx="1" fill="#e0e7ff" />
          <line x1="16.5" y1="21" x2="26.5" y2="21" stroke="#c7d2fe" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="16.5" y1="25" x2="23.5" y2="25" stroke="#c7d2fe" strokeWidth="1.6" strokeLinecap="round" />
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
        {renderArtVector(artKey, isWholeGrain, name, combinedNorm)}
      </g>
    </svg>
  );
});
