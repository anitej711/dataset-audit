// The three match balls in the home page's second scene: photos from Wikimedia Commons, cut out along the ball by
// tools/fetch_balls.py into public/balls/, with each maker's logo from public/brands/. The credits below repeat
// public/balls/SOURCES.json (test/home.test.tsx checks they agree); the CC BY-SA licences require them to be shown.

export interface Ball {
  key: string;
  name: string;
  /** When and where it was used, shown under the name. */
  when: string;
  maker: "adidas" | "nike";
  makerName: string;
  credit: { author: string; licence: string; licenceUrl: string; filePage: string };
}

export const BALLS: Ball[] = [
  {
    key: "tango",
    name: "Adidas Tango",
    when: "1978 World Cup",
    maker: "adidas",
    makerName: "Adidas",
    credit: {
      author: "Warren Rohner",
      licence: "CC BY-SA 2.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/2.0",
      filePage: "https://commons.wikimedia.org/wiki/File:Adidas_Tango.jpg",
    },
  },
  {
    key: "merlin",
    name: "Nike Merlin",
    when: "2019, Brazilian FA (CBF) edition",
    maker: "nike",
    makerName: "Nike",
    credit: {
      author: "Ik ben groot",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      filePage: "https://commons.wikimedia.org/wiki/File:2019_Nike_Merlin_CBF.jpg",
    },
  },
  {
    key: "alrihla",
    name: "Adidas Al Rihla",
    when: "2022 World Cup",
    maker: "adidas",
    makerName: "Adidas",
    credit: {
      author: "HyperionLEO",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      filePage: "https://commons.wikimedia.org/wiki/File:Al-Rihla.jpg",
    },
  },
];

const base = () => import.meta.env.BASE_URL;
export const ballSrc = (b: Ball) => `${base()}balls/${b.key}.webp`;
export const brandSrc = (b: Ball) => `${base()}brands/${b.maker}.png`;
