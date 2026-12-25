type SheetCell = number | string | boolean | Date | null | undefined;

/**
 * Retrieves unique values from a specified column in a 2D array.
 * Blank cells (empty string, null, or undefined) are ignored. Dates are compared by time.
 *
 * @param params - The parameters for retrieving unique values.
 * @param params.rows - The 2D array of sheet cells. If empty, an empty array is returned.
 * @param params.columnIndex - The 0-based index of the column from which to retrieve unique values.
 * @returns An array of unique, non-blank values from the specified column.
 * @throws Error if `rows` is not empty and `columnIndex` is out of bounds for the first row.
 */
function getUniqueValues_(params: {
	rows: SheetCell[][];
	columnIndex: number;
}): SheetCell[] {
	const { rows, columnIndex } = params;

	const [firstRow] = rows;

	if (!firstRow) {
		return [];
	}

	const rowLength = firstRow.length;

	if (columnIndex < 0 || columnIndex >= rowLength) {
		throw new Error(
			`columnIndex ${columnIndex} is out of bounds for row length ${rowLength}.`,
		);
	}

	// Date cells are distinct objects, so track them by time
	const seenTimes = new Set<number>();
	const uniqueValues = new Set<SheetCell>();

	for (const row of rows) {
		const cell = row[columnIndex];

		if (cell === "" || cell === null || cell === undefined) {
			continue;
		}

		if (cell instanceof Date) {
			if (seenTimes.has(cell.getTime())) continue;
			seenTimes.add(cell.getTime());
		}

		uniqueValues.add(cell);
	}

	return Array.from(uniqueValues);
}

export { getUniqueValues_ };
