import React from 'react';
import { normalizeGroceryText } from '../utils/grocerySmartSearch';

export type GroceryArtKey =
  | 'apple'
  | 'banana'
  | 'orange'
  | 'lemon'
  | 'strawberry'
  | 'pear'
  | 'avocado'
  | 'tomato'
  | 'carrot'
  | 'greens'
  | 'potato'
  | 'onion'
  | 'mushroom'
  | 'milk'
  | 'eggs'
  | 'cheese'
  | 'yogurt'
  | 'butter'
  | 'bread'
  | 'pasta'
  | 'rice'
  | 'cookie'
  | 'croissant'
  | 'chocolate'
  | 'coffee'
  | 'poultry'
  | 'meat'
  | 'fish'
  | 'oil'
  | 'water'
  | 'juice'
  | 'frozen'
  | 'paper'
  | 'cleaning'
  | 'pantry';

interface GroceryProductArtProps {
  name: string;
  category?: string;
  className?: string;
  muted?: boolean;
}

const KEYWORD_TO_ART: Array<{ pattern: RegExp; key: GroceryArtKey }> = [
  // Specific fruits
  { pattern: /\b(mela|mele|renett|fuji|golden|stark)\b/, key: 'apple' },
  { pattern: /\b(banana|banane)\b/, key: 'banana' },
  { pattern: /\b(limone|limoni)\b/, key: 'lemon' },
  { pattern: /\b(arancia|arance|mandarin|clementin|pompelm)\b/, key: 'orange' },
  { pattern: /\b(fragol|lampon|mirtill|cilieg|frutti di bosco)\b/, key: 'strawberry' },
  { pattern: /\b(avocado)\b/, key: 'avocado' },
  { pattern: /\b(pera|pere|pesca|pesche|albicocc|uva|kiwi|melone|anguria|ananas|frutta)\b/, key: 'pear' },

  // Specific vegetables
  { pattern: /\b(pomodor|passata|pelati|polpa|sugo|ragu|pesto|ketchup)\b/, key: 'tomato' },
  { pattern: /\b(carota|carote)\b/, key: 'carrot' },
  { pattern: /\b(patat|patatin)\b/, key: 'potato' },
  { pattern: /\b(cipoll|scalogn|aglio)\b/, key: 'onion' },
  { pattern: /\b(fungh|champignon|porcin)\b/, key: 'mushroom' },
  {
    pattern: /\b(insalat|lattuga|rucola|spinac|zucchin|cetriol|fagiolin|broccol|cavol|finocch|sedan|verdur|basilico|prezzemolo)\b/,
    key: 'greens',
  },

  // Dairy & Eggs
  { pattern: /\b(uova|uovo)\b/, key: 'eggs' },
  { pattern: /\b(latte|soia|bevanda vegetale|avena)\b/, key: 'milk' },
  { pattern: /\b(burro|margarina)\b/, key: 'butter' },
  { pattern: /\b(yogurt|kefir|mozzarell|ricotta|mascarpone|philadelphia|stracchino|crescenza|panna|besciamella)\b/, key: 'yogurt' },
  { pattern: /\b(formagg|parmigian|grana|pecorin|provola|provolone|scamorza|sottilett|brie|feta|gorgonzola|asiago|emmental|fontina)\b/, key: 'cheese' },

  // Bakery, Pasta & Breakfast
  { pattern: /\b(pasta|spaghett|penne|fusilli|rigatoni|farfalle|maccheroni|tortell|ravioli|gnocchi|lasagn|tagliatell|bucatini|trofie|orecchiette)\b/, key: 'pasta' },
  { pattern: /\b(riso|risotto|carnaroli|basmati|venere|farro|orzo|cous)\b/, key: 'rice' },
  { pattern: /\b(biscott|fette biscottate|gocciole|macine|pan di stelle|oro saiwa|abbracci|digestive|togo|pavesini|savoiardi|wafer|novellini|tarallucci)\b/, key: 'cookie' },
  { pattern: /\b(brioche|cornett|croissant|merendin|plumcake|torta|cereali|muesli)\b/, key: 'croissant' },
  { pattern: /\b(cioccolat|cacao|nutella|crema spalmabile|marmellat|confettur|miele|zucchero)\b/, key: 'chocolate' },
  { pattern: /\b(caffe|espresso|camomilla|tisana)\b/, key: 'coffee' },
  { pattern: /\b(pane|panin|saltimbocca|bauletto|pancarre|focaccia|piadina|pizza|cracker|grissini|taralli|gallette|pangrattato|sfoglia|brise)\b/, key: 'bread' },

  // Meat & Fish
  { pattern: /\b(pollo|petto|coscia|tacchino|fesa)\b/, key: 'poultry' },
  { pattern: /\b(pesce|tonno|salmone|merluzzo|orata|branzino|gamber|calamar|acciug|alici|sgombro|trota|bastoncini|surimi)\b/, key: 'fish' },
  { pattern: /\b(carne|manzo|vitello|maiale|suino|bistecca|macinato|hamburger|svizzera|salsicc|wurstel|prosciutto|salame|speck|bresaola|pancetta|mortadella|bacon|guanciale)\b/, key: 'meat' },

  // Pantry & Drinks
  { pattern: /\b(olio|aceto)\b/, key: 'oil' },
  { pattern: /\b(acqua)\b/, key: 'water' },
  { pattern: /\b(succo|spremuta|the|te|cola|aranciata|gassosa|tonica|limonata|bibita|birra|vino|prosecco|aperitivo)\b/, key: 'juice' },
  { pattern: /\b(gelat|ghiacciol|surgelat|sofficini|minestrone)\b/, key: 'frozen' },

  // Household
  { pattern: /\b(carta igienica|scottex|rotoloni|tovaglioli|fazzoletti|carta forno)\b/, key: 'paper' },
  { pattern: /\b(detersiv|candeggina|ammorbidente|sgrassatore|lavastoviglie|brillantante|spugn|sapone|shampoo|bagnoschiuma|dentifricio|spazzolin|deodorante|sacch)\b/, key: 'cleaning' },
];

export function resolveGroceryArtKey(name: string, category?: string): GroceryArtKey {
  const norm = normalizeGroceryText(name);
  for (const rule of KEYWORD_TO_ART) {
    if (rule.pattern.test(norm)) {
      return rule.key;
    }
  }

  switch (category) {
    case 'Latticini & Uova':
      return 'cheese';
    case 'Pasta, Riso & Pane':
      return 'pasta';
    case 'Carne & Pesce':
      return 'meat';
    case 'Frutta & Verdura':
      return 'greens';
    case 'Colazione & Dolci':
      return 'cookie';
    case 'Bevande & Acqua':
      return 'juice';
    case 'Surgelati':
      return 'frozen';
    case 'Casa & Altro':
      return 'cleaning';
    default:
      return 'pantry';
  }
}

function renderArtVector(artKey: GroceryArtKey): React.ReactNode {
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

    case 'bread':
      return (
        <>
          <path d="M7.5 23.5 C7.5 16 12.8 11.5 20 11.5 C27.2 11.5 32.5 16 32.5 23.5 L32.5 27.5 C32.5 29.8 30.8 31 28.5 31 L11.5 31 C9.2 31 7.5 29.8 7.5 27.5 Z" fill="#d97706" />
          <path d="M9.5 23 C9.5 17 14 13.5 20 13.5 C26 13.5 30.5 17 30.5 23 L9.5 23 Z" fill="#f59e0b" />
          <path d="M14.5 14.5 L17 18.5 M20 13.8 L22.5 18 M25.5 15 L27.5 18.8" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'pasta':
      return (
        <>
          <path d="M9 14 L18 19 L9 24 C10.2 21 10.2 17 9 14 Z" fill="#f59e0b" />
          <path d="M31 14 L22 19 L31 24 C29.8 21 29.8 17 31 14 Z" fill="#f59e0b" />
          <rect x="17" y="16" width="6" height="6" rx="2" fill="#d97706" />
          <path d="M10 29 C14 26 26 26 30 29" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <circle cx="20" cy="30" r="2.2" fill="#22c55e" />
        </>
      );

    case 'rice':
      return (
        <>
          <path d="M10.5 21 C10.5 14.5 14.5 11.5 20 11.5 C25.5 11.5 29.5 14.5 29.5 21 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
          <path d="M8 21 L32 21 C31.5 28.5 26.5 33 20 33 C13.5 33 8.5 28.5 8 21 Z" fill="#0ea5e9" />
          <path d="M14 17.5 L16 16 M20 15.5 L22.2 16.5 M24.5 18 L26 16.5" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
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

    case 'meat':
      return (
        <>
          <path d="M8.5 22 C8.5 14 14.5 9.5 23.5 10.5 C29.5 11.2 32.5 15.5 32.5 21 C32.5 27.5 27.5 31.5 19 31.5 C12 31.5 8.5 27.5 8.5 22 Z" fill="#e11d48" />
          <path d="M11 21.5 C11 15.5 15.8 12.2 23 13 C27.5 13.5 29.8 16.8 29.8 20.8 C29.8 25.5 26 28.5 19 28.5 C13.5 28.5 11 25.5 11 21.5 Z" fill="#fb7185" />
          <circle cx="16.5" cy="19.5" r="2.8" fill="#ffe4e6" />
          <path d="M22.5 20.5 C24.5 19.5 26.5 20.5 27 22.5" stroke="#ffe4e6" strokeWidth="2" strokeLinecap="round" fill="none" />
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

    case 'oil':
      return (
        <>
          <rect x="17.5" y="6.5" width="5" height="4" rx="1" fill="#b45309" />
          <path d="M17.5 10.5 L22.5 10.5 L23.5 14.5 L27.5 18.5 L27.5 32.5 C27.5 33.8 26.5 34.5 25 34.5 L15 34.5 C13.5 34.5 12.5 33.8 12.5 32.5 L12.5 18.5 L16.5 14.5 Z" fill="#65a30d" />
          <rect x="14" y="21" width="12" height="8.5" rx="1.5" fill="#fef08a" />
          <circle cx="20" cy="25.2" r="2.2" fill="#4d7c0f" />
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

    case 'juice':
      return (
        <>
          <path d="M22.5 15 L25.5 7 L29.5 7" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M12.5 15 L27.5 15 L25.5 33 C25.3 34 24.5 34.5 23.5 34.5 L16.5 34.5 C15.5 34.5 14.7 34 14.5 33 Z" fill="#fb923c" />
          <ellipse cx="20" cy="15" rx="7.5" ry="2" fill="#fed7aa" />
          <circle cx="20" cy="24.5" r="3.4" fill="#facc15" />
        </>
      );

    case 'frozen':
      return (
        <>
          <path d="M12 21 L28 21 L20 35 Z" fill="#f59e0b" />
          <circle cx="16.5" cy="17" r="5" fill="#f472b6" />
          <circle cx="23.5" cy="17" r="5" fill="#60a5fa" />
          <circle cx="20" cy="13" r="5.2" fill="#fef08a" />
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

    case 'cleaning':
      return (
        <>
          <path d="M16 9 L25 9 L26.5 12 L22 12 L22 14.5 L17.5 14.5 L17.5 11.5 L15 11.5 Z" fill="#0284c7" />
          <path d="M15.5 14.5 L24 14.5 L27 21 L27 32.5 C27 33.8 26 34.5 24.5 34.5 L14.5 34.5 C13 34.5 12 33.8 12 32.5 L12 21 Z" fill="#38bdf8" />
          <rect x="14.5" y="21.5" width="10" height="7.5" rx="1.5" fill="#ffffff" />
          <path d="M29.5 9.5 L30.2 11.5 L32 12.2 L30.2 12.9 L29.5 14.8 L28.8 12.9 L27 12.2 L28.8 11.5 Z" fill="#facc15" />
        </>
      );

    case 'pantry':
    default:
      return (
        <>
          <path d="M14 14 L20 8.5 L26 14" stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M9 15 L31 15 L28.5 31 C28.2 32.5 27 33.5 25.5 33.5 L14.5 33.5 C13 33.5 11.8 32.5 11.5 31 Z" fill="#34d399" />
          <rect x="8" y="13.5" width="24" height="3.5" rx="1.7" fill="#059669" />
          <path d="M16 20 L16 28.5 M20 20 L20 28.5 M24 20 L24 28.5" stroke="#ecfdf5" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
  }
}

export function GroceryProductArt({
  name,
  category,
  className = 'w-9 h-9',
  muted = false,
}: GroceryProductArtProps) {
  const artKey = resolveGroceryArtKey(name, category);

  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={`${className} shrink-0 select-none transition-opacity ${
        muted ? 'opacity-80' : 'opacity-100'
      }`}
    >
      {renderArtVector(artKey)}
    </svg>
  );
}
