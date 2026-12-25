type SheetCell = number | string | boolean | Date | null | undefined;

/**
 * Consolidates data from multiple Google Sheets within a specified folder into one sheet of the active spreadsheet.
 * Text that Sheets could interpret as a formula (including file names) is written as plain text.
 *
 * @param params - Parameters for data consolidation.
 * @param params.folderId - The ID of the Google Drive folder containing the source spreadsheets.
 * @param params.sort - Optional sorting parameters for the files within the folder.
 * @param params.sort.key - Key to sort files by: 'name' or 'date'. Defaults to 'name'.
 * @param params.sort.order - Sort order: 'asc' or 'desc'. Defaults to 'asc'.
 * @param params.source - Parameters defining the source data to extract from each sheet.
 * @param params.source.sheetName - The name of the sheet to extract data from in each source file.
 * @param params.source.startRow - The 1-based row index to start extraction from. Defaults to 1.
 * @param params.source.startColumn - The 1-based column index to start extraction from. Defaults to 1.
 * @param params.source.maxRows - The maximum number of rows to extract from each source sheet. Defaults to 500. Truncation is logged.
 * @param params.source.maxColumns - The maximum number of columns to extract from each source sheet. Defaults to 50. Truncation is logged.
 * @param params.source.requiredColumns - An array of 1-based column indexes (relative to the extracted data) that must not be empty for a row to be considered valid.
 * @param params.destination - Parameters defining where to write the consolidated data.
 * @param params.destination.sheetName - The destination sheet name in the active spreadsheet. Defaults to the active sheet; specify it for triggers, where the active sheet is not chosen by a user.
 * @param params.destination.startRow - The 1-based row index in the destination sheet to start writing data. Defaults to 1.
 * @param params.destination.startColumn - The 1-based column index in the destination sheet to start writing data. Defaults to 1.
 * @param params.destination.clearExisting - If true, clears old content from the start cell to the end of the sheet that the new data does not overwrite, so rows from a previous run do not remain. Clearing happens only after a successful write, and nothing is changed when no data was consolidated. Defaults to false.
 * @returns Void. Data is written directly to the active spreadsheet. If no data is consolidated, logs a message and returns without writing.
 * @throws Error if start row/column values are not positive, the destination sheet does not exist, a source file fails to be read while `clearExisting` is true, or if DriveApp/SpreadsheetApp fails (folder not found, write error, etc.).
 */
function consolidateData_(params: {
	folderId: string;
	sort?: { key?: "name" | "date"; order?: "asc" | "desc" };
	source: {
		sheetName: string;
		startRow?: number;
		startColumn?: number;
		maxRows?: number;
		maxColumns?: number;
		requiredColumns?: number[];
	};
	destination: {
		sheetName?: string;
		startRow?: number;
		startColumn?: number;
		clearExisting?: boolean;
	};
}): void {
	const { folderId, sort = {}, source, destination } = params;
	const { key: sortKey = "name", order: sortOrder = "asc" } = sort;
	const {
		sheetName,
		startRow: sourceStartRow = 1,
		startColumn: sourceStartColumn = 1,
		maxRows = 500,
		maxColumns = 50,
		requiredColumns,
	} = source;
	const {
		sheetName: destinationSheetName,
		startRow: destinationStartRow = 1,
		startColumn: destinationStartColumn = 1,
		clearExisting = false,
	} = destination;

	if (
		sourceStartRow < 1 ||
		sourceStartColumn < 1 ||
		destinationStartRow < 1 ||
		destinationStartColumn < 1
	) {
		throw new Error("Start row and column values must be positive integers.");
	}

	const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
	const destinationSheet =
		destinationSheetName === undefined
			? spreadsheet.getActiveSheet()
			: spreadsheet.getSheetByName(destinationSheetName);

	if (!destinationSheet) {
		throw new Error(`Destination sheet "${destinationSheetName}" not found.`);
	}

	// A leading apostrophe makes Sheets store the value as plain text
	const toPlainText = (cell: SheetCell): SheetCell =>
		typeof cell === "string" && /^\s*[=+\-@]/.test(cell) ? `'${cell}` : cell;

	const consolidatedData: SheetCell[][] = [];
	const failedFileNames: string[] = [];

	const folder = DriveApp.getFolderById(folderId);
	const files: GoogleAppsScript.Drive.File[] = [];
	const fileIterator = folder.getFiles();

	while (fileIterator.hasNext()) {
		files.push(fileIterator.next());
	}

	// Sort files by name or last updated date
	files.sort((a, b) => {
		const value =
			sortKey === "name"
				? a.getName().localeCompare(b.getName())
				: a.getLastUpdated().getTime() - b.getLastUpdated().getTime();
		return sortOrder === "asc" ? value : -value;
	});

	for (const file of files) {
		if (file.getMimeType() !== "application/vnd.google-apps.spreadsheet") {
			continue;
		}

		try {
			const sourceSheet = SpreadsheetApp.open(file).getSheetByName(sheetName);

			if (!sourceSheet) {
				console.log(
					`Skipping file "${file.getName()}" because sheet "${sheetName}" does not exist.`,
				);
				continue;
			}

			const availableRows = sourceSheet.getLastRow() - sourceStartRow + 1;
			const availableColumns =
				sourceSheet.getLastColumn() - sourceStartColumn + 1;
			const numRows = Math.min(maxRows, availableRows);
			const numColumns = Math.min(maxColumns, availableColumns);

			if (numRows <= 0 || numColumns <= 0) {
				console.log(
					`Skipping file "${file.getName()}" due to insufficient data at specified start row/column.`,
				);
				continue;
			}

			if (availableRows > maxRows || availableColumns > maxColumns) {
				console.warn(
					`File "${file.getName()}" was truncated to ${numRows} of ${availableRows} rows and ${numColumns} of ${availableColumns} columns.`,
				);
			}

			const data: SheetCell[][] = sourceSheet
				.getRange(sourceStartRow, sourceStartColumn, numRows, numColumns)
				.getValues();

			for (const row of data) {
				const isValid = requiredColumns
					? requiredColumns.every(
							(colIndex) =>
								colIndex >= 1 &&
								colIndex <= row.length &&
								row[colIndex - 1] !== "" &&
								row[colIndex - 1] != null,
						)
					: true;

				if (!isValid) continue;

				consolidatedData.push([file.getName(), ...row].map(toPlainText));
			}
		} catch (error) {
			// Keep processing the remaining files even if one fails to open
			console.log(`Skipping file "${file.getName()}": ${String(error)}`);
			failedFileNames.push(file.getName());
		}
	}

	// Replacing a complete result with a partial one would lose data
	if (clearExisting && failedFileNames.length > 0) {
		throw new Error(
			`Nothing was written because some files could not be read: ${failedFileNames.join(", ")}`,
		);
	}

	if (consolidatedData.length === 0) {
		console.log(
			"No data was consolidated. Please check if the source sheets contain valid data.",
		);
		return;
	}

	// Source sheets can have different widths; pad rows so setValues gets a rectangular array
	const columnCount = Math.max(...consolidatedData.map((row) => row.length));

	for (const row of consolidatedData) {
		while (row.length < columnCount) {
			row.push(null);
		}
	}

	const oldLastRow = destinationSheet.getLastRow();
	const oldLastColumn = destinationSheet.getLastColumn();

	destinationSheet
		.getRange(
			destinationStartRow,
			destinationStartColumn,
			consolidatedData.length,
			columnCount,
		)
		.setValues(consolidatedData);

	if (!clearExisting) return;

	// Clear leftovers only after the write succeeded, so a failed write never loses old data
	const nextRow = destinationStartRow + consolidatedData.length;
	const nextColumn = destinationStartColumn + columnCount;

	if (oldLastRow >= nextRow && oldLastColumn >= destinationStartColumn) {
		destinationSheet
			.getRange(
				nextRow,
				destinationStartColumn,
				oldLastRow - nextRow + 1,
				oldLastColumn - destinationStartColumn + 1,
			)
			.clearContent();
	}

	if (oldLastColumn >= nextColumn) {
		destinationSheet
			.getRange(
				destinationStartRow,
				nextColumn,
				consolidatedData.length,
				oldLastColumn - nextColumn + 1,
			)
			.clearContent();
	}
}

export { consolidateData_ };
