// "Le prompt de trop" — a 3-minute narrated comic strip pitching the
// national subject of La Nuit de l'Info 2026. Each scene is a comic panel
// that appears on the page; the narration uses the browser's speech
// synthesis (offline). Total duration: 176 s (rule: 170 to 180 s).

export const SCENES = [
  { at: 0, dur: 10, art: '⌨️💥', bubble: 'Tape n’importe quoi…', text: 'Le 4 décembre 2026, 16 h 39. Une étudiante tape n’importe quoi dans le prompt d’une obscure IA. Elle appuie sur Entrée. Grave erreur.' },
  { at: 10, dur: 12, art: '🌀⏳', bubble: 'WHOOOSH', text: 'Flash blanc. Elle est projetée vingt ans plus tard, en 2046. Et là, surprise : l’avenir n’est pas la catastrophe que tout le monde annonçait.' },
  { at: 22, dur: 15, art: '🌳🌍', bubble: 'Le désert recule !', text: 'Au Sahel, la Grande Muraille Verte est achevée. La mer Baltique respire à nouveau. Le paludisme a disparu. Rien de magique : des milliers de personnes, des décennies d’efforts, et un peu de hasard heureux.' },
  { at: 37, dur: 10, art: '🍃🤖', bubble: '1 watt, pas plus.', text: 'Les intelligences artificielles tiennent dans un watt, et elles disent quand elles ne savent pas. Une révolution, apparemment.' },
  { at: 47, dur: 12, art: '💫📉', bubble: 'Non, pas déjà…', text: 'Mais le voyage s’arrête net. Retour en 2026, quelques minutes avant le début de la vingtième Nuit de l’Info. Et ses souvenirs du futur commencent déjà à s’effacer.' },
  { at: 59, dur: 16, art: '🏛️✨', bubble: 'Vite, un musée !', text: 'Alors elle a une idée : un musée. Pas un musée poussiéreux. Le Musée 2046 : les réussites de l’Humanité entre 2006 et 2046. Vingt ans d’histoire bien réelle, et vingt ans de souvenirs du futur, toujours signalés comme de la fiction.' },
  { at: 75, dur: 14, art: '✂️🕳️💉', bubble: 'C’est vrai, ça ?', text: 'Dans les salles : les ciseaux génétiques CRISPR, la première photo d’un trou noir, les vaccins à ARN messager. Six salles, une frise, des visites guidées pour les enfants comme pour les experts.' },
  { at: 89, dur: 18, art: '🧭💬', bubble: 'Je ne sais pas.', text: 'Pour s’y retrouver, il y a Mnémo, un copilote IA. Mais un copilote honnête : il ne répond qu’avec les fiches du musée, affiche sa confiance, et quand on lui demande qui a inventé la téléportation, il répond : je ne sais pas, et je ne vais pas l’inventer.' },
  { at: 107, dur: 12, art: '🔌🛟', bubble: 'Panne ? Même pas peur.', text: 'L’IA tombe en panne ? Le musée continue, en mode sans IA. Sans Internet ? Il tient dans une image Docker plus légère qu’une photo de vacances.' },
  { at: 119, dur: 14, art: '🎰🪙', bubble: 'Rien ne va plus !', text: 'Et pour donner envie de revenir : le Casino du Temps. Une roue qui apprend vos goûts, une croupière IA qui bluffe… honnêtement. On n’y mise que de la curiosité. Zéro euro, promis.' },
  { at: 133, dur: 12, art: '♿☕', bubble: 'Ouvert à toutes et tous', text: 'Le tout navigable au clavier, lisible à voix haute, avec du contraste, du facile à lire… et même une machine à café pour patienter pendant les chargements.' },
  { at: 145, dur: 15, art: '🌙👩‍💻👨‍💻', bubble: 'Nuitudiants, à vous !', text: 'Parce que le vrai message de 2046, c’est celui-là : l’avenir ne nous tombe pas dessus. Il se construit, une nuit après l’autre, par des gens comme vous, les Nuitudiantes et les Nuitudiants.' },
  { at: 160, dur: 16, art: '⏳➡️🚀', bubble: 'On se voit en 2046 ?', text: 'Le Musée 2046 est ouvert. Venez le visiter, posez une question à Mnémo, et surtout, gardez vos souvenirs du futur. Nous, on a déjà commencé à les construire. Bonne Nuit de l’Info !' }
];

export const TOTAL = SCENES.at(-1).at + SCENES.at(-1).dur; // 176 s
