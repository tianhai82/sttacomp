import { calcRound, getSeedingOrder, getWinnersRunnerupsAndByes } from "../../../web/src/lib/draw.ts";
const W = 8, R = 0;
const total = W + R, round = calcRound(total), byesCount = round - total;
const pos = Array.from({ length: round }, (_, i) => i + 1);
const so = getSeedingOrder(pos);
console.log("round", round, "byesCount", byesCount);
console.log(getWinnersRunnerupsAndByes(pos, so, R, W, byesCount));
