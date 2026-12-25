import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifyRecaptcha_ } from "../src/verifyRecaptcha";
import {
	mockFetchHttpError,
	mockFetchInvalidJson,
	mockFetchNetworkError,
	mockFetchSuccess,
	mockUrlFetchApp,
	setupUrlFetchApp,
} from "./mocks";

const validResponse = {
	success: true,
	score: 0.9,
	action: "submit",
	challenge_ts: "2024-01-01T00:00:00Z",
	hostname: "example.com",
};

beforeEach(() => {
	vi.clearAllMocks();
	setupUrlFetchApp();
});

describe("verifyRecaptcha_", () => {
	describe("validation", () => {
		it("throws if secret is empty", () => {
			expect(() =>
				verifyRecaptcha_({
					secret: "",
					token: "token",
					expectedAction: "submit",
				}),
			).toThrow("reCAPTCHA secret must be a non-empty string");
		});

		it("throws if secret is whitespace only", () => {
			expect(() =>
				verifyRecaptcha_({
					secret: "   ",
					token: "token",
					expectedAction: "submit",
				}),
			).toThrow("reCAPTCHA secret must be a non-empty string");
		});

		it("throws if token is empty", () => {
			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "",
					expectedAction: "submit",
				}),
			).toThrow("reCAPTCHA token must be a non-empty string");
		});

		it("throws if scoreThreshold is below 0", () => {
			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
					scoreThreshold: -0.1,
				}),
			).toThrow("scoreThreshold must be a number between 0.0 and 1.0");
		});

		it("throws if scoreThreshold is above 1", () => {
			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
					scoreThreshold: 1.1,
				}),
			).toThrow("scoreThreshold must be a number between 0.0 and 1.0");
		});
	});

	describe("successful verification", () => {
		it("returns response on valid verification", () => {
			mockFetchSuccess(validResponse);

			const result = verifyRecaptcha_({
				secret: "secret",
				token: "token",
				expectedAction: "submit",
			});

			expect(result).toEqual(validResponse);
		});

		it("calls API with correct parameters", () => {
			mockFetchSuccess(validResponse);

			verifyRecaptcha_({
				secret: "my-secret",
				token: "user-token",
				expectedAction: "submit",
			});

			expect(mockUrlFetchApp.fetch).toHaveBeenCalledWith(
				"https://www.google.com/recaptcha/api/siteverify",
				expect.objectContaining({
					method: "post",
					payload: {
						secret: "my-secret",
						response: "user-token",
					},
				}),
			);
		});

		it("uses default scoreThreshold of 0.5", () => {
			mockFetchSuccess({ ...validResponse, score: 0.5 });

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
				}),
			).not.toThrow();
		});

		it("passes with score equal to threshold", () => {
			mockFetchSuccess({ ...validResponse, score: 0.7 });

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
					scoreThreshold: 0.7,
				}),
			).not.toThrow();
		});
	});

	describe("error handling", () => {
		it("propagates the UrlFetchApp error on network failure", () => {
			mockFetchNetworkError("Connection timeout");

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
				}),
			).toThrow("Connection timeout");
		});

		it("throws on HTTP error status", () => {
			mockFetchHttpError(500, "Internal Server Error");

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
				}),
			).toThrow("reCAPTCHA API returned HTTP 500");
		});

		it("throws when verification fails", () => {
			mockFetchSuccess({
				success: false,
				"error-codes": ["invalid-input-secret"],
			});

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
				}),
			).toThrow("reCAPTCHA verification failed (invalid-input-secret)");
		});

		it("treats a response without success field as failed verification", () => {
			mockFetchSuccess({ score: 0.9 });

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
				}),
			).toThrow("reCAPTCHA verification failed");
		});

		it("throws when score is below threshold", () => {
			mockFetchSuccess({ ...validResponse, score: 0.3 });

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
					scoreThreshold: 0.5,
				}),
			).toThrow("reCAPTCHA score 0.3 is below threshold 0.5");
		});

		it("throws on missing score field", () => {
			mockFetchSuccess({ success: true, action: "submit" });

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
				}),
			).toThrow("Invalid reCAPTCHA response: missing or invalid 'score' field");
		});

		it("propagates the JSON parse error on invalid JSON response", () => {
			mockFetchInvalidJson();

			expect(() =>
				verifyRecaptcha_({
					secret: "secret",
					token: "token",
					expectedAction: "submit",
				}),
			).toThrow(SyntaxError);
		});
	});

	describe("bypass prevention", () => {
		const base = { secret: "secret", token: "token", expectedAction: "submit" };

		it("throws if scoreThreshold is NaN", () => {
			mockFetchSuccess({ ...validResponse, score: 0 });

			expect(() =>
				verifyRecaptcha_({ ...base, scoreThreshold: Number.NaN }),
			).toThrow("scoreThreshold must be a number between 0.0 and 1.0");
		});

		it("throws if expectedAction is empty", () => {
			expect(() => verifyRecaptcha_({ ...base, expectedAction: " " })).toThrow(
				"reCAPTCHA expectedAction must be a non-empty string",
			);
		});

		it("throws if the token was issued for another action", () => {
			mockFetchSuccess({ ...validResponse, action: "login" });

			expect(() => verifyRecaptcha_(base)).toThrow(
				'reCAPTCHA action "login" does not match expected "submit"',
			);
		});

		it("throws if the response has no action", () => {
			mockFetchSuccess({ success: true, score: 0.9 });

			expect(() => verifyRecaptcha_(base)).toThrow("does not match expected");
		});

		it("throws if the hostname does not match expectedHostname", () => {
			mockFetchSuccess({ ...validResponse, hostname: "evil.example" });

			expect(() =>
				verifyRecaptcha_({ ...base, expectedHostname: "example.com" }),
			).toThrow('reCAPTCHA hostname "evil.example" does not match');
		});

		it("passes if the hostname matches expectedHostname", () => {
			mockFetchSuccess(validResponse);

			expect(
				verifyRecaptcha_({ ...base, expectedHostname: "example.com" }),
			).toEqual(validResponse);
		});
	});
});
