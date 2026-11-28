// Without the league file: chapters must still draw if league.json fails to load (every 3rd club). Leagues 2, 4, 6… of the index.
import { sweep } from "./storySweep";

sweep({ w: 640, h: 420, withLeague: false, every: 3, part: 1 });
