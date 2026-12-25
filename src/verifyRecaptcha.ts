type RecaptchaResponse = {
	success: boolean;
	score: number;
	action: string;
	challenge_ts: string;
	hostname: string;
	"error-codes"?: string[];
};

/**
 * Verifies a reCAPTCHA v3 response token using Google's reCAPTCHA API.
 *
 * @param params - Parameters for reCAPTCHA verification.
 * @param params.secret - The shared key between your site and reCAPTCHA. Must be a non-empty string.
 * @param params.token - The user response token provided by reCAPTCHA (g-recaptcha-response). Must be a non-empty string.
 * @param params.expectedAction - The action name passed to `grecaptcha.execute` on the page. Verification fails if the token was issued for another action. Must be a non-empty string.
 * @param params.expectedHostname - The hostname the token must come from. Specify it if domain verification is disabled for the reCAPTCHA key.
 * @param params.scoreThreshold - Score threshold (0.0-1.0). Verification fails if score is below this value. Defaults to 0.5.
 * @returns The RecaptchaResponse object from the API.
 * @throws Error if parameters are invalid, the API returns a non-200 status, verification fails, the action or hostname does not match, or score is below threshold.
 */
function verifyRecaptcha_(params: {
	secret: string;
	token: string;
	expectedAction: string;
	expectedHostname?: string;
	scoreThreshold?: number;
}): RecaptchaResponse {
	const {
		secret,
		token,
		expectedAction,
		expectedHostname,
		scoreThreshold = 0.5,
	} = params;

	if (!secret.trim()) {
		throw new Error("reCAPTCHA secret must be a non-empty string");
	}

	if (!token.trim()) {
		throw new Error("reCAPTCHA token must be a non-empty string");
	}

	if (!expectedAction.trim()) {
		throw new Error("reCAPTCHA expectedAction must be a non-empty string");
	}

	// Written as a negated range check so that NaN is rejected too
	if (!(scoreThreshold >= 0 && scoreThreshold <= 1)) {
		throw new Error("scoreThreshold must be a number between 0.0 and 1.0");
	}

	const response = UrlFetchApp.fetch(
		"https://www.google.com/recaptcha/api/siteverify",
		{
			method: "post",
			payload: {
				secret,
				response: token, // Google's API expects 'response' field
			},
			muteHttpExceptions: true,
		},
	);

	const httpCode = response.getResponseCode();

	if (httpCode !== 200) {
		throw new Error(
			`reCAPTCHA API returned HTTP ${httpCode}: ${response.getContentText()}`,
		);
	}

	const result = JSON.parse(response.getContentText()) as RecaptchaResponse;

	if (!result.success) {
		const errorCodes = result["error-codes"]
			? ` (${result["error-codes"].join(", ")})`
			: "";
		throw new Error(`reCAPTCHA verification failed${errorCodes}`);
	}

	if (result.action !== expectedAction) {
		throw new Error(
			`reCAPTCHA action "${result.action}" does not match expected "${expectedAction}"`,
		);
	}

	if (expectedHostname !== undefined && result.hostname !== expectedHostname) {
		throw new Error(
			`reCAPTCHA hostname "${result.hostname}" does not match expected "${expectedHostname}"`,
		);
	}

	// The response is untrusted external data: require a numeric score so a
	// missing score can never silently pass the threshold check below
	if (typeof result.score !== "number") {
		throw new Error(
			"Invalid reCAPTCHA response: missing or invalid 'score' field",
		);
	}

	if (result.score < scoreThreshold) {
		throw new Error(
			`reCAPTCHA score ${result.score} is below threshold ${scoreThreshold}`,
		);
	}

	return result;
}

export { verifyRecaptcha_ };
