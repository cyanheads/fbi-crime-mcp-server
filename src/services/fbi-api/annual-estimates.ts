/**
 * @fileoverview Decode the CDE historical estimates workbook or CSV and index each year by state.
 * @module services/fbi-api/annual-estimates
 */
import { serializationError } from '@cyanheads/mcp-ts-core/errors';
import { parseCsv } from 'hucre/csv';
import { readXlsx } from 'hucre/xlsx';

export const FIRST_YEAR = 1979;
export const OFFENSES = [
  'violent_crime',
  'homicide',
  'rape_legacy',
  'rape_revised',
  'robbery',
  'aggravated_assault',
  'property_crime',
  'burglary',
  'larceny',
  'motor_vehicle_theft',
] as const;
type Offense = (typeof OFFENSES)[number];
const columns = ['year', 'state_abbr', 'state_name', 'population', ...OFFENSES, 'caveats'];
const states = new Set(
  'AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY'.split(
    ' ',
  ),
);

/** Empty state code identifies the national row. */
export interface AnnualEstimate {
  caveats?: string;
  counts: Record<Offense, number | null>;
  population: number;
  source: 'published' | 'sum_of_states';
}

function malformed(detail: string) {
  return serializationError(`Malformed FBI annual estimates file: ${detail}.`);
}

function integer(cell: unknown): number {
  if (typeof cell === 'number' && Number.isSafeInteger(cell) && cell >= 0) return cell;
  if (typeof cell === 'string') {
    const text = cell.trim();
    if (/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) {
      const value = Number(text.replaceAll(',', ''));
      if (Number.isSafeInteger(value)) return value;
    }
  }
  throw malformed('expected a nonnegative integer');
}

function optionalText(cell: unknown): string {
  if (cell === null) return '';
  if (typeof cell === 'string') return cell;
  throw malformed('expected a text cell');
}

function sumStates(rows: Map<string, AnnualEstimate>): AnnualEstimate {
  const counts: Record<Offense, number | null> = Object.create(null);
  let population = 0;
  for (const row of rows.values()) {
    population += row.population;
    for (const offense of OFFENSES) {
      const value = row.counts[offense];
      const total = counts[offense];
      counts[offense] = value === null || total === null ? null : (total ?? 0) + value;
    }
  }
  return { source: 'sum_of_states', population, counts };
}

async function readRows(bytes: Uint8Array) {
  try {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      const workbook = await readXlsx(bytes, {
        dates: 'serial',
        sheets: [0],
        maxDecompressedBytes: 16 * 1024 * 1024,
        maxTotalCells: 500_000,
      });
      return workbook.sheets[0]?.rows ?? [];
    }
    return parseCsv(bytes, { delimiter: ',', skipEmptyRows: true });
  } catch (cause) {
    throw serializationError('Cannot decode the FBI annual estimates workbook or CSV.', undefined, {
      cause,
    });
  }
}

/** Validate the complete edition before caching. Never replace a published US total with a sum. */
export async function parseAnnualEstimates(bytes: Uint8Array, edition: number) {
  const [header, ...rows] = await readRows(bytes);
  if (
    !header ||
    header.length !== columns.length ||
    columns.some((name, i) => header[i] !== name)
  ) {
    throw malformed('unexpected column headings');
  }
  const years = new Map<number, Map<string, AnnualEstimate>>();
  for (const row of rows) {
    if (row.length !== columns.length) throw malformed('unexpected column count');
    const year = integer(row[0]);
    if (year < FIRST_YEAR || year > edition) throw malformed('year outside edition range');
    let code = optionalText(row[1]).trim();
    const name = optionalText(row[2]).trim();
    // The 2022 North Dakota row repeats North Carolina's abbreviation.
    if (year === 2022 && code === 'NC' && name === 'North Dakota') code = 'ND';
    const byState = years.get(year) ?? new Map<string, AnnualEstimate>();
    if ((code && !states.has(code)) || byState.has(code))
      throw malformed(`unknown or duplicate geography in ${year}`);
    const population = integer(row[3]);
    if (!population) throw malformed(`missing population in ${year}`);
    const counts: Record<Offense, number | null> = Object.create(null);
    for (const [i, offense] of OFFENSES.entries()) {
      const cell = row[4 + i];
      counts[offense] =
        cell === null || (typeof cell === 'string' && !cell.trim()) ? null : integer(cell);
    }
    const caveats = optionalText(row.at(-1));
    byState.set(code, { population, counts, source: 'published', ...(caveats && { caveats }) });
    years.set(year, byState);
  }
  for (let year = FIRST_YEAR; year <= edition; year++) {
    const byState = years.get(year);
    if (!byState || byState.size !== states.size + Number(byState.has('')))
      throw malformed(`incomplete state coverage in ${year}`);
    if (!byState.has('')) {
      if (year < 2017 || year > 2020) throw malformed(`missing national row in ${year}`);
      byState.set('', sumStates(byState));
    }
  }
  return years;
}
