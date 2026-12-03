// Loads the museum collection (single source of truth: client/data/*.json)
// and builds the search index used for retrieval-augmented answers.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CLIENT_DIR } from './config.js';
import { buildIndex } from '../../client/js/shared/retrieval.js';

const read = (name) => JSON.parse(readFileSync(path.join(CLIENT_DIR, 'data', name), 'utf8'));

export const exhibits = read('exhibits.json');
export const rooms = read('rooms.json');
export const { tours } = read('tours.json');
export const index = buildIndex(exhibits, rooms);
export const exhibitById = new Map(exhibits.map((e) => [e.id, e]));
