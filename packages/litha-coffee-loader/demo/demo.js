import { createCoffeeLoader, withCoffee } from '../dist/litha-coffee-loader.js';

const form = document.getElementById('controls');
const FUNNY = [
  'Le stagiaire cherche toujours la RAM…',
  'Compilation du grain de café en WebAssembly…',
  'Négociation avec la machine : elle veut des congés…',
  'Le café est en train de lire les CGU…',
  'Dernière gorgée de patience…'
];

function options() {
  const data = new FormData(form);
  return {
    drink: data.get('drink'),
    sound: data.get('sound') === 'on',
    autoClose: Number(data.get('autoClose')) || false,
    messages: data.get('funny') === 'on' ? FUNNY : undefined,
    colors: {
      machine: data.get('machine'),
      accent: data.get('accent'),
      coffee: data.get('coffee'),
      background: data.get('background')
    }
  };
}

let loader;
function getLoader() {
  loader ||= createCoffeeLoader();
  return loader.configure(options());
}

document.getElementById('determinate').addEventListener('click', () => {
  const l = getLoader();
  l.start({ progress: 0 });
  let p = 0;
  const t = setInterval(() => {
    p += Math.random() * 12;
    l.setProgress(p);
    if (p >= 100) clearInterval(t);
  }, 350);
  l.on('close', () => clearInterval(t));
});

document.getElementById('indeterminate').addEventListener('click', () => {
  const l = getLoader();
  l.start();
  setTimeout(() => l.done(), 4000);
});

document.getElementById('fetch').addEventListener('click', async () => {
  const fakeRequest = new Promise((resolve) => setTimeout(() => resolve('ok'), 3000));
  await withCoffee(fakeRequest, { ...options(), title: 'Requête réseau en cours' });
});

const inline = document.getElementById('inline');
document.getElementById('inline-start').addEventListener('click', () => {
  inline.configure({ autoClose: false }).start();
  setTimeout(() => inline.done(), 3500);
});
