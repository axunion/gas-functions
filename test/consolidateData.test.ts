import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { consolidateData_ } from "../src/consolidateData";
import {
	type MockFile,
	type MockSpreadsheet,
	mockSpreadsheetApp,
	setupDriveApp,
	setupSpreadsheetApp,
} from "./mocks";

const date1 = new Date("2024-01-01T10:00:00Z");
const date2 = new Date("2024-01-02T10:00:00Z");

/** A Drive file entry with the Google Sheets MIME type */
const sheetFile = (
	id: string,
	name: string,
	lastUpdated = date1,
): MockFile => ({
	id,
	name,
	mimeType: "application/vnd.google-apps.spreadsheet",
	lastUpdated,
});

/** An empty destination spreadsheet; assert on `sheets[0].data` after consolidation */
const createDestination = (): MockSpreadsheet => ({
	id: "destination",
	sheets: [{ name: "Destination", data: [] }],
});

beforeEach(() => {
	vi.clearAllMocks();
	vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("consolidateData_", () => {
	describe("validation", () => {
		it("throws if sourceStartRow is less than 1", () => {
			expect(() =>
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Sheet1", startRow: 0 },
					destination: {},
				}),
			).toThrow("Start row and column values must be positive integers");
		});

		it("throws if sourceStartColumn is less than 1", () => {
			expect(() =>
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Sheet1", startColumn: 0 },
					destination: {},
				}),
			).toThrow("Start row and column values must be positive integers");
		});

		it("throws if destinationStartRow is less than 1", () => {
			expect(() =>
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Sheet1" },
					destination: { startRow: 0 },
				}),
			).toThrow("Start row and column values must be positive integers");
		});

		it("throws if destinationStartColumn is less than 1", () => {
			expect(() =>
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Sheet1" },
					destination: { startColumn: -1 },
				}),
			).toThrow("Start row and column values must be positive integers");
		});
	});

	describe("error handling", () => {
		it("propagates the DriveApp error if folder is not found", () => {
			setupDriveApp({ folders: {} });
			setupSpreadsheetApp({ activeSpreadsheet: createDestination() });

			expect(() =>
				consolidateData_({
					folderId: "non-existent",
					source: { sheetName: "Sheet1" },
					destination: {},
				}),
			).toThrow("Folder not found: non-existent");
		});

		it("logs and returns without writing when no data was consolidated", () => {
			setupDriveApp({
				folders: {
					"folder-id": { id: "folder-id", name: "Test Folder", files: [] },
				},
			});
			const destination = createDestination();
			setupSpreadsheetApp({ activeSpreadsheet: destination });

			expect(() =>
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Data" },
					destination: {},
				}),
			).not.toThrow();

			expect(destination.sheets[0].data).toEqual([]);
			expect(console.log).toHaveBeenCalledWith(
				expect.stringContaining("No data was consolidated"),
			);
		});

		it("skips a file that fails to open and processes the rest", () => {
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [sheetFile("broken", "Broken"), sheetFile("file1", "Src1")],
					},
				},
			});
			const destination = createDestination();
			setupSpreadsheetApp({
				// "broken" is missing on purpose, so SpreadsheetApp.open throws for it
				spreadsheets: {
					file1: { id: "file1", sheets: [{ name: "Data", data: [["a", 1]] }] },
				},
				activeSpreadsheet: destination,
			});

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data" },
				destination: {},
			});

			expect(destination.sheets[0].data).toEqual([["Src1", "a", 1]]);
		});
	});

	describe("successful consolidation", () => {
		it("consolidates data from multiple spreadsheets", () => {
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [
							sheetFile("file1", "Spreadsheet1"),
							sheetFile("file2", "Spreadsheet2", date2),
						],
					},
				},
			});
			const destination = createDestination();
			setupSpreadsheetApp({
				spreadsheets: {
					file1: {
						id: "file1",
						sheets: [
							{
								name: "Data",
								data: [
									["Header1", "Header2"],
									["Value1", "Value2"],
								],
							},
						],
					},
					file2: {
						id: "file2",
						sheets: [
							{
								name: "Data",
								data: [
									["Header1", "Header2"],
									["Value3", "Value4"],
								],
							},
						],
					},
				},
				activeSpreadsheet: destination,
			});

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data", startRow: 2 },
				destination: { startRow: 1, startColumn: 1 },
			});

			expect(destination.sheets[0].data).toEqual([
				["Spreadsheet1", "Value1", "Value2"],
				["Spreadsheet2", "Value3", "Value4"],
			]);
		});

		it("skips non-spreadsheet files", () => {
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [
							{
								id: "pdf1",
								name: "Document.pdf",
								mimeType: "application/pdf",
								lastUpdated: date1,
							},
						],
					},
				},
			});
			const destination = createDestination();
			setupSpreadsheetApp({ activeSpreadsheet: destination });

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data" },
				destination: {},
			});

			expect(destination.sheets[0].data).toEqual([]);
		});

		it("skips files that do not contain the source sheet", () => {
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [sheetFile("file1", "Src1"), sheetFile("file2", "Src2")],
					},
				},
			});
			const destination = createDestination();
			setupSpreadsheetApp({
				spreadsheets: {
					file1: { id: "file1", sheets: [{ name: "Other", data: [["x"]] }] },
					file2: { id: "file2", sheets: [{ name: "Data", data: [["a", 1]] }] },
				},
				activeSpreadsheet: destination,
			});

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data" },
				destination: {},
			});

			expect(destination.sheets[0].data).toEqual([["Src2", "a", 1]]);
		});

		it("filters rows based on requiredColumns", () => {
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [sheetFile("file1", "Spreadsheet1")],
					},
				},
			});
			const destination = createDestination();
			setupSpreadsheetApp({
				spreadsheets: {
					file1: {
						id: "file1",
						sheets: [
							{
								name: "Data",
								data: [
									["Name", "Email"],
									["John", "john@example.com"],
									["", "missing@example.com"], // Missing name - should be filtered
									["Jane", ""],
								],
							},
						],
					},
				},
				activeSpreadsheet: destination,
			});

			consolidateData_({
				folderId: "folder-id",
				source: {
					sheetName: "Data",
					startRow: 2,
					requiredColumns: [1], // Column 1 (Name) is required
				},
				destination: { startRow: 1 },
			});

			expect(destination.sheets[0].data).toEqual([
				["Spreadsheet1", "John", "john@example.com"],
				["Spreadsheet1", "Jane", ""],
			]);
		});

		it("respects maxRows and maxColumns", () => {
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [sheetFile("file1", "Src1")],
					},
				},
			});
			const destination = createDestination();
			setupSpreadsheetApp({
				spreadsheets: {
					file1: {
						id: "file1",
						sheets: [
							{
								name: "Data",
								data: [
									["a1", "b1", "c1"],
									["a2", "b2", "c2"],
									["a3", "b3", "c3"],
								],
							},
						],
					},
				},
				activeSpreadsheet: destination,
			});

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data", maxRows: 2, maxColumns: 2 },
				destination: {},
			});

			expect(destination.sheets[0].data).toEqual([
				["Src1", "a1", "b1"],
				["Src1", "a2", "b2"],
			]);
		});

		it("writes data at the destination start row and column", () => {
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [sheetFile("file1", "Src1")],
					},
				},
			});
			const destination = createDestination();
			setupSpreadsheetApp({
				spreadsheets: {
					file1: { id: "file1", sheets: [{ name: "Data", data: [["a", 1]] }] },
				},
				activeSpreadsheet: destination,
			});

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data" },
				destination: { startRow: 2, startColumn: 3 },
			});

			const destinationSheet = mockSpreadsheetApp
				.getActiveSpreadsheet()
				.getActiveSheet();
			expect(destinationSheet.getRange).toHaveBeenCalledWith(2, 3, 1, 3);
			expect(destination.sheets[0].data[1]?.[2]).toBe("Src1");
			expect(destination.sheets[0].data[1]?.[3]).toBe("a");
			expect(destination.sheets[0].data[1]?.[4]).toBe(1);
		});

		describe("file sorting", () => {
			const setupTwoFiles = (files: MockFile[]) => {
				setupDriveApp({
					folders: {
						"folder-id": { id: "folder-id", name: "Test Folder", files },
					},
				});
				const destination = createDestination();
				setupSpreadsheetApp({
					spreadsheets: {
						file1: {
							id: "file1",
							sheets: [{ name: "Data", data: [["from1"]] }],
						},
						file2: {
							id: "file2",
							sheets: [{ name: "Data", data: [["from2"]] }],
						},
					},
					activeSpreadsheet: destination,
				});
				return destination;
			};

			it("processes files sorted by name ascending by default", () => {
				const destination = setupTwoFiles([
					sheetFile("file2", "B", date1),
					sheetFile("file1", "A", date2),
				]);

				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Data" },
					destination: {},
				});

				expect(destination.sheets[0].data).toEqual([
					["A", "from1"],
					["B", "from2"],
				]);
			});

			it("processes files sorted by name descending", () => {
				const destination = setupTwoFiles([
					sheetFile("file1", "A", date2),
					sheetFile("file2", "B", date1),
				]);

				consolidateData_({
					folderId: "folder-id",
					sort: { key: "name", order: "desc" },
					source: { sheetName: "Data" },
					destination: {},
				});

				expect(destination.sheets[0].data).toEqual([
					["B", "from2"],
					["A", "from1"],
				]);
			});

			it("processes files sorted by date ascending", () => {
				const destination = setupTwoFiles([
					sheetFile("file1", "A", date2),
					sheetFile("file2", "B", date1),
				]);

				consolidateData_({
					folderId: "folder-id",
					sort: { key: "date", order: "asc" },
					source: { sheetName: "Data" },
					destination: {},
				});

				expect(destination.sheets[0].data).toEqual([
					["B", "from2"],
					["A", "from1"],
				]);
			});

			it("processes files sorted by date descending", () => {
				const destination = setupTwoFiles([
					sheetFile("file1", "A", date2),
					sheetFile("file2", "B", date1),
				]);

				consolidateData_({
					folderId: "folder-id",
					sort: { key: "date", order: "desc" },
					source: { sheetName: "Data" },
					destination: {},
				});

				expect(destination.sheets[0].data).toEqual([
					["A", "from1"],
					["B", "from2"],
				]);
			});
		});
	});

	describe("safe writing", () => {
		const setup = (
			data: (string | number)[][],
			destination: MockSpreadsheet,
			fileName = "Src",
		) => {
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [sheetFile("file1", fileName)],
					},
				},
			});
			setupSpreadsheetApp({
				spreadsheets: {
					file1: { id: "file1", sheets: [{ name: "Data", data }] },
				},
				activeSpreadsheet: destination,
			});
		};

		it("writes formula-like cells and file names as plain text", () => {
			const destination = createDestination();
			setup(
				[['=IMPORTXML("https://evil.example")', "+81", "-1", "@x", -5]],
				destination,
				"=IMPORTDATA(A1)",
			);

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data" },
				destination: {},
			});

			expect(destination.sheets[0].data).toEqual([
				[
					"=IMPORTDATA(A1)",
					'=IMPORTXML("https://evil.example")',
					"+81",
					"-1",
					"@x",
					-5,
				],
			]);
			const written = vi.mocked(
				mockSpreadsheetApp.getActiveSpreadsheet().getActiveSheet().getRange,
			).mock.results[0].value.setValues.mock.calls[0][0][0];
			expect(written).toEqual([
				"'=IMPORTDATA(A1)",
				`'=IMPORTXML("https://evil.example")`,
				"'+81",
				"'-1",
				"'@x",
				-5,
			]);
		});

		it("warns when a file is truncated", () => {
			const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
			setup([["a"], ["b"], ["c"]], createDestination());

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data", maxRows: 2 },
				destination: {},
			});

			expect(warn).toHaveBeenCalledWith(
				expect.stringContaining("truncated to 2 of 3 rows"),
			);
		});

		it("writes to the named destination sheet", () => {
			const destination: MockSpreadsheet = {
				id: "destination",
				sheets: [
					{ name: "First", data: [["keep"]] },
					{ name: "Out", data: [] },
				],
			};
			setup([["a"]], destination);

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data" },
				destination: { sheetName: "Out" },
			});

			expect(destination.sheets[0].data).toEqual([["keep"]]);
			expect(destination.sheets[1].data).toEqual([["Src", "a"]]);
		});

		it("throws if the named destination sheet does not exist", () => {
			setup([["a"]], createDestination());

			expect(() =>
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Data" },
					destination: { sheetName: "Missing" },
				}),
			).toThrow('Destination sheet "Missing" not found.');
		});

		it("clears rows of a previous run only if clearExisting is true", () => {
			const run = (clearExisting: boolean) => {
				const destination = createDestination();
				destination.sheets[0].data = [
					["Header", "Header"],
					["old", "old"],
					["old", "old"],
				];
				setup([["new"]], destination);
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Data" },
					destination: { startRow: 2, clearExisting },
				});
				return destination.sheets[0].data;
			};

			expect(run(true)).toEqual([
				["Header", "Header"],
				["Src", "new"],
				["", ""],
			]);
			expect(run(false)[2]).toEqual(["old", "old"]);
		});

		it("clears old columns to the right of the new data", () => {
			const destination = createDestination();
			destination.sheets[0].data = [
				["old", "old", "old"],
				["old", "old", "old"],
			];
			setup([["new"]], destination);

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data" },
				destination: { clearExisting: true },
			});

			expect(destination.sheets[0].data).toEqual([
				["Src", "new", ""],
				["", "", ""],
			]);
		});

		it("keeps existing data if the write fails", () => {
			const destination = createDestination();
			destination.sheets[0].data = [["old"], ["old"]];
			setup([["new"]], destination);
			const sheet = mockSpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
			const getRange = vi.mocked(sheet.getRange);
			const original = getRange.getMockImplementation() as unknown as (
				...args: number[]
			) => GoogleAppsScript.Spreadsheet.Range;
			(getRange as unknown as Mock).mockImplementation((...args: number[]) => {
				const range = original(...args);
				vi.mocked(range.setValues).mockImplementation(() => {
					throw new Error("Protected range");
				});
				return range;
			});

			expect(() =>
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Data" },
					destination: { clearExisting: true },
				}),
			).toThrow("Protected range");
			expect(destination.sheets[0].data).toEqual([["old"], ["old"]]);
		});

		it("throws without writing if a file cannot be read and clearExisting is true", () => {
			const destination = createDestination();
			destination.sheets[0].data = [["old"]];
			setup([["new"]], destination);
			setupDriveApp({
				folders: {
					"folder-id": {
						id: "folder-id",
						name: "Test Folder",
						files: [sheetFile("broken", "Broken"), sheetFile("file1", "Src")],
					},
				},
			});

			expect(() =>
				consolidateData_({
					folderId: "folder-id",
					source: { sheetName: "Data" },
					destination: { clearExisting: true },
				}),
			).toThrow("some files could not be read: Broken");
			expect(destination.sheets[0].data).toEqual([["old"]]);
		});

		it("does not clear existing data when nothing was consolidated", () => {
			const destination = createDestination();
			destination.sheets[0].data = [["old"]];
			setup([], destination);

			consolidateData_({
				folderId: "folder-id",
				source: { sheetName: "Data" },
				destination: { clearExisting: true },
			});

			expect(destination.sheets[0].data).toEqual([["old"]]);
		});
	});
});
