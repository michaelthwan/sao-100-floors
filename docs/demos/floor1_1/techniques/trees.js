import * as baseline from '../shared/plants/tree-cards.js';
import { select } from './select.js';

export const { CARDS, isCard, treeCards } = await select('trees', baseline, {
});
