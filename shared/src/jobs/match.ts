/**
 * Gives each row its own column at the lowest total cost (the Hungarian method). There must be at
 * least as many columns as rows. Returns the column for each row.
 */
export function cheapestMatch(costs: number[][]): number[] {
  const rows = costs.length;
  const columns = costs[0]?.length ?? 0;
  const rowPrice = new Array<number>(rows + 1).fill(0);
  const columnPrice = new Array<number>(columns + 1).fill(0);
  /** The row in each column. Rows and columns count from 1 here, and 0 means none. */
  const rowIn = new Array<number>(columns + 1).fill(0);
  const at = (list: number[], i: number) => list[i] as number;

  for (let row = 1; row <= rows; row++) {
    const cameFrom = new Array<number>(columns + 1).fill(0);
    const cheapest = new Array<number>(columns + 1).fill(Number.POSITIVE_INFINITY);
    const seen = new Array<boolean>(columns + 1).fill(false);
    rowIn[0] = row;
    let column = 0;
    do {
      seen[column] = true;
      const current = at(rowIn, column);
      let step = Number.POSITIVE_INFINITY;
      let next = 0;
      for (let c = 1; c <= columns; c++) {
        if (seen[c]) continue;
        const cost =
          at(costs[current - 1] as number[], c - 1) - at(rowPrice, current) - at(columnPrice, c);
        if (cost < at(cheapest, c)) {
          cheapest[c] = cost;
          cameFrom[c] = column;
        }
        if (at(cheapest, c) < step) {
          step = at(cheapest, c);
          next = c;
        }
      }
      for (let c = 0; c <= columns; c++) {
        if (seen[c]) {
          rowPrice[at(rowIn, c)] = at(rowPrice, at(rowIn, c)) + step;
          columnPrice[c] = at(columnPrice, c) - step;
        } else cheapest[c] = at(cheapest, c) - step;
      }
      column = next;
    } while (at(rowIn, column) !== 0);
    // Shift everyone along the path that was found.
    while (column !== 0) {
      const previous = at(cameFrom, column);
      rowIn[column] = at(rowIn, previous);
      column = previous;
    }
  }

  const result = new Array<number>(rows).fill(-1);
  for (let c = 1; c <= columns; c++) if (at(rowIn, c) > 0) result[at(rowIn, c) - 1] = c - 1;
  return result;
}
