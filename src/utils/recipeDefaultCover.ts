import { RecipeCategory } from '../types/home';
import primiCoverImg from '../assets/images/recipe_primi_cover_1797189498096.jpg';
import secondiCoverImg from '../assets/images/recipe_secondi_cover_1797189497824.jpg';
import contorniCoverImg from '../assets/images/recipe_contorni_cover_1797189498803.jpg';
import antipastiCoverImg from '../assets/images/recipe_antipasti_cover_1797189498447.jpg';
import lievitatiCoverImg from '../assets/images/recipe_lievitati_cover_1797189498823.jpg';
import dolciCoverImg from '../assets/images/recipe_dolci_cover_1797189498181.jpg';
import cacioPepeImg from '../assets/images/dish_cacio_pepe_1797190142993.jpg';
import amatricianaImg from '../assets/images/dish_amatriciana_1797190143692.jpg';
import pestoPastaImg from '../assets/images/dish_pesto_pasta_1797190144452.jpg';
import lasagnaImg from '../assets/images/dish_lasagna_1797190146136.jpg';
import risottoImg from '../assets/images/dish_risotto_1797190144654.jpg';
import chocolateCakeImg from '../assets/images/dish_chocolate_cake_1797190147238.jpg';
import pastaCeciImg from '../assets/images/dish_pasta_ceci_1797198639505.jpg';
import pastaFagioliImg from '../assets/images/dish_pasta_fagioli_1797198638727.jpg';
import pastaPiselliImg from '../assets/images/dish_pasta_piselli_1797198640294.jpg';
import cannoliImg from '../assets/images/dish_cannoli_1797198639437.jpg';
import cheesecakeImg from '../assets/images/dish_cheesecake_1797198640930.jpg';
import tortaMeleImg from '../assets/images/dish_torta_mele_1797198639620.jpg';

function normalizeDishTitle(raw?: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SPECIFIC_DISH_COVERS: ReadonlyArray<{
  pattern: RegExp;
  image: string;
}> = [
  // Classic pasta & legume dishes (distinct per dish)
  {
    pattern: /\b(?:pasta\s+(?:e|con(?:\s+i)?)\s+ceci|zuppa\s+di\s+ceci)\b/,
    image: pastaCeciImg,
  },
  {
    pattern: /\b(?:pasta\s+(?:e|con(?:\s+i)?)\s+fagioli|zuppa\s+di\s+fagioli)\b/,
    image: pastaFagioliImg,
  },
  {
    pattern: /\b(?:pasta\s+(?:e|con(?:\s+i)?)\s+piselli|risi\s+e\s+bisi)\b/,
    image: pastaPiselliImg,
  },
  {
    pattern: /\bcacio\s+e\s+pepe\b/,
    image: cacioPepeImg,
  },
  {
    pattern: /\bamatriciana\b/,
    image: amatricianaImg,
  },
  {
    pattern: /\bcarbonara\b/,
    image: primiCoverImg,
  },
  {
    pattern:
      /\b(?:pasta|trofie|spaghetti|linguine|trenette|penne|fusilli|gnocchi|bavette|tagliatelle)\b.*\bpesto\b|\bpesto\s+(?:alla\s+genovese|di\s+basilico)\b|^pesto$/,
    image: pestoPastaImg,
  },
  {
    pattern: /\b(?:lasagn\w*|cannellon\w*|pasta\s+al\s+forno|timballo)\b/,
    image: lasagnaImg,
  },
  {
    pattern: /\b(?:risott\w*|riso\s+(?:allo\s+zafferano|alla\s+milanese)|paella)\b/,
    image: risottoImg,
  },
  // Desserts (distinct per iconic dessert)
  {
    pattern: /\btiramis[u]?\b/,
    image: dolciCoverImg,
  },
  {
    pattern: /\bcannol[oi]\b/,
    image: cannoliImg,
  },
  {
    pattern: /\bcheesecake\b/,
    image: cheesecakeImg,
  },
  {
    pattern: /\b(?:torta\s+(?:di|alle)\s+mel[ae]|strudel\s+(?:di|alle)\s+mel[ae]|torta\s+di\s+pere)\b/,
    image: tortaMeleImg,
  },
  {
    pattern:
      /\b(?:tenerina|brownie\w*|torta\s+(?:al\s+)?cioccolat\w*|torta\s+(?:al\s+)?cacao|torta\s+caprese|sacher\w*|mud\s*cake|salame\s+(?:di|al)\s+cioccolato)\b/,
    image: chocolateCakeImg,
  },
  // Bakery & Bread
  {
    pattern:
      /\b(?:focacci\w*|pane(?!\s+(?:grattugiato|grattato))|pagnott\w*|filone|ciabatt\w*|schiacciat\w*|lievito\s+madre)\b/,
    image: lievitatiCoverImg,
  },
  // Antipasti
  {
    pattern: /\b(?:bruschett\w*|crostin\w*|antipast\w*|aperitiv\w*|tagliere)\b/,
    image: antipastiCoverImg,
  },
  // Roast / Steak main courses
  {
    pattern:
      /\b(?:tagliata|bistecca|fiorentina|costata|filetto\s+(?:di\s+)?(?:manzo|vitello)|arrosto|roast\s*beef|controfiletto)\b/,
    image: secondiCoverImg,
  },
  // Roasted vegetables side dishes
  {
    pattern:
      /\b(?:verdur\w*\s+(?:grigliat\w*|al\s+forno|arrost\w*|in\s+padella)|ratatouille|caponata|peperonata|cianfotta|contorno\s+di\s+verdur\w*)\b/,
    image: contorniCoverImg,
  },
];

export function getDefaultRecipeCover(
  _category: RecipeCategory,
  title?: string,
  _ingredients?: string[]
): string | null {
  const norm = normalizeDishTitle(title);
  if (!norm) return null;

  for (const entry of SPECIFIC_DISH_COVERS) {
    if (entry.pattern.test(norm)) {
      return entry.image;
    }
  }

  return null;
}
